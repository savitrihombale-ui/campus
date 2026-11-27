const mongoose = require('mongoose');

const floorSchema = new mongoose.Schema(
  {
    floorNumber: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    departments: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Floor', floorSchema);
