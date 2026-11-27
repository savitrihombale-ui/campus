const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // e.g. "F1-RECEPTION"
    name: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'entrance', 'reception', 'corridor', 'room', 'elevator', 'stairs',
        'emergency', 'pharmacy', 'laboratory', 'radiology', 'icu',
        'washroom', 'cafeteria', 'atm', 'bloodbank', 'operation-theater',
        'nurse-station', 'waiting', 'office', 'xray', 'ctscan', 'mri',
        'physiotherapy', 'registration', 'first-aid', 'exit', 'ramp',
      ],
      required: true,
    },
    floor: { type: Number, required: true, min: 1, max: 3 },
    x: { type: Number, required: true }, // SVG coordinates
    y: { type: Number, required: true },
    description: { type: String, default: '' },
    accessible: { type: Boolean, default: true }, // wheelchair accessible
    qrCode: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Location', locationSchema);
