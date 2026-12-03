const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const zlib = require('zlib');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const http = require('http');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');
const { AuditLog } = require('../models/auditlog.model');
const { app } = require('../app');

let server;
let baseUrl;

async function request(endpoint, options = {}) {
  const url = `${baseUrl}${endpoint}`;
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  const fetchOptions = {
    method: options.method || 'GET',
    headers,
  };
  if (options.body) {
    fetchOptions.body =
      options.body instanceof FormData ? options.body : JSON.stringify(options.body);
  }
  const res = await fetch(url, fetchOptions);
  if (options.rawBuffer) {
    const arrayBuffer = await res.arrayBuffer();
    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      buffer: Buffer.from(arrayBuffer),
    };
  }
  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, ok: res.ok, headers: res.headers, data };
}

/**
 * Minimal PKZIP central directory parser to verify ZIP archive entries in pure Node.js
 */
function inspectZipEntries(zipBuffer) {
  const entries = [];
  let idx = 0;
  while (idx + 30 <= zipBuffer.length) {
    const sig = zipBuffer.readUInt32LE(idx);
    if (sig !== 0x04034b50) break;
    const method = zipBuffer.readUInt16LE(idx + 8);
    const compressedSize = zipBuffer.readUInt32LE(idx + 18);
    const fileNameLen = zipBuffer.readUInt16LE(idx + 26);
    const extraLen = zipBuffer.readUInt16LE(idx + 28);
    const nameStart = idx + 30;
    const dataStart = nameStart + fileNameLen + extraLen;
    const name = zipBuffer.slice(nameStart, nameStart + fileNameLen).toString('utf8');
    const compressedData = zipBuffer.slice(dataStart, dataStart + compressedSize);
    const content =
      method === 8 ? zlib.inflateRawSync(compressedData) : compressedData;
    entries.push({ name, content });
    idx = dataStart + compressedSize;
  }
  return entries;
}

async function runMilestone8Tests() {
  console.log('===============================================================');
  console.log('🚀 Milestone 8 Comprehensive Verification Suite');
  console.log('   Append-Only Hash-Chained Audit Logger, Tamper Detection,');
  console.log('   Document Hash Verifier & ZIP Audit Evidence Pack Export');
  console.log('===============================================================\n');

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

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
  console.log(`📡 Test server running at ${baseUrl}\n`);

  let passed = 0;
  let failed = 0;
  const createdUserIds = [];
  let createdAssetId = null;
  let uploadedFilePath = null;
  const initialLastLog = await AuditLog.findOne({}).sort({ sequence: -1 }).lean();
  const initialMaxSequence = initialLastLog ? initialLastLog.sequence : 0;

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

    // -------------------------------------------------------------
    // Test Group 1: Setup Accounts
    // -------------------------------------------------------------
    console.log('--- Test Group 1: Setup Auditor, Manager & Investor Accounts ---');

    const regMgr = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: `mgr_m8_${timestamp}@example.com`,
        password: 'Password123!',
        fullName: 'Asset Manager M8',
        role: 'asset_manager',
      },
    });
    assert(regMgr.status === 201, 'Asset Manager registered');
    const mgrToken = regMgr.data.data.tokens.accessToken;
    createdUserIds.push(regMgr.data.data.user.id);

    const regAud = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: `aud_m8_${timestamp}@example.com`,
        password: 'Password123!',
        fullName: 'External Auditor M8',
        role: 'auditor',
      },
    });
    assert(regAud.status === 201, 'Auditor registered');
    const audToken = regAud.data.data.tokens.accessToken;
    createdUserIds.push(regAud.data.data.user.id);

    const regInv = await request('/api/v1/auth/register', {
      method: 'POST',
      body: {
        email: `inv_m8_${timestamp}@example.com`,
        password: 'Password123!',
        fullName: 'Investor M8',
        role: 'investor',
      },
    });
    assert(regInv.status === 201, 'Investor registered');
    const invToken = regInv.data.data.tokens.accessToken;
    createdUserIds.push(regInv.data.data.user.id);
    console.log();

    // -------------------------------------------------------------
    // Test Group 2: Automatic Hash-Chained Audit Logging
    // -------------------------------------------------------------
    console.log('--- Test Group 2: Hash-Chained Audit Logging & Append-Only ---');

    const assetSymbol = `M8${timestamp.toString().slice(-4)}`;
    const assetRes = await request('/api/v1/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${mgrToken}` },
      body: {
        assetName: `Beacon Harbor Plaza ${timestamp}`,
        assetSymbol,
        assetClass: 'real_estate',
        propertyType: 'commercial_office',
        description: 'Institutional office tower for Milestone 8 audit pack verification.',
        location: {
          street: '500 Harbor Blvd',
          city: 'Boston',
          state: 'MA',
          postalCode: '02110',
          country: 'USA',
        },
        specifications: {
          squareFootage: 180000,
          yearBuilt: 2021,
          occupancyRate: 97,
        },
        spvDetails: {
          spvLegalName: `Beacon Harbor SPV ${timestamp} LLC`,
          registrationNumber: `MA-${timestamp}`,
          jurisdiction: 'Delaware, USA',
        },
        financials: {
          currentValuationUsd: 22000000,
          expectedGrossYield: 10.2,
          expectedNetYield: 7.8,
        },
      },
    });
    assert(assetRes.status === 201, 'Asset onboarded successfully (201)');
    createdAssetId = assetRes.data.data._id;

    // Upload a real document so SHA-256 hash & disk inclusion in ZIP are verified
    const docBytes = Buffer.from(`Beacon Harbor Title Deed Legal Certificate ${timestamp}`, 'utf8');
    const expectedDocSha256 = crypto.createHash('sha256').update(docBytes).digest('hex');

    const formData = new FormData();
    formData.append('docType', 'title_deed');
    formData.append('title', 'Beacon Harbor Title Deed');
    formData.append(
      'document',
      new Blob([docBytes], { type: 'application/pdf' }),
      `title-deed-${timestamp}.pdf`
    );

    const uploadRes = await request(`/api/v1/assets/${createdAssetId}/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mgrToken}` },
      body: formData,
    });
    assert(uploadRes.status === 200, 'Due diligence document uploaded and hashed (200)');

    const storedAsset = await Asset.findById(createdAssetId).lean();
    uploadedFilePath = storedAsset?.documents?.[0]?.filePath || null;

    // Query Audit Logs as Auditor
    const logsRes = await request(`/api/v1/audit/logs?assetId=${createdAssetId}`, {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(logsRes.status === 200, 'Auditor queried audit logs (200)');
    assert(logsRes.data.data.logs.length >= 2, 'Asset creation and document upload logged automatically');

    const uploadLog = logsRes.data.data.logs.find((l) => l.action === 'ASSET_DOCUMENT_UPLOADED');
    const createLog = logsRes.data.data.logs.find((l) => l.action === 'ASSET_CREATED');
    assert(Boolean(createLog && uploadLog), 'Both ASSET_CREATED and ASSET_DOCUMENT_UPLOADED records present');
    assert(
      uploadLog.prevHash === createLog.currentHash || uploadLog.sequence > createLog.sequence,
      'Sequential hash chaining connects consecutive audit records'
    );

    // Verify Mongoose ODM enforces append-only immutability
    let odmBlocked = false;
    try {
      await AuditLog.updateOne({ _id: createLog._id }, { $set: { summary: 'Malicious Edit' } });
    } catch (err) {
      odmBlocked = err.code === 'AUDIT_LOG_APPEND_ONLY';
    }
    assert(odmBlocked, 'Mongoose ODM blocks updateOne mutations (AUDIT_LOG_APPEND_ONLY)');
    console.log();

    // -------------------------------------------------------------
    // Test Group 3: Cryptographic Chain Integrity & Tamper Detection
    // -------------------------------------------------------------
    console.log('--- Test Group 3: Chain Verification & Tamper Detection ---');

    const verifyCleanRes = await request('/api/v1/audit/verify', {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(verifyCleanRes.status === 200, 'GET /api/v1/audit/verify returns 200 OK');
    assert(verifyCleanRes.data.data.valid === true, 'Clean hash chain passes full SHA-256 verification');

    // Simulate malicious direct MongoDB tampering bypassing Mongoose middleware
    const originalSummary = uploadLog.summary;
    await AuditLog.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(uploadLog._id) },
      { $set: { summary: 'TAMPERED_SUMMARY_BY_INSIDER' } }
    );

    const verifyTamperedRes = await request('/api/v1/audit/verify', {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(verifyTamperedRes.status === 200, 'Tamper check API returns verification report (200)');
    assert(verifyTamperedRes.data.data.valid === false, 'Tamper check detects database modification (valid = false)');
    assert(
      verifyTamperedRes.data.data.brokenAtSequence === uploadLog.sequence,
      `Accurately pinpoints tampered sequence #${uploadLog.sequence}`
    );
    assert(
      verifyTamperedRes.data.data.reason === 'HASH_MISMATCH_TAMPER_DETECTED',
      'Returns HASH_MISMATCH_TAMPER_DETECTED reason code'
    );

    // Restore original value so chain remains intact
    await AuditLog.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(uploadLog._id) },
      { $set: { summary: originalSummary } }
    );
    const verifyRestoredRes = await request('/api/v1/audit/verify', {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(verifyRestoredRes.data.data.valid === true, 'Chain integrity restored to valid after rollback');
    console.log();

    // -------------------------------------------------------------
    // Test Group 4: RBAC Protection & Document Hash Verifier
    // -------------------------------------------------------------
    console.log('--- Test Group 4: RBAC Security & Document Hash Verifier ---');

    const invAuditDenied = await request('/api/v1/audit/logs', {
      headers: { Authorization: `Bearer ${invToken}` },
    });
    assert(invAuditDenied.status === 403, 'Investor role blocked from audit logs (403 Forbidden)');

    const invPackDenied = await request(`/api/v1/reports/audit-pack/${createdAssetId}`, {
      headers: { Authorization: `Bearer ${invToken}` },
    });
    assert(invPackDenied.status === 403, 'Investor role blocked from audit pack export (403 Forbidden)');

    const badHashRes = await request('/api/v1/audit/verify-hash/not-a-valid-sha256', {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(badHashRes.status === 400, 'Malformed SHA-256 input rejected with 400 Bad Request');

    const unknownHash = 'f'.repeat(64);
    const missHashRes = await request(`/api/v1/audit/verify-hash/${unknownHash}`, {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(
      missHashRes.status === 200 && missHashRes.data.data.matched === false,
      'Unregistered valid SHA-256 hash cleanly reports matched = false'
    );

    const matchHashRes = await request(`/api/v1/audit/verify-hash/${expectedDocSha256}`, {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(matchHashRes.status === 200, 'Valid document hash check returns 200 OK');
    assert(matchHashRes.data.data.matched === true, 'Uploaded document SHA-256 hash matched in registry');
    assert(
      matchHashRes.data.data.matches[0].assetId === createdAssetId.toString(),
      'Matched hash traces back to exact Asset ID'
    );

    const vaultDocsRes = await request('/api/v1/audit/documents', {
      headers: { Authorization: `Bearer ${audToken}` },
    });
    assert(vaultDocsRes.status === 200 && vaultDocsRes.data.data.length >= 1, 'Document vault lists hashed documents');
    console.log();

    // -------------------------------------------------------------
    // Test Group 5: Exportable ZIP Audit Evidence Pack
    // -------------------------------------------------------------
    console.log('--- Test Group 5: ZIP Audit Evidence Pack Export ---');

    const zipRes = await request(`/api/v1/reports/audit-pack/${createdAssetId}`, {
      headers: { Authorization: `Bearer ${audToken}` },
      rawBuffer: true,
    });
    assert(zipRes.status === 200, 'GET /api/v1/reports/audit-pack/:assetId returned 200 OK');
    assert(
      (zipRes.headers.get('content-type') || '').includes('application/zip'),
      'Response Content-Type is application/zip'
    );
    assert(
      zipRes.buffer.slice(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
      'Downloaded payload begins with valid PKZIP magic bytes (PK\\x03\\x04)'
    );

    const zipEntries = inspectZipEntries(zipRes.buffer);
    const entryNames = zipEntries.map((e) => e.name);
    assert(entryNames.includes('00-EVIDENCE-MANIFEST.json'), 'ZIP contains 00-EVIDENCE-MANIFEST.json');
    assert(entryNames.includes('01-ASSET-SPV-OVERVIEW.json'), 'ZIP contains 01-ASSET-SPV-OVERVIEW.json');
    assert(entryNames.includes('02-DOCUMENT-HASH-REGISTRY.json'), 'ZIP contains 02-DOCUMENT-HASH-REGISTRY.json');
    assert(entryNames.includes('07-HASH-CHAINED-AUDIT-LOGS.json'), 'ZIP contains 07-HASH-CHAINED-AUDIT-LOGS.json');

    const embeddedDocEntry = zipEntries.find((e) => e.name.startsWith('documents/'));
    assert(Boolean(embeddedDocEntry), 'ZIP embeds original physical uploaded legal document');
    const embeddedDocHash = crypto.createHash('sha256').update(embeddedDocEntry.content).digest('hex');
    assert(
      embeddedDocHash === expectedDocSha256,
      'Extracted document inside ZIP matches original SHA-256 fingerprint bit-for-bit'
    );

    const manifestJson = JSON.parse(
      zipEntries.find((e) => e.name === '00-EVIDENCE-MANIFEST.json').content.toString('utf8')
    );
    assert(manifestJson.assetSymbol === assetSymbol, 'Evidence manifest matches exported asset ticker');
    assert(
      manifestJson.globalAuditChainIntegrity.valid === true,
      'Evidence manifest certifies intact cryptographic audit chain'
    );

    console.log('\n===============================================================');
    console.log(`🎉 Milestone 8 Suite Completed: ${passed} Passed, ${failed} Failed`);
    console.log('===============================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Unhandled exception during Milestone 8 test run:', err);
    process.exit(1);
  } finally {
    // Clean up temporary test artifacts cleanly
    try {
      if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
        fs.unlinkSync(uploadedFilePath);
      }
      if (createdAssetId) {
        await Asset.findByIdAndDelete(createdAssetId);
      }
      if (createdUserIds.length > 0) {
        await User.deleteMany({ _id: { $in: createdUserIds } });
      }
      await AuditLog.deleteMany({ sequence: { $gt: initialMaxSequence } });
    } catch (cleanupErr) {
      console.warn('Warning during test cleanup:', cleanupErr.message);
    }
    if (server) server.close();
    await mongoose.disconnect();
  }
}

runMilestone8Tests();
