const mongoose = require('mongoose');

const elevatorDeviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true }, // e.g. "Elevator A"
    locationCode: { type: String, required: true }, // e.g. "F1-ELEVATOR-A"
    floors: [Number], // floors it serves
    status: { type: String, enum: ['working', 'busy', 'out_of_service', 'maintenance'], default: 'working' },
    lastSensorUpdate: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    isDemo: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ElevatorDevice', elevatorDeviceSchema);
