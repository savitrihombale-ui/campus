require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const os = require('os');
const path = require('path');

const app = express();

// CORS — allow local dev and Vercel deployment origins (same-origin requests omit Origin)
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:3000',
  process.env.BASE_URL,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null,
].filter(Boolean));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin) || /\.vercel\.app$/.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploads (on Vercel serverless, runtime uploads live in os.tmpdir()/uploads)
if (process.env.VERCEL) {
  app.use('/uploads', express.static(path.join(os.tmpdir(), 'uploads')));
}
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Cached MongoDB connection for serverless & local runs
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hospital_navigator';
let cached = global._mongooseCache;
if (!cached) {
  cached = global._mongooseCache = { conn: null, promise: null };
}

async function connectDB() {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGO_URI, { bufferCommands: false, maxPoolSize: 10 })
      .then((m) => {
        console.log('MongoDB connected');
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

// Health check
app.get('/api/health', async (req, res) => {
  let dbConnected = mongoose.connection.readyState === 1;
  if (!dbConnected && process.env.MONGODB_URI) {
    try {
      await connectDB();
      dbConnected = mongoose.connection.readyState === 1;
    } catch {}
  }
  res.json({
    status: 'OK',
    message: 'Hospital Navigator API running',
    dbConnected,
    timestamp: new Date(),
  });
});

// Ensure MongoDB is connected before handling API routes
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    res.status(500).json({ message: 'Database connection failed' });
  }
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/departments', require('./routes/departments'));
app.use('/api/floors', require('./routes/floors'));
app.use('/api/locations', require('./routes/locations'));
app.use('/api/pathways', require('./routes/pathways'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/qrcodes', require('./routes/qrcodes'));
app.use('/api/facilities', require('./routes/facilities'));
app.use('/api/navigation', require('./routes/navigation'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/contact', require('./routes/contact'));

// ── 5 Advanced Admin Features ──
app.use('/api/crowd',     require('./routes/crowd'));
app.use('/api/cameras',   require('./routes/cameras'));
app.use('/api/elevators', require('./routes/elevators'));
app.use('/api/positions', require('./routes/positions'));
app.use('/api/risks',     require('./routes/risks'));
app.use('/api/sessions',       require('./routes/sessions'));
app.use('/api/chatbot',        require('./routes/chatbot'));
app.use('/api/ward-emergency', require('./routes/wardEmergency'));
app.use('/api/notifications', require('./routes/notifications'));

// Start HTTP server only when run directly in local development (not on Vercel serverless)
if (require.main === module && !process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch((err) => {
      console.error('MongoDB connection failed:', err.message);
      process.exit(1);
    });
}

module.exports = app;
