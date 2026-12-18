const express = require('express');
const router = express.Router();
const Pathway = require('../models/Pathway');
const PositionUpdate = require('../models/PositionUpdate');
const NavigationHistory = require('../models/NavigationHistory');
const RiskReport = require('../models/RiskReport');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/pathways
router.get('/', async (req, res) => {
  try {
    const pathways = await Pathway.find().populate('from to');
    res.json(pathways);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/pathways/alerts — active closure notices for visitors & admin
router.get('/alerts', async (req, res) => {
  try {
    const blocked = await Pathway.find({ blocked: true }).populate('from to').sort('-blockedAt');
    res.json(blocked.map(pw => ({
      _id: pw._id,
      fromCode: pw.from?.code || '',
      fromName: pw.from?.name || '',
      toCode: pw.to?.code || '',
      toName: pw.to?.name || '',
      floor: pw.from?.floor || 1,
      type: pw.type,
      reason: pw.blockedReason || 'Temporary maintenance / safety closure',
      blockedAt: pw.blockedAt || pw.updatedAt,
    })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/pathways/:id/block
router.post('/:id/block', auth, adminOnly, async (req, res) => {
  try {
    const reason = (req.body?.reason || '').trim() || 'Blocked by Admin for maintenance / safety';
    const pw = await Pathway.findByIdAndUpdate(
      req.params.id,
      { blocked: true, blockedReason: reason, blockedAt: new Date() },
      { new: true }
    ).populate('from to');

    if (!pw) return res.status(404).json({ message: 'Pathway not found' });

    const fromCode = pw.from?.code;
    const toCode = pw.to?.code;
    const fromName = pw.from?.name || fromCode;
    const toName = pw.to?.name || toCode;

    // Detect active visitor sessions and recent routes that traverse this pathway
    const now = new Date();
    const recentSince = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const [activeVisitors, recentRoutes] = await Promise.all([
      PositionUpdate.find({ expiresAt: { $gt: now } }).lean(),
      NavigationHistory.find({ createdAt: { $gte: recentSince } }).sort('-createdAt').limit(30).lean(),
    ]);

    const touchesEdge = (routeArr) => {
      if (!Array.isArray(routeArr) || !fromCode || !toCode) return false;
      for (let i = 0; i < routeArr.length - 1; i++) {
        if (
          (routeArr[i] === fromCode && routeArr[i + 1] === toCode) ||
          (routeArr[i] === toCode && routeArr[i + 1] === fromCode)
        ) {
          return true;
        }
      }
      return false;
    };

    const affectedVisitors = activeVisitors.filter(v =>
      v.locationCode === fromCode || v.locationCode === toCode || v.floor === pw.from?.floor
    );
    const affectedRoutes = recentRoutes.filter(r => touchesEdge(r.route));

    // Record / update active RiskReport notification for visitors & emergency centre
    if (fromCode) {
      const existingAlert = await RiskReport.findOne({
        locationCode: fromCode,
        category: 'corridor_blocked',
        status: 'active',
      });
      if (!existingAlert) {
        await RiskReport.create({
          locationCode: fromCode,
          floor: pw.from?.floor || 1,
          riskLevel: 'moderate',
          category: 'corridor_blocked',
          description: `Pathway closed: ${fromName} ↔ ${toName}. Reason: ${reason}`,
          recommendation: 'Visitors automatically rerouted via alternative A* pathway.',
          status: 'active',
        });
      }
    }

    res.json({
      pathway: pw,
      notification: {
        message: `Pathway ${fromName} ↔ ${toName} blocked. ${affectedVisitors.length} active visitor(s) in zone and ${affectedRoutes.length} recent route(s) affected.`,
        affectedVisitorsCount: affectedVisitors.length,
        affectedRoutesCount: affectedRoutes.length,
        affectedVisitors: affectedVisitors.map(v => ({ visitorId: v.visitorId, locationCode: v.locationCode, floor: v.floor, toCode: v.toCode })),
        affectedRoutes: affectedRoutes.slice(0, 5).map(r => ({ fromName: r.fromName || r.fromCode, toName: r.toName || r.toCode, fromCode: r.fromCode, toCode: r.toCode })),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/pathways/:id/unblock
router.post('/:id/unblock', auth, adminOnly, async (req, res) => {
  try {
    const pw = await Pathway.findByIdAndUpdate(
      req.params.id,
      { blocked: false, blockedReason: '', blockedAt: null },
      { new: true }
    ).populate('from to');

    if (!pw) return res.status(404).json({ message: 'Pathway not found' });

    if (pw.from?.code) {
      await RiskReport.updateMany(
        { locationCode: pw.from.code, category: 'corridor_blocked', status: 'active' },
        { status: 'resolved', resolvedAt: new Date() }
      );
    }

    res.json({ pathway: pw, message: 'Pathway reopened and closure notice cleared.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/pathways (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const pw = await Pathway.create(req.body);
    res.status(201).json(pw);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/pathways/:id (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const pw = await Pathway.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(pw);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/pathways/:id (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await Pathway.findByIdAndDelete(req.params.id);
    res.json({ message: 'Pathway deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
