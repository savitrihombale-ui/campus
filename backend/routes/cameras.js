const express = require('express');
const router = express.Router();
const CameraDevice = require('../models/CameraDevice');
const CrowdReport = require('../models/CrowdReport');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/cameras — list all (admin)
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const cams = await CameraDevice.find({}).sort({ name: 1 });
    res.json(cams.map(c => ({ ...c.toObject(), streamUrl: c.streamUrl ? '(configured)' : '' })));
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/cameras — add (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const { name, locationCode, floor, streamUrl, threshold, notes } = req.body;
    if (!name || !locationCode || floor == null) {
      return res.status(400).json({ message: 'name, locationCode and floor are required' });
    }
    const cam = await CameraDevice.create({
      name, locationCode, floor,
      streamUrl: streamUrl || '',
      threshold: threshold || 10,
      notes: notes || '',
      status: streamUrl ? 'offline' : 'unconfigured',
    });
    res.status(201).json(cam);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PUT /api/cameras/:id — update (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const cam = await CameraDevice.findByIdAndUpdate(req.params.id, { ...req.body, lastUpdated: Date.now() }, { new: true });
    res.json(cam);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/cameras/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await CameraDevice.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/cameras/:id/status
router.get('/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const cam = await CameraDevice.findById(req.params.id);
    if (!cam) return res.status(404).json({ message: 'Camera not found' });
    res.json({ status: cam.status, lastDetectedCount: cam.lastDetectedCount, crowdLevel: cam.crowdLevel, lastUpdated: cam.lastUpdated });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/cameras/:id/report — admin manually reports crowd count
router.post('/:id/report', auth, adminOnly, async (req, res) => {
  try {
    const { personCount } = req.body;
    if (personCount == null || personCount < 0) {
      return res.status(400).json({ message: 'personCount must be a non-negative number' });
    }
    const cam = await CameraDevice.findById(req.params.id);
    if (!cam) return res.status(404).json({ message: 'Camera not found' });

    // Auto-compute crowd level vs threshold
    let crowdLevel = 'low';
    const t = cam.threshold || 10;
    if (personCount > t * 1.5) crowdLevel = 'high';
    else if (personCount > t) crowdLevel = 'moderate';

    cam.lastDetectedCount = personCount;
    cam.crowdLevel = crowdLevel;
    cam.lastUpdated = Date.now();
    if (cam.status === 'unconfigured') cam.status = 'online';
    await cam.save();

    // Create crowd report with camera source
    await CrowdReport.create({
      location: cam.locationCode,
      floor: cam.floor,
      crowdLevel,
      personCount,
      source: 'camera',
      reportedBy: req.user.name || 'admin',
    });

    res.json({ ...cam.toObject(), alert: crowdLevel === 'high' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
