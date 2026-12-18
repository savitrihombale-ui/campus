const mongoose = require('mongoose');

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['pending', 'under_review', 'resolved'], required: true },
    response: { type: String, default: '' },
    updatedBy: { type: String, default: 'Admin' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const crowdReportSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      unique: true,
      sparse: true,
      default: () => {
        const d = new Date();
        const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
        const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
        return `CR-${ymd}-${rand}`;
      },
    },
    reporterUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reporterName: { type: String, default: '' },
    staffId: { type: String, default: '' },
    reporterRole: { type: String, enum: ['staff', 'security', 'admin', 'user'], default: 'staff' },
    location: { type: String, required: true },   // location code e.g. "F1-CORRIDOR-1"
    locationName: { type: String, default: '' },
    floor: { type: Number, required: true },
    crowdLevel: { type: String, enum: ['low', 'moderate', 'medium', 'high', 'critical'], required: true },
    personCount: { type: Number, default: 0 },
    description: { type: String, default: '', trim: true },
    photoUrl: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'under_review', 'resolved'], default: 'pending' },
    adminResponse: { type: String, default: '' },
    respondedBy: { type: String, default: '' },
    respondedAt: { type: Date, default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
    reportedAt: { type: Date, default: Date.now },
    source: { type: String, enum: ['manual', 'camera', 'sensor', 'demo'], default: 'manual' },
    reportedBy: { type: String, default: 'staff' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CrowdReport', crowdReportSchema);
