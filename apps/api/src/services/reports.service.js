const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Asset } = require('../models/asset.model');
const { Valuation } = require('../models/valuation.model');
const { Offering } = require('../models/offering.model');
const { Holding } = require('../models/holding.model');
const { Distribution } = require('../models/distribution.model');
const { BlockchainEvent } = require('../models/blockchainevent.model');
const { AuditLog } = require('../models/auditlog.model');
const { AuditService } = require('./audit.service');
const { buildZipBuffer } = require('../utils/zipBuilder');

class ReportsService {
  /**
   * Generates a downloadable ZIP Audit Evidence Pack for a specific Asset (Task 8.3)
   * PRD Mapping: FR-11.7, User Story UC-8
   */
  static async generateAssetAuditPack(assetId) {
    const asset = await Asset.findById(assetId)
      .populate('managerId', 'fullName email role')
      .populate('dueDiligence.legalOfficerId', 'fullName email role')
      .lean();

    if (!asset) {
      const err = new Error('Asset not found for audit evidence pack export.');
      err.statusCode = 404;
      err.code = 'ASSET_NOT_FOUND';
      throw err;
    }

    const [
      valuations,
      offerings,
      holdings,
      distributions,
      blockchainEvents,
      auditLogs,
      chainVerification,
    ] = await Promise.all([
      Valuation.find({ assetId })
        .populate('submittedBy approvedBy', 'fullName email role')
        .sort({ createdAt: -1 })
        .lean(),
      Offering.find({ assetId }).sort({ createdAt: -1 }).lean(),
      Holding.find({ assetId })
        .populate('investorId', 'fullName email kycStatus investorClassification')
        .sort({ tokenBalance: -1 })
        .lean(),
      Distribution.find({ assetId })
        .populate('submittedBy approvedBy', 'fullName email role')
        .sort({ createdAt: -1 })
        .lean(),
      BlockchainEvent.find({ assetId }).sort({ createdAt: -1 }).lean(),
      AuditLog.find({ assetId }).sort({ sequence: 1 }).lean(),
      AuditService.verifyChain(),
    ]);

    const entries = [];
    const packagedFiles = [];

    const addJsonEntry = (name, obj) => {
      const data = Buffer.from(JSON.stringify(obj, null, 2), 'utf8');
      const sha256 = crypto.createHash('sha256').update(data).digest('hex');
      entries.push({ name, data });
      packagedFiles.push({ name, bytes: data.length, sha256 });
    };

    // 1. Asset & SPV Legal Overview
    addJsonEntry('01-ASSET-SPV-OVERVIEW.json', {
      assetId: asset._id,
      assetName: asset.assetName,
      assetSymbol: asset.assetSymbol,
      assetClass: asset.assetClass,
      propertyType: asset.propertyType,
      description: asset.description,
      manager: asset.managerId,
      location: asset.location,
      specifications: asset.specifications,
      spvDetails: asset.spvDetails,
      financials: asset.financials,
      dueDiligence: asset.dueDiligence,
      tokenization: asset.tokenization,
      createdAt: asset.createdAt,
      updatedAt: asset.updatedAt,
    });

    // 2. Document Hash Registry & Disk File Verification
    const docRegistry = [];
    for (let i = 0; i < (asset.documents || []).length; i++) {
      const doc = asset.documents[i];
      let includedInZip = false;
      let diskSha256Match = null;
      let zipPath = null;

      if (doc.filePath && fs.existsSync(doc.filePath)) {
        try {
          const fileBuf = fs.readFileSync(doc.filePath);
          const diskHash = crypto.createHash('sha256').update(fileBuf).digest('hex');
          diskSha256Match = diskHash === (doc.sha256Hash || '').toLowerCase();
          const safeName = (doc.originalName || `document-${i + 1}.bin`).replace(/[^a-zA-Z0-9._-]/g, '_');
          zipPath = `documents/${String(i + 1).padStart(2, '0')}-${safeName}`;
          entries.push({ name: zipPath, data: fileBuf });
          packagedFiles.push({ name: zipPath, bytes: fileBuf.length, sha256: diskHash });
          includedInZip = true;
        } catch {
          includedInZip = false;
        }
      }

      docRegistry.push({
        documentId: doc._id,
        docType: doc.docType,
        title: doc.title,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        fileSize: doc.fileSize,
        storedSha256Hash: doc.sha256Hash,
        isVerifiedByLegal: doc.isVerifiedByLegal,
        verifiedAt: doc.verifiedAt,
        uploadedAt: doc.createdAt,
        includedInZip,
        zipPath,
        diskSha256Match,
      });
    }

    addJsonEntry('02-DOCUMENT-HASH-REGISTRY.json', {
      totalDocuments: docRegistry.length,
      documents: docRegistry,
    });

    // 3. Appraisal Valuation History
    addJsonEntry('03-VALUATIONS-HISTORY.json', {
      totalValuations: valuations.length,
      valuations,
    });

    // 4. Offerings & Cap Table Snapshot
    const totalTokensHeld = holdings.reduce((sum, h) => sum + (Number(h.tokenBalance) || 0), 0);
    addJsonEntry('04-OFFERINGS-AND-CAP-TABLE.json', {
      offeringsCount: offerings.length,
      offerings,
      capTable: {
        totalHolders: holdings.filter((h) => h.tokenBalance > 0).length,
        totalTokensHeld,
        holdings,
      },
    });

    // 5. Rental Income Distributions Ledger
    addJsonEntry('05-DISTRIBUTIONS-LEDGER.json', {
      totalDistributions: distributions.length,
      distributions,
    });

    // 6. On-Chain Regulatory & Contract Events
    addJsonEntry('06-BLOCKCHAIN-EVENTS.json', {
      totalEvents: blockchainEvents.length,
      events: blockchainEvents,
    });

    // 7. Hash-Chained Audit Logs for Asset
    addJsonEntry('07-HASH-CHAINED-AUDIT-LOGS.json', {
      globalChainVerification: chainVerification,
      assetAuditLogsCount: auditLogs.length,
      logs: auditLogs,
    });

    // 0. Evidence Pack Manifest (placed first in archive)
    const manifest = {
      schemaVersion: '1.0.0',
      generatedAt: new Date().toISOString(),
      assetId: asset._id.toString(),
      assetName: asset.assetName,
      assetSymbol: asset.assetSymbol,
      tokenAddress: asset.tokenization?.tokenAddress || null,
      globalAuditChainIntegrity: {
        valid: chainVerification.valid,
        totalChecked: chainVerification.totalChecked,
        latestSequence: chainVerification.latestSequence,
        latestHash: chainVerification.latestHash,
      },
      summaryCounts: {
        documents: docRegistry.length,
        valuations: valuations.length,
        offerings: offerings.length,
        capTableHolders: holdings.length,
        distributions: distributions.length,
        blockchainEvents: blockchainEvents.length,
        assetAuditLogs: auditLogs.length,
      },
      packagedFiles,
    };

    const manifestBuf = Buffer.from(JSON.stringify(manifest, null, 2), 'utf8');
    entries.unshift({ name: '00-EVIDENCE-MANIFEST.json', data: manifestBuf });

    const zipBuffer = buildZipBuffer(entries);
    const safeSymbol = (asset.assetSymbol || 'ASSET').replace(/[^a-zA-Z0-9_-]/g, '');

    return {
      filename: `audit-evidence-pack-${safeSymbol}-${Date.now()}.zip`,
      buffer: zipBuffer,
      manifest,
    };
  }
}

module.exports = { ReportsService };
