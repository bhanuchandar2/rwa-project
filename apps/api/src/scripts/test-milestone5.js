const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { ethers } = require('ethers');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');
const { Offering } = require('../models/offering.model');
const { Subscription } = require('../models/subscription.model');
const { Holding } = require('../models/holding.model');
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

async function runMilestone5Tests() {
  console.log('===============================================================');
  console.log('🚀 Milestone 5 Comprehensive Verification Suite');
  console.log('   Offerings, Subscription E-Sign, Reconcile & Cap Tables');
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
    const walletA = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
    const walletB = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';

    // -------------------------------------------------------------
    // Test Group 1: Setup Test Accounts & Verified Roles
    // -------------------------------------------------------------
    console.log('--- Test Group 1: Setup Accounts & Credentials ---');

    // 1.1 Manager
    const managerEmail = `manager_m5_${timestamp}@example.com`;
    const regManager = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: managerEmail,
        password: 'Password123!',
        fullName: 'Milestone5 Asset Manager',
        role: 'asset_manager',
      },
    });
    assert(regManager.status === 201, 'Registered Asset Manager account');
    const managerToken = regManager.data.data.tokens.accessToken;
    const managerId = regManager.data.data.user.id;

    // 1.2 Legal Officer
    const legalEmail = `legal_m5_${timestamp}@example.com`;
    const regLegal = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: legalEmail,
        password: 'Password123!',
        fullName: 'Milestone5 Legal Counsel',
        role: 'legal_officer',
      },
    });
    assert(regLegal.status === 201, 'Registered Legal Officer account');
    const legalToken = regLegal.data.data.tokens.accessToken;

    // 1.3 Accredited Investor A (KYC Approved + Wallet Linked)
    const investorAEmail = `investorA_m5_${timestamp}@example.com`;
    const regInvestorA = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: investorAEmail,
        password: 'Password123!',
        fullName: 'Accredited Investor A',
        role: 'investor',
      },
    });
    assert(regInvestorA.status === 201, 'Registered Investor A account');
    const investorAToken = regInvestorA.data.data.tokens.accessToken;
    const investorAId = regInvestorA.data.data.user.id;

    // Direct Mongoose update to simulate KYC approved & linked wallet
    await User.findByIdAndUpdate(investorAId, {
      kycStatus: 'approved',
      classification: 'accredited',
      walletAddress: walletA.toLowerCase(),
      isWalletVerified: true,
    });

    // 1.4 Accredited Investor B
    const investorBEmail = `investorB_m5_${timestamp}@example.com`;
    const regInvestorB = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: investorBEmail,
        password: 'Password123!',
        fullName: 'Accredited Investor B',
        role: 'investor',
      },
    });
    const investorBId = regInvestorB.data.data.user.id;
    await User.findByIdAndUpdate(investorBId, {
      kycStatus: 'approved',
      classification: 'accredited',
      walletAddress: walletB.toLowerCase(),
      isWalletVerified: true,
    });
    assert(true, 'Simulated verified KYC and Web3 wallets on Investor A and B');

    // 1.5 Unverified Retail Investor C
    const investorCEmail = `investorC_m5_${timestamp}@example.com`;
    const regInvestorC = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: investorCEmail,
        password: 'Password123!',
        fullName: 'Retail Investor C (Unverified)',
        role: 'investor',
      },
    });
    const investorCToken = regInvestorC.data.data.tokens.accessToken;
    assert(regInvestorC.status === 201, 'Registered Unverified Retail Investor C');

    // -------------------------------------------------------------
    // Test Group 2: Asset Onboarding & On-Chain Tokenization
    // -------------------------------------------------------------
    console.log('\n--- Test Group 2: Asset Creation & Tokenization ---');

    const assetSymbol = `M5${timestamp.toString().slice(-4)}`;
    const createRes = await request('/api/v1/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        assetName: 'Denver Tech Hub M5',
        assetSymbol,
        assetClass: 'real_estate',
        propertyType: 'commercial_office',
        description: 'Prime Denver technology office park for fractional investment.',
        location: {
          street: '500 17th St',
          city: 'Denver',
          state: 'CO',
          postalCode: '80202',
          country: 'United States',
        },
        specifications: {
          squareFootage: 125000,
          yearBuilt: 2022,
          occupancyRate: 100,
        },
        spvDetails: {
          spvLegalName: 'Denver Tech Hub SPV LLC',
          jurisdiction: 'Delaware, USA',
          registrationNumber: `DE-M5-${timestamp}`,
        },
        financials: {
          currentValuationUsd: 12000000,
          expectedNetYield: 8.2,
          targetRaiseUsd: 2500000,
          rentalCadence: 'monthly',
        },
        submitNow: true,
      },
    });
    const assetId = createRes.data.data._id;

    // Legal Officer approves due diligence
    await request(`/api/v1/legal/reviews/${assetId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${legalToken}` },
      body: {
        decision: 'approved',
        checklist: {
          titleDeedVerified: true,
          spvStructureVerified: true,
          valuationReportReviewed: true,
          insurancePolicyActive: true,
          environmentalClearance: true,
        },
        notes: 'Due diligence verified.',
      },
    });

    // Manager deploys token suite on-chain
    const tokenizeRes = await request(`/api/v1/assets/${assetId}/tokenize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        tokenName: 'Denver Tech Hub Token',
        tokenSymbol: assetSymbol,
        maxHolders: 2000,
        lockupPeriodSeconds: 0,
      },
    });
    assert(tokenizeRes.status === 200, 'Asset tokenized on-chain');
    const tokenAddress = tokenizeRes.data.data.deployment.tokenAddress;

    // -------------------------------------------------------------
    // Test Group 3: Offering Configuration & Launch (Task 4.1)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 3: Offering Configuration Wizard ---');

    // 3.1 Non-manager cannot create offering
    const unauthOffering = await request('/api/v1/offerings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: { assetId },
    });
    assert(unauthOffering.status === 403, 'Investor forbidden from creating offering (403)');

    // 3.2 Asset Manager creates offering
    const createOfferingRes = await request('/api/v1/offerings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        assetId,
        offeringName: 'Denver Tech Hub Primary Issuance',
        offeringCode: `OFF-${assetSymbol}-01`,
        tokenPriceUsd: 250,
        totalTokensOffered: 10000,
        minSubscriptionTokens: 10,
        maxSubscriptionTokens: 2000,
        lockupPeriodDays: 90,
        investorEligibility: 'accredited',
        status: 'open',
      },
    });
    assert(createOfferingRes.status === 201, 'Asset Manager launched offering (201 Created)');
    const offeringId = createOfferingRes.data.data._id;
    assert(
      createOfferingRes.data.data.targetRaiseUsd === 2500000,
      'Target raise calculated: 10,000 tokens * $250 = $2,500,000'
    );
    assert(
      createOfferingRes.data.data.tokenAddress === tokenAddress,
      'Offering links to asset token contract address'
    );

    // -------------------------------------------------------------
    // Test Group 4: Marketplace Discovery Endpoints
    // -------------------------------------------------------------
    console.log('\n--- Test Group 4: Marketplace Discovery ---');

    const listRes = await request('/api/v1/offerings');
    assert(listRes.status === 200, 'GET /api/v1/offerings returned 200 OK');
    assert(listRes.data.data.length > 0, 'Offerings list contains open offerings');

    const getRes = await request(`/api/v1/offerings/${offeringId}`);
    assert(getRes.status === 200, 'GET /api/v1/offerings/:id returned 200 OK');
    assert(getRes.data.data.offeringName === 'Denver Tech Hub Primary Issuance', 'Offering details populated');

    // -------------------------------------------------------------
    // Test Group 5: Subscription Order Flow & E-Sign (Task 4.4)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 5: Investment Subscription Flow & E-Sign ---');

    // 5.1 Unverified retail investor blocked (KYC check)
    const unverifiedSub = await request(`/api/v1/offerings/${offeringId}/subscribe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorCToken}` },
      body: {
        tokenQuantity: 10,
        signerName: 'Retail Investor C',
        agreed: true,
      },
    });
    assert(unverifiedSub.status === 403, 'Unverified investor blocked from subscribing (403)');

    // 5.2 Below minimum subscription rejected
    const belowMinSub = await request(`/api/v1/offerings/${offeringId}/subscribe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: {
        tokenQuantity: 2, // min is 10
        signerName: 'Accredited Investor A',
        agreed: true,
      },
    });
    assert(belowMinSub.status === 400, 'Subscription below minimum rejected (400)');

    // 5.3 Valid subscription by Accredited Investor A
    const validSub = await request(`/api/v1/offerings/${offeringId}/subscribe`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: {
        tokenQuantity: 50, // 50 * $250 = $12,500
        signerName: 'Accredited Investor A',
        agreed: true,
      },
    });
    assert(validSub.status === 201, 'Accredited Investor A subscribed (201 Created)');
    const subData = validSub.data.data;
    const subscriptionId = subData._id;

    assert(subData.status === 'pending_funds', 'Subscription starts in pending_funds status');
    assert(subData.paymentReference.startsWith('REF-'), 'Generated unique payment reference');
    assert(subData.totalAmountUsd === 12500, 'Total investment amount is $12,500');
    assert(
      subData.eSignature && subData.eSignature.documentHash?.length === 64,
      'SHA-256 agreement signature hash recorded'
    );

    // -------------------------------------------------------------
    // Test Group 6: Payment Matching & Token Minting (Task 4.5)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 6: Payment Matching & Token Minting ---');

    // 6.1 Investor forbidden from reconciling payment
    const unauthReconcile = await request(
      `/api/v1/offerings/subscriptions/${subscriptionId}/reconcile`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${investorAToken}` },
        body: {},
      }
    );
    assert(unauthReconcile.status === 403, 'Investor forbidden from reconciling funds (403)');

    // 6.2 Asset Manager confirms bank wire and mints tokens
    const reconcileRes = await request(
      `/api/v1/offerings/subscriptions/${subscriptionId}/reconcile`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${managerToken}` },
        body: {
          paymentMethod: 'wire_transfer',
          bankTransactionId: 'WIRE-US-981245',
          notes: 'Wire received from JPMorgan Chase. Matched.',
        },
      }
    );
    assert(reconcileRes.status === 200, 'Manager reconciled wire and minted tokens (200 OK)');
    const reconData = reconcileRes.data.data;

    assert(reconData.subscription.status === 'minted', 'Subscription status transitioned to minted');
    assert(
      reconData.mintResult.txHash && reconData.mintResult.txHash.startsWith('0x'),
      'On-chain minting txHash generated'
    );
    assert(reconData.holding.tokenBalance === 50, 'Investor holding created with 50 tokens');

    // -------------------------------------------------------------
    // Test Group 7: Cap Table & Investor Portfolio (Task 4.6)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 7: Cap Table & Investor Portfolio Mirror ---');

    // 7.1 Real-time Cap Table query
    const capTableRes = await request(`/api/v1/offerings/assets/${assetId}/cap-table`, {
      headers: { Authorization: `Bearer ${managerToken}` },
    });
    assert(capTableRes.status === 200, 'Cap Table retrieved successfully (200 OK)');
    assert(capTableRes.data.data.totalHolders === 1, 'Cap table reflects 1 shareholder');
    assert(capTableRes.data.data.totalTokensHeld === 50, 'Cap table reflects 50 tokens held');
    assert(
      capTableRes.data.data.capTable[0].walletAddress === walletA.toLowerCase(),
      'Cap table records Investor A wallet address'
    );

    // 7.2 Investor Portfolio Query
    const holdingsRes = await request('/api/v1/offerings/investor/my-holdings', {
      headers: { Authorization: `Bearer ${investorAToken}` },
    });
    assert(holdingsRes.status === 200, 'Investor portfolio retrieved (200 OK)');
    assert(
      holdingsRes.data.data.totalPortfolioValueUsd === 12500,
      'Investor portfolio reflects $12,500 total valuation'
    );
    assert(holdingsRes.data.data.holdings.length === 1, 'Holding record listed in portfolio');

    // -------------------------------------------------------------
    // Test Group 8: Compliance Transfer Pre-Checks (Tasks 5.1 & 5.2)
    // -------------------------------------------------------------
    console.log('\n--- Test Group 8: Compliance Transfer Pre-Check Engine ---');

    // 8.1 Active lockup period blocks secondary transfer
    const lockupCheck = await request('/api/v1/transfers/precheck', {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: {
        fromWallet: walletA,
        toWallet: walletB,
        assetId,
        tokenQuantity: 10,
      },
    });
    assert(lockupCheck.status === 200, 'Pre-check API responded with 200 OK');
    assert(lockupCheck.data.data.allowed === false, 'Transfer correctly blocked during lock-up');
    assert(
      lockupCheck.data.data.reasonCode === 'LOCKUP_ACTIVE',
      'Reason code is LOCKUP_ACTIVE'
    );

    // 8.2 Transfer to unverified wallet blocks transfer
    const badRecipientCheck = await request('/api/v1/transfers/precheck', {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: {
        fromWallet: walletA,
        toWallet: '0x9965507D1a55bcC2695C58ba16FB37d819B0A4df', // Unverified random wallet
        assetId,
        tokenQuantity: 5,
      },
    });
    assert(
      badRecipientCheck.data.data.allowed === false,
      'Transfer to unverified wallet rejected'
    );
    assert(
      badRecipientCheck.data.data.reasonCode === 'RECIPIENT_NOT_ELIGIBLE',
      'Reason code is RECIPIENT_NOT_ELIGIBLE'
    );

    // 8.3 Over-balance transfer rejected
    const overBalanceCheck = await request('/api/v1/transfers/precheck', {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorAToken}` },
      body: {
        fromWallet: walletA,
        toWallet: walletB,
        assetId,
        tokenQuantity: 1000, // holds only 50
      },
    });
    assert(
      overBalanceCheck.data.data.allowed === false,
      'Transfer exceeding balance rejected'
    );
    assert(
      overBalanceCheck.data.data.reasonCode === 'INSUFFICIENT_BALANCE',
      'Reason code is INSUFFICIENT_BALANCE'
    );

    // -------------------------------------------------------------
    // Cleanup
    // -------------------------------------------------------------
    console.log('\n--- Test Cleanup ---');
    await Holding.deleteMany({ assetId });
    await Subscription.deleteMany({ assetId });
    await Offering.findByIdAndDelete(offeringId);
    await Asset.findByIdAndDelete(assetId);
    await User.deleteMany({
      email: { $in: [managerEmail, legalEmail, investorAEmail, investorBEmail, investorCEmail] },
    });
    console.log('✅ Temporary Milestone 5 test records cleaned up.');

    console.log('\n===============================================================');
    console.log(`📊 Milestone 5 Test Suite Results: ${passed} Passed, ${failed} Failed`);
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

runMilestone5Tests();
