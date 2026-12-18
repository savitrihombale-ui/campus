const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientRole: { type: String, enum: ['admin', 'staff', 'security', 'user'], required: true },
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: ['crowd_report_new', 'crowd_report_update'], required: true },
    title: { type: String, required: true },
    message: { type: String, default: '' },
    link: { type: String, default: '/' },
    relatedReport: { type: mongoose.Schema.Types.ObjectId, ref: 'CrowdReport', default: null },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientUser: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipientRole: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
