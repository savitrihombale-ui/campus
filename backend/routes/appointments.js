const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { body, validationResult } = require('express-validator');

// GET /api/appointments (user's own)
router.get('/', auth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { patient: req.user.id };
    const appts = await Appointment.find(filter).populate('doctor patient', 'name specialization department floor roomNumber email');
    res.json(appts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/appointments
router.post(
  '/',
  auth,
  [
    body('doctor').notEmpty().withMessage('Doctor is required'),
    body('date').notEmpty().withMessage('Date is required'),
    body('time').notEmpty().withMessage('Time is required'),
    body('reason').trim().notEmpty().withMessage('Reason is required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const appt = await Appointment.create({ ...req.body, patient: req.user.id });
      await appt.populate('doctor', 'name specialization department floor roomNumber');
      res.status(201).json(appt);
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  }
);

// PUT /api/appointments/:id/cancel
router.put('/:id/cancel', auth, async (req, res) => {
  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return res.status(404).json({ message: 'Appointment not found' });
    if (appt.patient.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    appt.status = 'cancelled';
    await appt.save();
    res.json(appt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/appointments/:id/status (admin)
router.put('/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const appt = await Appointment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
