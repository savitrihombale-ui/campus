const express = require('express');
const router = express.Router();
const ElevatorDevice = require('../models/ElevatorDevice');
const Pathway = require('../models/Pathway');
const Location = require('../models/Location');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');

// GET /api/elevators/public — public read (for A* routing)
router.get('/public', async (req, res) => {
  try {
    const elevs = await ElevatorDevice.find({}, 'locationCode status name');
    res.json(elevs);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// GET /api/elevators — admin list
router.get('/', auth, adminOnly, async (req, res) => {
  try {
    const elevs = await ElevatorDevice.find({}).sort({ name: 1 });
    res.json(elevs);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/elevators — add (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  try {
    const { name, locationCode, floors, notes } = req.body;
    if (!name || !locationCode) {
      return res.status(400).json({ message: 'name and locationCode are required' });
    }
    const elev = await ElevatorDevice.create({ name, locationCode, floors: floors || [], notes: notes || '', isDemo: true });
    res.status(201).json(elev);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PUT /api/elevators/:id — update status (admin), syncs pathways
router.put('/:id', auth, adminOnly, async (req, res) => {
  try {
    const { status, notes } = req.body;
    const elev = await ElevatorDevice.findById(req.params.id);
    if (!elev) return res.status(404).json({ message: 'Elevator not found' });

    const prevStatus = elev.status;
    elev.status = status || elev.status;
    if (notes !== undefined) elev.notes = notes;
    elev.lastSensorUpdate = Date.now();
    await elev.save();

    // Sync pathways: block when out_of_service or maintenance, unblock when working
    const loc = await Location.findOne({ code: elev.locationCode });
    if (loc) {
      const shouldBlock = ['out_of_service', 'maintenance'].includes(elev.status);
      await Pathway.updateMany(
        { $or: [{ from: loc._id }, { to: loc._id }], type: 'elevator' },
        { blocked: shouldBlock }
      );
    }

    res.json({ ...elev.toObject(), pathwaysUpdated: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// DELETE /api/elevators/:id
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await ElevatorDevice.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
