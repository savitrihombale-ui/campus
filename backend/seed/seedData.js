/**
 * Seed script for Hospital Campus Navigator
 * Run: node seed/seedData.js
 * This creates demonstration data only.
 */

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Department = require('../models/Department');
const Location = require('../models/Location');
const Floor = require('../models/Floor');
const Pathway = require('../models/Pathway');
const Facility = require('../models/Facility');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hospital_navigator';

async function seed() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  // Clear all collections
  await Promise.all([
    User.deleteMany({}),
    Doctor.deleteMany({}),
    Department.deleteMany({}),
    Location.deleteMany({}),
    Floor.deleteMany({}),
    Pathway.deleteMany({}),
    Facility.deleteMany({}),
  ]);
  console.log('Cleared existing data');

  // ---- FLOORS ----
  const floors = await Floor.insertMany([
    { floorNumber: 1, name: 'Ground Floor', description: 'Emergency, Reception, Pharmacy, Lab', departments: ['Emergency', 'Pharmacy', 'Laboratory', 'Reception'] },
    { floorNumber: 2, name: 'First Floor', description: 'General Wards, Cardiology, Neurology', departments: ['Cardiology', 'Neurology', 'General Medicine'] },
    { floorNumber: 3, name: 'Second Floor', description: 'Surgery, ICU, Operation Theaters', departments: ['Surgery', 'ICU', 'Orthopedics'] },
  ]);
  console.log('Floors seeded');

  // ---- DEPARTMENTS ----
  await Department.insertMany([
    { name: 'Emergency', floor: 1, description: 'Emergency and trauma care', headDoctor: 'Dr. Ramesh Kumar', facilities: ['Emergency Room', 'First Aid', 'Trauma Center'] },
    { name: 'Cardiology', floor: 2, description: 'Heart and cardiovascular care', headDoctor: 'Dr. Priya Sharma', facilities: ['ECG', 'Echo', 'Cath Lab'] },
    { name: 'Neurology', floor: 2, description: 'Brain and nervous system', headDoctor: 'Dr. Anil Verma', facilities: ['EEG', 'MRI', 'CT Scan'] },
    { name: 'Surgery', floor: 3, description: 'Surgical procedures', headDoctor: 'Dr. Sunita Rao', facilities: ['Operation Theater', 'Recovery Room'] },
    { name: 'Orthopedics', floor: 3, description: 'Bone and joint care', headDoctor: 'Dr. Mahesh Patil', facilities: ['X-Ray', 'Physiotherapy'] },
    { name: 'General Medicine', floor: 2, description: 'General health consultations', headDoctor: 'Dr. Kavitha Nair', facilities: ['Consultation Rooms', 'ECG'] },
  ]);
  console.log('Departments seeded');

  // ---- LOCATIONS (SVG coordinates, 3 floors) ----
  // Floor 1: x 50-750, y 50-500 (SVG 800x550)
  const f1Locations = [
    { code: 'F1-ENTRANCE', name: 'Main Entrance', type: 'entrance', floor: 1, x: 400, y: 500, description: 'Hospital main entrance', accessible: true },
    { code: 'F1-RECEPTION', name: 'Reception', type: 'reception', floor: 1, x: 400, y: 420, description: 'Patient reception desk', accessible: true },
    { code: 'F1-WAITING', name: 'Waiting Area', type: 'waiting', floor: 1, x: 300, y: 420, description: 'Patient waiting area', accessible: true },
    { code: 'F1-REGISTRATION', name: 'Registration', type: 'registration', floor: 1, x: 500, y: 420, description: 'Patient registration desk', accessible: true },
    { code: 'F1-EMERGENCY', name: 'Emergency Room', type: 'emergency', floor: 1, x: 100, y: 300, description: 'Emergency and trauma care', accessible: true },
    { code: 'F1-FIRSTAID', name: 'First Aid', type: 'first-aid', floor: 1, x: 150, y: 380, description: 'First aid station', accessible: true },
    { code: 'F1-PHARMACY', name: 'Pharmacy', type: 'pharmacy', floor: 1, x: 650, y: 300, description: 'Hospital pharmacy', accessible: true },
    { code: 'F1-LAB', name: 'Laboratory', type: 'laboratory', floor: 1, x: 600, y: 200, description: 'Diagnostic laboratory', accessible: true },
    { code: 'F1-RADIOLOGY', name: 'Radiology', type: 'radiology', floor: 1, x: 500, y: 150, description: 'X-Ray and imaging', accessible: true },
    { code: 'F1-BLOODBANK', name: 'Blood Bank', type: 'bloodbank', floor: 1, x: 150, y: 200, description: 'Blood storage and transfusion', accessible: true },
    { code: 'F1-WASHROOM-M', name: 'Washroom (Male)', type: 'washroom', floor: 1, x: 700, y: 420, description: 'Male washroom', accessible: true },
    { code: 'F1-WASHROOM-F', name: 'Washroom (Female)', type: 'washroom', floor: 1, x: 700, y: 350, description: 'Female washroom', accessible: true },
    { code: 'F1-CAFETERIA', name: 'Cafeteria', type: 'cafeteria', floor: 1, x: 250, y: 150, description: 'Hospital cafeteria', accessible: true },
    { code: 'F1-ATM', name: 'ATM', type: 'atm', floor: 1, x: 650, y: 450, description: 'ATM machine', accessible: true },
    { code: 'F1-ELEVATOR-A', name: 'Elevator A', type: 'elevator', floor: 1, x: 400, y: 200, description: 'Main elevator', accessible: true },
    { code: 'F1-ELEVATOR-B', name: 'Elevator B', type: 'elevator', floor: 1, x: 600, y: 350, description: 'Side elevator', accessible: true },
    { code: 'F1-STAIRS-A', name: 'Stairs A', type: 'stairs', floor: 1, x: 350, y: 200, description: 'Main staircase', accessible: false },
    { code: 'F1-STAIRS-B', name: 'Stairs B', type: 'stairs', floor: 1, x: 550, y: 350, description: 'Side staircase', accessible: false },
    { code: 'F1-RAMP', name: 'Wheelchair Ramp', type: 'ramp', floor: 1, x: 420, y: 490, description: 'Accessible ramp at entrance', accessible: true },
    { code: 'F1-CORRIDOR-1', name: 'Main Corridor', type: 'corridor', floor: 1, x: 400, y: 320, description: 'Main corridor', accessible: true },
    { code: 'F1-CORRIDOR-2', name: 'East Corridor', type: 'corridor', floor: 1, x: 600, y: 300, description: 'East wing corridor', accessible: true },
    { code: 'F1-CORRIDOR-3', name: 'West Corridor', type: 'corridor', floor: 1, x: 200, y: 300, description: 'West wing corridor', accessible: true },
    { code: 'F1-EXIT-1', name: 'Emergency Exit', type: 'exit', floor: 1, x: 50, y: 400, description: 'Emergency exit - west', accessible: true },
    { code: 'F1-EXIT-2', name: 'Side Exit', type: 'exit', floor: 1, x: 750, y: 400, description: 'Side exit - east', accessible: true },
    { code: 'F1-NURSING', name: 'Nursing Station', type: 'nurse-station', floor: 1, x: 400, y: 250, description: 'Ground floor nurse station', accessible: true },
  ];

  // Floor 2 locations
  const f2Locations = [
    { code: 'F2-ELEVATOR-A', name: 'Elevator A (F2)', type: 'elevator', floor: 2, x: 400, y: 200, description: 'Main elevator - Floor 2', accessible: true },
    { code: 'F2-ELEVATOR-B', name: 'Elevator B (F2)', type: 'elevator', floor: 2, x: 600, y: 350, description: 'Side elevator - Floor 2', accessible: true },
    { code: 'F2-STAIRS-A', name: 'Stairs A (F2)', type: 'stairs', floor: 2, x: 350, y: 200, accessible: false },
    { code: 'F2-STAIRS-B', name: 'Stairs B (F2)', type: 'stairs', floor: 2, x: 550, y: 350, accessible: false },
    { code: 'F2-CORRIDOR-1', name: 'F2 Main Corridor', type: 'corridor', floor: 2, x: 400, y: 320, accessible: true },
    { code: 'F2-CORRIDOR-2', name: 'F2 East Corridor', type: 'corridor', floor: 2, x: 600, y: 280, accessible: true },
    { code: 'F2-CORRIDOR-3', name: 'F2 West Corridor', type: 'corridor', floor: 2, x: 200, y: 280, accessible: true },
    { code: 'F2-NURSING', name: 'Nursing Station (F2)', type: 'nurse-station', floor: 2, x: 400, y: 260, accessible: true },
    { code: 'F2-WAITING', name: 'Waiting Area (F2)', type: 'waiting', floor: 2, x: 300, y: 420, accessible: true },
    { code: 'F2-WASHROOM-M', name: 'Washroom M (F2)', type: 'washroom', floor: 2, x: 700, y: 420, accessible: true },
    { code: 'F2-WASHROOM-F', name: 'Washroom F (F2)', type: 'washroom', floor: 2, x: 700, y: 360, accessible: true },
    { code: 'F2-DR-201', name: 'Dr. Room 201 - Cardiology', type: 'room', floor: 2, x: 150, y: 180, accessible: true },
    { code: 'F2-DR-202', name: 'Dr. Room 202 - Cardiology', type: 'room', floor: 2, x: 150, y: 260, accessible: true },
    { code: 'F2-DR-203', name: 'Dr. Room 203 - Neurology', type: 'room', floor: 2, x: 150, y: 340, accessible: true },
    { code: 'F2-DR-204', name: 'Dr. Room 204 - Neurology', type: 'room', floor: 2, x: 150, y: 420, accessible: true },
    { code: 'F2-DR-205', name: 'Dr. Room 205 - General Medicine', type: 'room', floor: 2, x: 650, y: 180, accessible: true },
    { code: 'F2-DR-206', name: 'Dr. Room 206 - General Medicine', type: 'room', floor: 2, x: 650, y: 260, accessible: true },
    { code: 'F2-ECG', name: 'ECG Room', type: 'room', floor: 2, x: 500, y: 150, accessible: true },
    { code: 'F2-MRI', name: 'MRI Room', type: 'mri', floor: 2, x: 350, y: 150, accessible: true },
    { code: 'F2-CTSCAN', name: 'CT Scan', type: 'ctscan', floor: 2, x: 250, y: 150, accessible: true },
    { code: 'F2-PHARMACY', name: 'Pharmacy (F2)', type: 'pharmacy', floor: 2, x: 650, y: 420, accessible: true },
  ];

  // Floor 3 locations
  const f3Locations = [
    { code: 'F3-ELEVATOR-A', name: 'Elevator A (F3)', type: 'elevator', floor: 3, x: 400, y: 200, accessible: true },
    { code: 'F3-ELEVATOR-B', name: 'Elevator B (F3)', type: 'elevator', floor: 3, x: 600, y: 350, accessible: true },
    { code: 'F3-STAIRS-A', name: 'Stairs A (F3)', type: 'stairs', floor: 3, x: 350, y: 200, accessible: false },
    { code: 'F3-STAIRS-B', name: 'Stairs B (F3)', type: 'stairs', floor: 3, x: 550, y: 350, accessible: false },
    { code: 'F3-CORRIDOR-1', name: 'F3 Main Corridor', type: 'corridor', floor: 3, x: 400, y: 320, accessible: true },
    { code: 'F3-CORRIDOR-2', name: 'F3 East Corridor', type: 'corridor', floor: 3, x: 600, y: 280, accessible: true },
    { code: 'F3-CORRIDOR-3', name: 'F3 West Corridor', type: 'corridor', floor: 3, x: 200, y: 280, accessible: true },
    { code: 'F3-ICU', name: 'ICU', type: 'icu', floor: 3, x: 200, y: 200, accessible: true },
    { code: 'F3-ICU-2', name: 'ICU Step-Down', type: 'icu', floor: 3, x: 200, y: 300, accessible: true },
    { code: 'F3-OT-1', name: 'Operation Theater 1', type: 'operation-theater', floor: 3, x: 350, y: 150, accessible: true },
    { code: 'F3-OT-2', name: 'Operation Theater 2', type: 'operation-theater', floor: 3, x: 450, y: 150, accessible: true },
    { code: 'F3-RECOVERY', name: 'Recovery Room', type: 'room', floor: 3, x: 400, y: 220, accessible: true },
    { code: 'F3-DR-301', name: 'Dr. Room 301 - Surgery', type: 'room', floor: 3, x: 650, y: 180, accessible: true },
    { code: 'F3-DR-302', name: 'Dr. Room 302 - Surgery', type: 'room', floor: 3, x: 650, y: 260, accessible: true },
    { code: 'F3-DR-303', name: 'Dr. Room 303 - Orthopedics', type: 'room', floor: 3, x: 650, y: 340, accessible: true },
    { code: 'F3-DR-304', name: 'Dr. Room 304 - Orthopedics', type: 'room', floor: 3, x: 650, y: 420, accessible: true },
    { code: 'F3-XRAY', name: 'X-Ray Room', type: 'xray', floor: 3, x: 150, y: 420, accessible: true },
    { code: 'F3-PHYSIO', name: 'Physiotherapy', type: 'physiotherapy', floor: 3, x: 150, y: 340, accessible: true },
    { code: 'F3-NURSING', name: 'Nursing Station (F3)', type: 'nurse-station', floor: 3, x: 400, y: 270, accessible: true },
    { code: 'F3-WASHROOM-M', name: 'Washroom M (F3)', type: 'washroom', floor: 3, x: 700, y: 420, accessible: true },
    { code: 'F3-WASHROOM-F', name: 'Washroom F (F3)', type: 'washroom', floor: 3, x: 700, y: 360, accessible: true },
  ];

  const allLocations = [...f1Locations, ...f2Locations, ...f3Locations];
  const createdLocations = await Location.insertMany(allLocations);
  console.log(`${createdLocations.length} locations seeded`);

  // Build code-to-id map
  const codeToId = {};
  for (const loc of createdLocations) {
    codeToId[loc.code] = loc._id;
  }

  // ---- PATHWAYS ----
  // Floor 1 pathways
  const pathwayDefs = [
    // Entrance -> corridors
    ['F1-ENTRANCE', 'F1-RAMP', 10, true, 'corridor'],
    ['F1-ENTRANCE', 'F1-RECEPTION', 20, true, 'corridor'],
    ['F1-RAMP', 'F1-RECEPTION', 15, true, 'ramp'],
    ['F1-RECEPTION', 'F1-WAITING', 15, true, 'corridor'],
    ['F1-RECEPTION', 'F1-REGISTRATION', 15, true, 'corridor'],
    ['F1-RECEPTION', 'F1-CORRIDOR-1', 25, true, 'corridor'],
    ['F1-CORRIDOR-1', 'F1-NURSING', 20, true, 'corridor'],
    ['F1-CORRIDOR-1', 'F1-ELEVATOR-A', 30, true, 'corridor'],
    ['F1-CORRIDOR-1', 'F1-STAIRS-A', 30, false, 'corridor'],
    ['F1-CORRIDOR-1', 'F1-CORRIDOR-2', 50, true, 'corridor'],
    ['F1-CORRIDOR-1', 'F1-CORRIDOR-3', 50, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-PHARMACY', 20, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-LAB', 25, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-ELEVATOR-B', 15, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-STAIRS-B', 15, false, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-WASHROOM-M', 20, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-WASHROOM-F', 25, true, 'corridor'],
    ['F1-CORRIDOR-2', 'F1-ATM', 20, true, 'corridor'],
    ['F1-CORRIDOR-3', 'F1-EMERGENCY', 30, true, 'corridor'],
    ['F1-CORRIDOR-3', 'F1-BLOODBANK', 25, true, 'corridor'],
    ['F1-CORRIDOR-3', 'F1-CAFETERIA', 30, true, 'corridor'],
    ['F1-CORRIDOR-3', 'F1-EXIT-1', 20, true, 'corridor'],
    ['F1-EMERGENCY', 'F1-FIRSTAID', 15, true, 'corridor'],
    ['F1-RADIOLOGY', 'F1-LAB', 20, true, 'corridor'],
    ['F1-RADIOLOGY', 'F1-ELEVATOR-A', 25, true, 'corridor'],
    ['F1-PHARMACY', 'F1-EXIT-2', 25, true, 'corridor'],
    ['F1-REGISTRATION', 'F1-CORRIDOR-1', 20, true, 'corridor'],
    ['F1-NURSING', 'F1-ELEVATOR-A', 15, true, 'corridor'],
    ['F1-ELEVATOR-B', 'F1-CORRIDOR-2', 10, true, 'corridor'],
    ['F1-ATM', 'F1-EXIT-2', 20, true, 'corridor'],

    // Floor 2 internal pathways
    ['F2-ELEVATOR-A', 'F2-CORRIDOR-1', 30, true, 'corridor'],
    ['F2-ELEVATOR-B', 'F2-CORRIDOR-2', 15, true, 'corridor'],
    ['F2-STAIRS-A', 'F2-CORRIDOR-1', 25, false, 'corridor'],
    ['F2-STAIRS-B', 'F2-CORRIDOR-2', 20, false, 'corridor'],
    ['F2-CORRIDOR-1', 'F2-NURSING', 15, true, 'corridor'],
    ['F2-CORRIDOR-1', 'F2-CORRIDOR-2', 50, true, 'corridor'],
    ['F2-CORRIDOR-1', 'F2-CORRIDOR-3', 50, true, 'corridor'],
    ['F2-CORRIDOR-1', 'F2-WAITING', 25, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-DR-205', 20, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-DR-206', 20, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-WASHROOM-M', 25, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-WASHROOM-F', 30, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-PHARMACY', 20, true, 'corridor'],
    ['F2-CORRIDOR-2', 'F2-ECG', 30, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-DR-201', 20, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-DR-202', 20, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-DR-203', 20, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-DR-204', 20, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-MRI', 30, true, 'corridor'],
    ['F2-CORRIDOR-3', 'F2-CTSCAN', 35, true, 'corridor'],
    ['F2-ELEVATOR-A', 'F2-MRI', 25, true, 'corridor'],

    // Floor 3 internal pathways
    ['F3-ELEVATOR-A', 'F3-CORRIDOR-1', 30, true, 'corridor'],
    ['F3-ELEVATOR-B', 'F3-CORRIDOR-2', 15, true, 'corridor'],
    ['F3-STAIRS-A', 'F3-CORRIDOR-1', 25, false, 'corridor'],
    ['F3-STAIRS-B', 'F3-CORRIDOR-2', 20, false, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-NURSING', 15, true, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-CORRIDOR-2', 50, true, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-CORRIDOR-3', 50, true, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-RECOVERY', 20, true, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-OT-1', 30, true, 'corridor'],
    ['F3-CORRIDOR-1', 'F3-OT-2', 30, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-DR-301', 20, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-DR-302', 25, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-DR-303', 25, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-DR-304', 25, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-WASHROOM-M', 20, true, 'corridor'],
    ['F3-CORRIDOR-2', 'F3-WASHROOM-F', 25, true, 'corridor'],
    ['F3-CORRIDOR-3', 'F3-ICU', 25, true, 'corridor'],
    ['F3-CORRIDOR-3', 'F3-ICU-2', 25, true, 'corridor'],
    ['F3-CORRIDOR-3', 'F3-XRAY', 30, true, 'corridor'],
    ['F3-CORRIDOR-3', 'F3-PHYSIO', 25, true, 'corridor'],
    ['F3-ELEVATOR-A', 'F3-OT-1', 30, true, 'corridor'],

    // Inter-floor elevator connections
    ['F1-ELEVATOR-A', 'F2-ELEVATOR-A', 15, true, 'elevator'],
    ['F2-ELEVATOR-A', 'F3-ELEVATOR-A', 15, true, 'elevator'],
    ['F1-ELEVATOR-A', 'F3-ELEVATOR-A', 30, true, 'elevator'],
    ['F1-ELEVATOR-B', 'F2-ELEVATOR-B', 15, true, 'elevator'],
    ['F2-ELEVATOR-B', 'F3-ELEVATOR-B', 15, true, 'elevator'],
    ['F1-ELEVATOR-B', 'F3-ELEVATOR-B', 30, true, 'elevator'],

    // Inter-floor stairs connections
    ['F1-STAIRS-A', 'F2-STAIRS-A', 20, false, 'stairs'],
    ['F2-STAIRS-A', 'F3-STAIRS-A', 20, false, 'stairs'],
    ['F1-STAIRS-B', 'F2-STAIRS-B', 20, false, 'stairs'],
    ['F2-STAIRS-B', 'F3-STAIRS-B', 20, false, 'stairs'],
  ];

  const pathwaysToInsert = pathwayDefs.map(([fromCode, toCode, distance, accessible, type]) => ({
    from: codeToId[fromCode],
    to: codeToId[toCode],
    distance,
    accessible,
    type,
    blocked: false,
    bidirectional: true,
  })).filter(p => p.from && p.to);

  await Pathway.insertMany(pathwaysToInsert);
  console.log(`${pathwaysToInsert.length} pathways seeded`);

  // ---- DOCTORS ----
  await Doctor.insertMany([
    { name: 'Dr. Ramesh Kumar', specialization: 'Emergency Medicine', department: 'Emergency', floor: 1, roomNumber: 'Emergency Room', available: true, rating: 4.8, experience: 15, bio: 'Specialist in emergency and trauma care with 15 years of experience.', availableSlots: [{ day: 'Monday', startTime: '08:00', endTime: '16:00' }, { day: 'Tuesday', startTime: '08:00', endTime: '16:00' }], locationId: codeToId['F1-EMERGENCY'] },
    { name: 'Dr. Priya Sharma', specialization: 'Cardiologist', department: 'Cardiology', floor: 2, roomNumber: '201', available: true, rating: 4.9, experience: 20, bio: 'Leading cardiologist with expertise in interventional cardiology.', availableSlots: [{ day: 'Monday', startTime: '09:00', endTime: '17:00' }, { day: 'Wednesday', startTime: '09:00', endTime: '17:00' }], locationId: codeToId['F2-DR-201'] },
    { name: 'Dr. Anil Verma', specialization: 'Neurologist', department: 'Neurology', floor: 2, roomNumber: '203', available: true, rating: 4.7, experience: 18, bio: 'Neurologist specializing in brain disorders and stroke management.', availableSlots: [{ day: 'Tuesday', startTime: '10:00', endTime: '18:00' }, { day: 'Thursday', startTime: '10:00', endTime: '18:00' }], locationId: codeToId['F2-DR-203'] },
    { name: 'Dr. Sunita Rao', specialization: 'Surgeon', department: 'Surgery', floor: 3, roomNumber: '301', available: true, rating: 4.9, experience: 22, bio: 'Senior surgeon with expertise in laparoscopic and general surgery.', availableSlots: [{ day: 'Monday', startTime: '07:00', endTime: '15:00' }, { day: 'Friday', startTime: '07:00', endTime: '15:00' }], locationId: codeToId['F3-DR-301'] },
    { name: 'Dr. Mahesh Patil', specialization: 'Orthopedic Surgeon', department: 'Orthopedics', floor: 3, roomNumber: '303', available: true, rating: 4.6, experience: 14, bio: 'Orthopedic specialist in joint replacement and sports injuries.', availableSlots: [{ day: 'Wednesday', startTime: '09:00', endTime: '17:00' }, { day: 'Saturday', startTime: '09:00', endTime: '13:00' }], locationId: codeToId['F3-DR-303'] },
    { name: 'Dr. Kavitha Nair', specialization: 'General Physician', department: 'General Medicine', floor: 2, roomNumber: '205', available: true, rating: 4.5, experience: 10, bio: 'General physician providing comprehensive primary care services.', availableSlots: [{ day: 'Monday', startTime: '09:00', endTime: '17:00' }, { day: 'Tuesday', startTime: '09:00', endTime: '17:00' }, { day: 'Wednesday', startTime: '09:00', endTime: '17:00' }], locationId: codeToId['F2-DR-205'] },
    { name: 'Dr. Rajesh Menon', specialization: 'Cardiologist', department: 'Cardiology', floor: 2, roomNumber: '202', available: true, rating: 4.7, experience: 12, bio: 'Cardiologist specializing in echocardiography and heart failure management.', availableSlots: [{ day: 'Tuesday', startTime: '08:00', endTime: '16:00' }, { day: 'Thursday', startTime: '08:00', endTime: '16:00' }], locationId: codeToId['F2-DR-202'] },
    { name: 'Dr. Deepa Singh', specialization: 'Neurologist', department: 'Neurology', floor: 2, roomNumber: '204', available: false, rating: 4.8, experience: 16, bio: 'Neurologist specializing in epilepsy and neurodegenerative diseases.', availableSlots: [{ day: 'Friday', startTime: '10:00', endTime: '18:00' }], locationId: codeToId['F2-DR-204'] },
    { name: 'Dr. Venkat Reddy', specialization: 'Orthopedic Surgeon', department: 'Orthopedics', floor: 3, roomNumber: '304', available: true, rating: 4.5, experience: 8, bio: 'Orthopedic surgeon specializing in spine and trauma surgery.', availableSlots: [{ day: 'Monday', startTime: '10:00', endTime: '18:00' }, { day: 'Thursday', startTime: '10:00', endTime: '18:00' }], locationId: codeToId['F3-DR-304'] },
    { name: 'Dr. Ananya Das', specialization: 'General Physician', department: 'General Medicine', floor: 2, roomNumber: '206', available: true, rating: 4.4, experience: 7, bio: 'Dedicated general physician focused on preventive medicine and wellness.', availableSlots: [{ day: 'Wednesday', startTime: '08:00', endTime: '16:00' }, { day: 'Friday', startTime: '08:00', endTime: '16:00' }], locationId: codeToId['F2-DR-206'] },
  ]);
  console.log('Doctors seeded');

  // ---- FACILITIES ----
  await Facility.insertMany([
    { name: 'Ground Floor Pharmacy', type: 'pharmacy', floor: 1, locationCode: 'F1-PHARMACY', description: '24/7 pharmacy', operatingHours: '24/7', contact: '080-1234-5001' },
    { name: 'First Floor Pharmacy', type: 'pharmacy', floor: 2, locationCode: 'F2-PHARMACY', description: 'First floor pharmacy', operatingHours: '8AM-10PM', contact: '080-1234-5002' },
    { name: 'Diagnostic Laboratory', type: 'laboratory', floor: 1, locationCode: 'F1-LAB', description: 'Full-service diagnostic lab', operatingHours: '7AM-9PM', contact: '080-1234-5003' },
    { name: 'Blood Bank', type: 'bloodbank', floor: 1, locationCode: 'F1-BLOODBANK', description: 'Emergency blood supply', operatingHours: '24/7', contact: '080-1234-5004' },
    { name: 'Emergency Room', type: 'emergency', floor: 1, locationCode: 'F1-EMERGENCY', description: 'Emergency care', operatingHours: '24/7', contact: '080-1234-5000' },
    { name: 'First Aid Station', type: 'first-aid', floor: 1, locationCode: 'F1-FIRSTAID', description: 'First aid and minor injuries', operatingHours: '24/7', contact: '080-1234-5005' },
    { name: 'ICU', type: 'icu', floor: 3, locationCode: 'F3-ICU', description: 'Intensive Care Unit', operatingHours: '24/7', contact: '080-1234-5006' },
    { name: 'Cafeteria', type: 'cafeteria', floor: 1, locationCode: 'F1-CAFETERIA', description: 'Hospital cafeteria', operatingHours: '6AM-10PM', contact: '080-1234-5007' },
    { name: 'Ground Floor ATM', type: 'atm', floor: 1, locationCode: 'F1-ATM', description: 'SBI ATM', operatingHours: '24/7', contact: '' },
    { name: 'Main Elevator A', type: 'elevator', floor: 1, locationCode: 'F1-ELEVATOR-A', description: 'Main elevator', operatingHours: '24/7', contact: '' },
    { name: 'Ground Floor Male Washroom', type: 'washroom', floor: 1, locationCode: 'F1-WASHROOM-M', description: 'Male washroom', operatingHours: '24/7', contact: '' },
    { name: 'Ground Floor Female Washroom', type: 'washroom', floor: 1, locationCode: 'F1-WASHROOM-F', description: 'Female washroom', operatingHours: '24/7', contact: '' },
  ]);
  console.log('Facilities seeded');

  // ---- USERS ---- (use create() so pre-save password hashing fires)
  await User.create({ name: 'Admin User',      email: 'admin@hospital.com',    password: 'Admin@123',    role: 'admin',    staffId: 'ADM-001',  phone: '9876543210' });
  await User.create({ name: 'Dr. Meera Staff', email: 'staff@hospital.com',    password: 'Staff@123',    role: 'staff',    staffId: 'STF-1001', phone: '9876543213' });
  await User.create({ name: 'Vikram Security', email: 'security@hospital.com', password: 'Security@123', role: 'security', staffId: 'SEC-2001', phone: '9876543214' });
  await User.create({ name: 'John Patient',    email: 'john@example.com',      password: 'Patient@123',  role: 'user',     phone: '9876543211' });
  await User.create({ name: 'Priya Visitor',   email: 'priya@example.com',     password: 'Visitor@123',  role: 'user',     phone: '9876543212' });
  console.log('Users seeded');

  console.log('\n=== SEED COMPLETE ===');
  console.log('Admin login:    admin@hospital.com / Admin@123');
  console.log('Staff login:    staff@hospital.com / Staff@123');
  console.log('Security login: security@hospital.com / Security@123');
  console.log('User login:     john@example.com / Patient@123');

  // ── Demo data for 5 advanced admin features ──
  const ElevatorDevice = require('../models/ElevatorDevice');
  const RiskReport = require('../models/RiskReport');
  const CrowdReport = require('../models/CrowdReport');

  await ElevatorDevice.deleteMany({});
  await ElevatorDevice.insertMany([
    { name: 'Elevator A', locationCode: 'F1-ELEVATOR-A', floors: [1,2,3], status: 'working',          lastSensorUpdate: new Date(), isDemo: true, notes: 'Main elevator — connects all 3 floors' },
    { name: 'Elevator B', locationCode: 'F1-ELEVATOR-B', floors: [1,2,3], status: 'working',          lastSensorUpdate: new Date(), isDemo: true, notes: 'Side elevator — east wing' },
  ]);
  console.log('Demo elevator devices seeded');

  await RiskReport.deleteMany({});
  await RiskReport.insertMany([
    { locationCode: 'F1-CORRIDOR-3', floor: 1, riskLevel: 'moderate', category: 'crowd',      description: 'High visitor traffic near emergency wing during morning hours (8–10 AM).', recommendation: 'Consider staff-guided queuing and crowd signage during peak hours.', status: 'active' },
    { locationCode: 'F3-STAIRS-A',   floor: 3, riskLevel: 'high',     category: 'hazard',     description: 'Wet floor reported near staircase. Slip and fall hazard identified.', recommendation: 'Place hazard signs, deploy anti-slip mats, schedule maintenance immediately.', status: 'active' },
    { locationCode: 'F2-CORRIDOR-1', floor: 2, riskLevel: 'low',      category: 'crowd',      description: 'Minor congestion near cardiology ward during visiting hours.', recommendation: 'Monitor during 4–6 PM window.', status: 'active' },
    { locationCode: 'F1-EMERGENCY',  floor: 1, riskLevel: 'moderate', category: 'emergency_history', description: 'Three emergency escalations recorded in this corridor this month.', recommendation: 'Ensure clear emergency exit signage and unobstructed pathway.', status: 'active' },
  ]);
  console.log('Demo risk reports seeded');

  await CrowdReport.deleteMany({});
  await CrowdReport.insertMany([
    { location: 'F1-CORRIDOR-3', floor: 1, crowdLevel: 'high',     personCount: 24, source: 'demo', reportedAt: new Date(Date.now() - 2*60*60*1000) },
    { location: 'F1-CORRIDOR-3', floor: 1, crowdLevel: 'moderate', personCount: 15, source: 'demo', reportedAt: new Date(Date.now() - 4*60*60*1000) },
    { location: 'F1-CORRIDOR-3', floor: 1, crowdLevel: 'high',     personCount: 22, source: 'demo', reportedAt: new Date(Date.now() - 6*60*60*1000) },
    { location: 'F2-CORRIDOR-1', floor: 2, crowdLevel: 'low',      personCount:  5, source: 'demo', reportedAt: new Date(Date.now() - 1*60*60*1000) },
    { location: 'F2-CORRIDOR-1', floor: 2, crowdLevel: 'moderate', personCount: 11, source: 'demo', reportedAt: new Date(Date.now() - 3*60*60*1000) },
    { location: 'F1-WAITING',    floor: 1, crowdLevel: 'moderate', personCount: 18, source: 'demo', reportedAt: new Date(Date.now() - 30*60*1000) },
    { location: 'F3-CORRIDOR-1', floor: 3, crowdLevel: 'low',      personCount:  3, source: 'demo', reportedAt: new Date(Date.now() - 90*60*1000) },
  ]);
  console.log('Demo crowd reports seeded');

  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
