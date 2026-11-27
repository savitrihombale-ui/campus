const mongoose = require('mongoose');

const qrCodeSchema = new mongoose.Schema(
  {
    location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
    code: { type: String, required: true, unique: true }, // unique string encoded in QR
    imageUrl: { type: String, default: '' }, // base64 or URL
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QRCode', qrCodeSchema);
