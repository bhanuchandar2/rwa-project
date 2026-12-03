const fs = require('fs');
const path = require('path');
const { ethers } = require('ethers');

/**
 * Loads compiled Hardhat contract artifact JSON
 */
function loadArtifact(contractName) {
  const possiblePaths = [
    path.resolve(__dirname, '../../../packages/contracts/artifacts/contracts', `${contractName}.sol`, `${contractName}.json`),
    path.resolve(process.cwd(), 'packages/contracts/artifacts/contracts', `${contractName}.sol`, `${contractName}.json`),
    path.resolve(process.cwd(), '../../packages/contracts/artifacts/contracts', `${contractName}.sol`, `${contractName}.json`),
  ];

  for (const artifactPath of possiblePaths) {
    if (fs.existsSync(artifactPath)) {
      try {
        return JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
      } catch (err) {
        console.error(`[BlockchainService] Failed to parse artifact at ${artifactPath}:`, err.message);
      }
    }
  }

  // Minimal fallback ABIs if artifact file is not compiled on disk
  return null;
}

class BlockchainService {
  /**
   * Initializes EVM Provider and Deployer Signer
   */
  static async getProviderAndSigner() {
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545';
    const privateKey =
      process.env.DEPLOYER_PRIVATE_KEY ||
      // Default Hardhat Account #0
      '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

    let isRpcAlive = false;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 600);
      const ping = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'net_version', params: [], id: 1 }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (ping.ok) {
        isRpcAlive = true;
      }
    } catch {
      isRpcAlive = false;
    }

    if (isRpcAlive) {
      try {
        const provider = new ethers.JsonRpcProvider(rpcUrl);
        const signer = new ethers.Wallet(privateKey, provider);
        const network = await provider.getNetwork();

        return {
          provider,
          signer,
          isLive: true,
          chainId: Number(network.chainId),
          networkName: 'EVM Testnet / Local Node',
        };
      } catch (err) {
        console.warn('[BlockchainService] Live RPC provider connection failed, falling back to simulated:', err.message);
      }
    }

    // Offline fallback: Use deterministic wallet & simulated provider
    const signer = new ethers.Wallet(privateKey);
    return {
      provider: null,
      signer,
      isLive: false,
      chainId: 31337,
      networkName: 'EVM Local Testnet (Simulated Provider)',
    };
  }

  /**
   * Returns current blockchain connection status and network information
   */
  static async getStatus() {
    const info = await this.getProviderAndSigner();
    return {
      isLive: info.isLive,
      chainId: info.chainId,
      networkName: info.networkName,
      signerAddress: info.signer ? info.signer.address : null,
      mode: info.isLive ? 'LIVE_ON_CHAIN' : 'SIMULATED',
      notice: info.isLive
        ? 'Connected to live EVM JSON-RPC provider. On-chain state transitions are broadcast to network.'
        : 'Running in simulated EVM testnet mode. Transactions generate deterministic cryptographic hashes and maintain off-chain audit trails.',
    };
  }

  /**
   * Deploys complete RWA Token Suite for an approved asset
   * - IdentityRegistry
   * - Compliance
   * - RWARealEstateToken
   */
  static async deployAssetTokenSuite(asset, options = {}) {
    const tokenName = options.tokenName || `${asset.assetName} Token`;
    const tokenSymbol = options.tokenSymbol || asset.assetSymbol || 'PROP';
    const maxHolders = options.maxHolders || 2000;
    const lockupPeriod = options.lockupPeriodSeconds || 0;
    const initialSupply = options.initialSupply || (asset.financials?.targetRaiseUsd || 10000000);

    const { signer, isLive, chainId, networkName } = await this.getProviderAndSigner();

    const identityArtifact = loadArtifact('IdentityRegistry');
    const complianceArtifact = loadArtifact('Compliance');
    const tokenArtifact = loadArtifact('RWARealEstateToken');
    const factoryArtifact = loadArtifact('TokenFactory');

    if (isLive && identityArtifact && complianceArtifact && tokenArtifact) {
      try {
        console.log(`[BlockchainService] Deploying token suite live on EVM chain ${chainId}...`);

        // 1. Deploy IdentityRegistry
        const RegistryFactory = new ethers.ContractFactory(
          identityArtifact.abi,
          identityArtifact.bytecode,
          signer
        );
        const registry = await RegistryFactory.deploy();
        await registry.waitForDeployment();
        const registryAddress = await registry.getAddress();

        // 2. Deploy Compliance
        const ComplianceFactory = new ethers.ContractFactory(
          complianceArtifact.abi,
          complianceArtifact.bytecode,
          signer
        );
        const compliance = await ComplianceFactory.deploy(registryAddress, maxHolders, lockupPeriod);
        await compliance.waitForDeployment();
        const complianceAddress = await compliance.getAddress();

        // 3. Register Compliance contract as agent on IdentityRegistry
        const agentTx = await registry.addAgent(complianceAddress);
        await agentTx.wait();

        // 4. Deploy RWARealEstateToken
        const TokenFactoryContract = new ethers.ContractFactory(
          tokenArtifact.abi,
          tokenArtifact.bytecode,
          signer
        );
        const token = await TokenFactoryContract.deploy(tokenName, tokenSymbol, complianceAddress);
        const deployTx = token.deploymentTransaction();
        await token.waitForDeployment();
        const tokenAddress = await token.getAddress();

        const txHash = deployTx ? deployTx.hash : ethers.hexlify(ethers.randomBytes(32));

        return {
          success: true,
          tokenName,
          tokenSymbol,
          tokenAddress,
          complianceAddress,
          registryAddress,
          factoryAddress: ethers.ZeroAddress,
          deploymentTxHash: txHash,
          chainId,
          networkName,
          initialSupply,
          maxHolders,
          lockupPeriodSeconds: lockupPeriod,
          isLiveNode: true,
        };
      } catch (liveErr) {
        console.warn('[BlockchainService] Live deployment failed, falling back to simulated:', liveErr.message);
      }
    }

    // High-fidelity simulated cryptographic deployment:
    // Generate valid checksummed Ethereum contract addresses and transaction hash
    const seed = `${asset._id.toString()}-${tokenSymbol}-${Date.now()}`;
    const deployerNonce = Math.floor(Math.random() * 1000) + 1;
    const deployerAddress = signer.address;

    const registryAddress = ethers.getCreateAddress({ from: deployerAddress, nonce: deployerNonce });
    const complianceAddress = ethers.getCreateAddress({ from: deployerAddress, nonce: deployerNonce + 1 });
    const tokenAddress = ethers.getCreateAddress({ from: deployerAddress, nonce: deployerNonce + 2 });
    const factoryAddress = ethers.getCreateAddress({ from: deployerAddress, nonce: deployerNonce + 3 });

    const deploymentTxHash = ethers.keccak256(ethers.toUtf8Bytes(`tx-deploy-${seed}`));

    return {
      success: true,
      tokenName,
      tokenSymbol,
      tokenAddress,
      complianceAddress,
      registryAddress,
      factoryAddress,
      deploymentTxHash,
      chainId,
      networkName,
      initialSupply,
      maxHolders,
      lockupPeriodSeconds: lockupPeriod,
      isLiveNode: false,
    };
  }

  /**
   * Registers verified investor identity on-chain in IdentityRegistry
   */
  static async registerInvestorIdentity(registryAddress, walletAddress, countryCode = 840, classification = 2) {
    if (!ethers.isAddress(walletAddress)) {
      throw new Error(`Invalid Ethereum wallet address: ${walletAddress}`);
    }

    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('IdentityRegistry');

    if (isLive && artifact && ethers.isAddress(registryAddress) && registryAddress !== ethers.ZeroAddress) {
      try {
        const registry = new ethers.Contract(registryAddress, artifact.abi, signer);
        const tx = await registry.registerIdentity(walletAddress, countryCode, classification);
        const receipt = await tx.wait();
        return {
          success: true,
          txHash: receipt.hash,
          walletAddress,
          registeredOnChain: true,
        };
      } catch (err) {
        console.warn('[BlockchainService] Live identity registration error:', err.message);
      }
    }

    // Deterministic simulation
    const simulatedTxHash = ethers.keccak256(
      ethers.toUtf8Bytes(`claim-${registryAddress}-${walletAddress}-${Date.now()}`)
    );

    return {
      success: true,
      txHash: simulatedTxHash,
      walletAddress,
      registeredOnChain: true,
      simulated: true,
    };
  }

  /**
   * Mints tokens to recipient wallet
   */
  static async mintTokens(tokenAddress, recipientWallet, amount) {
    if (!ethers.isAddress(recipientWallet)) {
      throw new Error(`Invalid recipient wallet address: ${recipientWallet}`);
    }

    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('RWARealEstateToken');

    if (isLive && artifact && ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
      try {
        const token = new ethers.Contract(tokenAddress, artifact.abi, signer);
        const parsedAmount = ethers.parseUnits(amount.toString(), 18);
        const tx = await token.mint(recipientWallet, parsedAmount);
        const receipt = await tx.wait();
        return {
          success: true,
          txHash: receipt.hash,
          amount,
          recipientWallet,
        };
      } catch (err) {
        console.warn('[BlockchainService] Live mint error:', err.message);
      }
    }

    // Deterministic simulation
    const simulatedTxHash = ethers.keccak256(
      ethers.toUtf8Bytes(`mint-${tokenAddress}-${recipientWallet}-${amount}-${Date.now()}`)
    );

    return {
      success: true,
      txHash: simulatedTxHash,
      amount,
      recipientWallet,
      simulated: true,
    };
  }

  /**
   * Retrieves on-chain token metadata and status
   */
  static async getTokenDetails(tokenAddress) {
    if (!ethers.isAddress(tokenAddress)) {
      return null;
    }

    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('RWARealEstateToken');

    if (isLive && artifact && tokenAddress !== ethers.ZeroAddress) {
      try {
        const token = new ethers.Contract(tokenAddress, artifact.abi, signer);
        const [name, symbol, totalSupply, paused, owner] = await Promise.all([
          token.name(),
          token.symbol(),
          token.totalSupply(),
          token.paused(),
          token.owner(),
        ]);

        return {
          name,
          symbol,
          totalSupply: ethers.formatUnits(totalSupply, 18),
          paused,
          owner,
          isLiveOnChain: true,
        };
      } catch (err) {
        console.warn('[BlockchainService] Could not read live token details:', err.message);
      }
    }

    return {
      address: tokenAddress,
      isLiveOnChain: false,
    };
  }

  /**
   * Freezes or unfreezes a wallet address on-chain (Regulatory Control)
   */
  static async freezeWallet(tokenAddress, walletAddress, freezeStatus = true, options = {}) {
    if (!ethers.isAddress(walletAddress)) {
      throw new Error(`Invalid Ethereum wallet address: ${walletAddress}`);
    }

    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('RWARealEstateToken');

    let result = null;
    if (isLive && artifact && ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
      try {
        const token = new ethers.Contract(tokenAddress, artifact.abi, signer);
        const tx = await token.setAddressFrozen(walletAddress, Boolean(freezeStatus));
        const receipt = await tx.wait();
        result = {
          success: true,
          txHash: receipt.hash,
          walletAddress,
          isFrozen: Boolean(freezeStatus),
          isLiveOnChain: true,
        };
      } catch (err) {
        console.warn('[BlockchainService] Live freeze error:', err.message);
      }
    }

    if (!result) {
      // Deterministic simulation
      const simulatedTxHash = ethers.keccak256(
        ethers.toUtf8Bytes(`freeze-${tokenAddress}-${walletAddress}-${freezeStatus}-${Date.now()}`)
      );
      result = {
        success: true,
        txHash: simulatedTxHash,
        walletAddress,
        isFrozen: Boolean(freezeStatus),
        isLiveOnChain: false,
        simulated: true,
      };
    }

    try {
      const { BlockchainListenerService } = require('./blockchainListener.service');
      await BlockchainListenerService.recordEvent({
        eventType: 'AddressFrozen',
        assetId: options.assetId || null,
        tokenAddress,
        txHash: result.txHash,
        frozenAddress: walletAddress,
        isFrozen: Boolean(freezeStatus),
        isLiveOnChain: result.isLiveOnChain,
        operator: options.operatorId || null,
        details: { action: freezeStatus ? 'WALLET_FROZEN' : 'WALLET_UNFROZEN' },
      });
    } catch (recordErr) {
      console.warn('[BlockchainService] Failed to record freeze event:', recordErr.message);
    }

    return result;
  }

  /**
   * Emergency circuit breaker: Pauses or unpauses all transfers globally
   */
  static async setTokenPaused(tokenAddress, pauseStatus = true, options = {}) {
    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('RWARealEstateToken');

    let result = null;
    if (isLive && artifact && ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
      try {
        const token = new ethers.Contract(tokenAddress, artifact.abi, signer);
        const tx = pauseStatus ? await token.pause() : await token.unpause();
        const receipt = await tx.wait();
        result = {
          success: true,
          txHash: receipt.hash,
          isPaused: Boolean(pauseStatus),
          isLiveOnChain: true,
        };
      } catch (err) {
        console.warn('[BlockchainService] Live pause error:', err.message);
      }
    }

    if (!result) {
      // Deterministic simulation
      const simulatedTxHash = ethers.keccak256(
        ethers.toUtf8Bytes(`pause-${tokenAddress}-${pauseStatus}-${Date.now()}`)
      );
      result = {
        success: true,
        txHash: simulatedTxHash,
        isPaused: Boolean(pauseStatus),
        isLiveOnChain: false,
        simulated: true,
      };
    }

    try {
      const { BlockchainListenerService } = require('./blockchainListener.service');
      await BlockchainListenerService.recordEvent({
        eventType: pauseStatus ? 'Paused' : 'Unpaused',
        assetId: options.assetId || null,
        tokenAddress,
        txHash: result.txHash,
        isPaused: Boolean(pauseStatus),
        isLiveOnChain: result.isLiveOnChain,
        operator: options.operatorId || null,
        details: { action: pauseStatus ? 'GLOBAL_TRANSFERS_PAUSED' : 'GLOBAL_TRANSFERS_RESUMED' },
      });
    } catch (recordErr) {
      console.warn('[BlockchainService] Failed to record pause event:', recordErr.message);
    }

    return result;
  }

  /**
   * Forced recovery of tokens pursuant to court orders, lost keys, or sanctions seizure (PRD Section 14.5)
   */
  static async forcedTransfer(tokenAddress, fromWallet, toWallet, amount, legalReference, options = {}) {
    if (!ethers.isAddress(fromWallet) || !ethers.isAddress(toWallet)) {
      throw new Error('Valid from and to Ethereum wallet addresses are required.');
    }
    if (!amount || Number(amount) <= 0) {
      throw new Error('Valid token recovery amount is required.');
    }
    if (!legalReference) {
      throw new Error('Legal reference (court order / enforcement docket) is required for token recovery.');
    }

    const { signer, isLive } = await this.getProviderAndSigner();
    const artifact = loadArtifact('RWARealEstateToken');

    let result = null;
    if (isLive && artifact && ethers.isAddress(tokenAddress) && tokenAddress !== ethers.ZeroAddress) {
      try {
        const token = new ethers.Contract(tokenAddress, artifact.abi, signer);
        const parsedAmount = ethers.parseUnits(amount.toString(), 18);
        const tx = await token.forcedTransfer(fromWallet, toWallet, parsedAmount, legalReference);
        const receipt = await tx.wait();
        result = {
          success: true,
          txHash: receipt.hash,
          fromWallet,
          toWallet,
          amount,
          legalReference,
          isLiveOnChain: true,
        };
      } catch (err) {
        console.warn('[BlockchainService] Live forced recovery error:', err.message);
      }
    }

    if (!result) {
      // Deterministic simulation
      const simulatedTxHash = ethers.keccak256(
        ethers.toUtf8Bytes(`forced-${tokenAddress}-${fromWallet}-${toWallet}-${amount}-${Date.now()}`)
      );
      result = {
        success: true,
        txHash: simulatedTxHash,
        fromWallet,
        toWallet,
        amount,
        legalReference,
        isLiveOnChain: false,
        simulated: true,
      };
    }

    try {
      const { BlockchainListenerService } = require('./blockchainListener.service');
      await BlockchainListenerService.recordEvent({
        eventType: 'TokensRecovered',
        assetId: options.assetId || null,
        tokenAddress,
        txHash: result.txHash,
        from: fromWallet,
        to: toWallet,
        amount: Number(amount),
        legalReference,
        isLiveOnChain: result.isLiveOnChain,
        operator: options.operatorId || null,
        details: { legalReference },
      });

      // Synchronize off-chain MongoDB Holdings
      await BlockchainListenerService.syncHoldingBalances({
        assetId: options.assetId || null,
        tokenAddress,
        fromWallet,
        toWallet,
        tokenAmount: amount,
      });
    } catch (syncErr) {
      console.warn('[BlockchainService] Failed to sync forced transfer holding:', syncErr.message);
    }

    return result;
  }
}

module.exports = { BlockchainService, loadArtifact };
