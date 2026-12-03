const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('RWA Tokenization Platform — Smart Contracts Test Suite', function () {
  let identityRegistry;
  let compliance;
  let rwaToken;
  let tokenFactory;

  let deployer;
  let assetManager;
  let complianceOfficer;
  let investor1;
  let investor2;
  let unverifiedUser;

  const INITIAL_MINT = ethers.parseUnits('100000', 18); // 100,000 security tokens
  const TRANSFER_AMOUNT = ethers.parseUnits('500', 18); // 500 tokens
  const MAX_HOLDERS = 3; // Low limit to test max holders rule

  beforeEach(async function () {
    [deployer, assetManager, complianceOfficer, investor1, investor2, unverifiedUser] =
      await ethers.getSigners();

    // 1. Deploy IdentityRegistry
    const IdentityRegistryFactory = await ethers.getContractFactory('IdentityRegistry');
    identityRegistry = await IdentityRegistryFactory.deploy();
    await identityRegistry.waitForDeployment();

    // Set complianceOfficer as agent
    await identityRegistry.setAgent(complianceOfficer.address, true);

    // 2. Register verified investors
    // Investor 1: US Accredited (Country: 840, Class: 2)
    await identityRegistry
      .connect(complianceOfficer)
      .registerIdentity(investor1.address, 840, 2);

    // Investor 2: UK Retail (Country: 826, Class: 1)
    await identityRegistry
      .connect(complianceOfficer)
      .registerIdentity(investor2.address, 826, 1);

    // Also register Asset Manager for holding treasury tokens
    await identityRegistry
      .connect(complianceOfficer)
      .registerIdentity(assetManager.address, 840, 3);

    // 3. Deploy Compliance (Max 3 holders, 0 lockup for base test)
    const ComplianceFactory = await ethers.getContractFactory('Compliance');
    compliance = await ComplianceFactory.deploy(
      await identityRegistry.getAddress(),
      MAX_HOLDERS,
      0 // 0 lockup duration
    );
    await compliance.waitForDeployment();

    // 4. Deploy RWARealEstateToken
    const RWARealEstateTokenFactory = await ethers.getContractFactory('RWARealEstateToken');
    rwaToken = await RWARealEstateTokenFactory.deploy(
      'Austin Innovation Tech Park',
      'ATPK',
      'DE-728194',
      await identityRegistry.getAddress(),
      await compliance.getAddress(),
      assetManager.address
    );
    await rwaToken.waitForDeployment();

    // Bind token in compliance
    await compliance.bindToken(await rwaToken.getAddress());

    // Transfer compliance ownership to assetManager
    await compliance.transferOwnership(assetManager.address);

    // 5. Deploy TokenFactory
    const TokenFactoryContract = await ethers.getContractFactory('TokenFactory');
    tokenFactory = await TokenFactoryContract.deploy(await identityRegistry.getAddress());
    await tokenFactory.waitForDeployment();
  });

  // -------------------------------------------------------------
  // Test 1: IdentityRegistry
  // -------------------------------------------------------------
  describe('1. IdentityRegistry Verification', function () {
    it('should correctly identify verified investors and their claims', async function () {
      expect(await identityRegistry.isVerified(investor1.address)).to.be.true;
      expect(await identityRegistry.isVerified(unverifiedUser.address)).to.be.false;

      const identity = await identityRegistry.getIdentity(investor1.address);
      expect(identity.verified).to.be.true;
      expect(identity.countryCode).to.equal(840);
      expect(identity.classification).to.equal(2);
    });

    it('should prevent non-agents from registering identities', async function () {
      await expect(
        identityRegistry
          .connect(unverifiedUser)
          .registerIdentity(unverifiedUser.address, 840, 1)
      ).to.be.revertedWith('IdentityRegistry: caller is not agent or owner');
    });

    it('should remove identity when requested by compliance agent', async function () {
      await identityRegistry.connect(complianceOfficer).deleteIdentity(investor2.address);
      expect(await identityRegistry.isVerified(investor2.address)).to.be.false;
    });
  });

  // -------------------------------------------------------------
  // Test 2: Minting & Compliance Verification
  // -------------------------------------------------------------
  describe('2. Minting & Compliance Verification', function () {
    it('should allow asset manager to mint tokens to verified investor', async function () {
      await rwaToken.connect(assetManager).mint(investor1.address, INITIAL_MINT);
      expect(await rwaToken.balanceOf(investor1.address)).to.equal(INITIAL_MINT);
      expect(await rwaToken.totalSupply()).to.equal(INITIAL_MINT);
    });

    it('should revert when minting to unverified wallet', async function () {
      await expect(
        rwaToken.connect(assetManager).mint(unverifiedUser.address, INITIAL_MINT)
      ).to.be.revertedWith('COMPLIANCE_ERROR: Recipient wallet is not KYC verified');
    });

    it('should revert when non-manager attempts to mint', async function () {
      await expect(
        rwaToken.connect(investor1).mint(investor1.address, INITIAL_MINT)
      ).to.be.revertedWithCustomError(rwaToken, 'OwnableUnauthorizedAccount');
    });
  });

  // -------------------------------------------------------------
  // Test 3: Permissioned Transfers & Compliance Rules
  // -------------------------------------------------------------
  describe('3. Permissioned Transfers & Compliance Rules', function () {
    beforeEach(async function () {
      // Mint initial tokens to Investor 1
      await rwaToken.connect(assetManager).mint(investor1.address, INITIAL_MINT);
    });

    it('should allow transfer between two KYC-verified investors', async function () {
      await rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor2.address)).to.equal(TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor1.address)).to.equal(INITIAL_MINT - TRANSFER_AMOUNT);
    });

    it('should block transfer to an unverified recipient', async function () {
      await expect(
        rwaToken.connect(investor1).transfer(unverifiedUser.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('COMPLIANCE_ERROR: Recipient identity is not KYC verified');
    });

    it('should block transfer if sender KYC is revoked', async function () {
      // Compliance revokes investor1
      await identityRegistry.connect(complianceOfficer).deleteIdentity(investor1.address);

      await expect(
        rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('COMPLIANCE_ERROR: Sender identity is not KYC verified');
    });

    it('should block transfer if recipient country is restricted', async function () {
      // Restrict UK (826)
      await compliance.connect(assetManager).setCountryRestricted(826, true);

      await expect(
        rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('COMPLIANCE_ERROR: Recipient jurisdiction is restricted');
    });

    it('should enforce regulatory lock-up period on secondary transfers', async function () {
      // Set lockup expiry to 1 hour in the future
      const futureTime = Math.floor(Date.now() / 1000) + 3600;
      await compliance.connect(assetManager).setLockupExpiry(futureTime);

      await expect(
        rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('COMPLIANCE_ERROR: Tokens are within regulatory lock-up period');
    });
  });

  // -------------------------------------------------------------
  // Test 4: Regulatory Asset Manager Controls (Freeze, Pause, Burn)
  // -------------------------------------------------------------
  describe('4. Regulatory Controls (Freeze, Pause, Burn)', function () {
    beforeEach(async function () {
      await rwaToken.connect(assetManager).mint(investor1.address, INITIAL_MINT);
    });

    it('should freeze and unfreeze a wallet address (court order / sanction)', async function () {
      // Freeze Investor 1
      await rwaToken.connect(assetManager).setAddressFrozen(investor1.address, true);
      expect(await rwaToken.isFrozen(investor1.address)).to.be.true;

      // Transfer attempt while frozen must revert
      await expect(
        rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('RWA: sender wallet is frozen');

      // Unfreeze
      await rwaToken.connect(assetManager).setAddressFrozen(investor1.address, false);
      expect(await rwaToken.isFrozen(investor1.address)).to.be.false;

      // Transfer succeeds after unfreeze
      await rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor2.address)).to.equal(TRANSFER_AMOUNT);
    });

    it('should pause and unpause transfers globally (emergency circuit breaker)', async function () {
      await rwaToken.connect(assetManager).pause();

      await expect(
        rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT)
      ).to.be.revertedWith('RWA: token is paused');

      await rwaToken.connect(assetManager).unpause();
      await rwaToken.connect(investor1).transfer(investor2.address, TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor2.address)).to.equal(TRANSFER_AMOUNT);
    });

    it('should allow asset manager to burn tokens (redemption / SPV exit)', async function () {
      await rwaToken.connect(assetManager).burn(investor1.address, TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor1.address)).to.equal(INITIAL_MINT - TRANSFER_AMOUNT);
      expect(await rwaToken.totalSupply()).to.equal(INITIAL_MINT - TRANSFER_AMOUNT);
    });

    it('should allow asset manager to execute forcedTransfer pursuant to court order', async function () {
      // Freeze Investor 1 wallet
      await rwaToken.connect(assetManager).setAddressFrozen(investor1.address, true);

      // Asset Manager executes legal forced recovery to Investor 2
      const recoveryTx = await rwaToken.connect(assetManager).forcedTransfer(
        investor1.address,
        investor2.address,
        TRANSFER_AMOUNT,
        "Court Order #2026-CV-8891 Asset Recovery"
      );

      await expect(recoveryTx)
        .to.emit(rwaToken, "TokensRecovered")
        .withArgs(investor1.address, investor2.address, TRANSFER_AMOUNT, "Court Order #2026-CV-8891 Asset Recovery");

      expect(await rwaToken.balanceOf(investor2.address)).to.equal(TRANSFER_AMOUNT);
      expect(await rwaToken.balanceOf(investor1.address)).to.equal(INITIAL_MINT - TRANSFER_AMOUNT);
    });

    it('should revert forcedTransfer if recipient is not KYC verified', async function () {
      await expect(
        rwaToken.connect(assetManager).forcedTransfer(
          investor1.address,
          unverifiedUser.address,
          TRANSFER_AMOUNT,
          "Court Order #2026-CV-8891"
        )
      ).to.be.revertedWith("COMPLIANCE_ERROR: Recipient wallet is not KYC verified");
    });

    it('should revert forcedTransfer if non-manager attempts execution', async function () {
      await expect(
        rwaToken.connect(investor1).forcedTransfer(
          investor1.address,
          investor2.address,
          TRANSFER_AMOUNT,
          "Unauthorized Recovery"
        )
      ).to.be.revertedWithCustomError(rwaToken, "OwnableUnauthorizedAccount");
    });
  });

  // -------------------------------------------------------------
  // Test 5: TokenFactory Suite Deployment
  // -------------------------------------------------------------
  describe('5. TokenFactory Suite Deployment', function () {
    it('should deploy a new compliant token suite for an offering', async function () {
      const tx = await tokenFactory.deployTokenSuite(
        'Miami Logistics Hub',
        'MLH',
        'DE-98213',
        assetManager.address,
        2000,
        0
      );

      const receipt = await tx.wait();
      expect(receipt.status).to.equal(1);
      expect(await tokenFactory.totalSuites()).to.equal(1);

      const suite = await tokenFactory.suiteBySymbol('MLH');
      expect(suite.tokenAddress).to.not.equal(ethers.ZeroAddress);
      expect(suite.complianceAddress).to.not.equal(ethers.ZeroAddress);
      expect(suite.assetManager).to.equal(assetManager.address);
    });
  });
});
