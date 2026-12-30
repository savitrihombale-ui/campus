const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const multer = require('multer');
const router = express.Router();
const CrowdReport = require('../models/CrowdReport');
const Location = require('../models/Location');
const Pathway = require('../models/Pathway');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { astar, buildGraph } = require('../utils/astar');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

const UPLOAD_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'uploads', 'crowd')
  : path.join(__dirname, '..', 'uploads', 'crowd');
try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch (err) {
  console.warn('Upload directory creation deferred:', err.message);
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_MAP = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || '.jpg';
    cb(null, `crowd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB max
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, or WEBP images are allowed'));
    }
    cb(null, true);
  },
});

function handleOptionalPhotoUpload(req, res, next) {
  const ct = req.headers['content-type'] || '';
  if (ct.includes('multipart/form-data')) {
    upload.single('photo')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || 'Invalid photo upload (max 2MB JPG/PNG/WEBP)' });
      }
      next();
    });
  } else {
    next();
  }
}

function verifyImageMagicBytes(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

function normalizeLevel(lvl) {
  if (lvl === 'medium') return 'moderate';
  if (lvl === 'critical') return 'high';
  return lvl;
}

// GET /api/crowd — list all crowd reports (Admin only)
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const { floor, level, role, status, location, search, limit = 100 } = req.query;
    const filter = {};
    if (floor && floor !== 'all') filter.floor = Number(floor);
    if (level && level !== 'all') filter.crowdLevel = level;
    if (role && role !== 'all') filter.reporterRole = role;
    if (status && status !== 'all') filter.status = status;
    if (location && location !== 'all') filter.location = location;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { reportId: rx },
        { reporterName: rx },
        { staffId: rx },
        { location: rx },
        { locationName: rx },
        { description: rx },
      ];
    }
    const reports = await CrowdReport.find(filter)
      .sort({ createdAt: -1, reportedAt: -1 })
      .limit(Number(limit));
    res.json(reports);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/crowd/my-reports — reporter views own submitted reports & admin responses
router.get('/my-reports', auth, async (req, res) => {
  try {
    const reports = await CrowdReport.find({ reporterUser: req.user.id })
      .sort({ createdAt: -1, reportedAt: -1 })
      .limit(50);
    res.json(reports);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/crowd — submit a crowd report (authorized staff, security, or admin ONLY)
router.post('/', auth, handleOptionalPhotoUpload, async (req, res) => {
  const removeUploadedFile = () => {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch { }
    }
  };

  try {
    const reporter = await User.findById(req.user.id).select('name role staffId');
    if (!reporter) {
      removeUploadedFile();
      return res.status(401).json({ message: 'Authenticated user not found' });
    }

    if (!['staff', 'security', 'admin'].includes(reporter.role)) {
      removeUploadedFile();
      return res.status(403).json({
        message: 'Only authorized hospital Staff or Security accounts can submit crowd & incident reports.',
      });
    }

    const { location, floor, crowdLevel, personCount, description, source } = req.body;
    const validLevels = ['low', 'moderate', 'medium', 'high', 'critical'];

    if (!location || !crowdLevel || !validLevels.includes(crowdLevel)) {
      removeUploadedFile();
      return res.status(400).json({ message: 'Valid hospital location and crowd level are required' });
    }

    const countNum = Number(personCount);
    if (personCount === undefined || personCount === '' || Number.isNaN(countNum) || countNum < 0) {
      removeUploadedFile();
      return res.status(400).json({ message: 'Approximate number of people must be 0 or greater' });
    }

    const cleanDesc = String(description || '').trim();
    if (!cleanDesc && reporter.role !== 'admin') {
      removeUploadedFile();
      return res.status(400).json({ message: 'Description explaining the crowd problem is required' });
    }

    // Verify uploaded file magic bytes
    let photoUrl = '';
    if (req.file) {
      if (!verifyImageMagicBytes(req.file.path)) {
        removeUploadedFile();
        return res.status(400).json({ message: 'Uploaded file failed image verification. Please upload a valid JPG, PNG, or WEBP image.' });
      }
      photoUrl = `/uploads/crowd/${req.file.filename}`;
    }

    // Prevent accidental duplicate submissions within 15 seconds
    const fifteenSecAgo = new Date(Date.now() - 15 * 1000);
    const duplicate = await CrowdReport.findOne({
      reporterUser: reporter._id,
      location,
      crowdLevel,
      description: cleanDesc,
      createdAt: { $gte: fifteenSecAgo },
    });
    if (duplicate) {
      removeUploadedFile();
      return res.status(409).json({
        message: 'Duplicate report detected. Your previous report was already recorded.',
      });
    }

    const loc = await Location.findOne({ code: location });
    const resolvedFloor = floor ? Number(floor) : (loc?.floor || 1);
    const resolvedLocName = loc?.name || location;

    const report = await CrowdReport.create({
      reporterUser: reporter._id,
      reporterName: reporter.name,
      staffId: reporter.staffId || (reporter.role === 'admin' ? 'ADM-001' : ''),
      reporterRole: reporter.role,
      location,
      locationName: resolvedLocName,
      floor: resolvedFloor,
      crowdLevel,
      personCount: countNum,
      description: cleanDesc,
      photoUrl,
      status: 'pending',
      statusHistory: [{
        status: 'pending',
        response: 'Report submitted',
        updatedBy: `${reporter.name} (${reporter.role})`,
        updatedAt: new Date(),
      }],
      source: source || 'manual',
      reportedBy: `${reporter.name} (${reporter.role})`,
    });

    // Notify Admin of the new report
    await Notification.create({
      recipientRole: 'admin',
      recipientUser: null,
      type: 'crowd_report_new',
      title: `New ${crowdLevel.toUpperCase()} Crowd Report (${report.reportId})`,
      message: `${reporter.name} [${reporter.role.toUpperCase()}${reporter.staffId ? ` · ${reporter.staffId}` : ''}] reported ${countNum} people at ${resolvedLocName} (Floor ${resolvedFloor}).`,
      link: '/admin/crowd',
      relatedReport: report._id,
      read: false,
    });

    res.status(201).json(report);
  } catch (err) {
    removeUploadedFile();
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/crowd/:id/status — Admin updates report status and/or sends response
router.put('/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const { status, adminResponse } = req.body;
    const validStatuses = ['pending', 'under_review', 'resolved'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status. Use pending, under_review, or resolved.' });
    }

    const report = await CrowdReport.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Crowd report not found' });

    const nextStatus = status || report.status;
    const cleanResponse = adminResponse !== undefined ? String(adminResponse).trim() : report.adminResponse;
    const adminName = req.user.name || 'Hospital Admin';

    report.status = nextStatus;
    report.adminResponse = cleanResponse;
    report.respondedBy = adminName;
    report.respondedAt = new Date();
    report.statusHistory.push({
      status: nextStatus,
      response: cleanResponse || `Status changed to ${nextStatus.replace('_', ' ')}`,
      updatedBy: adminName,
      updatedAt: new Date(),
    });

    await report.save();

    // Notify original reporter if authenticated user reference exists
    if (report.reporterUser) {
      const prettyStatus = nextStatus === 'under_review' ? 'Under Review' : nextStatus === 'resolved' ? 'Resolved' : 'Pending';
      await Notification.create({
        recipientRole: report.reporterRole || 'staff',
        recipientUser: report.reporterUser,
        type: 'crowd_report_update',
        title: `Report ${report.reportId || ''} is now ${prettyStatus}`,
        message: cleanResponse
          ? `Admin response: "${cleanResponse}"`
          : `Your report for ${report.locationName || report.location} was updated to ${prettyStatus}.`,
        link: '/crowd-reporting',
        relatedReport: report._id,
        read: false,
      });
    }

    res.json(report);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/crowd/avoid-route — suggest alternative A* route avoiding high/critical crowd locations
router.post('/avoid-route', auth, adminOnly, async (req, res) => {
  try {
    const { fromCode, toCode, wheelchair } = req.body;
    if (!fromCode || !toCode) {
      return res.status(400).json({ message: 'fromCode and toCode are required' });
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [locations, pathways, recentHigh] = await Promise.all([
      Location.find({}),
      Pathway.find({}).populate('from to'),
      CrowdReport.find({
        crowdLevel: { $in: ['high', 'critical'] },
        status: { $ne: 'resolved' },
        reportedAt: { $gte: since },
      }).lean(),
    ]);

    const crowdedCodes = new Set(
      recentHigh.map(r => r.location).filter(c => c !== fromCode && c !== toCode)
    );

    const isWheelchair = wheelchair === true || wheelchair === 'true';

    const normalGraph = buildGraph(locations, pathways);
    const normalResult = astar(normalGraph, fromCode, toCode, isWheelchair);

    const filteredPathways = pathways.map(pw => {
      const fCode = pw.from?.code || pw.from;
      const tCode = pw.to?.code || pw.to;
      const touchesCrowded = crowdedCodes.has(fCode) || crowdedCodes.has(tCode);
      if (touchesCrowded && !pw.blocked) {
        return {
          ...pw.toObject(),
          from: pw.from,
          to: pw.to,
          blocked: true,
        };
      }
      return pw;
    });

    const avoidGraph = buildGraph(locations, filteredPathways);
    const avoidResult = astar(avoidGraph, fromCode, toCode, isWheelchair);

    const normalDetails = normalResult.path.map(c => locations.find(l => l.code === c) || { code: c, name: c });
    const avoidDetails = avoidResult.path.map(c => locations.find(l => l.code === c) || { code: c, name: c });

    res.json({
      crowdedLocations: [...crowdedCodes],
      normalRoute: { ...normalResult, pathDetails: normalDetails },
      alternativeRoute: { ...avoidResult, pathDetails: avoidDetails },
      rerouted: avoidResult.found && JSON.stringify(normalResult.path) !== JSON.stringify(avoidResult.path),
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/crowd/fix-stuck-statuses — Admin one-shot: resolve reports whose
// adminResponse contains solved/resolved/etc. but status is still pending.
router.post('/fix-stuck-statuses', auth, adminOnly, async (req, res) => {
  try {
    const resolvedKeywords = /solved|resolved|fixed|completed|done|cleared|addressed|handled|problem solved/i;
    const stuckReports = await CrowdReport.find({
      status: { $in: ['pending', 'under_review'] },
      adminResponse: { $exists: true, $ne: '' },
    });

    let fixed = 0;
    for (const report of stuckReports) {
      if (resolvedKeywords.test(report.adminResponse || '')) {
        const adminName = report.respondedBy || 'Admin (migration)';
        report.status = 'resolved';
        report.respondedAt = report.respondedAt || new Date();
        report.statusHistory.push({
          status: 'resolved',
          response: `Auto-corrected: Admin response "${report.adminResponse}" indicated resolution. Status synchronized.`,
          updatedBy: adminName,
          updatedAt: new Date(),
        });
        await report.save();

        // Notify reporter if reference exists
        if (report.reporterUser) {
          await Notification.create({
            recipientRole: report.reporterRole || 'staff',
            recipientUser: report.reporterUser,
            type: 'crowd_report_update',
            title: `Report ${report.reportId || ''} is now Resolved`,
            message: `Your earlier report for ${report.locationName || report.location} has been marked as Resolved. Admin response: "${report.adminResponse}"`,
            link: '/crowd-reporting',
            relatedReport: report._id,
            read: false,
          });
        }
        fixed++;
      }
    }

    res.json({
      success: true,
      checked: stuckReports.length,
      fixed,
      message: `${fixed} stuck report(s) corrected to Resolved status.`,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/crowd/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await CrowdReport.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/crowd/prediction — aggregate crowd levels by location+floor
router.get('/prediction', auth, adminOnly, async (req, res) => {
  try {
    const all = await CrowdReport.find({});
    if (all.length < 3) {
      return res.json({ insufficient: true, message: 'Submit at least 3 crowd reports to generate predictions.', predictions: [] });
    }

    const grouped = {};
    for (const r of all) {
      const key = r.location;
      if (!grouped[key]) grouped[key] = { location: r.location, floor: r.floor, reports: [] };
      grouped[key].reports.push(r);
    }

    const predictions = Object.values(grouped).map(g => {
      const counts = { low: 0, moderate: 0, high: 0 };
      const hourCounts = Array(24).fill(0);
      for (const r of g.reports) {
        const lvl = normalizeLevel(r.crowdLevel);
        if (counts[lvl] !== undefined) counts[lvl]++;
        const h = new Date(r.reportedAt || r.createdAt).getHours();
        hourCounts[h]++;
      }
      const total = g.reports.length;
      const predicted = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
      const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
      const confidence = Math.round((Math.max(...Object.values(counts)) / total) * 100);
      return {
        location: g.location,
        floor: g.floor,
        predicted,
        reportsUsed: total,
        peakHour: `${peakHour}:00 – ${peakHour + 1}:00`,
        confidence,
        distribution: counts,
      };
    }).sort((a, b) => b.reportsUsed - a.reportsUsed);

    res.json({ insufficient: false, predictions });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
