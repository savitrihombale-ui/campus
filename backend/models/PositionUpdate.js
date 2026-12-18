const mongoose = require('mongoose');

const positionUpdateSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true }, // anonymous token — never name/face
    locationCode: { type: String, required: true },
    floor: { type: Number, required: true },
    fromCode: { type: String, default: '' },
    toCode: { type: String, default: '' },
    wheelchair: { type: Boolean, default: false },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    method: { type: String, enum: ['qr', 'ble', 'wifi', 'demo'], default: 'qr' },
    timestamp: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 10 * 60 * 1000) }, // 10-min TTL
  },
  { timestamps: true }
);

// Auto-expire index
positionUpdateSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PositionUpdate', positionUpdateSchema);
