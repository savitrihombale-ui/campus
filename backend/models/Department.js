const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    floor: { type: Number, required: true },
    description: { type: String, default: '' },
    headDoctor: { type: String, default: '' },
    facilities: [String],
    color: { type: String, default: '#1565c0' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);
