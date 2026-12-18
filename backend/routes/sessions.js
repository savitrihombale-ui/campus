const express = require('express');
const router = express.Router();
const ActiveSession = require('../models/ActiveSession');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// POST /api/sessions/start  — called when a user begins navigation
router.post('/start', async (req, res) => {
  try {
    const { fromCode, fromName, toCode, toName, currentFloor, wheelchair } = req.body;

    // Try to get user identity from token (optional — works for anonymous too)
    let userId = null, userName = 'Anonymous', userRole = 'guest';
    if (req.headers.authorization) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(
          req.headers.authorization.split(' ')[1],
          process.env.JWT_SECRET || 'hospital_secret_2024'
        );
        userId = decoded.id;
        userName = decoded.name || 'User';
        userRole = decoded.role || 'user';
      } catch { /* anonymous */ }
    }

    // Create or refresh session for this user
    const filter = userId
      ? { user: userId, status: 'active' }
      : { userName: 'Anonymous', status: 'active', fromCode };

    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 min window

    const session = await ActiveSession.findOneAndUpdate(
      filter,
      {
        user: userId,
        userName,
        userRole,
        fromCode,
        fromName: fromName || fromCode,
        toCode,
        toName: toName || toCode,
        currentFloor: currentFloor || 1,
        wheelchair: !!wheelchair,
        status: 'active',
        lastActivityAt: new Date(),
        expiresAt,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/sessions/update — update floor or destination during navigation
router.put('/update', async (req, res) => {
  try {
    const { sessionId, currentFloor, toCode, toName } = req.body;
    const update = {
      lastActivityAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    };
    if (currentFloor != null) update.currentFloor = currentFloor;
    if (toCode) { update.toCode = toCode; update.toName = toName || toCode; }

    if (sessionId) {
      const s = await ActiveSession.findByIdAndUpdate(sessionId, update, { new: true });
      return res.json(s);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/sessions/end — mark session completed
router.post('/end', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (sessionId) {
      await ActiveSession.findByIdAndUpdate(sessionId, {
        status: 'completed',
        completedAt: new Date(),
        expiresAt: new Date(), // expire immediately
      });
    } else if (req.headers.authorization) {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(
          req.headers.authorization.split(' ')[1],
          process.env.JWT_SECRET || 'hospital_secret_2024'
        );
        await ActiveSession.updateMany(
          { user: decoded.id, status: 'active' },
          { status: 'completed', completedAt: new Date(), expiresAt: new Date() }
        );
      } catch { /* ignore */ }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/sessions/active  — admin: list all active sessions
router.get('/active', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    // Also clean up abandoned sessions (last activity > 30 min ago)
    await ActiveSession.updateMany(
      { status: 'active', lastActivityAt: { $lt: new Date(now - 30 * 60 * 1000) } },
      { status: 'abandoned', expiresAt: new Date() }
    );

    const sessions = await ActiveSession.find({ status: 'active' })
      .populate('user', 'name email role')
      .sort('-startedAt')
      .lean();

    // Enrich with populated user data
    const enriched = sessions.map(s => ({
      _id: s._id,
      userName: s.user?.name || s.userName || 'Anonymous',
      userEmail: s.user?.email || '—',
      userRole: s.user?.role || s.userRole || 'guest',
      fromName: s.fromName || s.fromCode,
      toName: s.toName || s.toCode,
      currentFloor: s.currentFloor,
      wheelchair: s.wheelchair,
      status: s.status,
      startedAt: s.startedAt,
      lastActivityAt: s.lastActivityAt,
    }));

    res.json({ count: enriched.length, sessions: enriched });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/sessions/count  — quick active count (public-ish for dashboard widget)
router.get('/count', auth, adminOnly, async (req, res) => {
  try {
    const count = await ActiveSession.countDocuments({ status: 'active' });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
