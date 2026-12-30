const express = require('express');
const router  = express.Router();
const QRCodeModel = require('../models/QRCode');
const Location    = require('../models/Location');
const auth        = require('../middleware/auth');
const adminOnly   = require('../middleware/adminOnly');
const QRCode      = require('qrcode');

/* ------------------------------------------------------------------ */
/* Helper: build the scan deep-link URL that is encoded into the QR   */
/* Use BASE_URL env var for production deployment, fallback localhost  */
/* ------------------------------------------------------------------ */
function buildScanUrl(locationCode, role, req) {
  let base = process.env.BASE_URL;
  if (!base && req) {
    const host = req.headers['x-forwarded-host'] || req.get('host');
    const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    if (host) base = `${proto}://${host}`;
  }
  if (!base && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    base = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (!base && process.env.VERCEL_URL) {
    base = `https://${process.env.VERCEL_URL}`;
  }
  base = (base || 'http://localhost:5173').replace(/\/$/, '');
  // role = 'from' | 'to' | 'auto'  (auto = first scan → from, second → to)
  return `${base}/scan?loc=${encodeURIComponent(locationCode)}&role=${role || 'auto'}`;
}

/* ------------------------------------------------------------------ */
/* QR image options — large, high-contrast, scannable by phone camera */
/* ------------------------------------------------------------------ */
const QR_OPTS = {
  width:          400,
  margin:         2,
  errorCorrectionLevel: 'H',
  color: { dark: '#0a1628', light: '#ffffff' },
};

// GET /api/qrcodes — list all (admin or public read)
router.get('/', async (req, res) => {
  try {
    const codes = await QRCodeModel.find().populate('location', 'name code floor type');
    res.json(codes);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/qrcodes/location/:locationCode
router.get('/location/:locationCode', async (req, res) => {
  try {
    const loc = await Location.findOne({ code: req.params.locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    const qr = await QRCodeModel.findOne({ location: loc._id });
    res.json(qr || null);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/qrcodes/resolve/:locationCode — public: validate a location code
router.get('/resolve/:locationCode', async (req, res) => {
  try {
    const loc = await Location.findOne({ code: req.params.locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    res.json({ code: loc.code, name: loc.name, floor: loc.floor, type: loc.type, accessible: loc.accessible });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/qrcodes/generate/:locationId — admin: generate URL-based QR
router.post('/generate/:locationId', auth, adminOnly, async (req, res) => {
  try {
    const loc = await Location.findById(req.params.locationId);
    if (!loc) return res.status(404).json({ message: 'Location not found' });

    // Build the deep-link URL (phone camera scans this → opens website)
    const role = req.body.role || 'auto'; // 'from' | 'to' | 'auto'
    const scanUrl = buildScanUrl(loc.code, role, req);

    // Generate QR image from the URL
    const imageUrl = await QRCode.toDataURL(scanUrl, QR_OPTS);

    // Upsert
    let qr = await QRCodeModel.findOne({ location: loc._id });
    if (qr) {
      qr.code        = scanUrl;
      qr.imageUrl    = imageUrl;
      qr.generatedAt = Date.now();
      await qr.save();
    } else {
      qr = await QRCodeModel.create({ location: loc._id, code: scanUrl, imageUrl });
    }

    loc.qrCode = scanUrl;
    await loc.save();

    res.json({ ...qr.toObject(), scanUrl, locationCode: loc.code, locationName: loc.name });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/qrcodes/generate-all — admin: generate URL QRs for all non-corridor locations
router.post('/generate-all', auth, adminOnly, async (req, res) => {
  try {
    const locations = await Location.find({ type: { $ne: 'corridor' } });
    const results = [];

    for (const loc of locations) {
      const scanUrl  = buildScanUrl(loc.code, 'auto', req);
      const imageUrl = await QRCode.toDataURL(scanUrl, QR_OPTS);

      let qr = await QRCodeModel.findOne({ location: loc._id });
      if (qr) {
        qr.code = scanUrl; qr.imageUrl = imageUrl; qr.generatedAt = Date.now();
        await qr.save();
      } else {
        qr = await QRCodeModel.create({ location: loc._id, code: scanUrl, imageUrl });
      }
      loc.qrCode = scanUrl;
      await loc.save();
      results.push({ locationCode: loc.code, locationName: loc.name, scanUrl });
    }

    res.json({ generated: results.length, locations: results });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/qrcodes/scan — legacy internal decode (kept for backward compat)
router.post('/scan', async (req, res) => {
  try {
    const { qrData } = req.body;
    // Support both old JSON format and new URL format
    let locationCode;
    try {
      const parsed = JSON.parse(qrData);
      locationCode = parsed.locationCode;
    } catch {
      // May be a URL — extract loc param
      try {
        const url = new URL(qrData);
        locationCode = url.searchParams.get('loc');
      } catch {
        locationCode = qrData; // bare code
      }
    }
    if (!locationCode) return res.status(400).json({ message: 'Cannot determine location code from QR data' });
    const loc = await Location.findOne({ code: locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found in database' });
    res.json({ location: loc });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
