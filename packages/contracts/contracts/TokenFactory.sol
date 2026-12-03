// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./IdentityRegistry.sol";
import "./Compliance.sol";
import "./RWARealEstateToken.sol";

/**
 * @title TokenFactory
 * @dev Deploys full token suites (Token + Compliance + Identity Registry link) for approved RWA assets.
 */
contract TokenFactory is Ownable {
    struct TokenSuite {
        address tokenAddress;
        address complianceAddress;
        address identityRegistryAddress;
        address assetManager;
        string assetSymbol;
        uint256 deployedAt;
    }

    // Default shared Identity Registry
    address public defaultIdentityRegistry;

    // Array of all deployed token suites
    TokenSuite[] public deployedSuites;

    // Asset symbol => TokenSuite
    mapping(string => TokenSuite) public suiteBySymbol;

    event TokenSuiteDeployed(
        address indexed tokenAddress,
        address indexed complianceAddress,
        address indexed identityRegistryAddress,
        address assetManager,
        string assetSymbol,
        uint256 timestamp
    );

    constructor(address _defaultIdentityRegistry) Ownable(msg.sender) {
        defaultIdentityRegistry = _defaultIdentityRegistry;
    }

    /**
     * @dev Sets or updates default identity registry address.
     */
    function setDefaultIdentityRegistry(address _registry) external onlyOwner {
        require(_registry != address(0), "Factory: invalid registry");
        defaultIdentityRegistry = _registry;
    }

    /**
     * @dev Deploys a new Compliance contract and RWARealEstateToken suite.
     */
    function deployTokenSuite(
        string memory name,
        string memory symbol,
        string memory spvRegNum,
        address assetManager,
        uint256 maxHolders,
        uint256 lockupSeconds
    ) external returns (address token, address compliance) {
        require(suiteBySymbol[symbol].tokenAddress == address(0), "Factory: symbol already deployed");
        require(assetManager != address(0), "Factory: invalid manager");

        address registry = defaultIdentityRegistry;
        require(registry != address(0), "Factory: default registry not configured");

        // 1. Deploy Compliance contract
        Compliance comp = new Compliance(registry, maxHolders, lockupSeconds);

        // 2. Deploy RWARealEstateToken
        RWARealEstateToken rwaToken = new RWARealEstateToken(
            name,
            symbol,
            spvRegNum,
            registry,
            address(comp),
            assetManager
        );

        // 3. Bind token to compliance
        comp.bindToken(address(rwaToken));

        // 4. Transfer ownership of compliance to the Asset Manager
        comp.transferOwnership(assetManager);

        TokenSuite memory newSuite = TokenSuite({
            tokenAddress: address(rwaToken),
            complianceAddress: address(comp),
            identityRegistryAddress: registry,
            assetManager: assetManager,
            assetSymbol: symbol,
            deployedAt: block.timestamp
        });

        deployedSuites.push(newSuite);
        suiteBySymbol[symbol] = newSuite;

        emit TokenSuiteDeployed(
            address(rwaToken),
            address(comp),
            registry,
            assetManager,
            symbol,
            block.timestamp
        );

        return (address(rwaToken), address(comp));
    }

    /**
     * @dev Returns total number of deployed token suites.
     */
    function totalSuites() external view returns (uint256) {
        return deployedSuites.length;
    }
}
