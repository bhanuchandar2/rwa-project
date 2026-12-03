const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const http = require('http');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');
const { Holding } = require('../models/holding.model');
const { BlockchainEvent } = require('../models/blockchainevent.model');
const { app } = require('../app');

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

async function runMilestone7Tests() {
  console.log('===============================================================');
  console.log('🚀 Milestone 7 Comprehensive Verification Suite');
  console.log('   On-Chain Regulatory Controls, Freeze, Circuit Breakers,');
  console.log('   Legal Forced Recovery & Event Synchronization');
  console.log('===============================================================\n');

  // 1. Connect to MongoDB Atlas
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
    const hexSuffix = timestamp.toString(16).padStart(8, '0').slice(-8);
    const tokenContractAddress = `0x12345678901234567890123456789012${hexSuffix}`;
    const walletSanctioned = `0xaaaa1111222233334444555566667777${hexSuffix}`;
    const walletInvestor1 = `0xbbbb1111222233334444555566667777${hexSuffix}`;
    const walletCustodian = `0xcccc1111222233334444555566667777${hexSuffix}`;

    // -------------------------------------------------------------
    // Test Group 1: Setup Accounts (Compliance, Legal, Investor)
    // -------------------------------------------------------------
    console.log('--- Test Group 1: Setup Role-Based Accounts & Holdings ---');

    // 1.1 Compliance Officer
    const complianceEmail = `compliance_m7_${timestamp}@example.com`;
    const regCompliance = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: complianceEmail,
        password: 'Password123!',
        fullName: 'Compliance Officer M7',
        role: 'compliance_officer',
      },
    });
    assert(regCompliance.status === 201, 'Compliance officer registered successfully');
    const complianceToken = regCompliance.data.data.tokens.accessToken;

    // 1.2 Legal Officer
    const legalEmail = `legal_m7_${timestamp}@example.com`;
    const regLegal = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: legalEmail,
        password: 'Password123!',
        fullName: 'Legal Officer M7',
        role: 'legal_officer',
      },
    });
    assert(regLegal.status === 201, 'Legal officer registered successfully');
    const legalToken = regLegal.data.data.tokens.accessToken;

    // 1.3 Investor 1 (Seized/Recovered account)
    const investor1Email = `investor1_m7_${timestamp}@example.com`;
    const regInv1 = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: investor1Email,
        password: 'Password123!',
        fullName: 'Investor One M7',
        role: 'investor',
      },
    });
    assert(regInv1.status === 201, 'Investor 1 registered successfully');
    const inv1Token = regInv1.data.data.tokens.accessToken;
    const inv1Id = regInv1.data.data.user.id;

    // Link wallet & approve KYC for Investor 1
    await User.findByIdAndUpdate(inv1Id, {
      walletAddress: walletInvestor1.toLowerCase(),
      kycStatus: 'approved',
      accountStatus: 'active',
    });

    // 1.4 Custodian / Recovered Investor 2
    const custodianEmail = `custodian_m7_${timestamp}@example.com`;
    const regCust = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: custodianEmail,
        password: 'Password123!',
        fullName: 'Court Custodian M7',
        role: 'investor',
      },
    });
    assert(regCust.status === 201, 'Court Custodian registered successfully');
    const custId = regCust.data.data.user.id;

    await User.findByIdAndUpdate(custId, {
      walletAddress: walletCustodian.toLowerCase(),
      kycStatus: 'approved',
      accountStatus: 'active',
    });

    // 1.5 Asset Manager and Asset
    const mgrEmail = `manager_m7_${timestamp}@example.com`;
    const regMgr = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: mgrEmail,
        password: 'Password123!',
        fullName: 'Asset Manager M7',
        role: 'asset_manager',
      },
    });
    const mgrId = regMgr.data.data.user.id;

    const assetSymbol = `M7${timestamp.toString().slice(-4)}`;
    const asset = await Asset.create({
      assetName: `Highland Center M7 ${timestamp}`,
      assetSymbol,
      assetClass: 'real_estate',
      propertyType: 'commercial_office',
      description: 'High-yield commercial property for Milestone 7 on-chain testing.',
      managerId: mgrId,
      location: { street: '700 Highland Ave', city: 'Austin', state: 'TX', postalCode: '78701', country: 'USA' },
      specifications: { squareFootage: 120000, occupancyRate: 100 },
      spvDetails: { spvLegalName: 'Highland Center SPV LLC', registrationNumber: `TX-${timestamp}` },
      financials: { currentValuationUsd: 5000000, targetRaiseUsd: 2500000 },
      dueDiligence: { status: 'tokenized', approvedForTokenization: true },
      tokenization: {
        isTokenized: true,
        tokenAddress: tokenContractAddress.toLowerCase(),
        tokenSymbol: assetSymbol,
        tokenName: 'Highland Center Token',
        tokenPriceUsd: 100,
      },
    });
    assert(Boolean(asset._id), 'Asset created and tokenized for Milestone 7 test');
    const assetId = asset._id;

    // Seed initial Holding for Investor 1: 1000 tokens
    await Holding.create({
      investorId: inv1Id,
      assetId,
      tokenAddress: tokenContractAddress.toLowerCase(),
      walletAddress: walletInvestor1.toLowerCase(),
      tokenBalance: 1000,
      averagePurchasePrice: 100,
      totalInvestedUsd: 100000,
    });
    console.log('  ✓ Initial holding seeded: Investor 1 holds 1000 HLC7 tokens\n');

    // -------------------------------------------------------------
    // Test Group 2: Node Status & Health API
    // -------------------------------------------------------------
    console.log('--- Test Group 2: Node Status & Network Transparency ---');

    const unauthStatus = await request('/api/v1/blockchain/status');
    assert(unauthStatus.status === 401, 'Unauthenticated status query returns 401 Unauthorized');

    const authStatus = await request('/api/v1/blockchain/status', {
      headers: { Authorization: `Bearer ${complianceToken}` },
    });
    assert(authStatus.status === 200, 'Authenticated status query returns 200 OK');
    assert(
      typeof authStatus.data.data.isLive === 'boolean',
      'Status payload clearly reports live vs simulated network state (isLive)'
    );
    assert(authStatus.data.data.chainId !== undefined, 'Status payload includes EVM chainId');
    assert(
      authStatus.data.data.notice.includes('simulated') || authStatus.data.data.notice.includes('live'),
      'Status provides explicit user notice on execution mode'
    );
    console.log();

    // -------------------------------------------------------------
    // Test Group 3: On-Chain Wallet Freeze Controls (Regulatory)
    // -------------------------------------------------------------
    console.log('--- Test Group 3: On-Chain Wallet Freeze & Sanctions Controls ---');

    // 3.1 Investor attempt to freeze wallet -> 403 Forbidden
    const invFreeze = await request('/api/v1/blockchain/freeze', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inv1Token}` },
      body: {
        tokenAddress: tokenContractAddress,
        walletAddress: walletSanctioned,
        freezeStatus: true,
      },
    });
    assert(invFreeze.status === 403, 'Unauthorized investor role blocked from freezing wallet (403)');

    // 3.2 Compliance officer freezes sanctioned wallet -> 200 OK
    const compFreeze = await request('/api/v1/blockchain/freeze', {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        walletAddress: walletSanctioned,
        freezeStatus: true,
        assetId,
      },
    });
    assert(compFreeze.status === 200, 'Compliance officer successfully froze wallet address (200)');
    assert(compFreeze.data.data.isFrozen === true, 'Response confirms isFrozen = true');
    assert(Boolean(compFreeze.data.data.txHash), 'Transaction hash generated and returned');

    // 3.3 Compliance officer unfreezes wallet -> 200 OK
    const compUnfreeze = await request('/api/v1/blockchain/freeze', {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        walletAddress: walletSanctioned,
        freezeStatus: false,
        assetId,
      },
    });
    assert(compUnfreeze.status === 200, 'Compliance officer successfully unfroze wallet address (200)');
    assert(compUnfreeze.data.data.isFrozen === false, 'Response confirms isFrozen = false');
    console.log();

    // -------------------------------------------------------------
    // Test Group 4: Emergency Circuit Breaker (Pause / Unpause)
    // -------------------------------------------------------------
    console.log('--- Test Group 4: Emergency Circuit Breaker (Global Pause / Unpause) ---');

    // 4.1 Investor attempt to pause -> 403
    const invPause = await request('/api/v1/blockchain/pause', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inv1Token}` },
      body: {
        tokenAddress: tokenContractAddress,
        pauseStatus: true,
      },
    });
    assert(invPause.status === 403, 'Investor blocked from activating circuit breaker (403)');

    // 4.2 Compliance officer activates emergency pause
    const compPause = await request('/api/v1/blockchain/pause', {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        pauseStatus: true,
        assetId,
      },
    });
    assert(compPause.status === 200, 'Compliance officer activates emergency circuit breaker (200)');
    assert(compPause.data.data.isPaused === true, 'Response confirms isPaused = true');
    assert(Boolean(compPause.data.data.txHash), 'Circuit breaker emits valid txHash');

    // 4.3 Compliance officer resumes trading (unpause)
    const compUnpause = await request('/api/v1/blockchain/pause', {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        pauseStatus: false,
        assetId,
      },
    });
    assert(compUnpause.status === 200, 'Compliance officer resumes trading (unpause) (200)');
    assert(compUnpause.data.data.isPaused === false, 'Response confirms isPaused = false');
    console.log();

    // -------------------------------------------------------------
    // Test Group 5: Legal Forced Token Recovery & Holding Sync
    // -------------------------------------------------------------
    console.log('--- Test Group 5: Legal Forced Token Recovery & Holding Sync ---');

    // 5.1 Investor attempt to execute recovery -> 403
    const invRecovery = await request('/api/v1/blockchain/forced-transfer', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inv1Token}` },
      body: {
        tokenAddress: tokenContractAddress,
        fromWallet: walletInvestor1,
        toWallet: walletCustodian,
        amount: 250,
        legalReference: 'COURT-DOCKET-2026-NY-99120',
        assetId,
      },
    });
    assert(invRecovery.status === 403, 'Unauthorized investor role blocked from forced recovery (403)');

    // 5.2 Missing legal docket reference -> 400 Bad Request
    const missingRef = await request('/api/v1/blockchain/forced-transfer', {
      method: 'POST',
      headers: { Authorization: `Bearer ${legalToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        fromWallet: walletInvestor1,
        toWallet: walletCustodian,
        amount: 250,
        legalReference: '',
        assetId,
      },
    });
    assert(missingRef.status === 400, 'Enforces mandatory legal docket reference (400)');

    // 5.3 Legal officer executes legal forced recovery for 250 tokens
    const legalRecovery = await request('/api/v1/blockchain/forced-transfer', {
      method: 'POST',
      headers: { Authorization: `Bearer ${legalToken}` },
      body: {
        tokenAddress: tokenContractAddress,
        fromWallet: walletInvestor1,
        toWallet: walletCustodian,
        amount: 250,
        legalReference: 'COURT-DOCKET-2026-NY-99120',
        assetId,
      },
    });
    assert(legalRecovery.status === 200, 'Legal officer successfully executes court forced transfer (200)');
    assert(legalRecovery.data.data.amount === 250, 'Transferred token amount recorded correctly');
    assert(
      legalRecovery.data.data.legalReference === 'COURT-DOCKET-2026-NY-99120',
      'Legal docket reference retained in transaction receipt'
    );

    // 5.4 Verify Holding Synchronization: Investor 1 decreased, Custodian increased
    const inv1Holding = await Holding.findOne({
      investorId: inv1Id,
      assetId,
    });
    assert(inv1Holding.tokenBalance === 750, 'Investor 1 holding correctly reduced from 1000 to 750');

    const custodianHolding = await Holding.findOne({
      investorId: custId,
      assetId,
    });
    assert(
      custodianHolding && custodianHolding.tokenBalance === 250,
      'Custodian holding created/credited with exactly 250 tokens'
    );
    console.log();

    // -------------------------------------------------------------
    // Test Group 6: On-Chain Audit Feed & Filtering
    // -------------------------------------------------------------
    console.log('--- Test Group 6: On-Chain Regulatory Audit Events Stream ---');

    const allEventsRes = await request('/api/v1/blockchain/events', {
      headers: { Authorization: `Bearer ${complianceToken}` },
    });
    assert(allEventsRes.status === 200, 'Audit events feed queried successfully (200)');
    assert(allEventsRes.data.data.length >= 4, 'Audit feed contains all recorded regulatory events');

    const recoveryEvent = allEventsRes.data.data.find((e) => e.eventType === 'TokensRecovered');
    assert(Boolean(recoveryEvent), 'TokensRecovered event found in audit trail');
    assert(
      recoveryEvent.legalReference === 'COURT-DOCKET-2026-NY-99120',
      'Event audit trail preserves court docket reference'
    );

    // Filter by eventType
    const filteredRes = await request('/api/v1/blockchain/events?eventType=AddressFrozen', {
      headers: { Authorization: `Bearer ${complianceToken}` },
    });
    assert(filteredRes.status === 200, 'Filtered audit query returns 200');
    assert(
      filteredRes.data.data.every((e) => e.eventType === 'AddressFrozen'),
      'Audit feed accurately filters by eventType=AddressFrozen'
    );

    console.log('\n===============================================================');
    console.log(`🎉 Milestone 7 Suite Completed: ${passed} Passed, ${failed} Failed`);
    console.log('===============================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Unhandled exception during Milestone 7 test run:', err);
    process.exit(1);
  } finally {
    if (server) server.close();
    await mongoose.disconnect();
  }
}

runMilestone7Tests();
