/**
 * Automated Verification Script for Milestone 1, Task 1.4:
 * Next.js Role-Based Navigation & Auth Context (JSX)
 * Standard JavaScript (CommonJS)
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { app } = require('../app');
const { connectDB } = require('../config/db');
const { User } = require('../models/User.model');

const TEST_PORT = 5098;
const API_BASE = `http://localhost:${TEST_PORT}`;

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

function logPass(desc) {
  console.log(`  ${colors.green}✓ PASS:${colors.reset} ${desc}`);
}

function logFail(desc, err) {
  console.error(`  ${colors.red}✗ FAIL:${colors.reset} ${desc}`);
  if (err) console.error(`    ${colors.red}Error:${colors.reset}`, err);
}

function logSection(title) {
  console.log(`\n${colors.bold}${colors.cyan}=== ${title} ===${colors.reset}`);
}

async function runTests() {
  console.log(`\n${colors.bold}================================================================`);
  console.log(`  Milestone 1, Task 1.4: Frontend Auth & RBAC Integration Test  `);
  console.log(`  Target: Next.js AuthContext & Express RBAC Middleware (JS)    `);
  console.log(`================================================================${colors.reset}`);

  let server;
  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      logPass(message);
      passedCount++;
    } else {
      logFail(message, new Error('Assertion failed'));
      failedCount++;
    }
  }

  try {
    // 1. Connect DB
    await connectDB();
    assert(mongoose.connection.readyState === 1, 'MongoDB Atlas connection established');

    // 2. Start HTTP Server
    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        console.log(`  [Test Server]: Running on ${API_BASE}`);
        resolve();
      });
    });

    const timestamp = Date.now();
    const rolesToTest = [
      'investor',
      'asset_manager',
      'compliance_officer',
      'legal_officer',
      'auditor',
      'admin',
    ];

    const testUsers = {};

    // 3. Test Registration for all 6 Roles
    logSection('1. Registration Flow Across All 6 Roles (PRD Section 6)');
    for (const role of rolesToTest) {
      const email = `test.${role}.${timestamp}@rwa.test`;
      const payload = {
        fullName: `Test ${role.replace('_', ' ').toUpperCase()}`,
        email,
        password: 'Password123!',
        phone: '+15550001122',
        role,
      };

      const res = await fetch(`${API_BASE}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await res.json();
      assert(res.status === 201 && body.success === true, `Registration succeeded for role: ${role}`);
      assert(body.data.user.role === role, `Returned user profile has correct role: ${role}`);
      assert(body.data.tokens.accessToken && body.data.tokens.refreshToken, `JWT Access & Refresh tokens issued for ${role}`);

      testUsers[role] = {
        credentials: { email, password: 'Password123!' },
        user: body.data.user,
        tokens: body.data.tokens,
      };
    }

    // 4. Test Login & Persistent Session Hydration
    logSection('2. Login API & Session Hydration (/api/v1/auth/login, /me)');
    for (const role of rolesToTest) {
      const userObj = testUsers[role];
      const loginRes = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userObj.credentials),
      });

      const loginBody = await loginRes.json();
      assert(loginRes.status === 200 && loginBody.success === true, `Login authenticated for ${role}`);
      assert(loginBody.data.user.email === userObj.credentials.email, `User profile matched on login`);

      // Test /me endpoint with Bearer access token
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${loginBody.data.tokens.accessToken}` },
      });
      const meBody = await meRes.json();
      assert(meRes.status === 200 && meBody.success === true, `Persistent session hydrated via /me for ${role}`);
      assert(meBody.data.role === role, `Profile role verified via /me: ${role}`);
    }

    // 5. Test Token Refresh Flow
    logSection('3. Token Refresh Mechanism (/api/v1/auth/refresh)');
    const sampleUser = testUsers['investor'];
    const refreshRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: sampleUser.tokens.refreshToken }),
    });
    const refreshBody = await refreshRes.json();
    assert(refreshRes.status === 200 && refreshBody.success === true, 'Token refresh succeeded with valid refreshToken');
    assert(refreshBody.data.accessToken && refreshBody.data.refreshToken, 'New token pair generated successfully');

    // 6. Test Role-Based Segregation (Positive and Negative RBAC tests)
    logSection('4. Frontend-to-Backend RBAC Verification (Strict Role Segregation)');
    
    // 6a. Investor accessing /test/investor-only -> 200 OK
    const invAccessRes = await fetch(`${API_BASE}/api/v1/auth/test/investor-only`, {
      headers: { Authorization: `Bearer ${testUsers['investor'].tokens.accessToken}` },
    });
    const invAccessBody = await invAccessRes.json();
    assert(invAccessRes.status === 200 && invAccessBody.success === true, 'Investor allowed to access /test/investor-only (200 OK)');

    // 6b. Investor accessing /test/admin-only -> 403 Forbidden
    const invDeniedRes = await fetch(`${API_BASE}/api/v1/auth/test/admin-only`, {
      headers: { Authorization: `Bearer ${testUsers['investor'].tokens.accessToken}` },
    });
    const invDeniedBody = await invDeniedRes.json();
    assert(invDeniedRes.status === 403 && invDeniedBody.success === false, 'Investor correctly blocked from /test/admin-only (403 Forbidden)');
    assert(invDeniedBody.error.code === 'INSUFFICIENT_PERMISSIONS', 'Error code is INSUFFICIENT_PERMISSIONS');

    // 6c. Asset Manager accessing /test/manager-only -> 200 OK
    const mgrAccessRes = await fetch(`${API_BASE}/api/v1/auth/test/manager-only`, {
      headers: { Authorization: `Bearer ${testUsers['asset_manager'].tokens.accessToken}` },
    });
    assert(mgrAccessRes.status === 200, 'Asset Manager allowed to access /test/manager-only (200 OK)');

    // 6d. Asset Manager accessing /test/investor-only -> 403 Forbidden
    const mgrDeniedRes = await fetch(`${API_BASE}/api/v1/auth/test/investor-only`, {
      headers: { Authorization: `Bearer ${testUsers['asset_manager'].tokens.accessToken}` },
    });
    assert(mgrDeniedRes.status === 403, 'Asset Manager correctly blocked from /test/investor-only (403 Forbidden)');

    // 6e. Compliance Officer accessing /test/compliance-only -> 200 OK
    const compAccessRes = await fetch(`${API_BASE}/api/v1/auth/test/compliance-only`, {
      headers: { Authorization: `Bearer ${testUsers['compliance_officer'].tokens.accessToken}` },
    });
    assert(compAccessRes.status === 200, 'Compliance Officer allowed to access /test/compliance-only (200 OK)');

    // 6f. Admin accessing /test/admin-only -> 200 OK
    const adminAccessRes = await fetch(`${API_BASE}/api/v1/auth/test/admin-only`, {
      headers: { Authorization: `Bearer ${testUsers['admin'].tokens.accessToken}` },
    });
    assert(adminAccessRes.status === 200, 'Platform Admin allowed to access /test/admin-only (200 OK)');

    // 7. Cleanup Test Users
    logSection('5. Test Data Clean-Up');
    const emailsToDelete = Object.values(testUsers).map((u) => u.credentials.email);
    const deleteResult = await User.deleteMany({ email: { $in: emailsToDelete } });
    assert(deleteResult.deletedCount === 6, `Cleaned up 6 temporary test user documents`);

    // Summary
    logSection('Test Run Summary');
    console.log(`  Total Passed: ${colors.green}${passedCount}${colors.reset}`);
    console.log(`  Total Failed: ${failedCount === 0 ? colors.green : colors.red}${failedCount}${colors.reset}`);

    if (failedCount === 0) {
      console.log(`\n${colors.green}${colors.bold}  ★ ALL 1.4 FRONTEND AUTH & RBAC INTEGRATION TESTS PASSED! ★${colors.reset}\n`);
    } else {
      throw new Error(`${failedCount} test assertions failed.`);
    }
  } catch (error) {
    console.error('\nTest execution error:', error);
    process.exitCode = 1;
  } finally {
    if (server) {
      server.close();
      console.log('  [Test Server]: Closed');
    }
    await mongoose.connection.close();
    console.log('  [MongoDB]: Connection closed\n');
  }
}

runTests();
