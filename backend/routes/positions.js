const express = require('express');
const router = express.Router();
const PositionUpdate = require('../models/PositionUpdate');
const Location = require('../models/Location');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// POST /api/positions — visitor submits position (public, via QR scan)
router.post('/', async (req, res) => {
  try {
    const { visitorId, locationCode, method, fromCode, toCode, wheelchair, progress } = req.body;
    if (!visitorId || !locationCode) {
      return res.status(400).json({ message: 'visitorId and locationCode are required' });
    }
    const loc = await Location.findOne({ code: locationCode });
    if (!loc) return res.status(404).json({ message: 'Location not found' });

    // Upsert: replace existing position for this visitor
    const updateData = {
      visitorId,
      locationCode,
      floor: loc.floor,
      method: method || 'qr',
      timestamp: new Date(),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    };
    if (fromCode !== undefined) updateData.fromCode = fromCode;
    if (toCode !== undefined) updateData.toCode = toCode;
    if (wheelchair !== undefined) updateData.wheelchair = Boolean(wheelchair);
    if (progress !== undefined) updateData.progress = Math.max(0, Math.min(100, Number(progress) || 0));

    const pos = await PositionUpdate.findOneAndUpdate(
      { visitorId },
      updateData,
      { upsert: true, new: true }
    );
    res.json(pos);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/positions/active — admin: all non-expired
router.get('/active', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const positions = await PositionUpdate.find({ expiresAt: { $gt: now } }).sort({ timestamp: -1 });
    res.json(positions);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/positions/visitor/:visitorId
router.get('/visitor/:visitorId', auth, adminOnly, async (req, res) => {
  try {
    const pos = await PositionUpdate.findOne({ visitorId: req.params.visitorId }).sort({ timestamp: -1 });
    if (!pos) return res.status(404).json({ message: 'No active position found' });
    res.json(pos);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/positions/expired — admin cleanup
router.delete('/expired', auth, adminOnly, async (req, res) => {
  try {
    const result = await PositionUpdate.deleteMany({ expiresAt: { $lt: new Date() } });
    res.json({ deleted: result.deletedCount });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
