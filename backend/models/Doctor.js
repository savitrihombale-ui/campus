const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true },
    department: { type: String, required: true },
    floor: { type: Number, required: true },
    roomNumber: { type: String, required: true },
    photo: { type: String, default: '' },
    available: { type: Boolean, default: true },
    rating: { type: Number, default: 4.5, min: 1, max: 5 },
    experience: { type: Number, default: 5 }, // years
    bio: { type: String, default: '' },
    availableSlots: [
      {
        day: String,
        startTime: String,
        endTime: String,
      },
    ],
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);
