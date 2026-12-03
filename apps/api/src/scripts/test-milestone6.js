const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { User } = require('../models/user.model');
const { Asset } = require('../models/Asset.model');
const { Holding } = require('../models/Holding.model');
const { Distribution } = require('../models/Distribution.model');
const { app } = require('../app');
const http = require('http');

let server;
let baseUrl;

async function request(endpoint, options = {}) {
  const url = `${baseUrl}${endpoint}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const fetchOptions = {
    method: options.method || 'GET',
    headers,
  };
  if (options.body) {
    fetchOptions.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, fetchOptions);
  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, ok: res.ok, data };
}

async function runMilestone6Tests() {
  console.log('===============================================================');
  console.log('🚀 Milestone 6 Comprehensive Verification Suite');
  console.log('   Rental Income Distributions, Snapshots & Maker-Checker');
  console.log('===============================================================\n');

  // 1. Connect DB with retry
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('❌ MONGODB_URI not found in apps/api/.env');
    process.exit(1);
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 45000,
      });
      console.log('✅ Connected to MongoDB Atlas cluster.\n');
      break;
    } catch (err) {
      console.warn(`[DB Retry ${attempt}/3] Atlas connection failed: ${err.message}`);
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  // 2. Start HTTP server on ephemeral port
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
  console.log(`📡 Test server running at ${baseUrl}\n`);

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✓ ${message}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    const timestamp = Date.now();
    const wallet1 = '0x1111111111111111111111111111111111111111';
    const wallet2 = '0x2222222222222222222222222222222222222222';

    // -------------------------------------------------------------
    // Test Group 1: Setup Accounts (Maker, Checker & 2 Investors)
    // -------------------------------------------------------------
    console.log('--- Test Group 1: Setup Maker, Checker & Investors ---');

    // 1.1 Maker (Asset Manager 1)
    const makerEmail = `maker_m6_${timestamp}@example.com`;
    const regMaker = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: makerEmail,
        password: 'Password123!',
        fullName: 'Asset Manager (Maker)',
        role: 'asset_manager',
      },
    });
    assert(regMaker.status === 201, 'Registered Asset Manager (Maker)');
    const makerToken = regMaker.data.data.tokens.accessToken;
    const makerId = regMaker.data.data.user.id;

    // 1.2 Checker (Asset Manager 2 / Checker)
    const checkerEmail = `checker_m6_${timestamp}@example.com`;
    const regChecker = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: checkerEmail,
        password: 'Password123!',
        fullName: 'Compliance Officer (Checker)',
        role: 'compliance_officer',
      },
    });
    assert(regChecker.status === 201, 'Registered Compliance Officer (Checker)');
    const checkerToken = regChecker.data.data.tokens.accessToken;

    // 1.3 Investor 1
    const inv1Email = `inv1_m6_${timestamp}@example.com`;
    const regInv1 = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: inv1Email,
        password: 'Password123!',
        fullName: 'Investor One',
        role: 'investor',
      },
    });
    const inv1Token = regInv1.data.data.tokens.accessToken;
    const inv1Id = regInv1.data.data.user.id;
    await User.findByIdAndUpdate(inv1Id, {
      kycStatus: 'approved',
      classification: 'accredited',
      walletAddress: wallet1,
      isWalletVerified: true,
    });

    // 1.4 Investor 2
    const inv2Email = `inv2_m6_${timestamp}@example.com`;
    const regInv2 = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: inv2Email,
        password: 'Password123!',
        fullName: 'Investor Two',
        role: 'investor',
      },
    });
    const inv2Token = regInv2.data.data.tokens.accessToken;
    const inv2Id = regInv2.data.data.user.id;
    await User.findByIdAndUpdate(inv2Id, {
      kycStatus: 'approved',
      classification: 'accredited',
      walletAddress: wallet2,
      isWalletVerified: true,
    });
    assert(true, 'Simulated verified KYC and wallets for Investor 1 and 2');

    // -------------------------------------------------------------
    // Test Group 2: Asset & Holder Snapshot Setup
    // -------------------------------------------------------------
    console.log('\n--- Test Group 2: Asset & Cap Table Holdings Setup ---');

    const assetSymbol = `M6${timestamp.toString().slice(-4)}`;
    const asset = await Asset.create({
      assetName: 'Atlanta Logistics Center M6',
      assetSymbol,
      assetClass: 'real_estate',
      propertyType: 'industrial_logistics',
      description: 'Prime warehouse logistics center.',
      managerId: makerId,
      location: { street: '100 Distribution Way', city: 'Atlanta', state: 'GA', postalCode: '30301', country: 'USA' },
      specifications: { squareFootage: 250000, occupancyRate: 100 },
      spvDetails: { spvLegalName: 'Atlanta Logistics SPV LLC', registrationNumber: `GA-${timestamp}` },
      financials: { currentValuationUsd: 18000000, expectedNetYield: 9.0 },
      dueDiligence: { status: 'tokenized', approvedForTokenization: true },
      tokenization: { isTokenized: true, tokenAddress: '0x1234567890123456789012345678901234567890' },
    });
    const assetId = asset._id;

    // Create holding records: Investor 1 has 100 tokens, Investor 2 has 300 tokens (Total: 400)
    await Holding.create({
      investorId: inv1Id,
      assetId,
      tokenAddress: asset.tokenization.tokenAddress,
      walletAddress: wallet1,
      tokenBalance: 100,
      totalInvestedUsd: 25000,
    });
    await Holding.create({
      investorId: inv2Id,
      assetId,
      tokenAddress: asset.tokenization.tokenAddress,
      walletAddress: wallet2,
      tokenBalance: 300,
      totalInvestedUsd: 75000,
    });
    assert(true, 'Holding records created: Investor 1 (100 tokens), Investor 2 (300 tokens)');

    // -------------------------------------------------------------
    // Test Group 3: Financial Ingestion & Preview (Task 6.1 & 6.2)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 3: Rental Income Ingestion & Snapshot Preview ---');

    // 3.1 Negative: Excess expenses returning zero/negative net income
    const badPreview = await request('/api/v1/distributions/preview', {
      method: 'POST',
      headers: { Authorization: `Bearer ${makerToken}` },
      body: {
        assetId,
        grossRentalIncomeUsd: 10000,
        maintenanceExpensesUsd: 15000, // higher than gross
      },
    });
    assert(badPreview.status === 400, 'Zero or negative net distributable rejected (400)');

    // 3.2 Valid preview calculation
    // Gross: $100,000 | Maintenance: $10,000 | Mgmt: $5,000 | Insurance: $3,000 | Tax: $2,000
    // Total Expenses: $20,000 | Net Distributable: $80,000
    // Total Tokens: 400 => Per-Token Yield: $80,000 / 400 = $200.00 / token
    const previewRes = await request('/api/v1/distributions/preview', {
      method: 'POST',
      headers: { Authorization: `Bearer ${makerToken}` },
      body: {
        assetId,
        grossRentalIncomeUsd: 100000,
        maintenanceExpensesUsd: 10000,
        propertyManagementFeeUsd: 5000,
        insuranceReserveUsd: 3000,
        taxReserveUsd: 2000,
      },
    });
    assert(previewRes.status === 200, 'POST /api/v1/distributions/preview returned 200 OK');
    const prev = previewRes.data.data;

    assert(prev.financials.netDistributableIncomeUsd === 80000, 'Net distributable is $80,000');
    assert(prev.snapshot.totalEligibleTokens === 400, 'Eligible tokens counted: 400');
    assert(prev.snapshot.perTokenDistributionUsd === 200, 'Per-token distribution rate is $200.00');
    assert(prev.snapshot.holdersCount === 2, 'Holders counted: 2');

    // Verify per-investor entitlement line items
    const line1 = prev.snapshot.payoutLines.find((l) => l.investorId.toString() === inv1Id.toString());
    const line2 = prev.snapshot.payoutLines.find((l) => l.investorId.toString() === inv2Id.toString());
    assert(line1 && line1.netPayoutUsd === 20000, 'Investor 1 entitlement: 100 * $200 = $20,000');
    assert(line2 && line2.netPayoutUsd === 60000, 'Investor 2 entitlement: 300 * $200 = $60,000');

    // -------------------------------------------------------------
    // Test Group 4: Distribution Creation - Maker Step (Task 6.3)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 4: Distribution Creation (Maker Step) ---');

    // 4.1 Investor forbidden from creating distribution
    const unauthCreate = await request('/api/v1/distributions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inv1Token}` },
      body: { assetId, grossRentalIncomeUsd: 100000 },
    });
    assert(unauthCreate.status === 403, 'Investor forbidden from creating distribution (403)');

    // 4.2 Asset Manager 1 (Maker) creates distribution
    const createDistRes = await request('/api/v1/distributions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${makerToken}` },
      body: {
        assetId,
        title: 'Atlanta Logistics - November 2026 Rental Dividend',
        periodMonth: 11,
        periodYear: 2026,
        grossRentalIncomeUsd: 100000,
        maintenanceExpensesUsd: 10000,
        propertyManagementFeeUsd: 5000,
        insuranceReserveUsd: 3000,
        taxReserveUsd: 2000,
      },
    });
    assert(createDistRes.status === 201, 'Maker created distribution (201 Created)');
    const distData = createDistRes.data.data;
    const distId = distData._id;

    assert(
      distData.makerChecker.status === 'pending_approval',
      'Distribution status is pending_approval'
    );
    assert(
      distData.makerChecker.submittedBy === makerId,
      'Maker recorded as submitter'
    );

    // -------------------------------------------------------------
    // Test Group 5: Maker-Checker Dual Approval (Task 6.3)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 5: Maker-Checker Dual Approval ---');

    // 5.1 Maker self-approval blocked (BR-5 violation)
    const selfApprove = await request(`/api/v1/distributions/${distId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${makerToken}` },
      body: { decision: 'approved', notes: 'Self-approval attempt' },
    });
    assert(selfApprove.status === 403, 'Maker self-approval blocked with 403 (BR-5 Violation)');

    // 5.2 Checker (Second Approver) approves and executes distribution
    const checkerApprove = await request(`/api/v1/distributions/${distId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${checkerToken}` },
      body: {
        decision: 'approved',
        notes: 'Operating statements and lease payments verified. Approved for payout.',
      },
    });
    assert(checkerApprove.status === 200, 'Checker approved distribution (200 OK)');
    const approvedDist = checkerApprove.data.data;

    assert(approvedDist.makerChecker.status === 'executed', 'Distribution status transitioned to executed');
    assert(
      approvedDist.snapshot.payoutLines.every((l) => l.payoutStatus === 'processed'),
      'All payout lines marked as processed'
    );

    // -------------------------------------------------------------
    // Test Group 6: Investor Dividends History & Statements (Task 6.4)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 6: Investor Dividends & Statements ---');

    // 6.1 Investor 1 queries dividends
    const inv1Divs = await request('/api/v1/distributions/investor/my-dividends', {
      headers: { Authorization: `Bearer ${inv1Token}` },
    });
    assert(inv1Divs.status === 200, 'GET /investor/my-dividends returned 200 OK');
    assert(
      inv1Divs.data.data.totalDividendsReceivedUsd === 20000,
      'Investor 1 received exactly $20,000 USD'
    );
    assert(
      inv1Divs.data.data.payouts[0].tokensHeld === 100,
      'Investor 1 payout details reflect 100 tokens held'
    );

    // 6.2 Investor 2 queries dividends
    const inv2Divs = await request('/api/v1/distributions/investor/my-dividends', {
      headers: { Authorization: `Bearer ${inv2Token}` },
    });
    assert(
      inv2Divs.data.data.totalDividendsReceivedUsd === 60000,
      'Investor 2 received exactly $60,000 USD'
    );

    // -------------------------------------------------------------
    // Cleanup
    // -------------------------------------------------------------
    console.log('\n--- Test Cleanup ---');
    await Distribution.findByIdAndDelete(distId);
    await Holding.deleteMany({ assetId });
    await Asset.findByIdAndDelete(assetId);
    await User.deleteMany({
      email: { $in: [makerEmail, checkerEmail, inv1Email, inv2Email] },
    });
    console.log('✅ Temporary Milestone 6 test records cleaned up.');

    console.log('\n===============================================================');
    console.log(`📊 Milestone 6 Test Suite Results: ${passed} Passed, ${failed} Failed`);
    console.log('===============================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Test suite runtime exception:', err);
    process.exit(1);
  } finally {
    if (server) server.close();
    await mongoose.connection.close();
  }
}

runMilestone6Tests();
