const express = require('express');
const router = express.Router();
const Pathway = require('../models/Pathway');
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

// POST /api/pathways/:id/block
router.post('/:id/block', auth, adminOnly, async (req, res) => {
  try {
    const pw = await Pathway.findByIdAndUpdate(req.params.id, { blocked: true }, { new: true });
    res.json(pw);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/pathways/:id/unblock
router.post('/:id/unblock', auth, adminOnly, async (req, res) => {
  try {
    const pw = await Pathway.findByIdAndUpdate(req.params.id, { blocked: false }, { new: true });
    res.json(pw);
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
