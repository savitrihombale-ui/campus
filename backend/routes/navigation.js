const express = require('express');
const router = express.Router();
const Location = require('../models/Location');
const Pathway = require('../models/Pathway');
const NavigationHistory = require('../models/NavigationHistory');
const { astar, buildGraph } = require('../utils/astar');
const auth = require('../middleware/auth');

// POST /api/navigation/astar
router.post('/astar', async (req, res) => {
  try {
    const { fromCode, toCode, wheelchair } = req.body;
    if (!fromCode || !toCode) return res.status(400).json({ message: 'fromCode and toCode required' });

    const locations = await Location.find({});
    const pathways = await Pathway.find({}).populate('from to');
    const graph = buildGraph(locations, pathways);
    const isWheelchair = wheelchair === true || wheelchair === 'true';

    const result = astar(graph, fromCode, toCode, isWheelchair);

    // Build path with full location details
    const pathDetails = result.path.map(code => {
      return locations.find(l => l.code === code) || { code, name: code };
    });

    res.json({ ...result, pathDetails });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/navigation/history
router.post('/history', async (req, res) => {
  try {
    const historyData = { ...req.body };
    if (req.headers.authorization) {
      try {
        const jwt = require('jsonwebtoken');
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_2024');
        historyData.user = decoded.id;
      } catch (e) { /* anonymous navigation */ }
    }
    const history = await NavigationHistory.create(historyData);
    res.status(201).json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/navigation/history (user's own)
router.get('/history', auth, async (req, res) => {
  try {
    const history = await NavigationHistory.find({ user: req.user.id }).sort('-createdAt').limit(20);
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/navigation/multi - multi-destination
router.post('/multi', async (req, res) => {
  try {
    const { destinations, wheelchair } = req.body; // destinations: [code1, code2, ...]
    if (!destinations || destinations.length < 2) {
      return res.status(400).json({ message: 'At least 2 destinations required' });
    }
    const locations = await Location.find({});
    const pathways = await Pathway.find({}).populate('from to');
    const graph = buildGraph(locations, pathways);
    const isWheelchair = wheelchair === true;

    const segments = [];
    let totalDistance = 0;
    let totalTime = 0;
    let allFound = true;

    for (let i = 0; i < destinations.length - 1; i++) {
      const result = astar(graph, destinations[i], destinations[i + 1], isWheelchair);
      if (!result.found) { allFound = false; }
      const pathDetails = result.path.map(code => locations.find(l => l.code === code) || { code, name: code });
      segments.push({ from: destinations[i], to: destinations[i + 1], ...result, pathDetails });
      totalDistance += result.totalDistance;
      totalTime += result.estimatedTime;
    }

    res.json({ segments, totalDistance: parseFloat(totalDistance.toFixed(1)), totalTime: parseFloat(totalTime.toFixed(1)), allFound });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
