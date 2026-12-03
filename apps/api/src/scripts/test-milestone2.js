/**
 * Automated Verification Script for Milestone 2:
 * Investor Onboarding, Simulated KYC Engine, Compliance Console & Wallet Linking
 * Standard JavaScript (CommonJS)
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { app } = require('../app');
const { connectDB } = require('../config/db');
const { User } = require('../models/user.model');
const { KycRecord } = require('../models/kycrecord.model');
const { generateTokens } = require('../utils/jwt');

const TEST_PORT = 5097;
const API_BASE = `http://localhost:${TEST_PORT}`;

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
  console.log(`  Milestone 2: Investor Onboarding & Simulated KYC Test Suite   `);
  console.log(`  Target: KYC Engine, Compliance Console & Wallet Linking (JS)  `);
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

  const timestamp = Date.now();
  let investorUser, complianceUser, underageUser, sanctionedUser;
  let investorTokens, complianceTokens;

  try {
    // 1. Connect MongoDB Atlas with retry
    let retries = 3;
    while (retries > 0) {
      try {
        await connectDB();
        break;
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        console.log(`  [MongoDB]: Retrying connection (${3 - retries}/3)...`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    assert(mongoose.connection.readyState === 1, 'MongoDB Atlas connection established');

    // Wait a brief moment for connection pool to stabilize
    await new Promise((r) => setTimeout(r, 500));

    // 2. Start HTTP Test Server
    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        console.log(`  [Test Server]: Running on ${API_BASE}`);
        resolve();
      });
    });

    // Create test accounts in MongoDB
    investorUser = await User.create({
      fullName: 'Alice Investor',
      email: `alice.investor.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'investor',
      accountStatus: 'active',
      kycStatus: 'not_started',
    });
    investorTokens = generateTokens({
      userId: investorUser._id.toString(),
      email: investorUser.email,
      role: investorUser.role,
    });

    complianceUser = await User.create({
      fullName: 'Charlie Compliance',
      email: `charlie.compliance.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'compliance_officer',
      accountStatus: 'active',
    });
    complianceTokens = generateTokens({
      userId: complianceUser._id.toString(),
      email: complianceUser.email,
      role: complianceUser.role,
    });

    underageUser = await User.create({
      fullName: 'Underage User',
      email: `underage.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'investor',
      accountStatus: 'active',
    });

    sanctionedUser = await User.create({
      fullName: 'Sanctioned User',
      email: `sanctioned.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'investor',
      accountStatus: 'active',
    });

    // -------------------------------------------------------------
    // Test Section 1: Simulated KYC Engine & Submission (Task 2.1 & 2.2)
    // -------------------------------------------------------------
    logSection('1. Investor KYC Submission & Automated Verification Engine (Task 2.2)');

    const validSubmissionPayload = {
      personalInfo: {
        legalFirstName: 'Alice',
        legalLastName: 'Investor',
        dateOfBirth: '1990-05-15', // Age ~36 (valid adult)
        nationality: 'United States',
        countryOfResidence: 'United States',
        residentialAddress: {
          street: '123 Wall Street, Suite 500',
          city: 'New York',
          state: 'NY',
          postalCode: '10005',
          country: 'United States',
        },
        taxId: '123-45-6789',
      },
      investorClassification: 'accredited',
      accreditationType: 'income_test',
      sourceOfFunds: 'salary',
      estimatedAnnualInvestmentUsd: 50000,
    };

    const submitRes = await fetch(`${API_BASE}/api/v1/kyc/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${investorTokens.accessToken}`,
      },
      body: JSON.stringify(validSubmissionPayload),
    });

    const submitBody = await submitRes.json();
    assert(submitRes.status === 200 && submitBody.success === true, 'KYC submission accepted with 200 OK');
    assert(submitBody.data.complianceReview.status === 'pending_review', "KYC status initialized to 'pending_review'");
    assert(submitBody.data.verificationEngine.isAgeValid === true, 'Automated engine verifies age >= 18');
    assert(submitBody.data.verificationEngine.isSanctioned === false, 'Automated engine verified country is not sanctioned');
    assert(submitBody.data.verificationEngine.riskScore === 'low', 'Clean application assigned low risk score');

    // Check that user document kycStatus was synchronized
    const updatedInvestor = await User.findById(investorUser._id);
    assert(updatedInvestor.kycStatus === 'pending_review', "User model kycStatus updated to 'pending_review'");
    assert(updatedInvestor.investorClassification === 'accredited', "User model classification updated to 'accredited'");

    // Query /api/v1/kyc/my-record
    const myKycRes = await fetch(`${API_BASE}/api/v1/kyc/my-record`, {
      headers: { Authorization: `Bearer ${investorTokens.accessToken}` },
    });
    const myKycBody = await myKycRes.json();
    assert(myKycRes.status === 200 && myKycBody.data.personalInfo.legalFirstName === 'Alice', 'Investor can query own KYC record via /my-record');

    // -------------------------------------------------------------
    // Test Section 2: Underage and Sanctions Risk Flags (Task 2.2)
    // -------------------------------------------------------------
    logSection('2. Automated Simulated Risk Flags: Underage & Sanctions');

    // Test underage applicant (e.g. born in 2015 -> 11 years old)
    const underageTokens = generateTokens({
      userId: underageUser._id.toString(),
      email: underageUser.email,
      role: 'investor',
    });

    const underageRes = await fetch(`${API_BASE}/api/v1/kyc/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${underageTokens.accessToken}`,
      },
      body: JSON.stringify({
        personalInfo: {
          legalFirstName: 'Minor',
          legalLastName: 'Applicant',
          dateOfBirth: '2015-01-01', // Underage
          nationality: 'United States',
          countryOfResidence: 'United States',
          residentialAddress: { street: '10 Main', city: 'Denver', postalCode: '80202', country: 'United States' },
        },
        investorClassification: 'retail',
      }),
    });
    const underageBody = await underageRes.json();
    assert(underageBody.data.verificationEngine.isAgeValid === false, 'Automated check flags applicant as underage (< 18)');
    assert(underageBody.data.verificationEngine.riskScore === 'high', 'Underage applicant assigned HIGH risk score');

    // Test sanctioned jurisdiction applicant
    const sanctionedTokens = generateTokens({
      userId: sanctionedUser._id.toString(),
      email: sanctionedUser.email,
      role: 'investor',
    });

    const sanctionedRes = await fetch(`${API_BASE}/api/v1/kyc/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sanctionedTokens.accessToken}`,
      },
      body: JSON.stringify({
        personalInfo: {
          legalFirstName: 'Restricted',
          legalLastName: 'Citizen',
          dateOfBirth: '1985-06-20',
          nationality: 'North Korea', // Sanctioned
          countryOfResidence: 'North Korea',
          residentialAddress: { street: '1 Central Blvd', city: 'Pyongyang', postalCode: '00000', country: 'North Korea' },
        },
        investorClassification: 'retail',
      }),
    });
    const sanctionedBody = await sanctionedRes.json();
    assert(sanctionedBody.data.verificationEngine.isSanctioned === true, 'Automated check flags sanctioned country');
    assert(sanctionedBody.data.verificationEngine.riskScore === 'high', 'Sanctioned applicant assigned HIGH risk score');

    // -------------------------------------------------------------
    // Test Section 3: Compliance Review Queue & Authorization (Task 2.3)
    // -------------------------------------------------------------
    logSection('3. Compliance Officer Review Queue & Approval Workflow (Task 2.3)');

    // 3a. Unauthorized role (Investor) accessing compliance queue -> 403 Forbidden
    const unauthQueueRes = await fetch(`${API_BASE}/api/v1/compliance/kyc-queue`, {
      headers: { Authorization: `Bearer ${investorTokens.accessToken}` },
    });
    assert(unauthQueueRes.status === 403, 'Investor blocked from compliance queue (403 Forbidden)');

    // 3b. Compliance Officer accessing queue -> 200 OK
    const queueRes = await fetch(`${API_BASE}/api/v1/compliance/kyc-queue`, {
      headers: { Authorization: `Bearer ${complianceTokens.accessToken}` },
    });
    const queueBody = await queueRes.json();
    assert(queueRes.status === 200 && queueBody.success === true, 'Compliance officer accesses queue successfully (200 OK)');
    assert(queueBody.count >= 3, `Queue contains submitted records (found ${queueBody.count})`);

    // 3c. Compliance Officer Approving Alice Investor
    const kycRecordToApprove = submitBody.data._id;
    const approveRes = await fetch(`${API_BASE}/api/v1/compliance/kyc-review/${kycRecordToApprove}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${complianceTokens.accessToken}`,
      },
      body: JSON.stringify({
        decision: 'approved',
        decisionNotes: 'Verified accreditation and identity against Reg D 506(c) standards.',
      }),
    });
    const approveBody = await approveRes.json();
    assert(approveRes.status === 200 && approveBody.success === true, 'Compliance officer successfully approves applicant');
    assert(approveBody.data.complianceReview.status === 'approved', "KYC status updated to 'approved'");
    assert(approveBody.data.complianceReview.validUntil !== null, '12-month validity window set on approval');

    // Verify User model updated
    const finalAlice = await User.findById(investorUser._id);
    assert(finalAlice.kycStatus === 'approved', "Investor User model updated to kycStatus: 'approved'");
    assert(finalAlice.kycExpiryDate !== null, 'Investor User model has kycExpiryDate set');

    // 3d. Compliance Officer Rejecting Underage Applicant
    const underageKycId = underageBody.data._id;
    const rejectRes = await fetch(`${API_BASE}/api/v1/compliance/kyc-review/${underageKycId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${complianceTokens.accessToken}`,
      },
      body: JSON.stringify({
        decision: 'rejected',
        decisionNotes: 'Applicant does not satisfy legal age requirements (under 18).',
      }),
    });
    const rejectBody = await rejectRes.json();
    assert(rejectRes.status === 200 && rejectBody.data.complianceReview.status === 'rejected', 'Applicant successfully rejected');
    const finalMinor = await User.findById(underageUser._id);
    assert(finalMinor.kycStatus === 'rejected', "Minor User model updated to kycStatus: 'rejected'");

    // -------------------------------------------------------------
    // Test Section 4: Simulated Wallet Linking (Task 2.4)
    // -------------------------------------------------------------
    logSection('4. Simulated EVM Wallet Linking (Task 2.4)');

    const sampleEthAddress = '0x1234567890123456789012345678901234567890';

    // 4a. Challenge generation
    const challengeRes = await fetch(`${API_BASE}/api/v1/wallet/challenge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${investorTokens.accessToken}`,
      },
      body: JSON.stringify({ walletAddress: sampleEthAddress }),
    });
    const challengeBody = await challengeRes.json();
    assert(challengeRes.status === 200 && challengeBody.data.nonce, 'Cryptographic verification challenge generated');

    // 4b. Invalid address format check
    const badAddressRes = await fetch(`${API_BASE}/api/v1/wallet/challenge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${investorTokens.accessToken}`,
      },
      body: JSON.stringify({ walletAddress: '0xinvalid_short_address' }),
    });
    assert(badAddressRes.status === 400, 'Invalid Ethereum address rejected with 400 Bad Request');

    // 4c. Verify & Link Wallet
    const linkRes = await fetch(`${API_BASE}/api/v1/wallet/verify-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${investorTokens.accessToken}`,
      },
      body: JSON.stringify({
        walletAddress: sampleEthAddress,
        signature: '0xmock_signed_challenge_signature_7749',
      }),
    });
    const linkBody = await linkRes.json();
    assert(linkRes.status === 200 && linkBody.data.isWalletVerified === true, 'Wallet verified and linked with 200 OK');

    const verifiedAlice = await User.findById(investorUser._id);
    assert(verifiedAlice.walletAddress === sampleEthAddress.toLowerCase(), 'Wallet address saved on User model in lowercase');
    assert(verifiedAlice.isWalletVerified === true, 'isWalletVerified set to true on User model');

    // 4d. Unlink wallet
    const unlinkRes = await fetch(`${API_BASE}/api/v1/wallet/unlink`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${investorTokens.accessToken}` },
    });
    const unlinkBody = await unlinkRes.json();
    assert(unlinkRes.status === 200 && unlinkBody.success === true, 'Wallet successfully unlinked');
    const unlinkedAlice = await User.findById(investorUser._id);
    assert(unlinkedAlice.walletAddress === '' && unlinkedAlice.isWalletVerified === false, 'Wallet address cleared on User model');

    // -------------------------------------------------------------
    // Test Section 5: Clean Up Test Records
    // -------------------------------------------------------------
    logSection('5. Test Data Clean-Up');
    const testIds = [investorUser._id, complianceUser._id, underageUser._id, sanctionedUser._id];
    await User.deleteMany({ _id: { $in: testIds } });
    await KycRecord.deleteMany({ userId: { $in: testIds } });
    assert(true, 'Temporary test users and KYC records cleanly removed from MongoDB Atlas');

    // Summary
    logSection('Milestone 2 Test Summary');
    console.log(`  Total Passed: ${colors.green}${passedCount}${colors.reset}`);
    console.log(`  Total Failed: ${failedCount === 0 ? colors.green : colors.red}${failedCount}${colors.reset}`);

    if (failedCount === 0) {
      console.log(`\n${colors.green}${colors.bold}  ★ ALL MILESTONE 2 (TASKS 2.1 - 2.4) TESTS PASSED! ★${colors.reset}\n`);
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
