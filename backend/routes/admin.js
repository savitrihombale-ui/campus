const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const NavigationHistory = require('../models/NavigationHistory');
const Location = require('../models/Location');
const Pathway = require('../models/Pathway');

// GET /api/admin/stats
router.get('/stats', auth, adminOnly, async (req, res) => {
  try {
    const [users, doctors, appointments, navigations, locations, pathways] = await Promise.all([
      User.countDocuments(),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
      NavigationHistory.countDocuments(),
      Location.countDocuments(),
      Pathway.countDocuments(),
    ]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayNavs = await NavigationHistory.countDocuments({ createdAt: { $gte: today } });
    const pendingAppts = await Appointment.countDocuments({ status: 'pending' });
    const blockedPathways = await Pathway.countDocuments({ blocked: true });
    res.json({ users, doctors, appointments, navigations, locations, pathways, todayNavs, pendingAppts, blockedPathways });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/activity
router.get('/activity', auth, adminOnly, async (req, res) => {
  try {
    const history = await NavigationHistory.find().sort('-createdAt').limit(50).populate('user', 'name email');
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/users
router.get('/users', auth, adminOnly, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/admin/users/:id/role
router.put('/users/:id/role', auth, adminOnly, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
