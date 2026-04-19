const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const labEntryRoutes = require('./routes/labEntries');
const messageRoutes = require('./routes/messages');
const reminderRoutes = require('./routes/reminders');
const reportRoutes = require('./routes/reports');
const adminRoutes = require('./routes/admin');

const app = express();

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan('dev'));

// CORS - Allow web portal, local dev, and Electron kiosk
const allowedOrigins = [
  'http://localhost:5173',           // Vite dev
  'http://localhost:3000',           // Electron kiosk
  process.env.CLIENT_URL,            // Deployed web portal (Vercel)
].filter(Boolean);

app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (Electron, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
    // In production, also allow any vercel preview URLs
    if (origin.endsWith('.vercel.app')) return callback(null, true);
    callback(null, true); // Allow all for now during setup
  },
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/lab-entries', labEntryRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve frontend static files in production
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '../client/dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

async function startServer() {
  let mongoUri = process.env.MONGODB_URI;

  // Try connecting to external MongoDB first
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
    console.log('✅ Connected to MongoDB');
  } catch (err) {
    console.log('⚠️  External MongoDB not available, starting in-memory MongoDB...');
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    mongoUri = mongod.getUri();
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to in-memory MongoDB');
    console.log('📋 Note: Data will be lost on restart. Use external MongoDB for persistence.');

    // Auto-seed with sample data
    await seedDatabase();
  }

  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

async function seedDatabase() {
  const User = require('./models/User');
  const LabEntry = require('./models/LabEntry');
  const Message = require('./models/Message');
  const Reminder = require('./models/Reminder');

  const count = await User.countDocuments();
  if (count > 0) return;

  console.log('🌱 Seeding database with sample data...');

  const admin = await User.create({ name: 'Dr. Admin', email: 'admin@pselab.com', password: 'admin123', role: 'admin', department: 'Process System Engineering' });
  const faculty1 = await User.create({ name: 'Dr. Rajesh Kumar', email: 'rajesh@pselab.com', password: 'faculty123', role: 'faculty', department: 'Process System Engineering' });
  const faculty2 = await User.create({ name: 'Dr. Priya Sharma', email: 'priya@pselab.com', password: 'faculty123', role: 'faculty', department: 'Process System Engineering' });

  const studentData = [
    { name: 'Amit Patel', email: 'amit@pselab.com', studentId: 'PSE2024001', fac: faculty1._id },
    { name: 'Sneha Reddy', email: 'sneha@pselab.com', studentId: 'PSE2024002', fac: faculty1._id },
    { name: 'Rahul Singh', email: 'rahul@pselab.com', studentId: 'PSE2024003', fac: faculty1._id },
    { name: 'Ananya Gupta', email: 'ananya@pselab.com', studentId: 'PSE2024004', fac: faculty2._id },
    { name: 'Vikram Joshi', email: 'vikram@pselab.com', studentId: 'PSE2024005', fac: faculty2._id },
  ];

  const students = [];
  for (const s of studentData) {
    const stu = await User.create({ name: s.name, email: s.email, password: 'student123', role: 'student', department: 'Process System Engineering', studentId: s.studentId, assignedFaculty: s.fac });
    students.push(stu);
  }

  const now = new Date();
  const workDescs = ['Simulation model work', 'Data analysis', 'Literature review', 'MATLAB coding', 'Report writing', 'Experimental setup', 'Team meeting'];
  for (const stu of students) {
    for (let i = 1; i <= 5; i++) {
      const d = new Date(now); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
      const inT = new Date(d); inT.setHours(9 + Math.floor(Math.random()*3), Math.floor(Math.random()*60));
      const outT = new Date(d); outT.setHours(inT.getHours() + 2 + Math.floor(Math.random()*4), Math.floor(Math.random()*60));
      await LabEntry.create({ user: stu._id, date: d, inTime: inT, outTime: outT, duration: Math.round((outT-inT)/60000), status: 'out', workDone: workDescs[Math.floor(Math.random()*workDescs.length)] });
    }
  }

  await Message.create({ sender: faculty1._id, recipients: students.map(s=>s._id), recipientGroup: 'students', type: 'announcement', subject: 'Weekly Lab Meeting - Monday 10 AM', body: 'Dear students,\n\nWeekly lab meeting every Monday at 10 AM.\n\nBest regards,\nDr. Rajesh Kumar', priority: 'high' });
  await Message.create({ sender: admin._id, recipients: [...students.map(s=>s._id), faculty1._id, faculty2._id], recipientGroup: 'all', type: 'announcement', subject: 'Lab Safety Guidelines Update', body: 'Please review updated lab safety guidelines.\n\nRegards,\nAdmin', priority: 'urgent' });
  await Reminder.create({ user: students[0]._id, title: 'Submit Progress Report', content: 'Complete monthly progress report by Friday.', priority: 'high', dueDate: new Date(now.getTime() + 3*24*60*60*1000) });
  await Reminder.create({ user: students[0]._id, title: 'Read Paper on Process Optimization', content: 'Review: "Advanced Process Control Strategies"', priority: 'normal' });

  console.log('✅ Seed complete!');
  console.log('📋 Credentials: admin@pselab.com/admin123 | rajesh@pselab.com/faculty123 | amit@pselab.com/student123');
}

startServer();

module.exports = app;
