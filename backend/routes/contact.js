const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const ContactMessage = require('../models/ContactMessage');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// POST /api/contact  — submit a message (public)
router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email required'),
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('message').trim().isLength({ min: 10 }).withMessage('Message must be at least 10 characters'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    try {
      const { name, email, subject, message } = req.body;
      const msg = await ContactMessage.create({ name, email, subject, message });
      res.status(201).json({ success: true, message: 'Message received. We will get back to you soon.', data: msg });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// GET /api/contact  — get all messages (admin only)
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const { status, sort = 'newest' } = req.query;
    const filter = status ? { status } : {};
    const sortOrder = sort === 'oldest' ? { submittedAt: 1 } : { submittedAt: -1 };
    const messages = await ContactMessage.find(filter).sort(sortOrder);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/contact/:id  — single message (admin only)
router.get('/:id', auth, adminOnly, async (req, res) => {
  try {
    const msg = await ContactMessage.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    res.json(msg);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/contact/:id/status  — mark read/replied (admin only)
router.put('/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['new', 'read', 'replied'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const msg = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    res.json(msg);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/contact/:id  — delete message (admin only)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await ContactMessage.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Message deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
