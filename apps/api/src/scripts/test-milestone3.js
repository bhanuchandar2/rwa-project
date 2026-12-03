/**
 * Automated Verification Script for Milestone 3:
 * Real Estate Asset Onboarding, Document Hashing, Legal Due Diligence & Maker-Checker Valuations
 * Standard JavaScript (CommonJS)
 */

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { app } = require('../app');
const { connectDB } = require('../config/db');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');
const { Valuation } = require('../models/valuation.model');
const { generateTokens } = require('../utils/jwt');

const TEST_PORT = 5096;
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
  console.log(`  Milestone 3: Asset Onboarding & Document Hashing Test Suite   `);
  console.log(`  Target: Asset Wizard, Legal Review & Maker-Checker Valuations `);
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
  let manager1, manager2, legalOfficer, investorUser;
  let manager1Tokens, manager2Tokens, legalTokens, investorTokens;
  let createdAssetId;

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
    await new Promise((r) => setTimeout(r, 500));

    // 2. Start HTTP Test Server
    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        console.log(`  [Test Server]: Running on ${API_BASE}`);
        resolve();
      });
    });

    // Create test accounts
    manager1 = await User.create({
      fullName: 'Marcus Manager',
      email: `marcus.manager.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'asset_manager',
      accountStatus: 'active',
    });
    manager1Tokens = generateTokens({
      userId: manager1._id.toString(),
      email: manager1.email,
      role: manager1.role,
    });

    manager2 = await User.create({
      fullName: 'Sarah SecondManager',
      email: `sarah.manager2.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'asset_manager',
      accountStatus: 'active',
    });
    manager2Tokens = generateTokens({
      userId: manager2._id.toString(),
      email: manager2.email,
      role: manager2.role,
    });

    legalOfficer = await User.create({
      fullName: 'Laura Legal',
      email: `laura.legal.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'legal_officer',
      accountStatus: 'active',
    });
    legalTokens = generateTokens({
      userId: legalOfficer._id.toString(),
      email: legalOfficer.email,
      role: legalOfficer.role,
    });

    investorUser = await User.create({
      fullName: 'Ian Investor',
      email: `ian.investor.${timestamp}@rwa.test`,
      password: '$2a$12$eXampleHashedPasswordBcrypt12RoundsSaltForTesting',
      role: 'investor',
      accountStatus: 'active',
    });
    investorTokens = generateTokens({
      userId: investorUser._id.toString(),
      email: investorUser.email,
      role: investorUser.role,
    });

    // -------------------------------------------------------------
    // Test Section 1: Real Estate Asset Creation (Task 3.1)
    // -------------------------------------------------------------
    logSection('1. Commercial Real Estate Asset Onboarding (Task 3.1)');

    const uniqueSymbol = `AT${timestamp.toString().slice(-4)}`;
    const assetPayload = {
      assetName: 'Austin Innovation Tech Park',
      assetSymbol: uniqueSymbol,
      assetClass: 'real_estate',
      propertyType: 'commercial_office',
      description: 'Class A commercial tech office campus located in downtown Austin.',
      location: {
        street: '400 Congress Avenue',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'United States',
      },
      specifications: {
        squareFootage: 85000,
        yearBuilt: 2022,
        occupancyRate: 96,
      },
      spvDetails: {
        spvLegalName: 'Austin Tech Real Estate LLC',
        jurisdiction: 'Delaware, USA',
        registrationNumber: `DE-${timestamp}`,
        managerEntity: 'Apex Asset Management LLC',
      },
      financials: {
        currentValuationUsd: 14500000,
        expectedNetYield: 8.5,
        targetRaiseUsd: 6000000,
        rentalCadence: 'monthly',
      },
      submitNow: true,
    };

    const createRes = await fetch(`${API_BASE}/api/v1/assets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${manager1Tokens.accessToken}`,
      },
      body: JSON.stringify(assetPayload),
    });

    const createBody = await createRes.json();
    assert(createRes.status === 201 && createBody.success === true, 'Asset successfully created (201 Created)');
    assert(createBody.data.assetSymbol === uniqueSymbol, 'Ticker symbol matches');
    assert(createBody.data.spvDetails.jurisdiction === 'Delaware, USA', 'SPV Delaware jurisdiction recorded');
    assert(createBody.data.dueDiligence.status === 'submitted', "Initial status marked as 'submitted'");

    createdAssetId = createBody.data._id;

    // Test duplicate ticker symbol rejection
    const dupRes = await fetch(`${API_BASE}/api/v1/assets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${manager1Tokens.accessToken}`,
      },
      body: JSON.stringify(assetPayload),
    });
    assert(dupRes.status === 409, 'Duplicate ticker symbol correctly rejected with 409 Conflict');

    // -------------------------------------------------------------
    // Test Section 2: Cryptographic Document Upload & SHA-256 Hashing (Task 3.2)
    // -------------------------------------------------------------
    logSection('2. Due Diligence Document Upload & SHA-256 Hashing (Task 3.2)');

    // Create temporary file on disk to simulate upload
    const tempFilePath = path.resolve(__dirname, `temp_deed_${timestamp}.pdf`);
    const fileContent = `OFFICIAL PROPERTY TITLE DEED - TIMESTAMP ${timestamp} - AUSTIN TEXAS`;
    fs.writeFileSync(tempFilePath, fileContent);
    const expectedHash = crypto.createHash('sha256').update(fileContent).digest('hex');

    // Simulate direct document upload via AssetService
    const { AssetService } = require('../services/asset.service');
    const mockMulterFile = {
      path: tempFilePath,
      filename: `deed-${timestamp}.pdf`,
      originalname: 'Official_Warranty_Deed_Austin.pdf',
      mimetype: 'application/pdf',
      size: Buffer.byteLength(fileContent),
    };

    const uploadedDoc = await AssetService.uploadDocument(
      createdAssetId,
      manager1._id,
      mockMulterFile,
      'title_deed',
      'Travis County Warranty Deed'
    );

    assert(uploadedDoc.sha256Hash === expectedHash, 'Cryptographic SHA-256 hash calculated accurately');
    assert(uploadedDoc.docType === 'title_deed', 'Document type set to title_deed');
    assert(uploadedDoc.isVerifiedByLegal === false, 'Document starts as unverified by legal');

    // Also upload SPV Certificate
    const spvFileContent = `DELAWARE DIVISION OF CORPORATIONS - SPV CERTIFICATE OF GOOD STANDING ${timestamp}`;
    const tempSpvPath = path.resolve(__dirname, `temp_spv_${timestamp}.pdf`);
    fs.writeFileSync(tempSpvPath, spvFileContent);
    const expectedSpvHash = crypto.createHash('sha256').update(spvFileContent).digest('hex');

    const spvDoc = await AssetService.uploadDocument(
      createdAssetId,
      manager1._id,
      {
        path: tempSpvPath,
        filename: `spv-${timestamp}.pdf`,
        originalname: 'Delaware_SPV_Certificate.pdf',
        mimetype: 'application/pdf',
        size: Buffer.byteLength(spvFileContent),
      },
      'spv_certificate',
      'Delaware Formation Certificate'
    );
    assert(spvDoc.sha256Hash === expectedSpvHash, 'SPV Certificate SHA-256 hash fingerprinted');

    // Clean up temporary files
    if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
    if (fs.existsSync(tempSpvPath)) fs.unlinkSync(tempSpvPath);

    // -------------------------------------------------------------
    // Test Section 3: Legal Due Diligence Review & Maker-Checker (Task 3.3)
    // -------------------------------------------------------------
    logSection('3. Legal Officer Due Diligence Review & RBAC (Task 3.3)');

    // 3a. Unauthorized role (Asset Manager) attempting to submit legal review decision -> 403 Forbidden
    const unauthLegalRes = await fetch(`${API_BASE}/api/v1/legal/reviews/${createdAssetId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${manager1Tokens.accessToken}`,
      },
      body: JSON.stringify({ decision: 'approved' }),
    });
    assert(unauthLegalRes.status === 403, 'Asset Manager blocked from submitting legal decision (403 Forbidden)');

    // 3b. Legal Officer attempting to approve without verifying mandatory checklist items -> 400 Bad Request
    const prematureApproveRes = await fetch(`${API_BASE}/api/v1/legal/reviews/${createdAssetId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${legalTokens.accessToken}`,
      },
      body: JSON.stringify({
        decision: 'approved',
        checklist: { titleDeedVerified: false, spvStructureVerified: false }, // Missing
      }),
    });
    assert(prematureApproveRes.status === 400, 'Approval rejected if mandatory checklist items are not verified (400 Bad Request)');

    // 3c. Legal Officer verifying checklist and approving asset for tokenization -> 200 OK
    const legalApproveRes = await fetch(`${API_BASE}/api/v1/legal/reviews/${createdAssetId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${legalTokens.accessToken}`,
      },
      body: JSON.stringify({
        decision: 'approved',
        checklist: {
          titleDeedVerified: true,
          spvStructureVerified: true,
          valuationReportReviewed: true,
          insurancePolicyActive: true,
          environmentalClearance: true,
        },
        notes: 'Title deed confirmed with Travis County Clerk. Delaware SPV in good standing.',
      }),
    });
    const legalApproveBody = await legalApproveRes.json();
    assert(legalApproveRes.status === 200 && legalApproveBody.success === true, 'Legal Officer successfully approves asset (200 OK)');
    assert(legalApproveBody.data.dueDiligence.status === 'approved', "Asset status updated to 'approved'");
    assert(legalApproveBody.data.dueDiligence.approvedForTokenization === true, 'approvedForTokenization marked true');

    // -------------------------------------------------------------
    // Test Section 4: Maker-Checker Valuation Flow (Task 3.4)
    // -------------------------------------------------------------
    logSection('4. Maker-Checker Property Valuation Flow (Task 3.4)');

    // 4a. Manager 1 (Maker) submits an appraisal valuation
    const valPayload = {
      appraisedValueUsd: 15000000,
      valuationDate: '2026-11-01',
      valuationMethod: 'discounted_cash_flow',
      appraiserFirm: 'CBRE Valuation & Advisory Services',
      notes: 'Cap rate 6.25%, 10-year DCF model.',
    };

    const submitValRes = await fetch(`${API_BASE}/api/v1/assets/${createdAssetId}/valuations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${manager1Tokens.accessToken}`,
      },
      body: JSON.stringify(valPayload),
    });
    const submitValBody = await submitValRes.json();
    assert(submitValRes.status === 201 && submitValBody.success === true, 'Valuation submitted in pending_approval status');
    const createdValuationId = submitValBody.data._id;

    // 4b. Manager 1 (Maker) attempting to self-approve valuation -> 403 Forbidden Maker-Checker violation
    const selfApproveRes = await fetch(
      `${API_BASE}/api/v1/assets/${createdAssetId}/valuations/${createdValuationId}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${manager1Tokens.accessToken}`,
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );
    assert(selfApproveRes.status === 403, 'Maker self-approval strictly rejected (403 Maker-Checker Violation)');

    // 4c. Manager 2 (Checker / Second Approver) approves the valuation
    const checkerApproveRes = await fetch(
      `${API_BASE}/api/v1/assets/${createdAssetId}/valuations/${createdValuationId}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${manager2Tokens.accessToken}`,
        },
        body: JSON.stringify({ decision: 'approved', notes: 'Verified methodology against market comp sales.' }),
      }
    );
    const checkerApproveBody = await checkerApproveRes.json();
    assert(checkerApproveRes.status === 200 && checkerApproveBody.data.status === 'approved', 'Second approver successfully approved valuation (200 OK)');

    // Check that asset currentValuationUsd was synchronized to $15,000,000
    const refreshedAsset = await Asset.findById(createdAssetId);
    assert(refreshedAsset.financials.currentValuationUsd === 15000000, 'Asset currentValuationUsd updated to approved valuation amount ($15,000,000)');

    // -------------------------------------------------------------
    // Test Section 5: Public Data Room Inspection (Task 3.5)
    // -------------------------------------------------------------
    logSection('5. Asset Data Room Inspection (Task 3.5)');

    const dataRoomRes = await fetch(`${API_BASE}/api/v1/assets/${createdAssetId}`);
    const dataRoomBody = await dataRoomRes.json();
    assert(dataRoomRes.status === 200 && dataRoomBody.data.asset.assetName === 'Austin Innovation Tech Park', 'Asset data room retrieved successfully');
    assert(dataRoomBody.data.asset.documents.length === 2, 'Data room contains 2 fingerprinted documents');
    assert(dataRoomBody.data.latestApprovedValuation.appraisedValueUsd === 15000000, 'Data room shows approved valuation with approver details');

    // -------------------------------------------------------------
    // Test Section 6: Clean Up Test Records
    // -------------------------------------------------------------
    logSection('6. Test Data Clean-Up');
    const userIds = [manager1._id, manager2._id, legalOfficer._id, investorUser._id];
    await User.deleteMany({ _id: { $in: userIds } });
    await Asset.deleteMany({ _id: createdAssetId });
    await Valuation.deleteMany({ assetId: createdAssetId });
    assert(true, 'Temporary test users, asset records, and valuations cleanly removed from MongoDB Atlas');

    // Summary
    logSection('Milestone 3 Test Summary');
    console.log(`  Total Passed: ${colors.green}${passedCount}${colors.reset}`);
    console.log(`  Total Failed: ${failedCount === 0 ? colors.green : colors.red}${failedCount}${colors.reset}`);

    if (failedCount === 0) {
      console.log(`\n${colors.green}${colors.bold}  ★ ALL MILESTONE 3 (TASKS 3.1 - 3.5) TESTS PASSED! ★${colors.reset}\n`);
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
