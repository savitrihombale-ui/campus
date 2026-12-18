/**
 * Hospital Assistant Chatbot API
 * Uses real MongoDB data — no external AI API required.
 * Role-based: users get public info; admin gets admin-level summaries too.
 */
const express = require('express');
const router = express.Router();
const Doctor       = require('../models/Doctor');
const Department   = require('../models/Department');
const Location     = require('../models/Location');
const Facility     = require('../models/Facility');
const Floor        = require('../models/Floor');
const NavigationHistory = require('../models/NavigationHistory');
const CrowdReport  = require('../models/CrowdReport');
const ActiveSession = require('../models/ActiveSession');
const ElevatorDevice = require('../models/ElevatorDevice');

// Optional auth — works for anonymous too
const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const jwt = require('jsonwebtoken');
      req.user = jwt.verify(token, process.env.JWT_SECRET || 'hospital_secret_2024');
    } catch { /* anonymous */ }
  }
  next();
};

const isAdmin = (req) => req.user?.role === 'admin';

/* ------------------------------------------------------------------ */
/*  Intent Classifier — handles English + Kannada + misspellings        */
/* ------------------------------------------------------------------ */
function classifyIntent(q) {
  const t = q.toLowerCase().trim();

  // ── Greetings ──
  if (/^(hi|hello|hey|namaste|vanakkam|good (morning|afternoon|evening|day)|hai|helo|hallo|ನಮಸ್ಕಾರ|ಹಲೋ)\b/.test(t)) return 'greeting';

  // ── Project-related questions ──
  if (/a\*|astar|a star|shortest path|path finding|pathfinding|algorithm/.test(t)) return 'project_astar';
  if (/campus map|hospital map|navigation map|mapped node|map work/.test(t))       return 'project_map';
  if (/blocked path|blocked corridor|blocked route|closure/.test(t))              return 'project_blocked';
  if (/voice assistant|voice command|how (does|do) voice/.test(t))                return 'project_voice';
  if (/visitor navigation|how (does|do) navigation work/.test(t))                 return 'project_nav';
  if (/qr code|qr scan|scan location/.test(t))                                    return 'project_qr';
  if (/wheelchair mode|accessible mode/.test(t))                                  return 'project_wheelchair_mode';

  // ── What-is questions ──
  if (/what is (an?|the)? (icu|intensive care)/.test(t))             return 'what_icu';
  if (/what is (an?|the)? (opd|out.?patient)/.test(t))              return 'what_opd';
  if (/what is (an?|the)? (emergency|emerg dept|a&e)/.test(t))      return 'what_emergency';
  if (/what is (an?|the)? (pharmacy|dispensary)/.test(t))           return 'what_pharmacy';
  if (/what is (an?|the)? blood bank/.test(t))                      return 'what_bloodbank';
  if (/what is (an?|the)? (lab|laboratory|diagnostic)/.test(t))     return 'what_lab';
  if (/what is (an?|the)? ambulance/.test(t))                        return 'what_ambulance';
  if (/what (should|do) (visitors?|patient|i) do/.test(t))          return 'what_visitor_do';

  // ── Hospital facilities (Kannada + English) ──
  if (/emergency|emerg|trauma|accident|urgent|ಎಮರ್ಜೆನ್ಸಿ|ತುರ್ತು/.test(t))                   return 'emergency';
  if (/\bicu\b|intensive care|ಐಸಿಯು/.test(t))                                               return 'icu';
  if (/pharmacy|pharma|medicine|drug|ಫಾರ್ಮಸಿ|ಔಷಧ/.test(t))                                return 'pharmacy';
  if (/blood bank|bloodbank|ರಕ್ತ ಬ್ಯಾಂಕ್/.test(t))                                         return 'bloodbank';
  if (/\blab\b|laboratory|test|sample|diagnostic|ಲ್ಯಾಬ್|ಪ್ರಯೋಗಾಲಯ/.test(t))                return 'laboratory';
  if (/\bopd\b|registration|outpatient|register|ಓಪಿಡಿ|ನೋಂದಣಿ/.test(t))                     return 'opd';
  if (/reception|receptionist|help desk|info|ರಿಸೆಪ್ಷನ್/.test(t))                           return 'reception';
  if (/cafeteria|canteen|food|eat|restaurant|coffee|ಕೆಫೆಟೇರಿಯಾ/.test(t))                  return 'cafeteria';
  if (/\batm\b|cash machine|bank machine/.test(t))                                          return 'atm';
  if (/washroom|toilet|restroom|bathroom|wc\b|ಶೌಚಾಲಯ/.test(t))                            return 'washroom';
  if (/elevator|lift\b|ಲಿಫ್ಟ್/.test(t))                                                   return 'elevator';
  if (/radiology|x.?ray|xray|imaging|scan\b|ರೇಡಿಯಾಲಜಿ/.test(t))                          return 'radiology';
  if (/operation theater|operation theatre|ot\b|surgery|surgical|ಆಪರೇಶನ್/.test(t))        return 'ot';
  if (/first.?aid|firstaid|ಪ್ರಥಮ ಚಿಕಿತ್ಸೆ/.test(t))                                       return 'firstaid';
  if (/wheelchair|accessible|ramp|accessibility|disabled|ವ್ಹೀಲ್‌ಚೇರ್/.test(t))             return 'wheelchair';
  if (/parking|car park|vehicle|ವಾಹನ|ಪಾರ್ಕಿಂಗ್/.test(t))                                  return 'parking';
  if (/ambulance|108|emergency vehicle|ಆಂಬ್ಯುಲೆನ್ಸ್/.test(t))                              return 'ambulance';
  if (/waiting (area|room|hall)|ಕಾಯುವ/.test(t))                                            return 'waiting';
  if (/floor\s*(\d)|(\d)(st|nd|rd|th)?\s*floor|ಮಹಡಿ/.test(t))                             return 'floor';
  if (/navigate|route|direction|shortest path|how (to|do i) get|find (the )?way|ಮಾರ್ಗ|ದಾರಿ/.test(t)) return 'navigate';
  if (/\bdoctor\b|dr\.?\s|physician|specialist|surgeon|cardiolog|neurolog|orthop|ವೈದ್ಯ|ಡಾಕ್ಟರ್/.test(t)) return 'doctor';
  if (/department|dept|section|ವಿಭಾಗ/.test(t))                                             return 'department';
  if (/facilit|service|availab|ಸೌಲಭ್ಯ/.test(t))                                            return 'facility';
  if (/hospital|about|information|overview|ಆಸ್ಪತ್ರೆ/.test(t))                              return 'hospital_info';
  if (/visiting hour|timing|open|schedule|ಸಮಯ/.test(t))                                    return 'visiting_hours';

  // ── Admin-only ──
  if (/active session|live session|current visitor|who is navigating/.test(t)) return 'admin_sessions';
  if (/crowd report|crowd level|congestion/.test(t))                           return 'admin_crowd';
  if (/navigation activity|daily nav|total nav|how many nav/.test(t))         return 'admin_analytics';
  if (/elevator status|lift status/.test(t))                                   return 'admin_elevators';

  return 'unknown';
}

/* ------------------------------------------------------------------ */
/*  Intent Handlers                                                     */
/* ------------------------------------------------------------------ */
async function handleIntent(intent, query, req) {
  const q = query.toLowerCase();
  const admin = isAdmin(req);

  switch (intent) {

    case 'greeting':
      return {
        answer: `👋 Hello! I'm the **Hospital Navigation Assistant**.\n\nI can help you with:\n• Finding hospital departments and rooms\n• Doctor information and appointments\n• Navigation routes using A*\n• Emergency locations\n• Wheelchair-accessible routes\n\nWhat would you like to know?`,
        suggestions: ['Where is the Emergency Room?', 'Find a doctor', 'Where is the Pharmacy?', 'Show wheelchair routes'],
      };

    case 'emergency': {
      const loc = await Location.findOne({ $or: [{ code: 'F1-EMERGENCY' }, { type: 'emergency' }] });
      return {
        answer: loc
          ? `🚨 **Emergency Room** is on **Floor ${loc.floor}** (${loc.name}).\n\n⚠️ For life-threatening emergencies, call **112** immediately.\n\nI can help you navigate there — just tell me your current location.`
          : `🚨 For emergencies, please call **112** immediately.\n\nThe Emergency Department is on the Ground Floor (Floor 1). Visit Reception for assistance.`,
        suggestions: ['Navigate to Emergency Room', 'Find ICU', 'Find First Aid'],
        location: loc || null,
        navigateTo: 'F1-EMERGENCY',
      };
    }

    case 'icu': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'ICU', $options: 'i' } }, { type: 'icu' }] });
      return {
        answer: loc
          ? `❤️ **ICU (Intensive Care Unit)** is on **Floor ${loc.floor}** — ${loc.name}.\n\nAccess is restricted to authorised staff and emergency patients. Please check with the nursing station.`
          : `The ICU is located on Floor 3. Please check with the nursing station for access.`,
        suggestions: ['Navigate to ICU', 'Find Emergency Room', 'Find Blood Bank'],
        location: loc || null,
        navigateTo: loc?.code || 'F3-ICU',
      };
    }

    case 'pharmacy': {
      const locs = await Location.find({ type: 'pharmacy' }).sort('floor');
      if (locs.length === 0) return { answer: `💊 The Pharmacy is located on Floor 1. Please ask at Reception for exact directions.` };
      const list = locs.map(l => `• **${l.name}** — Floor ${l.floor}`).join('\n');
      return {
        answer: `💊 **Pharmacy locations:**\n${list}\n\nAll pharmacies stock prescription and over-the-counter medicines. Operating hours: 8 AM – 10 PM.`,
        suggestions: ['Navigate to Pharmacy', 'Find Laboratory', 'What facilities are available?'],
        navigateTo: locs[0].code,
      };
    }

    case 'bloodbank': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'BLOOD', $options: 'i' } }, { type: 'bloodbank' }] });
      return {
        answer: loc
          ? `🩸 **Blood Bank** is on **Floor ${loc.floor}** — ${loc.name}.\n\nOperating hours: 24/7. For emergency blood requirements, contact the nursing station directly.`
          : `The Blood Bank is on Floor 1. It operates 24/7. Contact the nursing station for emergency blood requests.`,
        suggestions: ['Navigate to Blood Bank', 'Find ICU', 'Find Emergency Room'],
        navigateTo: loc?.code || 'F1-BLOODBANK',
      };
    }

    case 'laboratory': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'LAB', $options: 'i' } }, { type: 'laboratory' }] });
      return {
        answer: loc
          ? `🔬 **Diagnostic Laboratory** is on **Floor ${loc.floor}** — ${loc.name}.\n\nSample collection hours: 7 AM – 9 PM. Bring your doctor's prescription for tests.`
          : `The Laboratory is on Floor 1. Bring your prescription for sample collection (7 AM – 9 PM).`,
        suggestions: ['Navigate to Laboratory', 'Find Pharmacy', 'Find Radiology'],
        navigateTo: loc?.code || 'F1-LAB',
      };
    }

    case 'opd': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'REGIST', $options: 'i' } }, { type: 'registration' }] });
      return {
        answer: loc
          ? `📝 **OPD / Registration** is on **Floor ${loc.floor}** — ${loc.name}.\n\nBring a valid ID and your previous medical records. OPD hours: 8 AM – 6 PM (Mon–Sat).`
          : `OPD Registration is on Floor 1. Bring your ID and previous records. OPD hours: 8 AM – 6 PM (Mon–Sat).`,
        suggestions: ['Navigate to Registration', 'Find a doctor', 'What are visiting hours?'],
        navigateTo: loc?.code || 'F1-REGISTRATION',
      };
    }

    case 'reception': {
      const loc = await Location.findOne({ $or: [{ code: 'F1-RECEPTION' }, { type: 'reception' }] });
      return {
        answer: loc
          ? `🛎️ **Reception** is on **Floor ${loc.floor}** — ${loc.name}.\n\nReception staff can help with directions, inquiries, and general assistance.`
          : `Reception is on the Ground Floor (Floor 1). Staff are available 24/7.`,
        suggestions: ['Navigate to Reception', 'Find OPD', 'Find a doctor'],
        navigateTo: loc?.code || 'F1-RECEPTION',
      };
    }

    case 'cafeteria': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'CAFET', $options: 'i' } }, { type: 'cafeteria' }] });
      return {
        answer: loc
          ? `☕ **Cafeteria** is on **Floor ${loc.floor}** — ${loc.name}.\n\nServing breakfast, lunch, dinner, and snacks. Hours: 6 AM – 10 PM.`
          : `The Cafeteria is on Floor 1. Hours: 6 AM – 10 PM.`,
        suggestions: ['Navigate to Cafeteria', 'Find ATM', 'What facilities are available?'],
        navigateTo: loc?.code || 'F1-CAFETERIA',
      };
    }

    case 'atm': {
      const loc = await Location.findOne({ $or: [{ code: { $regex: 'ATM', $options: 'i' } }, { type: 'atm' }] });
      return {
        answer: loc
          ? `💳 **ATM** is on **Floor ${loc.floor}** — ${loc.name}.\n\nAvailable 24/7.`
          : `The ATM is on the Ground Floor (Floor 1), near the main entrance. Available 24/7.`,
        suggestions: ['Navigate to ATM', 'Find Cafeteria', 'What facilities are available?'],
        navigateTo: loc?.code || 'F1-ATM',
      };
    }

    case 'washroom': {
      const locs = await Location.find({ type: 'washroom' }).sort('floor').limit(4);
      if (locs.length === 0) return { answer: `Washrooms are available on all floors near the nursing stations.` };
      const list = locs.map(l => `• ${l.name} — Floor ${l.floor}`).join('\n');
      return {
        answer: `🚻 **Washrooms** are available on every floor:\n${list}\n\nAll washrooms are wheelchair-accessible.`,
        suggestions: ['Find Cafeteria', 'Show wheelchair routes'],
      };
    }

    case 'elevator': {
      const locs = await Location.find({ type: 'elevator' }).sort('floor').limit(4);
      const elevDevices = await ElevatorDevice.find({});
      const statusMap = {};
      elevDevices.forEach(e => { statusMap[e.locationCode] = e.status; });
      if (locs.length === 0) return { answer: `Elevators are located near the main corridor on each floor.` };
      const list = locs.map(l => {
        const st = statusMap[l.code];
        const badge = st === 'working' ? '✅' : st === 'out_of_service' ? '🚫' : st === 'maintenance' ? '🔧' : '✅';
        return `• ${l.name} — Floor ${l.floor} ${badge}`;
      }).join('\n');
      return {
        answer: `🛗 **Elevators:**\n${list}\n\nAll elevators connect Floors 1–3. ✅ = Available, 🔧 = Maintenance, 🚫 = Out of Service.`,
        suggestions: ['Show wheelchair routes', 'Navigate to ICU', 'Navigate to Emergency'],
      };
    }

    case 'radiology': {
      const loc = await Location.findOne({ $or: [{ type: 'radiology' }, { type: 'xray' }, { code: { $regex: 'RADIO|XRAY', $options: 'i' } }] });
      return {
        answer: loc
          ? `🩻 **Radiology / X-Ray** is on **Floor ${loc.floor}** — ${loc.name}.\n\nBring your doctor's referral. Services include X-Ray, CT Scan, and MRI.`
          : `Radiology is on Floor 1. Bring your doctor's referral. Services: X-Ray, CT Scan, MRI.`,
        suggestions: ['Navigate to Radiology', 'Find Laboratory', 'Find a doctor'],
        navigateTo: loc?.code,
      };
    }

    case 'ot': {
      const loc = await Location.findOne({ type: 'operation-theater' });
      return {
        answer: loc
          ? `🏥 **Operation Theater** is on **Floor ${loc.floor}** — ${loc.name}.\n\nAccess is restricted to surgical teams and scheduled patients only.`
          : `The Operation Theater is on Floor 3. Access is restricted to surgical staff and scheduled patients.`,
      };
    }

    case 'firstaid': {
      const loc = await Location.findOne({ $or: [{ code: 'F1-FIRSTAID' }, { type: 'first-aid' }] });
      return {
        answer: loc
          ? `🩹 **First Aid Station** is on **Floor ${loc.floor}** — ${loc.name}.\n\nAvailable 24/7 for minor injuries and emergencies.`
          : `First Aid is on Floor 1, near the Emergency Room. Open 24/7.`,
        suggestions: ['Navigate to First Aid', 'Find Emergency Room'],
        navigateTo: loc?.code || 'F1-FIRSTAID',
      };
    }

    case 'wheelchair': {
      return {
        answer: `♿ **Wheelchair-Friendly Navigation** is available!\n\nOur A* algorithm can find accessible routes that avoid stairs and prefer ramps and elevators.\n\nOpen **[Wheelchair Navigation →](/wheelchair)** to calculate your accessible route.\n\nAll elevators and washrooms are wheelchair-accessible.`,
        suggestions: ['Navigate using wheelchair mode', 'Find Elevator', 'Find accessible route to ICU'],
      };
    }

    case 'floor': {
      const floorMatch = q.match(/floor\s*(\d)|(\d)(st|nd|rd|th)?\s*floor/);
      const floorNum = parseInt(floorMatch?.[1] || floorMatch?.[2] || '1');
      const floorLocs = await Location.find({ floor: floorNum, type: { $ne: 'corridor' } }).sort('type');
      const floorInfo = await Floor.findOne({ floorNumber: floorNum });
      if (floorLocs.length === 0) return { answer: `Floor ${floorNum} information is not available in the current map data.` };
      const list = floorLocs.slice(0, 10).map(l => `• ${l.name} (${l.type})`).join('\n');
      return {
        answer: `🏢 **Floor ${floorNum}${floorInfo ? ' — ' + floorInfo.name : ''}:**\n${floorInfo?.description ? floorInfo.description + '\n\n' : ''}**Key locations:**\n${list}${floorLocs.length > 10 ? `\n…and ${floorLocs.length - 10} more.` : ''}`,
        suggestions: [`Navigate on Floor ${floorNum}`, 'Find a doctor', 'Show all floors'],
      };
    }

    case 'doctor': {
      // Extract name or department from query
      const keywords = q
        .replace(/doctor|find|where is|dr\.?\s*|physician|specialist|room|floor|navigate to|book|appointment/gi, '')
        .trim();

      if (!keywords || keywords.length < 2) {
        // Return list of doctors
        const doctors = await Doctor.find({}).select('name specialization department floor roomNumber available');
        const list = doctors.slice(0, 8).map(d => `• **${d.name}** — ${d.specialization}, Floor ${d.floor}, Room ${d.roomNumber}`).join('\n');
        return {
          answer: `👨‍⚕️ **Available Doctors:**\n${list}\n\nVisit **[Find Doctor →](/doctors)** to search, filter, and book appointments.`,
          suggestions: ['Find cardiologist', 'Find neurologist', 'Book an appointment'],
        };
      }

      // Search by name or department
      const doctors = await Doctor.find({
        $or: [
          { name: { $regex: keywords, $options: 'i' } },
          { specialization: { $regex: keywords, $options: 'i' } },
          { department: { $regex: keywords, $options: 'i' } },
        ]
      });

      if (doctors.length === 0) {
        return {
          answer: `No doctor found matching "${keywords}". Please try a different name or department.\n\nVisit **[Find Doctor →](/doctors)** to browse all available doctors.`,
          suggestions: ['Show all doctors', 'Find cardiologist', 'Find neurologist'],
        };
      }

      if (doctors.length === 1) {
        const d = doctors[0];
        return {
          answer: `👨‍⚕️ **${d.name}**\n• Specialisation: ${d.specialization}\n• Department: ${d.department}\n• Location: Room ${d.roomNumber}, Floor ${d.floor}\n• Status: ${d.available ? '✅ Available' : '❌ Currently Unavailable'}\n\nBook an appointment at **[Find Doctor →](/doctors)**.`,
          suggestions: [`Navigate to Room ${d.roomNumber}`, 'Book appointment', 'Find another doctor'],
          navigateTo: d.locationId?.code || null,
        };
      }

      const list = doctors.slice(0, 5).map(d =>
        `• **${d.name}** — ${d.specialization}, Floor ${d.floor}, Room ${d.roomNumber}`
      ).join('\n');
      return {
        answer: `👨‍⚕️ **Doctors matching "${keywords}":**\n${list}\n\nVisit **[Find Doctor →](/doctors)** to view full profiles and book appointments.`,
        suggestions: doctors.slice(0, 3).map(d => `Find ${d.name}`),
      };
    }

    case 'department': {
      const depts = await Department.find({});
      if (depts.length === 0) return { answer: `Departments are available across all 3 floors. Visit Reception for the full directory.` };
      const list = depts.map(d => `• **${d.name}** — Floor ${d.floor}${d.headDoctor ? ', Head: ' + d.headDoctor : ''}`).join('\n');
      return {
        answer: `🏥 **Hospital Departments:**\n${list}`,
        suggestions: ['Find Emergency Department', 'Find Cardiology', 'Find a doctor'],
      };
    }

    case 'facility': {
      const facilities = await Facility.find({});
      if (facilities.length === 0) return { answer: `The hospital has facilities on all 3 floors. Please ask Reception for details.` };
      const list = facilities.slice(0, 10).map(f => `• **${f.name}** — Floor ${f.floor} (${f.operatingHours || '24/7'})`).join('\n');
      return {
        answer: `🏥 **Hospital Facilities:**\n${list}`,
        suggestions: ['Find Pharmacy', 'Find Laboratory', 'Find Cafeteria'],
      };
    }

    case 'hospital_info': {
      const [floors, depts, locs] = await Promise.all([
        Floor.countDocuments(),
        Department.countDocuments(),
        Location.countDocuments({ type: { $ne: 'corridor' } }),
      ]);
      return {
        answer: `🏥 **City General Hospital — Campus Navigator**\n\nThis hospital has:\n• **${floors} floors** mapped for navigation\n• **${depts} departments**\n• **${locs}+ locations** mapped\n\nNavigation uses the **A* shortest-path algorithm** for optimal routes.\n\n📍 Demonstration system for academic purposes.`,
        suggestions: ['What departments are available?', 'Find Emergency Room', 'Show all facilities'],
      };
    }

    case 'visiting_hours': {
      return {
        answer: `🕐 **Hospital Visiting Hours:**\n• General Wards: Mon–Sat 4 PM – 7 PM, Sunday 10 AM – 7 PM\n• ICU: Restricted — please check with nursing station\n• OPD: Mon–Sat 8 AM – 6 PM\n• Emergency: 24/7\n• Pharmacy: 8 AM – 10 PM\n• Cafeteria: 6 AM – 10 PM\n• ATM: 24/7\n\n*These are demonstration hours. Please verify at Reception.*`,
        suggestions: ['Find Reception', 'Find OPD', 'What facilities are available?'],
      };
    }

    case 'navigate': {
      return {
        answer: `🗺️ **Navigation Help:**\n\nTo navigate inside the hospital:\n1. Open **[Navigation Map →](/map)**\n2. Select your **starting location**\n3. Select your **destination**\n4. Tap **"Find Route"** — A* calculates the shortest path\n5. Follow the **turn-by-turn directions**\n\nOr scan a **QR code** at any room entrance to set your starting position automatically.\n\nFor wheelchair-accessible routes, use **[Wheelchair Navigation →](/wheelchair)**.`,
        suggestions: ['Navigate to Emergency', 'Navigate to Pharmacy', 'Show wheelchair routes'],
      };
    }

    case 'parking':
      return { answer: `🚗 **Parking:** Visitor parking is near the Main Entrance (Ground Floor). Follow signs from the Main Gate. Contact Reception for exact bay allocation.`, suggestions: ['Find Reception', 'Find Main Entrance'] };

    case 'ambulance':
      return { answer: `🚑 **Ambulance:** Call **112** or **108** immediately for emergency ambulance dispatch.\n\nThe ambulance bay is at the Emergency Entrance on Floor 1.\n\n⚠️ For any medical emergency, call 112 — do not wait.`, suggestions: ['Find Emergency Room', 'Find First Aid'] };

    case 'waiting':
      return { answer: `🪑 **Waiting Areas** are on every floor:\n• Floor 1: Near Reception and OPD\n• Floor 2: Near wards\n• Floor 3: Near ICU and OT\n\nCafeteria is on Floor 1 for refreshments.`, suggestions: ['Find Cafeteria', 'Find Reception'] };

    case 'what_icu':
      return { answer: `❤️ **ICU (Intensive Care Unit):** Provides 24/7 intensive care for critically ill patients with continuous monitoring and life-support equipment. Access is restricted. Located on Floor 3.`, suggestions: ['Where is ICU?', 'What is OPD?'] };

    case 'what_opd':
      return { answer: `📝 **OPD (Out-Patient Department):** Where patients visit for consultations, check-ups, and follow-ups without overnight admission. Located on Floor 1. Hours: 8 AM – 6 PM (Mon–Sat).`, suggestions: ['Where is OPD?', 'Find a doctor'] };

    case 'what_emergency':
      return { answer: `🚨 **Emergency Department:** Handles life-threatening conditions 24/7 — injuries, heart attacks, strokes, breathing difficulties. Call **112** immediately in an emergency. Located on Floor 1.`, suggestions: ['Where is Emergency?', 'Find ICU'] };

    case 'what_pharmacy':
      return { answer: `💊 **Pharmacy:** Dispenses prescribed and over-the-counter medicines. Always bring your doctor's prescription. Located on Floor 1, hours: 8 AM – 10 PM.`, suggestions: ['Where is Pharmacy?', 'Find a doctor'] };

    case 'what_bloodbank':
      return { answer: `🩸 **Blood Bank:** Stores and supplies donated blood for surgeries and emergencies. Tests blood groups, platelets, and plasma. Operates 24/7 on Floor 1.`, suggestions: ['Where is Blood Bank?', 'Find Emergency'] };

    case 'what_lab':
      return { answer: `🔬 **Laboratory:** Performs blood tests, urine analysis, cultures, biopsies, and more. Bring your doctor's prescription. Located on Floor 1 (7 AM – 9 PM).`, suggestions: ['Where is Laboratory?', 'Find Radiology'] };

    case 'what_ambulance':
      return { answer: `🚑 **Ambulance:** Emergency medical vehicle transporting critically ill patients. Carries paramedics and life-support equipment. In India, call **112** (national emergency) or **108** (ambulance service).`, suggestions: ['Find Emergency Room', 'Find First Aid'] };

    case 'what_visitor_do':
      return { answer: `🏥 **For visitors entering the hospital:**\n1. Report to Reception (Floor 1)\n2. Register at OPD if seeing a doctor\n3. Use this Navigator for directions\n4. Keep noise low in patient areas\n5. Ask staff for help anytime\n\nFor emergencies: go directly to Emergency Room or call 112.`, suggestions: ['Find Reception', 'Find OPD', 'Find a doctor'] };

    case 'project_astar':
      return { answer: `🧮 **A* Algorithm:** f(n) = g(n) + h(n)\n• **g(n)** = actual distance from start\n• **h(n)** = estimated distance to destination\n• **f(n)** = total cost\n\nIt explores the most promising paths first, avoids blocked corridors, respects wheelchair accessibility, and finds the **optimal shortest route** — not a predefined path.\n\nOpen **[Navigation Map →](/map)** to try it.`, suggestions: ['How does the map work?', 'What are blocked paths?'] };

    case 'project_map':
      return { answer: `🗺️ **Campus Navigation Map:** Shows all 3 floors with rooms and corridors. Click any room to set start/destination. A* calculates the shortest route, highlighted in blue. Blocked corridors shown in red.\n\nOpen **[Navigation Map →](/map)** and try it.`, suggestions: ['What is A* algorithm?', 'What are blocked paths?'] };

    case 'project_blocked':
      return { answer: `🚧 **Blocked Paths:** Corridors temporarily closed for maintenance or emergencies. A* automatically avoids them and finds an alternative route in real time. Shown in red on the map.\n\nAdmins manage this in **[Admin Route Control →](/admin/route-control)**.`, suggestions: ['How does A* work?', 'Open navigation map'] };

    case 'project_voice':
      return { answer: `🎙️ **Voice Assistant:** Supports English and Kannada.\n1. Open **[Voice Assistant →](/voice)**\n2. Select language\n3. Speak your destination\n4. A* calculates the route\n5. Directions spoken aloud\n\nExample: "Take me to Emergency" or "ಫಾರ್ಮಸಿಗೆ ಹೇಗೆ ಹೋಗುವುದು?"\n\nChrome/Edge recommended.`, suggestions: ['Open Voice Assistant', 'Navigate to Emergency'] };

    case 'project_qr':
      return { answer: `📱 **QR Code Scanning:** QR codes at room entrances let you set your location automatically.\n1. Open **[Navigation Map →](/map)**\n2. Tap "Scan QR"\n3. Point camera at a QR code\n4. Your location is set — select destination and find route.`, suggestions: ['Open Navigation Map', 'How does A* work?'] };

    case 'project_wheelchair_mode':
      return { answer: `♿ **Wheelchair Mode:** Excludes stairs, prefers ramps and elevators, finds accessible routes. Route shown in green.\n\nOpen **[Wheelchair Navigation →](/wheelchair)** or enable the toggle on the **[Navigation Map →](/map)**.`, suggestions: ['Find accessible route to ICU', 'Find elevator'] };

    case 'project_nav':
      return { answer: `🧭 **Visitor Navigation:** Select start and destination → A* finds optimal route → route highlighted on map → voice guidance in English or Kannada → wheelchair mode available.\n\nAll routes use real hospital layout — not fake paths.\n\nOpen **[Dashboard →](/dashboard)** to get started.`, suggestions: ['Open navigation map', 'Try voice assistant'] };

    case 'admin_sessions': {
      if (!admin) return { answer: `⛔ This information is only available to administrators. Please log in with admin credentials.` };
      const sessions = await ActiveSession.find({ status: 'active' }).populate('user', 'name').lean();
      if (sessions.length === 0) return { answer: `📊 **Active Sessions:** 0 visitors currently navigating.` };
      const list = sessions.slice(0, 5).map(s =>
        `• ${s.user?.name || s.userName || 'Anonymous'} — ${s.fromName} → ${s.toName}`
      ).join('\n');
      return {
        answer: `📊 **Active Navigation Sessions: ${sessions.length}**\n\n${list}${sessions.length > 5 ? `\n…and ${sessions.length - 5} more.` : ''}\n\nView full details in **[Admin Overview →](/admin/overview)**.`,
      };
    }

    case 'admin_crowd': {
      if (!admin) return { answer: `⛔ This information is only available to administrators.` };
      const reports = await CrowdReport.find({}).sort('-reportedAt').limit(5);
      const high = reports.filter(r => r.crowdLevel === 'high').length;
      const list = reports.map(r => `• ${r.location} (Floor ${r.floor}) — ${r.crowdLevel.toUpperCase()}`).join('\n');
      return {
        answer: `👥 **Recent Crowd Reports (last 5):**\n${list || 'No reports yet.'}\n\n${high > 0 ? `🔴 ${high} HIGH-crowd location(s) reported.` : '✅ No high-crowd alerts.'}\n\nManage in **[Crowd Monitoring →](/admin/crowd)**.`,
      };
    }

    case 'admin_analytics': {
      if (!admin) return { answer: `⛔ This information is only available to administrators.` };
      const today = new Date(); today.setHours(0,0,0,0);
      const [total, todayCount] = await Promise.all([
        NavigationHistory.countDocuments(),
        NavigationHistory.countDocuments({ createdAt: { $gte: today } }),
      ]);
      return {
        answer: `📈 **Navigation Analytics:**\n• Total navigations (all-time): **${total}**\n• Today's navigations: **${todayCount}**\n\nView full analytics in **[Hospital Overview →](/admin/overview)**.`,
      };
    }

    case 'admin_elevators': {
      if (!admin) return { answer: `⛔ This information is only available to administrators.` };
      const elevators = await ElevatorDevice.find({});
      const list = elevators.map(e => {
        const icon = e.status === 'working' ? '✅' : e.status === 'out_of_service' ? '🚫' : '🔧';
        return `• ${e.name} — ${icon} ${e.status.replace('_', ' ')}`;
      }).join('\n');
      return {
        answer: `🛗 **Elevator Status:**\n${list || 'No elevator devices registered.'}\n\nManage in **[Elevator Monitor →](/admin/elevators)**.`,
      };
    }

    default: {
      // Try a fuzzy search across locations
      const keywords = q.replace(/where is|find|how to|navigate to|show me/gi, '').trim();
      if (keywords.length > 2) {
        const loc = await Location.findOne({
          $or: [
            { name: { $regex: keywords, $options: 'i' } },
            { code: { $regex: keywords.replace(/\s+/g, '-').toUpperCase(), $options: 'i' } },
            { type: { $regex: keywords, $options: 'i' } },
          ]
        });
        if (loc) {
          return {
            answer: `📍 **${loc.name}** is located on **Floor ${loc.floor}**.\n\nUse **[Navigation Map →](/map)** to get directions.`,
            navigateTo: loc.code,
          };
        }
      }
      return {
        answer: `🤔 I'm sorry, I couldn't find information about that in the hospital system.\n\nI can help you with:\n• Finding departments and rooms\n• Doctor information\n• Emergency, ICU, Pharmacy locations\n• Navigation directions\n• Wheelchair-accessible routes\n\nTry rephrasing your question, or visit **Reception on Floor 1** for personal assistance.`,
        suggestions: ['Find Emergency Room', 'Find a doctor', 'What facilities are available?', 'Show hospital departments'],
      };
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Route: POST /api/chatbot/query                                      */
/* ------------------------------------------------------------------ */
router.post('/query', optionalAuth, async (req, res) => {
  try {
    const { message, conversationHistory } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const intent = classifyIntent(message);
    const response = await handleIntent(intent, message, req);

    res.json({
      intent,
      answer: response.answer,
      suggestions: response.suggestions || [],
      navigateTo: response.navigateTo || null,
      location: response.location || null,
      isAdminResponse: ['admin_sessions','admin_crowd','admin_analytics','admin_elevators'].includes(intent),
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('Chatbot error:', err);
    res.status(500).json({
      answer: '⚠️ The Hospital Assistant is temporarily unavailable. Please try again or visit Reception for help.',
      suggestions: [],
    });
  }
});

/* ------------------------------------------------------------------ */
/*  Route: GET /api/chatbot/suggestions  — initial quick suggestions    */
/* ------------------------------------------------------------------ */
router.get('/suggestions', optionalAuth, async (req, res) => {
  const admin = isAdmin(req);
  const user = [
    { text: 'Find Emergency Room',           label: '🚨 Emergency' },
    { text: 'Where is the Pharmacy?',        label: '💊 Pharmacy' },
    { text: 'Find ICU',                      label: '❤️ ICU' },
    { text: 'Find a doctor',                 label: '👨‍⚕️ Doctor' },
    { text: 'Find OPD Registration',         label: '📝 OPD' },
    { text: 'Show wheelchair-friendly route',label: '♿ Wheelchair' },
    { text: 'What facilities are available?',label: '🏥 Facilities' },
    { text: 'What are the visiting hours?',  label: '🕐 Hours' },
    { text: 'How does A* algorithm work?',   label: '🧮 A* Algorithm' },
    { text: 'What is ICU?',                  label: '❓ What is ICU?' },
  ];
  const adminExtra = [
    { text: 'How many active navigation sessions?', label: '📊 Sessions' },
    { text: 'Show crowd reports',                   label: '👥 Crowd' },
    { text: 'Show navigation analytics',            label: '📈 Analytics' },
    { text: 'Show elevator status',                 label: '🛗 Elevators' },
  ];
  res.json({ suggestions: admin ? [...user, ...adminExtra] : user });
});

module.exports = router;
