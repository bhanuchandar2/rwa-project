const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { ethers } = require('ethers');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');
const { Valuation } = require('../models/valuation.model');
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

async function runMilestone4Tests() {
  console.log('===============================================================');
  console.log('🚀 Milestone 4 (M4) Comprehensive Verification Suite');
  console.log('   Smart Contracts & Blockchain Integration');
  console.log('===============================================================\n');

  // 1. Connect DB with retry
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('❌ MONGODB_URI not found in apps/api/.env');
    process.exit(1);
  }

  let connected = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 45000,
      });
      connected = true;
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
    const testInvestorWallet = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';

    // -------------------------------------------------------------
    // Test Group 1: Setup Roles & Authentication
    // -------------------------------------------------------------
    console.log('--- Test Group 1: Setup Test Accounts & Tokens ---');

    // 1.1 Manager
    const managerEmail = `manager_m4_${timestamp}@example.com`;
    const regManager = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: managerEmail,
        password: 'Password123!',
        fullName: 'Milestone4 Asset Manager',
        role: 'asset_manager',
      },
    });
    assert(regManager.status === 201, 'Registered Asset Manager account');
    const managerToken = regManager.data.data.tokens.accessToken;

    // 1.2 Legal Officer
    const legalEmail = `legal_m4_${timestamp}@example.com`;
    const regLegal = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: legalEmail,
        password: 'Password123!',
        fullName: 'Milestone4 Legal Counsel',
        role: 'legal_officer',
      },
    });
    assert(regLegal.status === 201, 'Registered Legal Officer account');
    const legalToken = regLegal.data.data.tokens.accessToken;

    // 1.3 Compliance Officer
    const complianceEmail = `compliance_m4_${timestamp}@example.com`;
    const regCompliance = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: complianceEmail,
        password: 'Password123!',
        fullName: 'Milestone4 Compliance Agent',
        role: 'compliance_officer',
      },
    });
    assert(regCompliance.status === 201, 'Registered Compliance Officer account');
    const complianceToken = regCompliance.data.data.tokens.accessToken;

    // 1.4 Investor
    const investorEmail = `investor_m4_${timestamp}@example.com`;
    const regInvestor = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: investorEmail,
        password: 'Password123!',
        fullName: 'Milestone4 Accredited Investor',
        role: 'investor',
      },
    });
    assert(regInvestor.status === 201, 'Registered Investor account');
    const investorToken = regInvestor.data.data.tokens.accessToken;

    // -------------------------------------------------------------
    // Test Group 2: Asset Onboarding & Due Diligence Approval
    // -------------------------------------------------------------
    console.log('\n--- Test Group 2: Asset Onboarding & Legal Approval ---');

    const assetSymbol = `M4${timestamp.toString().slice(-4)}`;
    const createRes = await request('/api/v1/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        assetName: 'Silicon Hills Innovation Campus M4',
        assetSymbol,
        assetClass: 'real_estate',
        propertyType: 'commercial_office',
        description: 'Prime Grade-A commercial tech campus for tokenized fractional ownership.',
        location: {
          street: '100 Innovation Blvd',
          city: 'Austin',
          state: 'TX',
          postalCode: '78701',
          country: 'United States',
        },
        specifications: {
          squareFootage: 180000,
          yearBuilt: 2023,
          occupancyRate: 98,
        },
        spvDetails: {
          spvLegalName: 'Silicon Hills Tech SPV LLC',
          jurisdiction: 'Delaware, USA',
          registrationNumber: `DE-M4-${timestamp}`,
          managerEntity: 'Sponsor Asset Management LLC',
        },
        financials: {
          currentValuationUsd: 15000000,
          expectedNetYield: 8.5,
          targetRaiseUsd: 15000000,
          rentalCadence: 'monthly',
        },
        submitNow: true,
      },
    });
    assert(createRes.status === 201, 'Asset created and submitted by Asset Manager');
    const assetId = createRes.data.data._id;

    // Legal Officer conducts due diligence review and marks approved
    const legalDecisionRes = await request(`/api/v1/legal/reviews/${assetId}/decision`, {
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
        notes: 'All legal instruments and Delaware SPV operating agreement verified and approved.',
      },
    });
    assert(legalDecisionRes.status === 200, 'Legal due diligence approved by Legal Officer');
    assert(
      legalDecisionRes.data.data.dueDiligence.status === 'approved',
      'Asset status transitioned to approved'
    );
    assert(
      legalDecisionRes.data.data.dueDiligence.approvedForTokenization === true,
      'Asset flagged as approvedForTokenization: true'
    );

    // -------------------------------------------------------------
    // Test Group 3: Smart Contract Tokenization Execution
    // -------------------------------------------------------------
    console.log('\n--- Test Group 3: Smart Contract Tokenization Deployment ---');

    // 3.1 Unauthenticated attempt blocked
    const unauthRes = await request(`/api/v1/assets/${assetId}/tokenize`, {
      method: 'POST',
      body: {},
    });
    assert(unauthRes.status === 401, 'Unauthorized request rejected with 401');

    // 3.2 Unauthorized role (investor) blocked
    const investorRoleRes = await request(`/api/v1/assets/${assetId}/tokenize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorToken}` },
      body: {},
    });
    assert(investorRoleRes.status === 403, 'Investor forbidden from deploying token (403)');

    // 3.3 Asset Manager triggers token deployment
    const tokenizeRes = await request(`/api/v1/assets/${assetId}/tokenize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        tokenName: 'Silicon Hills Innovation Campus Token',
        tokenSymbol: assetSymbol,
        maxHolders: 2000,
        lockupPeriodSeconds: 0,
      },
    });
    assert(tokenizeRes.status === 200, 'Asset Manager successfully tokenized asset (200 OK)');

    const tokenData = tokenizeRes.data.data;
    assert(!!tokenData.deployment, 'Deployment metadata returned in response');
    assert(
      ethers.isAddress(tokenData.deployment.tokenAddress),
      `Valid ERC-20 Token contract address deployed: ${tokenData.deployment.tokenAddress}`
    );
    assert(
      ethers.isAddress(tokenData.deployment.complianceAddress),
      `Valid Compliance rule engine contract deployed: ${tokenData.deployment.complianceAddress}`
    );
    assert(
      ethers.isAddress(tokenData.deployment.registryAddress),
      `Valid IdentityRegistry contract deployed: ${tokenData.deployment.registryAddress}`
    );
    assert(
      tokenData.deployment.deploymentTxHash && tokenData.deployment.deploymentTxHash.startsWith('0x'),
      `Valid transaction hash recorded: ${tokenData.deployment.deploymentTxHash?.slice(0, 24)}...`
    );

    // 3.4 Verify Asset updated in MongoDB
    const updatedAsset = await Asset.findById(assetId);
    assert(updatedAsset.dueDiligence.status === 'tokenized', 'MongoDB Asset status is tokenized');
    assert(updatedAsset.tokenization.isTokenized === true, 'MongoDB tokenization.isTokenized is true');
    assert(
      updatedAsset.tokenization.tokenAddress === tokenData.deployment.tokenAddress,
      'MongoDB stores matching tokenAddress'
    );
    assert(
      updatedAsset.tokenization.complianceAddress === tokenData.deployment.complianceAddress,
      'MongoDB stores matching complianceAddress'
    );
    assert(
      updatedAsset.tokenization.registryAddress === tokenData.deployment.registryAddress,
      'MongoDB stores matching registryAddress'
    );

    // 3.5 Re-tokenizing already tokenized asset returns 409 Conflict
    const retokenizeRes = await request(`/api/v1/assets/${assetId}/tokenize`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {},
    });
    assert(retokenizeRes.status === 409, 'Re-tokenization blocked with 409 Conflict');

    // -------------------------------------------------------------
    // Test Group 4: Token Details Query Endpoint
    // -------------------------------------------------------------
    console.log('\n--- Test Group 4: Token Details API Endpoint ---');

    const detailsRes = await request(`/api/v1/assets/${assetId}/token`);
    assert(detailsRes.status === 200, 'GET /assets/:id/token returned 200 OK');
    assert(detailsRes.data.data.isTokenized === true, 'Response shows isTokenized: true');
    assert(
      detailsRes.data.data.tokenization.tokenAddress === tokenData.deployment.tokenAddress,
      'Response returns deployed tokenAddress'
    );

    // -------------------------------------------------------------
    // Test Group 5: On-Chain Identity Verification
    // -------------------------------------------------------------
    console.log('\n--- Test Group 5: On-Chain Identity Registration ---');

    // 5.1 Invalid wallet address rejected
    const badWalletRes = await request(`/api/v1/assets/${assetId}/register-identity`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: { walletAddress: 'invalid-eth-address' },
    });
    assert(badWalletRes.status >= 400, 'Invalid wallet address rejected');

    // 5.2 Compliance Officer registers verified investor identity claim
    const registerIdRes = await request(`/api/v1/assets/${assetId}/register-identity`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${complianceToken}` },
      body: {
        walletAddress: testInvestorWallet,
        countryCode: 840, // USA
        classification: 2, // Accredited
      },
    });
    assert(registerIdRes.status === 200, 'Compliance officer registered investor in IdentityRegistry');
    assert(registerIdRes.data.data.success === true, 'Identity claim confirmed on-chain');
    assert(
      registerIdRes.data.data.txHash && registerIdRes.data.data.txHash.startsWith('0x'),
      `Identity claim txHash recorded: ${registerIdRes.data.data.txHash?.slice(0, 24)}...`
    );

    // -------------------------------------------------------------
    // Test Group 6: Security Token Minting
    // -------------------------------------------------------------
    console.log('\n--- Test Group 6: Security Token Minting ---');

    // 6.1 Negative: Unauthorized role (investor) cannot mint
    const unauthorizedMint = await request(`/api/v1/assets/${assetId}/mint`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${investorToken}` },
      body: {
        recipientWallet: testInvestorWallet,
        amount: 50000,
      },
    });
    assert(unauthorizedMint.status === 403, 'Investor role forbidden from minting tokens (403)');

    // 6.2 Negative: Invalid amount rejected
    const badAmountMint = await request(`/api/v1/assets/${assetId}/mint`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        recipientWallet: testInvestorWallet,
        amount: -100,
      },
    });
    assert(badAmountMint.status === 400, 'Zero or negative mint amount rejected with 400');

    // 6.3 Manager mints 50,000 security tokens to accredited investor
    const mintRes = await request(`/api/v1/assets/${assetId}/mint`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${managerToken}` },
      body: {
        recipientWallet: testInvestorWallet,
        amount: 50000,
      },
    });
    assert(mintRes.status === 200, 'Asset Manager minted 50,000 tokens to investor wallet (200 OK)');
    assert(mintRes.data.data.success === true, 'Mint transaction successful');
    assert(
      mintRes.data.data.txHash && mintRes.data.data.txHash.startsWith('0x'),
      `Mint transaction hash recorded: ${mintRes.data.data.txHash?.slice(0, 24)}...`
    );

    // -------------------------------------------------------------
    // Cleanup & Summary
    // -------------------------------------------------------------
    console.log('\n--- Test Cleanup ---');
    await Asset.findByIdAndDelete(assetId);
    await User.deleteMany({
      email: { $in: [managerEmail, legalEmail, complianceEmail, investorEmail] },
    });
    console.log('✅ Temporary test records cleaned up.');

    console.log('\n===============================================================');
    console.log(`📊 Milestone 4 Test Suite Results: ${passed} Passed, ${failed} Failed`);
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

runMilestone4Tests();
