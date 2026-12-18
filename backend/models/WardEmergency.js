/**
 * WardEmergency model
 * Stores every ward emergency case end-to-end:
 * collection → doctor assignment → A* route → escalation → case closure.
 * All identifiable patient data is role-restricted on the API layer.
 */
const mongoose = require('mongoose');

const escalationStepSchema = new mongoose.Schema(
  {
    doctorId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    doctorName:  { type: String, default: '' },
    alertSentAt: { type: Date,   default: null },
    ackAt:       { type: Date,   default: null },
    skippedAt:   { type: Date,   default: null },
    reason:      { type: String, default: '' }, // 'timeout' | 'declined' | 'assigned'
  },
  { _id: false }
);

const instructionSchema = new mongoose.Schema(
  {
    text:        { type: String, required: true },
    issuedBy:    { type: String, default: 'Doctor' },
    issuedAt:    { type: Date,   default: Date.now },
    relayed:     { type: Boolean, default: false },
    relayedAt:   { type: Date,   default: null },
  },
  { _id: false }
);

const wardEmergencySchema = new mongoose.Schema(
  {
    caseId: {
      type: String,
      unique: true,
      default: () => {
        const d = new Date();
        const prefix = `WE-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
        return `${prefix}-${Math.random().toString(36).substring(2,6).toUpperCase()}`;
      },
    },

    // ── Caller info ──
    callerName:   { type: String, default: 'Anonymous' },
    callerPhone:  { type: String, default: '' },        // stored server-side only
    callerLang:   { type: String, enum: ['en','kn','hi','auto'], default: 'en' },
    isDemo:       { type: Boolean, default: false },

    // ── Patient info ──
    wardName:     { type: String, default: '' },
    bedNumber:    { type: String, default: '' },
    floor:        { type: Number, default: 1 },
    patientToken: { type: String, default: '' },
    locationCode: { type: String, default: '' },        // matched to Location.code

    // ── Clinical report ──
    symptoms:          { type: String, default: '' },
    isAwake:           { type: String, enum: ['yes','no','unknown'], default: 'unknown' },
    isBreathingNormal: { type: String, enum: ['yes','no','unknown'], default: 'unknown' },
    knownConditions:   { type: String, default: '' },
    criticalFlags:     [String],  // e.g. ['not-breathing','unconscious','chest-pain']

    // ── Urgency ──
    urgency: {
      type: String,
      enum: ['CRITICAL','URGENT','MODERATE'],
      default: 'URGENT',
    },

    // ── Assignment & escalation ──
    assignedDoctorId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', default: null },
    assignedDoctorName: { type: String, default: '' },
    assignedDoctorSpec: { type: String, default: '' },
    nurseNotified:      { type: Boolean, default: false },
    nurseNotifiedAt:    { type: Date,    default: null },
    escalationHistory:  { type: [escalationStepSchema], default: [] },
    escalationLevel:    { type: Number, default: 0 },

    // ── A* route ──
    doctorFromCode:     { type: String, default: '' },
    routeNodes:         [String],
    routeDistance:      { type: Number, default: 0 },
    etaMinutes:         { type: Number, default: 0 },
    routeInstructions:  [String],

    // ── Doctor instructions (relayed only after doctor approval) ──
    doctorInstructions: { type: [instructionSchema], default: [] },

    // ── Status lifecycle ──
    caseStatus: {
      type: String,
      enum: [
        'New Emergency',
        'Alert Sent',
        'Doctor Acknowledged',
        'Doctor En Route',
        'Doctor Arrived',
        'Case Closed',
        'Escalated',
        'Demo',
      ],
      default: 'New Emergency',
    },
    alertSentAt:        { type: Date, default: null },
    doctorAckAt:        { type: Date, default: null },
    doctorEnRouteAt:    { type: Date, default: null },
    doctorArrivedAt:    { type: Date, default: null },
    caseClosedAt:       { type: Date, default: null },
    closedBy:           { type: String, default: '' },

    // ── Audit log ──
    auditLog: [
      {
        action:    { type: String },
        by:        { type: String },
        at:        { type: Date, default: Date.now },
        note:      { type: String, default: '' },
      }
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('WardEmergency', wardEmergencySchema);
