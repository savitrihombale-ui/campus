const mongoose = require('mongoose');

const cameraDeviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    locationCode: { type: String, required: true },
    floor: { type: Number, required: true },
    streamUrl: { type: String, default: '' }, // admin-configured, never exposed publicly
    status: { type: String, enum: ['online', 'offline', 'error', 'unconfigured'], default: 'unconfigured' },
    lastDetectedCount: { type: Number, default: 0 },
    crowdLevel: { type: String, enum: ['low', 'moderate', 'high', 'unknown'], default: 'unknown' },
    threshold: { type: Number, default: 10 }, // alert if count exceeds this
    lastUpdated: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CameraDevice', cameraDeviceSchema);
