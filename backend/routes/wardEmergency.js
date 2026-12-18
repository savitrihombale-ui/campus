/**
 * Ward Emergency Assistant — backend routes
 * Reuses existing: Doctor model, Location model, Pathway model, A* algorithm, Notification model
 *
 * ⚠️  DEMO MODE: No real telephony/SMS is integrated.
 *     In production, replace DEMO_NOTIFY_* functions with verified provider calls.
 */
const express    = require('express');
const router     = express.Router();
const WardEmergency = require('../models/WardEmergency');
const Doctor     = require('../models/Doctor');
const Location   = require('../models/Location');
const Pathway    = require('../models/Pathway');
const Notification = require('../models/Notification');
const { astar, buildGraph } = require('../utils/astar');
const auth       = require('../middleware/auth');
const adminOnly  = require('../middleware/adminOnly');

/* ── optional auth — works for anonymous callers too (public emergency) ── */
const optAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const jwt = require('jsonwebtoken');
      req.user = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_2024');
    } catch { /* anonymous */ }
  }
  next();
};

/* ── Critical symptom detection ── */
const CRITICAL_PATTERNS = [
  { key: 'not-breathing',  patterns: /not breathing|stop.{0,10}breath|no breath|not breathe/i },
  { key: 'unconscious',    patterns: /unconscious|not respond|unresponsive|fainted|collapse/i },
  { key: 'severe-bleeding',patterns: /severe bleed|heavy bleed|bleeding heavily|blood loss/i },
  { key: 'chest-pain',     patterns: /chest pain|heart attack|cardiac|chest pressure|chest tightness/i },
  { key: 'seizure',        patterns: /seizure|fit|convuls/i },
  { key: 'choking',        patterns: /chok|can.t breathe|airway/i },
];

function detectCriticalFlags(symptoms) {
  const flags = [];
  for (const { key, patterns } of CRITICAL_PATTERNS) {
    if (patterns.test(symptoms)) flags.push(key);
  }
  return flags;
}

function computeUrgency(flags, isBreathing, isAwake) {
  if (flags.length > 0 || isBreathing === 'no' || isAwake === 'no') return 'CRITICAL';
  if (flags.length === 0 && isBreathing === 'yes') return 'MODERATE';
  return 'URGENT';
}

/* ── Specialty matching ── */
function matchSpecialty(symptoms, urgency) {
  const s = (symptoms || '').toLowerCase();
  if (/heart|cardiac|chest|coronary/.test(s)) return 'Cardiology';
  if (/brain|stroke|seizure|neuro|head/.test(s)) return 'Neurology';
  if (/child|infant|pediatric|baby/.test(s)) return 'Pediatrics';
  if (/surgery|wound|surgical|post.op/.test(s)) return 'Surgery';
  if (/orthop|bone|fracture|joint/.test(s)) return 'Orthopedics';
  return 'General Medicine';
}

/* ── Notify (DEMO — replace with real provider) ── */
async function demoNotifyDoctor(doctor, emergencyCase) {
  // In production: call verified SMS/paging provider here
  // For now: create an in-app notification
  try {
    await Notification.create({
      recipientRole: 'admin', // triggers admin dashboard alert
      type: 'ward_emergency',
      title: `[${emergencyCase.urgency}] Ward Emergency — ${emergencyCase.caseId}`,
      message: `Patient: ${emergencyCase.patientToken || 'Unknown'} · Ward: ${emergencyCase.wardName} Bed ${emergencyCase.bedNumber} Floor ${emergencyCase.floor} · Doctor assigned: ${doctor.name} · Symptoms: ${emergencyCase.symptoms.substring(0, 80)}`,
      link: '/admin/ward-emergency',
      read: false,
    });
  } catch { /* non-fatal */ }
}

/* ── POST /api/ward-emergency/start ── create emergency case ── */
router.post('/start', optAuth, async (req, res) => {
  try {
    const {
      callerName, callerPhone, callerLang,
      wardName, bedNumber, floor, patientToken, locationCode,
      symptoms, isAwake, isBreathingNormal, knownConditions,
      doctorFromCode, isDemo,
    } = req.body;

    if (!wardName || !bedNumber || !symptoms) {
      return res.status(400).json({ message: 'wardName, bedNumber and symptoms are required' });
    }

    const criticalFlags = detectCriticalFlags(symptoms);
    const urgency       = computeUrgency(criticalFlags, isBreathingNormal, isAwake);
    const specialty     = matchSpecialty(symptoms, urgency);

    // ── Find best available doctor ──
    let assignedDoctor = null;
    const candidates = await Doctor.find({ available: true }).lean();
    // Prefer matching specialty
    assignedDoctor = candidates.find(d => d.specialization?.toLowerCase().includes(specialty.toLowerCase()))
                  || candidates.find(d => d.department === specialty)
                  || candidates[0]
                  || null;

    // ── A* route: doctor location → patient ward ──
    let routeNodes = [], routeDistance = 0, etaMinutes = 0, routeInstructions = [];
    const resolvedFrom = doctorFromCode || assignedDoctor?.locationId?.code || 'F1-ENTRANCE';
    // Map wardName/bed → closest location code
    let resolvedTo = locationCode || '';
    if (!resolvedTo) {
      const floorNum = Number(floor) || 1;
      const wardLoc  = await Location.findOne({
        floor: floorNum,
        $or: [
          { name: new RegExp(wardName, 'i') },
          { type: { $in: ['room','waiting','nurse-station'] } },
        ],
      });
      resolvedTo = wardLoc?.code || `F${floorNum}-CORRIDOR-1`;
    }
    try {
      const locations = await Location.find({});
      const pathways  = await Pathway.find({}).populate('from to');
      const graph     = buildGraph(locations, pathways);
      const result    = astar(graph, resolvedFrom, resolvedTo, false);
      if (result.found) {
        routeNodes        = result.path;
        routeDistance     = result.totalDistance;
        etaMinutes        = result.estimatedTime;
        routeInstructions = result.instructions;
      }
    } catch { /* non-fatal — route can be recalculated later */ }

    // ── Create case ──
    const emergency = await WardEmergency.create({
      callerName:  callerName || 'Anonymous',
      callerPhone: callerPhone || '',
      callerLang:  callerLang  || 'en',
      isDemo:      !!isDemo,
      wardName, bedNumber,
      floor:    Number(floor) || 1,
      patientToken: patientToken || '',
      locationCode: resolvedTo,
      symptoms,
      isAwake:           isAwake || 'unknown',
      isBreathingNormal: isBreathingNormal || 'unknown',
      knownConditions:   knownConditions || '',
      criticalFlags,
      urgency,
      assignedDoctorId:   assignedDoctor?._id   || null,
      assignedDoctorName: assignedDoctor?.name  || 'Duty Medical Officer',
      assignedDoctorSpec: assignedDoctor?.specialization || specialty,
      nurseNotified:  false,
      escalationHistory: assignedDoctor ? [{
        doctorId:   assignedDoctor._id,
        doctorName: assignedDoctor.name,
        alertSentAt: new Date(),
      }] : [],
      doctorFromCode: resolvedFrom,
      routeNodes, routeDistance, etaMinutes, routeInstructions,
      caseStatus: assignedDoctor ? 'Alert Sent' : 'New Emergency',
      alertSentAt: assignedDoctor ? new Date() : null,
      auditLog: [{
        action: 'case_created',
        by: callerName || req.user?.name || 'Anonymous',
        note: `Urgency: ${urgency}. Flags: ${criticalFlags.join(', ') || 'none'}`,
      }],
    });

    // ── Notify doctor (demo) ──
    if (assignedDoctor) await demoNotifyDoctor(assignedDoctor, emergency);

    res.status(201).json(emergency);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ── PUT /api/ward-emergency/:id/status ── update case status (staff/admin) ── */
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { caseStatus, note } = req.body;
    const em = await WardEmergency.findById(req.params.id);
    if (!em) return res.status(404).json({ message: 'Emergency case not found' });

    em.caseStatus = caseStatus;

    // Timestamp milestones
    const now = new Date();
    if (caseStatus === 'Doctor Acknowledged') em.doctorAckAt      = now;
    if (caseStatus === 'Doctor En Route')     em.doctorEnRouteAt  = now;
    if (caseStatus === 'Doctor Arrived')      em.doctorArrivedAt  = now;
    if (caseStatus === 'Case Closed') {
      em.caseClosedAt = now;
      em.closedBy = req.user?.name || 'Admin';
    }

    em.auditLog.push({ action: `status_changed_to_${caseStatus}`, by: req.user?.name || 'Staff', note: note || '' });
    await em.save();
    res.json(em);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── PUT /api/ward-emergency/:id/doctor-ack ── doctor acknowledges ── */
router.put('/:id/doctor-ack', auth, async (req, res) => {
  try {
    const { fromCode } = req.body;
    const em = await WardEmergency.findById(req.params.id);
    if (!em) return res.status(404).json({ message: 'Case not found' });

    em.caseStatus    = 'Doctor Acknowledged';
    em.doctorAckAt   = new Date();
    em.escalationLevel = 0; // reset escalation on ack

    // Recalculate route if doctor provides current location
    if (fromCode) {
      try {
        const locations = await Location.find({});
        const pathways  = await Pathway.find({}).populate('from to');
        const graph     = buildGraph(locations, pathways);
        const result    = astar(graph, fromCode, em.locationCode || 'F1-CORRIDOR-1', false);
        if (result.found) {
          em.doctorFromCode    = fromCode;
          em.routeNodes        = result.path;
          em.routeDistance     = result.totalDistance;
          em.etaMinutes        = result.estimatedTime;
          em.routeInstructions = result.instructions;
        }
      } catch { /* non-fatal */ }
    }

    em.auditLog.push({ action: 'doctor_acknowledged', by: req.user?.name || 'Doctor' });
    await em.save();
    res.json(em);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── POST /api/ward-emergency/:id/escalate ── manual or auto escalation ── */
router.post('/:id/escalate', auth, async (req, res) => {
  try {
    const em = await WardEmergency.findById(req.params.id);
    if (!em) return res.status(404).json({ message: 'Case not found' });

    // Skip current doctor, pick next available
    const usedIds = em.escalationHistory.map(e => String(e.doctorId));
    const next = await Doctor.findOne({
      available: true,
      _id: { $nin: usedIds },
    }).lean();

    if (!next) {
      em.caseStatus = 'Escalated';
      em.auditLog.push({ action: 'escalation_failed', by: 'System', note: 'No available doctors remaining' });
      await em.save();
      return res.json({ ...em.toObject(), escalationFailed: true });
    }

    em.assignedDoctorId   = next._id;
    em.assignedDoctorName = next.name;
    em.assignedDoctorSpec = next.specialization;
    em.escalationLevel    += 1;
    em.caseStatus = 'Alert Sent';
    em.alertSentAt = new Date();
    em.escalationHistory.push({ doctorId: next._id, doctorName: next.name, alertSentAt: new Date() });
    em.auditLog.push({ action: `escalated_to_${next.name}`, by: 'System' });

    await em.save();
    await demoNotifyDoctor(next, em);
    res.json(em);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── POST /api/ward-emergency/:id/instruction ── relay doctor instruction ── */
router.post('/:id/instruction', auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Instruction text is required' });

    const em = await WardEmergency.findById(req.params.id);
    if (!em) return res.status(404).json({ message: 'Case not found' });

    em.doctorInstructions.push({
      text: text.trim(),
      issuedBy: req.user?.name || 'Doctor',
      issuedAt: new Date(),
      relayed: false,
    });
    em.auditLog.push({ action: 'instruction_added', by: req.user?.name || 'Doctor', note: text.substring(0, 60) });
    await em.save();
    res.json(em);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── POST /api/ward-emergency/:id/route ── recalculate A* route ── */
router.post('/:id/route', auth, async (req, res) => {
  try {
    const { fromCode, wheelchair } = req.body;
    const em = await WardEmergency.findById(req.params.id);
    if (!em) return res.status(404).json({ message: 'Case not found' });

    if (!fromCode) return res.status(400).json({ message: 'fromCode is required' });

    const locations = await Location.find({});
    const pathways  = await Pathway.find({}).populate('from to');
    const graph     = buildGraph(locations, pathways);
    const result    = astar(graph, fromCode, em.locationCode || 'F1-CORRIDOR-1', !!wheelchair);

    if (!result.found) {
      return res.status(422).json({ message: 'No valid route found. Some corridors may be blocked.' });
    }

    em.doctorFromCode    = fromCode;
    em.routeNodes        = result.path;
    em.routeDistance     = result.totalDistance;
    em.etaMinutes        = result.estimatedTime;
    em.routeInstructions = result.instructions;
    em.auditLog.push({ action: 'route_recalculated', by: req.user?.name || 'System', note: `From: ${fromCode}` });
    await em.save();

    const pathDetails = result.path.map(code => locations.find(l => l.code === code) || { code, name: code });
    res.json({ ...em.toObject(), pathDetails });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── GET /api/ward-emergency ── list cases (admin/staff only) ── */
router.get('/', auth, async (req, res) => {
  try {
    const { status, urgency, limit = 50 } = req.query;
    const filter = {};
    if (status)  filter.caseStatus = status;
    if (urgency) filter.urgency    = urgency;
    // Strip callerPhone from non-admin responses
    const cases = await WardEmergency.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();
    const isAdmin = req.user?.role === 'admin';
    const sanitized = cases.map(c => ({
      ...c,
      callerPhone: isAdmin ? c.callerPhone : '***',
    }));
    res.json(sanitized);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

/* ── GET /api/ward-emergency/:id ── single case ── */
router.get('/:id', auth, async (req, res) => {
  try {
    const em = await WardEmergency.findById(req.params.id).lean();
    if (!em) return res.status(404).json({ message: 'Case not found' });
    const isAdmin = req.user?.role === 'admin';
    res.json({ ...em, callerPhone: isAdmin ? em.callerPhone : '***' });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
