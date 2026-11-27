# 🏥 Hospital Campus Navigator
## Smart Navigation System using A* Algorithm

A complete, production-quality hospital campus navigation web application.

---

## 📋 Prerequisites

Before running, make sure you have installed:
- **Node.js** v18+ — https://nodejs.org
- **MongoDB** running locally — https://www.mongodb.com/try/download/community
- **VS Code** (recommended)

---

## ⚡ Quick Start (Windows PowerShell)

### Step 1: Install Backend Dependencies
```powershell
cd "C:\Users\Hp\OneDrive\Desktop\Campus\backend"
npm install
```

### Step 2: Install Frontend Dependencies
```powershell
cd "C:\Users\Hp\OneDrive\Desktop\Campus\frontend"
npm install
```

### Step 3: Seed the Database (required first time)
Make sure MongoDB is running, then:
```powershell
cd "C:\Users\Hp\OneDrive\Desktop\Campus\backend"
node seed/seedData.js
```
Expected output: `=== SEED COMPLETE ===`

### Step 4: Start the Backend Server
Open a NEW PowerShell terminal:
```powershell
cd "C:\Users\Hp\OneDrive\Desktop\Campus\backend"
node server.js
```
Expected: `MongoDB connected` and `Server running on port 5000`

### Step 5: Start the Frontend Dev Server
Open ANOTHER NEW PowerShell terminal:
```powershell
cd "C:\Users\Hp\OneDrive\Desktop\Campus\frontend"
npm run dev
```
Expected: `Local: http://localhost:5173/`

### Step 6: Open in Browser
Navigate to: **http://localhost:5173**

---

## 🔐 Demo Credentials

| Role  | Email                    | Password     |
|-------|--------------------------|--------------|
| Admin | admin@hospital.com       | Admin@123    |
| User  | john@example.com         | Patient@123  |
| User  | priya@example.com        | Visitor@123  |

---

## 🗂️ Project Structure

```
Campus/
├── backend/
│   ├── models/          # Mongoose schemas (10 models)
│   ├── routes/          # Express API routes (10 route files)
│   ├── middleware/       # auth.js, adminOnly.js
│   ├── utils/
│   │   └── astar.js     # Real A* algorithm with min-heap
│   ├── seed/
│   │   └── seedData.js  # 50+ locations, pathways, doctors, etc.
│   ├── .env             # Environment config
│   └── server.js        # Express server entry
│
└── frontend/
    ├── public/
    │   └── images/      # Place landing-reference.png here
    └── src/
        ├── api/         # Axios API utility files
        ├── components/  # Navbar, Footer, HospitalMap SVG, etc.
        ├── context/     # AuthContext, NavigationContext
        ├── pages/       # 18 complete page components
        └── utils/       # A* client-side, helpers
```

---

## 🌟 Features Implemented

| # | Feature | Status |
|---|---------|--------|
| 1 | Smart QR Position Finder | ✅ Camera scan + manual + QR generator |
| 2 | A* Path Recovery | ✅ Real priority-queue A*, blocked path rerouting |
| 3 | Multi-Floor Navigation | ✅ 3 floors, elevator/stairs connections |
| 4 | Emergency Priority Navigation | ✅ 5 emergency types, A* routing |
| 5 | Wheelchair Navigation | ✅ Accessible-only paths, green display |
| 6 | Doctor Appointment Navigation | ✅ Search, book, navigate to room |
| 7 | Kannada & English Voice | ✅ Web Speech API, voice search |
| 8 | Multi-Destination Planner | ✅ Up to 8 stops, sequential A* |
| 9 | Nearest Facility Finder | ✅ 8 facility types, A* distance sorting |
| 10 | Admin Panel | ✅ Full CRUD, block/unblock corridors, QR gen |

---

## 🗄️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register user |
| POST | /api/auth/login | Login |
| GET | /api/doctors | List/search doctors |
| POST | /api/appointments | Book appointment |
| GET | /api/locations | All locations |
| GET | /api/pathways | All pathways |
| POST | /api/navigation/astar | Calculate A* route |
| POST | /api/navigation/multi | Multi-destination route |
| GET | /api/facilities/nearest | Nearest facility |
| POST | /api/qrcodes/generate/:id | Generate QR |
| POST | /api/qrcodes/scan | Decode QR |
| GET | /api/admin/stats | Admin statistics |

---

## 🖼️ Adding Your Landing Page Image

If you have your original first-page design image:
1. Copy it to: `frontend/public/images/landing-reference.png`
2. The hero section will use it as background automatically

---

## ⚙️ Environment Variables (backend/.env)

```
MONGODB_URI=mongodb://localhost:27017/hospital_navigator
JWT_SECRET=hospital_navigator_secret_2024_secure_key
PORT=5000
```

---

## ⚠️ Disclaimer

This is a **demonstration system for academic purposes only**.
All hospital data is sample data. Not a replacement for real hospital services or emergency procedures.
In emergencies, call **112**.
