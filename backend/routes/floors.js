const express = require('express');
const router = express.Router();
const Floor = require('../models/Floor');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/floors
router.get('/', async (req, res) => {
  try {
    res.json(await Floor.find().sort('floorNumber'));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/floors/:id
router.get('/:id', async (req, res) => {
  try {
    const floor = await Floor.findById(req.params.id);
    if (!floor) return res.status(404).json({ message: 'Floor not found' });
    res.json(floor);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/floors (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    res.status(201).json(await Floor.create(req.body));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/floors/:id (admin)
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    res.json(await Floor.findByIdAndUpdate(req.params.id, req.body, { new: true }));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/floors/:id (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await Floor.findByIdAndDelete(req.params.id);
    res.json({ message: 'Floor deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
