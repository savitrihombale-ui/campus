const express = require('express');
const router = express.Router();
const Facility = require('../models/Facility');
const Location = require('../models/Location');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { astar, buildGraph } = require('../utils/astar');
const Pathway = require('../models/Pathway');

// GET /api/facilities
router.get('/', async (req, res) => {
  try {
    const { type } = req.query;
    const filter = type ? { type } : {};
    const facilities = await Facility.find(filter);
    res.json(facilities);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/facilities/nearest?fromCode=&type=
router.get('/nearest', async (req, res) => {
  try {
    const { fromCode, type, wheelchair } = req.query;
    if (!fromCode || !type) return res.status(400).json({ message: 'fromCode and type required' });

    const facilities = await Facility.find({ type });
    const locations = await Location.find({});
    const pathways = await Pathway.find({}).populate('from to');
    const graph = buildGraph(locations, pathways);

    const isWheelchair = wheelchair === 'true';
    const results = [];
    for (const fac of facilities) {
      const result = astar(graph, fromCode, fac.locationCode, isWheelchair);
      if (result.found) {
        results.push({ facility: fac, distance: result.totalDistance, estimatedTime: result.estimatedTime, path: result.path });
      }
    }
    results.sort((a, b) => a.distance - b.distance);
    res.json(results);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/facilities (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const fac = await Facility.create(req.body);
    res.status(201).json(fac);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/facilities/:id (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const fac = await Facility.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(fac);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/facilities/:id (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await Facility.findByIdAndDelete(req.params.id);
    res.json({ message: 'Facility deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
