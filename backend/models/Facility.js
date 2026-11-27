const mongoose = require('mongoose');

const facilitySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: {
      type: String,
      enum: ['pharmacy', 'washroom', 'laboratory', 'icu', 'cafeteria', 'atm', 'elevator', 'bloodbank', 'emergency', 'first-aid'],
      required: true,
    },
    floor: { type: Number, required: true },
    locationCode: { type: String, required: true }, // links to Location.code
    description: { type: String, default: '' },
    operatingHours: { type: String, default: '24/7' },
    contact: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Facility', facilitySchema);
