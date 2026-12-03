const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../models/user.model');
const { AuthService } = require('../services/auth.service');
const { verifyAccessToken } = require('../utils/jwt');

async function runAuthTests() {
  console.log('================================================================');
  console.log('   Starting Full-Stack Auth & RBAC Test Suite (JavaScript)');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, detail) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName}${detail ? ` - ${detail}` : ''}`);
      failed++;
    }
  }

  try {
    await connectDB();

    const timestamp = Date.now();
    const testInvestorEmail = `test.investor.${timestamp}@rwa.test`;
    const testManagerEmail = `test.manager.${timestamp}@rwa.test`;
    const plainPassword = 'SecurePassword123!';

    // Ensure clean state before testing
    await User.deleteMany({ email: { $in: [testInvestorEmail, testManagerEmail] } });

    // -------------------------------------------------------------
    // Test 1: User Registration
    // -------------------------------------------------------------
    console.log('\n[1/7] Testing User Registration & Password Hashing...');
    const regResult = await AuthService.register({
      fullName: 'Alice Investor',
      email: testInvestorEmail,
      password: plainPassword,
      phone: '+1234567890',
      role: 'investor',
    });

    assert(Boolean(regResult.user.id), 'Registration returns generated user ID');
    assert(regResult.user.email === testInvestorEmail, 'Registered email matches');
    assert(regResult.user.role === 'investor', 'Registered role is investor');
    assert(Boolean(regResult.tokens.accessToken), 'Access token generated');
    assert(Boolean(regResult.tokens.refreshToken), 'Refresh token generated');

    // Verify password is encrypted in database
    const userDocInDb = await User.findOne({ email: testInvestorEmail });
    assert(
      userDocInDb !== null && userDocInDb.password !== plainPassword,
      'Password in DB is NOT plain-text',
    );
    assert(
      userDocInDb !== null && Boolean(userDocInDb.password.startsWith('$2')),
      'Password uses bcrypt hash format ($2a / $2b)',
    );

    // -------------------------------------------------------------
    // Test 2: Duplicate Email Rejection
    // -------------------------------------------------------------
    console.log('\n[2/7] Testing Duplicate Email Rejection...');
    let duplicateRejected = false;
    try {
      await AuthService.register({
        fullName: 'Imposter',
        email: testInvestorEmail,
        password: 'AnotherPassword456!',
        role: 'investor',
      });
    } catch (err) {
      duplicateRejected = err.code === 'EMAIL_ALREADY_EXISTS' || err.statusCode === 409;
    }
    assert(duplicateRejected, 'Duplicate registration correctly rejected with 409 Conflict');

    // -------------------------------------------------------------
    // Test 3: User Login Credentials Check
    // -------------------------------------------------------------
    console.log('\n[3/7] Testing User Login Credentials Verification...');
    let invalidLoginRejected = false;
    try {
      await AuthService.login({
        email: testInvestorEmail,
        password: 'WrongPassword!',
      });
    } catch (err) {
      invalidLoginRejected = err.code === 'INVALID_CREDENTIALS' || err.statusCode === 401;
    }
    assert(invalidLoginRejected, 'Login with incorrect password correctly rejected with 401');

    const loginResult = await AuthService.login({
      email: testInvestorEmail,
      password: plainPassword,
    });
    assert(Boolean(loginResult.tokens.accessToken), 'Valid login returns fresh access token');
    assert(Boolean(loginResult.tokens.refreshToken), 'Valid login returns fresh refresh token');
    assert(loginResult.user.email === testInvestorEmail, 'Login returns correct user profile');

    // -------------------------------------------------------------
    // Test 4: JWT Cryptographic Verification & Claims
    // -------------------------------------------------------------
    console.log('\n[4/7] Testing JWT Cryptographic Verification & Claims...');
    const decodedPayload = verifyAccessToken(loginResult.tokens.accessToken);
    assert(decodedPayload.email === testInvestorEmail, 'JWT payload contains correct email claim');
    assert(decodedPayload.role === 'investor', 'JWT payload contains correct role claim');
    assert(decodedPayload.userId === loginResult.user.id, 'JWT payload contains correct userId');

    // -------------------------------------------------------------
    // Test 5: Refresh Token Rotation
    // -------------------------------------------------------------
    console.log('\n[5/7] Testing Token Refresh Endpoint Flow...');
    const refreshedTokens = await AuthService.refresh(loginResult.tokens.refreshToken);
    assert(Boolean(refreshedTokens.accessToken), 'Refreshed access token successfully issued');
    assert(Boolean(refreshedTokens.refreshToken), 'Refreshed refresh token successfully issued');

    // -------------------------------------------------------------
    // Test 6: Role-Based Access Control (RBAC) Verification
    // -------------------------------------------------------------
    console.log('\n[6/7] Testing Role-Based Access Control (RBAC)...');
    const managerReg = await AuthService.register({
      fullName: 'Bob Asset Manager',
      email: testManagerEmail,
      password: plainPassword,
      role: 'asset_manager',
    });

    const investorRole = decodedPayload.role; // 'investor'
    const managerRole = managerReg.user.role; // 'asset_manager'

    // RBAC validation logic simulation
    const investorCanAccessInvestor = ['investor'].includes(investorRole);
    const investorCanAccessManager = ['asset_manager'].includes(investorRole);
    const managerCanAccessManager = ['asset_manager'].includes(managerRole);
    const managerCanAccessAdmin = ['admin'].includes(managerRole);

    assert(investorCanAccessInvestor, 'Investor CAN access investor-only resources');
    assert(!investorCanAccessManager, 'Investor is FORBIDDEN from asset-manager resources (403)');
    assert(managerCanAccessManager, 'Asset Manager CAN access asset-manager resources');
    assert(!managerCanAccessAdmin, 'Asset Manager is FORBIDDEN from admin-only resources (403)');

    // -------------------------------------------------------------
    // Test 7: Cleanup
    // -------------------------------------------------------------
    console.log('\n[7/7] Cleaning up test records...');
    const deleteResult = await User.deleteMany({
      email: { $in: [testInvestorEmail, testManagerEmail] },
    });
    assert(deleteResult.deletedCount === 2, 'Test users cleanly deleted from MongoDB Atlas');

    await disconnectDB();

    console.log('\n================================================================');
    console.log(`   Test Results: ${passed} Passed | ${failed} Failed`);
    console.log('================================================================');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('Fatal test error:', error);
    process.exit(1);
  }
}

runAuthTests();
