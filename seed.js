const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');
const LabEntry = require('./models/LabEntry');
const Message = require('./models/Message');
const Reminder = require('./models/Reminder');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await LabEntry.deleteMany({});
    await Message.deleteMany({});
    await Reminder.deleteMany({});
    console.log('Cleared existing data');

    // Create Admin
    const admin = await User.create({
      name: 'Dr. Admin',
      email: 'admin@pselab.com',
      password: 'admin123',
      role: 'admin',
      department: 'Process System Engineering',
      phone: '+91-9876543210'
    });
    console.log('Admin created: admin@pselab.com / admin123');

    // Create Faculty
    const faculty1 = await User.create({
      name: 'Dr. Rajesh Kumar',
      email: 'rajesh@pselab.com',
      password: 'faculty123',
      role: 'faculty',
      department: 'Process System Engineering',
      phone: '+91-9876543211'
    });

    const faculty2 = await User.create({
      name: 'Dr. Priya Sharma',
      email: 'priya@pselab.com',
      password: 'faculty123',
      role: 'faculty',
      department: 'Process System Engineering',
      phone: '+91-9876543212'
    });
    console.log('Faculty created: rajesh@pselab.com, priya@pselab.com / faculty123');

    // Create Students
    const students = [];
    const studentData = [
      { name: 'Amit Patel', email: 'amit@pselab.com', studentId: 'PSE2024001', faculty: faculty1._id },
      { name: 'Sneha Reddy', email: 'sneha@pselab.com', studentId: 'PSE2024002', faculty: faculty1._id },
      { name: 'Rahul Singh', email: 'rahul@pselab.com', studentId: 'PSE2024003', faculty: faculty1._id },
      { name: 'Ananya Gupta', email: 'ananya@pselab.com', studentId: 'PSE2024004', faculty: faculty2._id },
      { name: 'Vikram Joshi', email: 'vikram@pselab.com', studentId: 'PSE2024005', faculty: faculty2._id },
    ];

    for (const s of studentData) {
      const student = await User.create({
        name: s.name,
        email: s.email,
        password: 'student123',
        role: 'student',
        department: 'Process System Engineering',
        studentId: s.studentId,
        assignedFaculty: s.faculty
      });
      students.push(student);
    }
    console.log('Students created (password: student123)');

    // Create sample lab entries for the past 7 days
    const now = new Date();
    for (const student of students) {
      for (let i = 1; i <= 5; i++) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);

        const inHour = 9 + Math.floor(Math.random() * 3);
        const outHour = inHour + 2 + Math.floor(Math.random() * 4);

        const inTime = new Date(date);
        inTime.setHours(inHour, Math.floor(Math.random() * 60));

        const outTime = new Date(date);
        outTime.setHours(outHour, Math.floor(Math.random() * 60));

        const duration = Math.round((outTime - inTime) / (1000 * 60));

        const workDescriptions = [
          'Worked on simulation model for distillation column',
          'Data analysis for experiment results',
          'Literature review on process optimization',
          'MATLAB coding for control system design',
          'Report writing and documentation',
          'Experimental setup and calibration',
          'Team meeting and project discussion',
        ];

        await LabEntry.create({
          user: student._id,
          date,
          inTime,
          outTime,
          duration,
          status: 'out',
          workDone: workDescriptions[Math.floor(Math.random() * workDescriptions.length)]
        });
      }
    }
    console.log('Sample lab entries created');

    // Create sample messages
    await Message.create({
      sender: faculty1._id,
      recipients: students.map(s => s._id),
      recipientGroup: 'students',
      type: 'announcement',
      subject: 'Weekly Lab Meeting - Monday 10 AM',
      body: 'Dear students,\n\nPlease note that our weekly lab meeting will be held every Monday at 10 AM in the conference room. Attendance is mandatory.\n\nBest regards,\nDr. Rajesh Kumar',
      priority: 'high'
    });

    await Message.create({
      sender: admin._id,
      recipients: [...students.map(s => s._id), faculty1._id, faculty2._id],
      recipientGroup: 'all',
      type: 'announcement',
      subject: 'Lab Safety Guidelines Update',
      body: 'Dear all,\n\nPlease review the updated lab safety guidelines posted on the notice board. All members must comply with the new protocols starting next week.\n\nRegards,\nAdmin',
      priority: 'urgent'
    });
    console.log('Sample messages created');

    // Create sample reminders for students
    await Reminder.create({
      user: students[0]._id,
      title: 'Submit Progress Report',
      content: 'Complete and submit the monthly progress report to Dr. Rajesh by Friday.',
      priority: 'high',
      dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
    });

    await Reminder.create({
      user: students[0]._id,
      title: 'Read Paper on Process Optimization',
      content: 'Review the paper: "Advanced Process Control Strategies" from Journal of PSE.',
      priority: 'normal'
    });
    console.log('Sample reminders created');

    console.log('\n✅ Database seeded successfully!');
    console.log('\n📋 Login credentials:');
    console.log('  Admin:   admin@pselab.com / admin123');
    console.log('  Faculty: rajesh@pselab.com / faculty123');
    console.log('  Faculty: priya@pselab.com / faculty123');
    console.log('  Student: amit@pselab.com / student123');
    console.log('  Student: sneha@pselab.com / student123');
    console.log('  (all students use password: student123)');

    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
