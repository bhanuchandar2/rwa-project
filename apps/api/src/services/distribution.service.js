const { Distribution } = require('../models/distribution.model');
const { Holding } = require('../models/holding.model');
const { Asset } = require('../models/asset.model');

class DistributionService {
  /**
   * Previews dividend calculation and holder snapshot (Task 6.1 & 6.2)
   */
  static async previewCalculation(assetId, data = {}) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    const gross = Number(data.grossRentalIncomeUsd || 0);
    const maintenance = Number(data.maintenanceExpensesUsd || 0);
    const managementFee = Number(data.propertyManagementFeeUsd || 0);
    const insuranceReserve = Number(data.insuranceReserveUsd || 0);
    const taxReserve = Number(data.taxReserveUsd || 0);

    const totalExpenses = maintenance + managementFee + insuranceReserve + taxReserve;
    const netDistributableIncomeUsd = Number((gross - totalExpenses).toFixed(2));

    if (netDistributableIncomeUsd <= 0) {
      const err = new Error('Net distributable income must be greater than zero after deducting property expenses.');
      err.statusCode = 400;
      throw err;
    }

    // Holder Snapshot Engine (FR-10.2)
    const holdings = await Holding.find({ assetId, tokenBalance: { $gt: 0 } })
      .populate('investorId', 'fullName email classification walletAddress')
      .sort({ tokenBalance: -1 });

    if (holdings.length === 0) {
      const err = new Error('Cannot calculate distribution: No token holders found for this asset.');
      err.statusCode = 400;
      throw err;
    }

    const totalEligibleTokens = holdings.reduce((sum, h) => sum + h.tokenBalance, 0);
    const perTokenDistributionUsd = Number((netDistributableIncomeUsd / totalEligibleTokens).toFixed(4));

    // Per-investor entitlement line items with rounding rules (PRD BR-8)
    const payoutLines = holdings.map((h) => {
      const entitlementUsd = Number((h.tokenBalance * perTokenDistributionUsd).toFixed(2));
      const withholdingTaxUsd = 0; // Standard domestic pass-through
      const netPayoutUsd = entitlementUsd - withholdingTaxUsd;

      return {
        investorId: h.investorId?._id || h.investorId,
        investorName: h.investorId?.fullName || 'Investor',
        investorEmail: h.investorId?.email || '',
        walletAddress: h.walletAddress,
        tokensHeld: h.tokenBalance,
        entitlementUsd,
        withholdingTaxUsd,
        netPayoutUsd,
        payoutStatus: 'pending',
      };
    });

    return {
      assetId,
      assetName: asset.assetName,
      assetSymbol: asset.assetSymbol,
      financials: {
        grossRentalIncomeUsd: gross,
        maintenanceExpensesUsd: maintenance,
        propertyManagementFeeUsd: managementFee,
        insuranceReserveUsd: insuranceReserve,
        taxReserveUsd: taxReserve,
        totalExpenses,
        netDistributableIncomeUsd,
      },
      snapshot: {
        recordDate: data.recordDate ? new Date(data.recordDate) : new Date(),
        totalEligibleTokens,
        perTokenDistributionUsd,
        holdersCount: holdings.length,
        payoutLines,
      },
    };
  }

  /**
   * Creates a distribution in pending_approval status (Maker step)
   */
  static async createDistribution(managerId, assetId, data) {
    const preview = await this.previewCalculation(assetId, data);

    const now = new Date();
    const periodMonth = data.periodMonth || now.getMonth() + 1;
    const periodYear = data.periodYear || now.getFullYear();

    const distribution = await Distribution.create({
      assetId,
      offeringId: data.offeringId || null,
      title: data.title || `${preview.assetName} - ${periodMonth}/${periodYear} Rental Dividend`,
      period: {
        month: periodMonth,
        year: periodYear,
        periodLabel: data.periodLabel || `${new Date(periodYear, periodMonth - 1).toLocaleString('default', { month: 'long' })} ${periodYear}`,
      },
      financials: preview.financials,
      snapshot: preview.snapshot,
      makerChecker: {
        submittedBy: managerId,
        submittedAt: now,
        status: 'pending_approval',
      },
    });

    return distribution;
  }

  /**
   * Approves or rejects distribution (Checker step - Dual Approval)
   */
  static async approveDistribution(distributionId, approverId, { decision, notes }) {
    const distribution = await Distribution.findById(distributionId);
    if (!distribution) {
      const err = new Error('Distribution record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (distribution.makerChecker.status !== 'pending_approval') {
      const err = new Error(`Distribution is already in '${distribution.makerChecker.status}' status.`);
      err.statusCode = 400;
      throw err;
    }

    // Strict Maker-Checker constraint: Approver cannot be the submitter (PRD BR-5)
    if (distribution.makerChecker.submittedBy.toString() === approverId.toString()) {
      const err = new Error('Maker-Checker Violation: Approver cannot be the same user who created the distribution.');
      err.statusCode = 403;
      throw err;
    }

    distribution.makerChecker.approvedBy = approverId;
    distribution.makerChecker.approvedAt = new Date();
    distribution.makerChecker.approvalNotes = notes || '';

    if (decision === 'approved') {
      distribution.makerChecker.status = 'executed';
      // Mark all payout lines as processed
      const now = new Date();
      distribution.snapshot.payoutLines.forEach((line) => {
        line.payoutStatus = 'processed';
        line.paidAt = now;
      });
    } else {
      distribution.makerChecker.status = 'rejected';
    }

    await distribution.save();
    return distribution;
  }

  /**
   * Retrieves distributions with optional filters
   */
  static async getDistributions(filters = {}) {
    const query = {};
    if (filters.assetId) query.assetId = filters.assetId;
    if (filters.status) query['makerChecker.status'] = filters.status;

    return Distribution.find(query)
      .populate('assetId', 'assetName assetSymbol propertyType financials')
      .populate('makerChecker.submittedBy', 'fullName email')
      .populate('makerChecker.approvedBy', 'fullName email')
      .sort({ createdAt: -1 });
  }

  /**
   * Retrieves single distribution details by ID
   */
  static async getDistributionById(id) {
    const distribution = await Distribution.findById(id)
      .populate('assetId')
      .populate('makerChecker.submittedBy', 'fullName email')
      .populate('makerChecker.approvedBy', 'fullName email')
      .populate('snapshot.payoutLines.investorId', 'fullName email walletAddress classification');

    if (!distribution) {
      const err = new Error('Distribution not found.');
      err.statusCode = 404;
      throw err;
    }

    return distribution;
  }

  /**
   * Retrieves dividends received by a specific investor (Task 6.4)
   */
  static async getInvestorDividends(investorId) {
    const distributions = await Distribution.find({
      'makerChecker.status': 'executed',
      'snapshot.payoutLines.investorId': investorId,
    })
      .populate('assetId', 'assetName assetSymbol propertyType location')
      .sort({ 'makerChecker.approvedAt': -1 });

    let totalDividendsReceivedUsd = 0;
    const payouts = [];

    distributions.forEach((dist) => {
      const matchingLine = dist.snapshot.payoutLines.find(
        (line) => line.investorId.toString() === investorId.toString()
      );

      if (matchingLine) {
        totalDividendsReceivedUsd += matchingLine.netPayoutUsd;
        payouts.push({
          distributionId: dist._id,
          distributionTitle: dist.title,
          assetName: dist.assetId?.assetName || 'Commercial Asset',
          assetSymbol: dist.assetId?.assetSymbol || 'PROP',
          periodLabel: dist.period?.periodLabel || `${dist.period?.month}/${dist.period?.year}`,
          tokensHeld: matchingLine.tokensHeld,
          entitlementUsd: matchingLine.entitlementUsd,
          withholdingTaxUsd: matchingLine.withholdingTaxUsd,
          netPayoutUsd: matchingLine.netPayoutUsd,
          paidAt: matchingLine.paidAt || dist.makerChecker.approvedAt,
          recordDate: dist.snapshot.recordDate,
          perTokenDistributionUsd: dist.snapshot.perTokenDistributionUsd,
        });
      }
    });

    return {
      investorId,
      totalDividendsReceivedUsd: Number(totalDividendsReceivedUsd.toFixed(2)),
      totalPayoutsCount: payouts.length,
      payouts,
    };
  }
}

module.exports = { DistributionService };
