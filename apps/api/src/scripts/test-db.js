const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../models/User.model');

/**
 * Basic database connectivity test script (Standard JavaScript).
 * Verifies connection and ensures User model can be queried without creating test records.
 */
async function testDatabase() {
  console.log('--- Starting MongoDB Connectivity & User Model Test (JavaScript) ---');

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('FAIL: MONGODB_URI is not set in apps/api/.env');
    process.exit(1);
  }

  try {
    console.log('Attempting to connect to MongoDB Atlas...');
    await connectDB();

    console.log('SUCCESS: Connected to MongoDB Atlas!');
    console.log(`Database Name: ${mongoose.connection.name}`);
    console.log(`Connection State: ${mongoose.connection.readyState === 1 ? 'READY (1)' : mongoose.connection.readyState}`);

    // Verify User model exists and can perform count query
    console.log('Verifying User model integrity...');
    const userCount = await User.countDocuments();
    console.log(`SUCCESS: User model queried successfully. Existing user count: ${userCount}`);

    // Verify model indexes
    const indexes = await User.listIndexes();
    console.log(
      'SUCCESS: User collection indexes verified:',
      indexes.map((idx) => Object.keys(idx.key).join(', '))
    );

    await disconnectDB();
    console.log('--- Database Verification Test PASSED ---');
    process.exit(0);
  } catch (error) {
    console.error('FAIL: Database connectivity test failed.');
    console.error('Error details:', error.message);
    process.exit(1);
  }
}

testDatabase();
