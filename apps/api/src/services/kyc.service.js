const { KycRecord } = require('../models/kycrecord.model');
const { User } = require('../models/user.model');
const { calculateFileHash } = require('../utils/fileUpload');

// Simulated Sanctioned / High-Risk Jurisdictions List (PRD FR-1.4 & Section 9.3)
const SANCTIONED_COUNTRIES = [
  'north korea',
  'iran',
  'syria',
  'cuba',
  'crimea',
  'kp',
  'ir',
  'sy',
  'cu',
];

class KycService {
  /**
   * Calculates age in years from date of birth.
   */
  static calculateAge(dob) {
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  /**
   * Automated Simulated Verification Engine (Task 2.2)
   * Evaluates age, country sanctions, and calculates a simulated risk score.
   */
  static runSimulatedVerification(personalInfo, classification, investmentAmount) {
    const riskFactors = [];
    let isSanctioned = false;
    let sanctionReason = '';

    // 1. Age Verification (Must be >= 18)
    const age = this.calculateAge(personalInfo.dateOfBirth);
    const isAgeValid = age >= 18;
    if (!isAgeValid) {
      riskFactors.push(`Underage applicant: Age ${age} is under minimum required 18 years.`);
    }

    // 2. Sanctions & High-Risk Country Check
    const nationality = (personalInfo.nationality || '').toLowerCase().trim();
    const residence = (personalInfo.countryOfResidence || '').toLowerCase().trim();

    if (SANCTIONED_COUNTRIES.includes(nationality) || SANCTIONED_COUNTRIES.includes(residence)) {
      isSanctioned = true;
      sanctionReason = 'Applicant jurisdiction is on the OFAC/FATF sanctioned countries list.';
      riskFactors.push(sanctionReason);
    }

    // 3. Financial Suitability Assessment
    const parsedAmount = Number(investmentAmount) || 0;
    if (classification === 'retail' && parsedAmount > 100000) {
      riskFactors.push('High investment volume ($100k+) requested under retail classification.');
    }

    if (!personalInfo.taxId) {
      riskFactors.push('Tax Identification Number was omitted.');
    }

    // 4. Determine Composite Risk Score
    let riskScore = 'low';
    if (!isAgeValid || isSanctioned) {
      riskScore = 'high';
    } else if (riskFactors.length > 0) {
      riskScore = 'medium';
    }

    return {
      isAgeValid,
      calculatedAge: age,
      isSanctioned,
      sanctionReason,
      riskScore,
      riskFactors,
      automatedCheckCompleted: true,
      automatedCheckAt: new Date(),
    };
  }

  /**
   * Submits or updates an investor's KYC verification submission.
   */
  static async submitKyc(userId, formData, files = []) {
    const user = await User.findById(userId);
    if (!user) {
      const err = new Error('User account not found.');
      err.statusCode = 404;
      throw err;
    }

    // Parse personalInfo if passed as JSON string in multipart form
    let personalInfo = formData.personalInfo;
    if (typeof personalInfo === 'string') {
      try {
        personalInfo = JSON.parse(personalInfo);
      } catch {
        // use as is
      }
    }

    if (!personalInfo || !personalInfo.legalFirstName || !personalInfo.legalLastName || !personalInfo.dateOfBirth) {
      const err = new Error('Complete personal information (First Name, Last Name, Date of Birth) is required.');
      err.statusCode = 400;
      throw err;
    }

    const classification = formData.investorClassification || 'retail';
    const accreditationType = formData.accreditationType || 'none';
    const sourceOfFunds = formData.sourceOfFunds || 'salary';
    const estimatedInvestment = Number(formData.estimatedAnnualInvestmentUsd) || 10000;

    // Process uploaded documents
    const processedDocuments = files.map((file) => {
      const docType = file.fieldname === 'proofOfAddress' ? 'proof_of_address' : file.fieldname === 'accreditation' ? 'accreditation_letter' : 'passport';
      const hash = calculateFileHash(file.path);
      return {
        docType,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        filePath: file.path,
        sha256Hash: hash,
        uploadedAt: new Date(),
      };
    });

    // Run Automated Simulated Verification
    const verificationEngine = this.runSimulatedVerification(
      personalInfo,
      classification,
      estimatedInvestment
    );

    // Find existing record or initialize new
    let kycRecord = await KycRecord.findOne({ userId });

    if (kycRecord) {
      kycRecord.personalInfo = personalInfo;
      kycRecord.investorClassification = classification;
      kycRecord.accreditationType = accreditationType;
      kycRecord.sourceOfFunds = sourceOfFunds;
      kycRecord.estimatedAnnualInvestmentUsd = estimatedInvestment;
      if (processedDocuments.length > 0) {
        kycRecord.documents.push(...processedDocuments);
      }
      kycRecord.verificationEngine = verificationEngine;
      kycRecord.complianceReview.status = 'pending_review';
      kycRecord.complianceReview.decision = null;
      kycRecord.complianceReview.decisionNotes = '';
      await kycRecord.save();
    } else {
      kycRecord = await KycRecord.create({
        userId,
        personalInfo,
        investorClassification: classification,
        accreditationType,
        sourceOfFunds,
        estimatedAnnualInvestmentUsd: estimatedInvestment,
        documents: processedDocuments,
        verificationEngine,
        complianceReview: {
          status: 'pending_review',
        },
      });
    }

    // Synchronize User model status
    user.kycStatus = 'pending_review';
    user.investorClassification = classification;
    await user.save();

    return kycRecord;
  }

  /**
   * Retrieves KYC record and status for an authenticated user.
   */
  static async getMyKycRecord(userId) {
    const kycRecord = await KycRecord.findOne({ userId }).populate('userId', 'fullName email role kycStatus walletAddress isWalletVerified');
    return kycRecord;
  }

  /**
   * Retrieves Compliance Review Queue for compliance officers (Task 2.3).
   */
  static async getComplianceQueue(filters = {}) {
    const query = {};

    if (filters.status && filters.status !== 'all') {
      query['complianceReview.status'] = filters.status;
    }
    if (filters.riskScore && filters.riskScore !== 'all') {
      query['verificationEngine.riskScore'] = filters.riskScore;
    }

    const records = await KycRecord.find(query)
      .populate('userId', 'fullName email phone role accountStatus kycStatus walletAddress isWalletVerified createdAt')
      .populate('complianceReview.reviewedBy', 'fullName email')
      .sort({ createdAt: -1 });

    return records;
  }

  /**
   * Compliance Officer Decision Workflow (Approve / Reject / Request More Info)
   */
  static async reviewKyc(kycId, reviewerId, { decision, decisionNotes, reasonCodes = [] }) {
    const kycRecord = await KycRecord.findById(kycId);
    if (!kycRecord) {
      const err = new Error('KYC Record not found.');
      err.statusCode = 404;
      throw err;
    }

    const user = await User.findById(kycRecord.userId);
    if (!user) {
      const err = new Error('Associated investor account not found.');
      err.statusCode = 404;
      throw err;
    }

    const now = new Date();
    kycRecord.complianceReview.reviewedBy = reviewerId;
    kycRecord.complianceReview.reviewedAt = now;
    kycRecord.complianceReview.decision = decision;
    kycRecord.complianceReview.decisionNotes = decisionNotes || '';
    kycRecord.complianceReview.reasonCodes = reasonCodes;

    if (decision === 'approved') {
      // 12-Month Validity Window (PRD Section 9.3)
      const validUntil = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      kycRecord.complianceReview.status = 'approved';
      kycRecord.complianceReview.validUntil = validUntil;

      user.kycStatus = 'approved';
      user.kycExpiryDate = validUntil;
      user.investorClassification = kycRecord.investorClassification;
    } else if (decision === 'rejected') {
      if (!decisionNotes) {
        const err = new Error('A detailed reason note is required when rejecting a KYC submission.');
        err.statusCode = 400;
        throw err;
      }
      kycRecord.complianceReview.status = 'rejected';
      user.kycStatus = 'rejected';
    } else if (decision === 'action_required') {
      kycRecord.complianceReview.status = 'in_progress';
      user.kycStatus = 'in_progress';
    } else {
      const err = new Error("Invalid review decision. Permitted: 'approved', 'rejected', 'action_required'.");
      err.statusCode = 400;
      throw err;
    }

    await kycRecord.save();
    await user.save();

    return kycRecord;
  }
}

module.exports = { KycService };
