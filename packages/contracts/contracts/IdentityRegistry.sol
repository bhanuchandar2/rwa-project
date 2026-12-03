// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title IdentityRegistry
 * @dev Stores eligible, verified investor wallet addresses and compliance claims (ERC-3643 style).
 * Regulated actors (Compliance Officers / Platform Agents) register verified identities after KYC.
 */
contract IdentityRegistry is Ownable {
    struct InvestorIdentity {
        bool isVerified;
        uint16 countryCode; // ISO 3166-1 numeric (e.g. 840 for US)
        uint8 classification; // 1: Retail, 2: Accredited, 3: Institutional
        uint256 registeredAt;
    }

    // Mapping of investor wallet address => Identity Record
    mapping(address => InvestorIdentity) private _identities;

    // Authorized agents (e.g., Compliance Officer wallets or deployment backend)
    mapping(address => bool) public isAgent;

    // Events
    event IdentityRegistered(
        address indexed wallet,
        uint16 indexed countryCode,
        uint8 classification,
        uint256 timestamp
    );
    event IdentityRemoved(address indexed wallet, uint256 timestamp);
    event AgentUpdated(address indexed agent, bool status);

    modifier onlyAgentOrOwner() {
        require(msg.sender == owner() || isAgent[msg.sender], "IdentityRegistry: caller is not agent or owner");
        _;
    }

    constructor() Ownable(msg.sender) {
        isAgent[msg.sender] = true;
    }

    /**
     * @dev Grant or revoke agent permissions for identity registration.
     */
    function setAgent(address agent, bool status) external onlyOwner {
        require(agent != address(0), "IdentityRegistry: zero address");
        isAgent[agent] = status;
        emit AgentUpdated(agent, status);
    }

    /**
     * @dev Registers or updates a verified investor identity.
     */
    function registerIdentity(
        address wallet,
        uint16 countryCode,
        uint8 classification
    ) external onlyAgentOrOwner {
        require(wallet != address(0), "IdentityRegistry: cannot register zero address");
        require(classification >= 1 && classification <= 3, "IdentityRegistry: invalid classification (1-3)");

        _identities[wallet] = InvestorIdentity({
            isVerified: true,
            countryCode: countryCode,
            classification: classification,
            registeredAt: block.timestamp
        });

        emit IdentityRegistered(wallet, countryCode, classification, block.timestamp);
    }

    /**
     * @dev Removes an identity from the verified registry (e.g., upon KYC revocation or sanction).
     */
    function deleteIdentity(address wallet) external onlyAgentOrOwner {
        require(_identities[wallet].isVerified, "IdentityRegistry: identity not registered");
        delete _identities[wallet];
        emit IdentityRemoved(wallet, block.timestamp);
    }

    /**
     * @dev Checks if an address is verified and active.
     */
    function isVerified(address wallet) external view returns (bool) {
        return _identities[wallet].isVerified;
    }

    /**
     * @dev Retrieves identity details for an investor wallet.
     */
    function getIdentity(address wallet)
        external
        view
        returns (
            bool verified,
            uint16 countryCode,
            uint8 classification,
            uint256 registeredAt
        )
    {
        InvestorIdentity memory id = _identities[wallet];
        return (id.isVerified, id.countryCode, id.classification, id.registeredAt);
    }
}
