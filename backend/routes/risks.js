const express = require('express');
const router = express.Router();
const RiskReport = require('../models/RiskReport');
const ElevatorDevice = require('../models/ElevatorDevice');
const CrowdReport = require('../models/CrowdReport');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/risks — list (admin)
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const { level, status, floor } = req.query;
    const filter = {};
    if (level) filter.riskLevel = level;
    if (status) filter.status = status;
    if (floor) filter.floor = Number(floor);
    const risks = await RiskReport.find(filter).sort({ reportedAt: -1 });
    res.json(risks);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/risks/summary — aggregated
router.get('/summary', auth, adminOnly, async (req, res) => {
  try {
    const all = await RiskReport.find({ status: 'active' });
    const byLevel = { low: 0, moderate: 0, high: 0 };
    const byFloor = {};
    for (const r of all) {
      byLevel[r.riskLevel]++;
      byFloor[r.floor] = (byFloor[r.floor] || 0) + 1;
    }
    const top5 = await RiskReport.find({ status: 'active', riskLevel: 'high' }).sort({ reportedAt: -1 }).limit(5);
    const resolved30 = await RiskReport.countDocuments({ status: 'resolved', resolvedAt: { $gte: new Date(Date.now() - 30*24*60*60*1000) } });
    res.json({ byLevel, byFloor, top5, resolved30, total: all.length });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/risks — create (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const { locationCode, floor, riskLevel, category, description, recommendation } = req.body;
    if (!locationCode || !floor || !riskLevel || !category || !description) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }
    const risk = await RiskReport.create({ locationCode, floor, riskLevel, category, description, recommendation });
    res.status(201).json(risk);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PUT /api/risks/:id — update / resolve (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const update = { ...req.body };
    if (update.status === 'resolved') update.resolvedAt = new Date();
    const risk = await RiskReport.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json(risk);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/risks/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await RiskReport.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/risks/auto-analyze — auto-detect risks from sensor data
router.post('/auto-analyze', auth, adminOnly, async (req, res) => {
  try {
    let created = 0, skipped = 0;

    // Check elevator faults
    const faultedElevs = await ElevatorDevice.find({ status: { $in: ['out_of_service', 'maintenance'] } });
    for (const elev of faultedElevs) {
      const exists = await RiskReport.findOne({ locationCode: elev.locationCode, category: 'elevator_fault', status: 'active' });
      if (!exists) {
        await RiskReport.create({
          locationCode: elev.locationCode,
          floor: elev.floors?.[0] || 1,
          riskLevel: 'high',
          category: 'elevator_fault',
          description: `${elev.name} is currently ${elev.status.replace('_', ' ')}. Routes using this elevator are blocked.`,
          recommendation: 'Dispatch maintenance team. Update signage. A* will reroute automatically.',
        });
        created++;
      } else { skipped++; }
    }

    // Check high crowd in last 24h
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const highCrowd = await CrowdReport.find({ crowdLevel: 'high', reportedAt: { $gte: yesterday } });
    const crowdLocs = [...new Set(highCrowd.map(r => r.location))];
    for (const loc of crowdLocs) {
      const exists = await RiskReport.findOne({ locationCode: loc, category: 'crowd', status: 'active' });
      if (!exists) {
        const r = highCrowd.find(h => h.location === loc);
        await RiskReport.create({
          locationCode: loc,
          floor: r.floor,
          riskLevel: 'moderate',
          category: 'crowd',
          description: `High crowd density reported at ${loc} in the last 24 hours.`,
          recommendation: 'Consider redirecting visitors via alternative corridor.',
        });
        created++;
      } else { skipped++; }
    }

    res.json({ created, skipped, message: `${created} new risks detected, ${skipped} already tracked.` });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
