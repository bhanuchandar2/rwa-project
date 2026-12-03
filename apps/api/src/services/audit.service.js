const crypto = require('crypto');
const { AuditLog } = require('../models/auditlog.model');
const { Asset } = require('../models/asset.model');
const { KycRecord } = require('../models/kycrecord.model');

const GENESIS_PREV_HASH = '0'.repeat(64);

/**
 * Recursively sorts object keys for deterministic JSON serialization
 */
function canonicalize(value) {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if (typeof value.toHexString === 'function') {
      return value.toHexString();
    }
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) {
        sorted[key] = canonicalize(value[key]);
      }
    }
    return sorted;
  }
  return value;
}

// Serializes writes in-process so sequence & prevHash stay strictly sequential
let logWriteQueue = Promise.resolve();

class AuditService {
  /**
   * Computes SHA-256 hash over canonical entry data concatenated with prevHash
   */
  static computeEntryHash(entry) {
    const payload = canonicalize({
      sequence: entry.sequence,
      action: entry.action,
      category: entry.category,
      actorId: entry.actorId ? entry.actorId.toString() : null,
      actorRole: entry.actorRole || 'system',
      actorEmail: entry.actorEmail || '',
      entityType: entry.entityType || '',
      entityId: entry.entityId ? entry.entityId.toString() : '',
      assetId: entry.assetId ? entry.assetId.toString() : null,
      summary: entry.summary,
      metadata: entry.metadata || {},
      timestampIso: entry.timestampIso,
    });

    const raw = JSON.stringify(payload) + (entry.prevHash || GENESIS_PREV_HASH);
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  /**
   * Appends a tamper-evident, hash-chained entry to the AuditLog collection
   */
  static async log(entryData) {
    const task = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const lastLog = await AuditLog.findOne({}).sort({ sequence: -1 }).lean();
          const sequence = lastLog ? lastLog.sequence + 1 : 1;
          const prevHash = lastLog ? lastLog.currentHash : GENESIS_PREV_HASH;
          const timestampIso = new Date().toISOString();
          const sanitizedMetadata = canonicalize(
            JSON.parse(JSON.stringify(entryData.metadata || {}))
          );

          const candidate = {
            sequence,
            action: entryData.action,
            category: entryData.category,
            actorId: entryData.actorId || null,
            actorRole: entryData.actorRole || 'system',
            actorEmail: entryData.actorEmail || '',
            entityType: entryData.entityType || '',
            entityId: entryData.entityId ? entryData.entityId.toString() : '',
            assetId: entryData.assetId || null,
            summary: entryData.summary || entryData.action,
            metadata: sanitizedMetadata,
            timestampIso,
            prevHash,
          };

          candidate.currentHash = this.computeEntryHash(candidate);
          const doc = await AuditLog.create(candidate);
          return doc;
        } catch (err) {
          if (err && err.code === 11000 && attempt < 2) {
            continue;
          }
          console.warn('[AuditService] Failed to append audit log:', err.message);
          return null;
        }
      }
      return null;
    };

    const queued = logWriteQueue.then(task, task);
    logWriteQueue = queued.catch(() => null);
    return queued;
  }

  /**
   * Queries audit log entries with search and filters
   */
  static async getLogs(filters = {}) {
    const query = {};
    if (filters.category && filters.category !== 'all') {
      query.category = filters.category;
    }
    if (filters.action && filters.action !== 'all') {
      query.action = filters.action;
    }
    if (filters.assetId) {
      query.assetId = filters.assetId;
    }
    if (filters.entityType) {
      query.entityType = filters.entityType;
    }
    if (filters.search && filters.search.trim()) {
      const regex = new RegExp(filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { action: regex },
        { summary: regex },
        { actorEmail: regex },
        { entityId: regex },
        { currentHash: regex },
      ];
    }

    const limit = Math.min(Math.max(Number(filters.limit) || 50, 1), 500);
    const page = Math.max(Number(filters.page) || 1, 1);
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .sort({ sequence: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actorId', 'fullName email role')
        .populate('assetId', 'assetName assetSymbol')
        .lean(),
      AuditLog.countDocuments(query),
    ]);

    return {
      logs,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  /**
   * Verifies cryptographic SHA-256 hash chain integrity from genesis to latest sequence
   */
  static async verifyChain() {
    const entries = await AuditLog.find({}).sort({ sequence: 1 }).lean();

    if (entries.length === 0) {
      return {
        valid: true,
        totalChecked: 0,
        brokenAtSequence: null,
        brokenLogId: null,
        reason: null,
        latestSequence: 0,
        latestHash: GENESIS_PREV_HASH,
        verifiedAt: new Date().toISOString(),
      };
    }

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];

      if (i === 0) {
        if (entry.sequence === 1 && entry.prevHash !== GENESIS_PREV_HASH) {
          return {
            valid: false,
            totalChecked: i + 1,
            brokenAtSequence: entry.sequence,
            brokenLogId: entry._id.toString(),
            reason: 'INVALID_GENESIS_PREV_HASH',
            latestSequence: entries[entries.length - 1].sequence,
            latestHash: entries[entries.length - 1].currentHash,
            verifiedAt: new Date().toISOString(),
          };
        }
      } else {
        const prevEntry = entries[i - 1];
        if (entry.prevHash !== prevEntry.currentHash) {
          return {
            valid: false,
            totalChecked: i + 1,
            brokenAtSequence: entry.sequence,
            brokenLogId: entry._id.toString(),
            reason: 'BROKEN_PREV_HASH_LINK',
            latestSequence: entries[entries.length - 1].sequence,
            latestHash: entries[entries.length - 1].currentHash,
            verifiedAt: new Date().toISOString(),
          };
        }
      }

      const recomputedHash = this.computeEntryHash(entry);
      if (recomputedHash !== entry.currentHash) {
        return {
          valid: false,
          totalChecked: i + 1,
          brokenAtSequence: entry.sequence,
          brokenLogId: entry._id.toString(),
          reason: 'HASH_MISMATCH_TAMPER_DETECTED',
          expectedHash: recomputedHash,
          storedHash: entry.currentHash,
          latestSequence: entries[entries.length - 1].sequence,
          latestHash: entries[entries.length - 1].currentHash,
          verifiedAt: new Date().toISOString(),
        };
      }
    }

    const latest = entries[entries.length - 1];
    return {
      valid: true,
      totalChecked: entries.length,
      brokenAtSequence: null,
      brokenLogId: null,
      reason: null,
      latestSequence: latest.sequence,
      latestHash: latest.currentHash,
      verifiedAt: new Date().toISOString(),
    };
  }

  /**
   * Lists all hashed documents stored in Asset Vault & KYC records for Auditor exploration
   */
  static async getDocumentVault() {
    const assets = await Asset.find({ 'documents.0': { $exists: true } })
      .select('assetName assetSymbol documents tokenization.tokenAddress')
      .lean();

    const assetDocs = [];
    for (const asset of assets) {
      for (const doc of asset.documents || []) {
        assetDocs.push({
          source: 'AssetDocument',
          assetId: asset._id.toString(),
          assetName: asset.assetName,
          assetSymbol: asset.assetSymbol,
          tokenAddress: asset.tokenization?.tokenAddress || null,
          documentId: doc._id.toString(),
          docType: doc.docType,
          title: doc.title,
          originalName: doc.originalName,
          fileSize: doc.fileSize,
          sha256Hash: doc.sha256Hash,
          isVerifiedByLegal: Boolean(doc.isVerifiedByLegal),
          createdAt: doc.createdAt,
        });
      }
    }

    return assetDocs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  /**
   * Verifies a SHA-256 fingerprint against Asset documents and KYC records
   */
  static async verifyDocumentHash(hashInput) {
    const normalized = (hashInput || '').trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(normalized)) {
      const err = new Error('Invalid SHA-256 hash format. Expected 64 hexadecimal characters.');
      err.statusCode = 400;
      err.code = 'INVALID_SHA256_FORMAT';
      throw err;
    }

    const assets = await Asset.find({ 'documents.sha256Hash': normalized })
      .select('assetName assetSymbol documents tokenization dueDiligence')
      .lean();

    const matches = [];
    for (const asset of assets) {
      for (const doc of asset.documents || []) {
        if ((doc.sha256Hash || '').toLowerCase() === normalized) {
          matches.push({
            source: 'AssetDocument',
            assetId: asset._id.toString(),
            assetName: asset.assetName,
            assetSymbol: asset.assetSymbol,
            tokenAddress: asset.tokenization?.tokenAddress || null,
            documentId: doc._id.toString(),
            docType: doc.docType,
            title: doc.title,
            originalName: doc.originalName,
            sha256Hash: doc.sha256Hash,
            isVerifiedByLegal: Boolean(doc.isVerifiedByLegal),
            verifiedAt: doc.verifiedAt || null,
            uploadedAt: doc.createdAt,
          });
        }
      }
    }

    const kycRecords = await KycRecord.find({ 'documents.sha256Hash': normalized })
      .select('userId status documents createdAt')
      .populate('userId', 'fullName email')
      .lean();

    for (const kyc of kycRecords) {
      for (const doc of kyc.documents || []) {
        if ((doc.sha256Hash || '').toLowerCase() === normalized) {
          matches.push({
            source: 'KycDocument',
            kycRecordId: kyc._id.toString(),
            investorName: kyc.userId?.fullName || 'Investor',
            docType: doc.docType,
            originalName: doc.originalName,
            sha256Hash: doc.sha256Hash,
            kycStatus: kyc.status,
            uploadedAt: doc.uploadedAt || kyc.createdAt,
          });
        }
      }
    }

    return {
      hash: normalized,
      matched: matches.length > 0,
      matchCount: matches.length,
      matches,
      verifiedAt: new Date().toISOString(),
    };
  }
}

module.exports = { AuditService, GENESIS_PREV_HASH };
