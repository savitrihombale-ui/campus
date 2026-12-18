const mongoose = require('mongoose');
const User = require('./models/User');
const ContactMessage = require('./models/ContactMessage');

mongoose.connect('mongodb://localhost:27017/hospital_navigator').then(async () => {
  // Check admin user exists
  const admin = await User.findOne({ email: 'admin@hospital.com' });
  console.log('Admin found:', !!admin, 'role:', admin?.role);

  // Test password compare
  if (admin) {
    const match = await admin.comparePassword('Admin@123');
    console.log('Password match:', match);
  }

  // Check messages
  const msgs = await ContactMessage.find({});
  console.log('Messages in DB:', msgs.length);
  msgs.forEach(m => console.log(' -', m.name, '|', m.subject, '|', m.status));

  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
