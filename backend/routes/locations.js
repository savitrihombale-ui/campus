const express = require('express');
const router = express.Router();
const Location = require('../models/Location');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/locations
router.get('/', async (req, res) => {
  try {
    const { floor } = req.query;
    const filter = floor ? { floor: Number(floor) } : {};
    const locations = await Location.find(filter);
    res.json(locations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/locations/:id
router.get('/:id', async (req, res) => {
  try {
    const loc = await Location.findById(req.params.id);
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    res.json(loc);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/locations (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const loc = await Location.create(req.body);
    res.status(201).json(loc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/locations/:id (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const loc = await Location.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(loc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/locations/:id (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await Location.findByIdAndDelete(req.params.id);
    res.json({ message: 'Location deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
