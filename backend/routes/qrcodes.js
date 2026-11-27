const express = require('express');
const router = express.Router();
const QRCodeModel = require('../models/QRCode');
const Location = require('../models/Location');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const QRCode = require('qrcode');

// GET /api/qrcodes
router.get('/', async (req, res) => {
  try {
    const codes = await QRCodeModel.find().populate('location', 'name code floor');
    res.json(codes);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/qrcodes/location/:locationCode
router.get('/location/:locationCode', async (req, res) => {
  try {
    const loc = await Location.findOne({ code: req.params.locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    const qr = await QRCodeModel.findOne({ location: loc._id });
    res.json(qr || null);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/qrcodes/generate/:locationId (admin)
router.post('/generate/:locationId', auth, adminOnly, async (req, res) => {
  try {
    const loc = await Location.findById(req.params.locationId);
    if (!loc) return res.status(404).json({ message: 'Location not found' });

    const code = `HCN-${loc.code}-${Date.now()}`;
    const qrData = JSON.stringify({ code, locationCode: loc.code, locationName: loc.name, floor: loc.floor });
    const imageUrl = await QRCode.toDataURL(qrData);

    let qr = await QRCodeModel.findOne({ location: loc._id });
    if (qr) {
      qr.code = code;
      qr.imageUrl = imageUrl;
      qr.generatedAt = Date.now();
      await qr.save();
    } else {
      qr = await QRCodeModel.create({ location: loc._id, code, imageUrl });
    }

    // Update location's qrCode field
    loc.qrCode = code;
    await loc.save();

    res.json(qr);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/qrcodes/scan - decode QR data and return location
router.post('/scan', async (req, res) => {
  try {
    const { qrData } = req.body;
    let parsed;
    try {
      parsed = JSON.parse(qrData);
    } catch {
      return res.status(400).json({ message: 'Invalid QR data format' });
    }
    const loc = await Location.findOne({ code: parsed.locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found in database' });
    res.json({ location: loc });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
