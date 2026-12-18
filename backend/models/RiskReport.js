const mongoose = require('mongoose');

const riskReportSchema = new mongoose.Schema(
  {
    locationCode: { type: String, required: true },
    floor: { type: Number, required: true },
    riskLevel: { type: String, enum: ['low', 'moderate', 'high'], required: true },
    category: {
      type: String,
      enum: ['crowd', 'corridor_blocked', 'elevator_fault', 'emergency_history', 'hazard'],
      required: true,
    },
    description: { type: String, required: true },
    recommendation: { type: String, default: '' },
    reportedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'resolved'], default: 'active' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RiskReport', riskReportSchema);
