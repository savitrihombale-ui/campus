const mongoose = require('mongoose');

const activeSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    userName: { type: String, default: 'Anonymous' },
    userRole: { type: String, default: 'guest' },
    fromCode: { type: String, default: '' },
    fromName: { type: String, default: '' },
    toCode: { type: String, default: '' },
    toName: { type: String, default: '' },
    currentFloor: { type: Number, default: 1 },
    wheelchair: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'completed', 'abandoned'], default: 'active' },
    startedAt: { type: Date, default: Date.now },
    lastActivityAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    // sessions inactive for >30 min are auto-expired
    expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 60 * 1000) },
  },
  { timestamps: true }
);

// TTL index — MongoDB will automatically remove expired documents
activeSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('ActiveSession', activeSessionSchema);
