const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');

// GET /api/notifications/my — get notifications for current logged-in user (or admin role)
router.get('/my', auth, async (req, res) => {
  try {
    const query = req.user.role === 'admin'
      ? { $or: [{ recipientUser: req.user.id }, { recipientRole: 'admin' }] }
      : { recipientUser: req.user.id };

    const [items, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(20).lean(),
      Notification.countDocuments({ ...query, read: false }),
    ]);

    res.json({ unreadCount, items });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/notifications/read-all — mark all notifications for current user as read
router.put('/read-all', auth, async (req, res) => {
  try {
    const query = req.user.role === 'admin'
      ? { $or: [{ recipientUser: req.user.id }, { recipientRole: 'admin' }], read: false }
      : { recipientUser: req.user.id, read: false };
    await Notification.updateMany(query, { read: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/notifications/:id/read — mark single notification as read
router.put('/:id/read', auth, async (req, res) => {
  try {
    const notif = await Notification.findById(req.params.id);
    if (!notif) return res.status(404).json({ message: 'Notification not found' });

    const isOwner = notif.recipientUser && String(notif.recipientUser) === String(req.user.id);
    const isAdminNotif = req.user.role === 'admin' && notif.recipientRole === 'admin';
    if (!isOwner && !isAdminNotif) {
      return res.status(403).json({ message: 'Not authorized to update this notification' });
    }

    notif.read = true;
    await notif.save();
    res.json(notif);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
