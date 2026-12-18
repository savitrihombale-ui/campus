const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Facility = require('../models/Facility');
const Appointment = require('../models/Appointment');
const NavigationHistory = require('../models/NavigationHistory');
const Location = require('../models/Location');
const Pathway = require('../models/Pathway');
const PositionUpdate = require('../models/PositionUpdate');
const ElevatorDevice = require('../models/ElevatorDevice');
const CrowdReport = require('../models/CrowdReport');
const RiskReport = require('../models/RiskReport');
const ContactMessage = require('../models/ContactMessage');
const Notification = require('../models/Notification');

// GET /api/admin/stats
router.get('/stats', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      users,
      visitors,
      doctors,
      appointments,
      navigations,
      locations,
      pathways,
      todayNavs,
      weeklyNavs,
      monthlyNavs,
      pendingAppts,
      blockedPathways,
      activeVisitors,
      unavailableElevators,
      highCrowdCount,
      activeRisks,
      unreadMessages,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'user' }),
      Doctor.countDocuments(),
      Appointment.countDocuments(),
      NavigationHistory.countDocuments(),
      Location.countDocuments(),
      Pathway.countDocuments(),
      NavigationHistory.countDocuments({ createdAt: { $gte: today } }),
      NavigationHistory.countDocuments({ createdAt: { $gte: weekAgo } }),
      NavigationHistory.countDocuments({ createdAt: { $gte: monthStart } }),
      Appointment.countDocuments({ status: 'pending' }),
      Pathway.countDocuments({ blocked: true }),
      PositionUpdate.countDocuments({ expiresAt: { $gt: now } }),
      ElevatorDevice.countDocuments({ status: { $in: ['out_of_service', 'maintenance'] } }),
      CrowdReport.countDocuments({ crowdLevel: 'high', reportedAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } }),
      RiskReport.countDocuments({ status: 'active' }),
      ContactMessage.countDocuments({ status: 'new' }),
    ]);

    res.json({
      users,
      visitors,
      doctors,
      appointments,
      navigations,
      locations,
      pathways,
      todayNavs,
      weeklyNavs,
      monthlyNavs,
      pendingAppts,
      blockedPathways,
      activeVisitors,
      unavailableElevators,
      highCrowdCount,
      activeRisks,
      unreadMessages,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/analytics — real MongoDB aggregations for Overview Dashboard
router.get('/analytics', auth, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      allNavs,
      locations,
      departments,
      doctors,
      facilities,
      totalUsers,
      visitorUsers,
      activePositions,
      blockedPathways,
      totalPathways,
      unreadMessages,
    ] = await Promise.all([
      NavigationHistory.find({}).sort('-createdAt').lean(),
      Location.find({}).lean(),
      Department.find({}).lean(),
      Doctor.find({}).lean(),
      Facility.find({}).lean(),
      User.countDocuments(),
      User.countDocuments({ role: 'user' }),
      PositionUpdate.countDocuments({ expiresAt: { $gt: now } }),
      Pathway.countDocuments({ blocked: true }),
      Pathway.countDocuments(),
      ContactMessage.countDocuments({ status: 'new' }),
    ]);

    const locMap = new Map(locations.map(l => [l.code, l]));

    // Daily series (last 7 days)
    const dailySeries = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const next = new Date(d.getTime() + 24 * 60 * 60 * 1000);
      const count = allNavs.filter(n => {
        const t = new Date(n.createdAt);
        return t >= d && t < next;
      }).length;
      dailySeries.push({
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        shortLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
        count,
      });
    }

    // Weekly series (last 6 weeks)
    const weeklySeries = [];
    for (let w = 5; w >= 0; w--) {
      const end = new Date(today.getTime() + 24 * 60 * 60 * 1000 - w * 7 * 24 * 60 * 60 * 1000);
      const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
      const count = allNavs.filter(n => {
        const t = new Date(n.createdAt);
        return t >= start && t < end;
      }).length;
      weeklySeries.push({
        label: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        shortLabel: w === 0 ? 'This Wk' : `W-${w}`,
        count,
      });
    }

    // Monthly series (last 6 months)
    const monthlySeries = [];
    for (let m = 5; m >= 0; m--) {
      const mStart = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - m + 1, 1);
      const count = allNavs.filter(n => {
        const t = new Date(n.createdAt);
        return t >= mStart && t < mEnd;
      }).length;
      monthlySeries.push({
        label: mStart.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        shortLabel: mStart.toLocaleDateString('en-US', { month: 'short' }),
        count,
      });
    }

    // Most searched destinations across all NavigationHistory
    const destCounts = {};
    const deptCounts = {};
    const floorCounts = { 1: 0, 2: 0, 3: 0 };
    let wheelchairNavs = 0;

    // Build doctor/department lookup by locationId or room code
    const docByLocId = new Map();
    doctors.forEach(d => {
      if (d.locationId) docByLocId.set(String(d.locationId), d.department);
    });

    for (const nav of allNavs) {
      if (nav.wheelchair) wheelchairNavs++;
      const destCode = nav.toCode || '';
      const destName = nav.toName || destCode || 'Unknown';
      if (destCode || destName) {
        const key = destCode || destName;
        if (!destCounts[key]) {
          const loc = locMap.get(destCode);
          destCounts[key] = {
            code: destCode,
            name: loc?.name || destName,
            type: loc?.type || 'location',
            floor: loc?.floor || (nav.floors?.[nav.floors.length - 1]) || 1,
            count: 0,
          };
        }
        destCounts[key].count++;
      }

      // Map destination to department
      const loc = locMap.get(destCode);
      let deptName = null;
      if (loc) {
        if (docByLocId.has(String(loc._id))) {
          deptName = docByLocId.get(String(loc._id));
        } else if (loc.type === 'emergency' || loc.type === 'first-aid' || loc.type === 'bloodbank') {
          deptName = 'Emergency';
        } else if (loc.type === 'icu' || loc.type === 'operation-theater') {
          deptName = 'Surgery & ICU';
        } else if (loc.type === 'radiology' || loc.type === 'laboratory') {
          deptName = 'Diagnostics & Lab';
        } else if (loc.type === 'pharmacy') {
          deptName = 'Pharmacy';
        } else if (loc.type === 'mri' || loc.type === 'ctscan') {
          deptName = 'Neurology';
        } else if (loc.type === 'xray' || loc.type === 'physiotherapy') {
          deptName = 'Orthopedics';
        } else {
          const matchedDept = departments.find(d =>
            destName.toLowerCase().includes(d.name.toLowerCase())
          );
          deptName = matchedDept ? matchedDept.name : (loc.type ? loc.type.replace(/-/g, ' ') : 'General Services');
        }
      } else if (destName) {
        const matchedDept = departments.find(d =>
          destName.toLowerCase().includes(d.name.toLowerCase())
        );
        deptName = matchedDept ? matchedDept.name : destName;
      }

      if (deptName) {
        const normalized = deptName.charAt(0).toUpperCase() + deptName.slice(1);
        deptCounts[normalized] = (deptCounts[normalized] || 0) + 1;
      }

      // Floor activity
      const visitedFloors = new Set();
      if (Array.isArray(nav.floors) && nav.floors.length > 0) {
        nav.floors.forEach(f => visitedFloors.add(f));
      } else if (Array.isArray(nav.route) && nav.route.length > 0) {
        nav.route.forEach(code => {
          const l = locMap.get(code);
          if (l?.floor) visitedFloors.add(l.floor);
        });
      } else {
        const fromL = locMap.get(nav.fromCode);
        const toL = locMap.get(nav.toCode);
        if (fromL?.floor) visitedFloors.add(fromL.floor);
        if (toL?.floor) visitedFloors.add(toL.floor);
      }
      visitedFloors.forEach(f => {
        if (floorCounts[f] !== undefined) floorCounts[f]++;
      });
    }

    const topSearchedLocations = Object.values(destCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const topDepartments = Object.entries(deptCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const locationTypeBreakdown = Object.entries(
      locations.reduce((acc, l) => {
        if (l.type !== 'corridor') acc[l.type] = (acc[l.type] || 0) + 1;
        return acc;
      }, {})
    )
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Distinct visitors from NavigationHistory + active PositionUpdates
    const uniqueLoggedUsers = new Set(allNavs.filter(n => n.user).map(n => String(n.user)));
    const anonymousNavCount = allNavs.filter(n => !n.user).length;

    const todayNavs = allNavs.filter(n => new Date(n.createdAt) >= today).length;
    const weeklyNavs = allNavs.filter(n => new Date(n.createdAt) >= weekAgo).length;
    const monthlyNavs = allNavs.filter(n => new Date(n.createdAt) >= monthStart).length;

    res.json({
      summary: {
        totalUsers,
        visitorAccounts: visitorUsers,
        activeSessions: activePositions,
        uniqueNavigatingUsers: uniqueLoggedUsers.size,
        anonymousNavRequests: anonymousNavCount,
        totalNavigations: allNavs.length,
        todayNavs,
        weeklyNavs,
        monthlyNavs,
        wheelchairNavs,
        standardNavs: allNavs.length - wheelchairNavs,
        blockedPathways,
        totalPathways,
        doctors: doctors.length,
        departments: departments.length,
        locations: locations.length,
        facilities: facilities.length,
        unreadMessages,
      },
      dailySeries,
      weeklySeries,
      monthlySeries,
      topDepartments,
      topSearchedLocations,
      floorActivity: [1, 2, 3].map(f => ({ floor: f, count: floorCounts[f] || 0 })),
      locationTypeBreakdown,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/notifications — real-time operational alerts + unread crowd report notifications
router.get('/notifications', auth, adminOnly, async (req, res) => {
  try {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [blockedPws, faultedElevs, highCrowds, activeRisks, newMsgs, adminNotifs] = await Promise.all([
      Pathway.find({ blocked: true }).populate('from to').lean(),
      ElevatorDevice.find({ status: { $in: ['out_of_service', 'maintenance', 'busy'] } }).lean(),
      CrowdReport.find({ crowdLevel: { $in: ['high', 'critical'] }, reportedAt: { $gte: yesterday } }).sort('-reportedAt').limit(5).lean(),
      RiskReport.find({ status: 'active' }).sort('-reportedAt').limit(5).lean(),
      ContactMessage.countDocuments({ status: 'new' }),
      Notification.find({ recipientRole: 'admin', read: false }).sort('-createdAt').limit(10).lean(),
    ]);

    const items = [];
    adminNotifs.forEach(n => {
      items.push({
        id: `notif-${n._id}`,
        notificationId: n._id,
        unread: !n.read,
        severity: 'high',
        title: n.title,
        detail: n.message,
        link: n.link || '/admin/crowd',
        time: n.createdAt,
      });
    });
    blockedPws.forEach(pw => {
      items.push({
        id: `pw-${pw._id}`,
        severity: 'high',
        title: `Blocked Pathway: ${pw.from?.name || 'Node'} ↔ ${pw.to?.name || 'Node'}`,
        detail: pw.blockedReason || 'Pathway marked blocked — A* rerouting active',
        link: '/admin/route-control',
        time: pw.blockedAt || pw.updatedAt,
      });
    });
    faultedElevs.forEach(el => {
      items.push({
        id: `el-${el._id}`,
        severity: el.status === 'busy' ? 'moderate' : 'high',
        title: `${el.name} is ${el.status.replace(/_/g, ' ')}`,
        detail: `Floors ${el.floors?.join(', ') || '1–3'}`,
        link: '/admin/elevators',
        time: el.lastSensorUpdate || el.updatedAt,
      });
    });
    highCrowds.forEach(cr => {
      items.push({
        id: `cr-${cr._id}`,
        severity: 'moderate',
        title: `High Crowd at ${cr.location} (Floor ${cr.floor})`,
        detail: cr.personCount ? `${cr.personCount} people reported` : 'High congestion reported',
        link: '/admin/crowd',
        time: cr.reportedAt,
      });
    });
    activeRisks.forEach(rk => {
      items.push({
        id: `rk-${rk._id}`,
        severity: rk.riskLevel === 'high' ? 'high' : 'moderate',
        title: `Safety Alert (${rk.locationCode})`,
        detail: rk.description,
        link: '/admin/emergency',
        time: rk.reportedAt,
      });
    });
    if (newMsgs > 0) {
      items.push({
        id: 'msgs-new',
        severity: 'info',
        title: `${newMsgs} Unread Visitor Message${newMsgs > 1 ? 's' : ''}`,
        detail: 'View in Overview Dashboard → Directory & Inbox',
        link: '/admin/overview',
        time: new Date(),
      });
    }

    res.json({ count: items.length, items: items.slice(0, 12) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/activity
router.get('/activity', auth, adminOnly, async (req, res) => {
  try {
    const history = await NavigationHistory.find().sort('-createdAt').limit(50).populate('user', 'name email');
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/users
router.get('/users', auth, adminOnly, async (req, res) => {
  try {
    const users = await User.find().select('-password');
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/admin/users/:id/role
router.put('/users/:id/role', auth, adminOnly, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
