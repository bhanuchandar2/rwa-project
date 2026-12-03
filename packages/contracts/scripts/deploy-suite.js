const hre = require('hardhat');

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log('====================================================');
  console.log('Deploying RWA Tokenization Smart Contract Suite');
  console.log('Network:', hre.network.name, '(Chain ID:', (await hre.ethers.provider.getNetwork()).chainId, ')');
  console.log('Deployer Address:', deployer.address);
  console.log('====================================================\n');

  // 1. Deploy IdentityRegistry
  console.log('[1/4] Deploying IdentityRegistry...');
  const IdentityRegistry = await hre.ethers.getContractFactory('IdentityRegistry');
  const identityRegistry = await IdentityRegistry.deploy();
  await identityRegistry.waitForDeployment();
  const registryAddress = await identityRegistry.getAddress();
  console.log('  ✓ IdentityRegistry deployed at:', registryAddress);

  // 2. Deploy Compliance (Max 2000 holders, 0 initial lockup)
  console.log('\n[2/4] Deploying Compliance Rules Engine...');
  const Compliance = await hre.ethers.getContractFactory('Compliance');
  const compliance = await Compliance.deploy(registryAddress, 2000, 0);
  await compliance.waitForDeployment();
  const complianceAddress = await compliance.getAddress();
  console.log('  ✓ Compliance deployed at:', complianceAddress);

  // 3. Register Compliance contract as agent in IdentityRegistry
  console.log('\n[3/4] Registering Compliance Agent...');
  const agentTx = await identityRegistry.addAgent(complianceAddress);
  await agentTx.wait();
  console.log('  ✓ Compliance registered as agent in IdentityRegistry');

  // 4. Deploy RWARealEstateToken Demo
  console.log('\n[4/4] Deploying Reference RWARealEstateToken...');
  const RWARealEstateToken = await hre.ethers.getContractFactory('RWARealEstateToken');
  const token = await RWARealEstateToken.deploy(
    'Real Estate Property Token',
    'RWAPROP',
    'DE-SPV-2026-001',
    registryAddress,
    complianceAddress,
    deployer.address
  );
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log('  ✓ RWARealEstateToken deployed at:', tokenAddress);

  // 5. Deploy TokenFactory
  console.log('\nDeploying TokenFactory...');
  const TokenFactory = await hre.ethers.getContractFactory('TokenFactory');
  const factory = await TokenFactory.deploy();
  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();
  console.log('  ✓ TokenFactory deployed at:', factoryAddress);

  console.log('\n====================================================');
  console.log('🎉 Smart Contract Suite Deployment Complete!');
  console.log('IdentityRegistry:', registryAddress);
  console.log('Compliance:      ', complianceAddress);
  console.log('Token:           ', tokenAddress);
  console.log('TokenFactory:    ', factoryAddress);
  console.log('====================================================');
}

main().catch((error) => {
  console.error('Deployment error:', error);
  process.exitCode = 1;
});
