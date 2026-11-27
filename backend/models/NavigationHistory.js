const mongoose = require('mongoose');

const navigationHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    fromName: { type: String, default: '' },
    toName: { type: String, default: '' },
    fromCode: { type: String, default: '' },
    toCode: { type: String, default: '' },
    route: [String], // location codes
    distance: { type: Number, default: 0 }, // meters
    duration: { type: Number, default: 0 }, // minutes
    wheelchair: { type: Boolean, default: false },
    floors: [Number],
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NavigationHistory', navigationHistorySchema);
