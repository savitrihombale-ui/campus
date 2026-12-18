const mongoose = require('mongoose');

const pathwaySchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    distance: { type: Number, required: true }, // meters
    accessible: { type: Boolean, default: true }, // wheelchair accessible
    blocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: Date, default: null },
    type: {
      type: String,
      enum: ['corridor', 'elevator', 'stairs', 'ramp', 'outdoor'],
      default: 'corridor',
    },
    bidirectional: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pathway', pathwaySchema);
