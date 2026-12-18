require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();

// CORS
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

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

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'OK', message: 'Hospital Navigator API running', timestamp: new Date() }));

// Connect DB and start server
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/hospital_navigator';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
