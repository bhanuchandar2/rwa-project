// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./IdentityRegistry.sol";

/**
 * @title Compliance
 * @dev Evaluates transfer rules for permissioned RWA tokens:
 * - Identity verification of sender & receiver
 * - Regulatory lock-up periods
 * - Maximum holder thresholds (e.g. 2,000 for Reg D)
 * - Country restriction checks
 */
contract Compliance is Ownable {
    IdentityRegistry public identityRegistry;
    address public tokenAddress;

    uint256 public lockupExpiry; // Timestamp before which secondary transfers are locked
    uint256 public maxHolders; // Maximum distinct token holders allowed
    uint256 public currentHolders; // Current number of holders

    // Blocked jurisdictions (ISO 3166-1 numeric code => bool)
    mapping(uint16 => bool) public isCountryRestricted;

    // Track which addresses currently hold tokens (for holder count management)
    mapping(address => bool) public isHolder;

    event LockupUpdated(uint256 expiryTimestamp);
    event MaxHoldersUpdated(uint256 maxHolders);
    event CountryRestrictionUpdated(uint16 countryCode, bool isRestricted);
    event TokenAddressBound(address indexed token);

    modifier onlyToken() {
        require(msg.sender == tokenAddress, "Compliance: caller is not bound token");
        _;
    }

    constructor(
        address _identityRegistry,
        uint256 _maxHolders,
        uint256 _lockupDurationSeconds
    ) Ownable(msg.sender) {
        require(_identityRegistry != address(0), "Compliance: invalid registry address");
        identityRegistry = IdentityRegistry(_identityRegistry);
        maxHolders = _maxHolders > 0 ? _maxHolders : 2000;
        if (_lockupDurationSeconds > 0) {
            lockupExpiry = block.timestamp + _lockupDurationSeconds;
        }
    }

    /**
     * @dev Binds compliance contract to its deployed ERC-20 token.
     */
    function bindToken(address _token) external onlyOwner {
        require(tokenAddress == address(0), "Compliance: token already bound");
        require(_token != address(0), "Compliance: invalid token address");
        tokenAddress = _token;
        emit TokenAddressBound(_token);
    }

    /**
     * @dev Configures country restriction status.
     */
    function setCountryRestricted(uint16 countryCode, bool restricted) external onlyOwner {
        isCountryRestricted[countryCode] = restricted;
        emit CountryRestrictionUpdated(countryCode, restricted);
    }

    /**
     * @dev Updates lockup expiration timestamp.
     */
    function setLockupExpiry(uint256 _lockupExpiry) external onlyOwner {
        lockupExpiry = _lockupExpiry;
        emit LockupUpdated(_lockupExpiry);
    }

    /**
     * @dev Updates maximum holder limit.
     */
    function setMaxHolders(uint256 _maxHolders) external onlyOwner {
        require(_maxHolders > 0, "Compliance: max holders must be > 0");
        maxHolders = _maxHolders;
        emit MaxHoldersUpdated(_maxHolders);
    }

    /**
     * @dev Core Compliance Transfer Check:
     * Evaluates if a transfer from sender to recipient is legally permitted.
     */
    function canTransfer(
        address from,
        address to,
        uint256 /* amount */
    ) external view returns (bool, string memory) {
        // Minting (from == 0) or Burning (to == 0)
        if (from == address(0)) {
            // For minting: recipient must be verified
            if (!identityRegistry.isVerified(to)) {
                return (false, "COMPLIANCE_ERROR: Recipient wallet is not KYC verified");
            }
            return (true, "");
        }

        if (to == address(0)) {
            // For burning: always allowed by token owner
            return (true, "");
        }

        // 1. Both Sender and Recipient must be verified in Identity Registry
        if (!identityRegistry.isVerified(from)) {
            return (false, "COMPLIANCE_ERROR: Sender identity is not KYC verified");
        }
        if (!identityRegistry.isVerified(to)) {
            return (false, "COMPLIANCE_ERROR: Recipient identity is not KYC verified");
        }

        // 2. Lock-Up Period Check (Exempts platform owner / manager treasury)
        if (from != owner() && block.timestamp < lockupExpiry) {
            return (false, "COMPLIANCE_ERROR: Tokens are within regulatory lock-up period");
        }

        // 3. Country Restrictions Check
        (, uint16 senderCountry, , ) = identityRegistry.getIdentity(from);
        (, uint16 recipientCountry, , ) = identityRegistry.getIdentity(to);

        if (isCountryRestricted[senderCountry]) {
            return (false, "COMPLIANCE_ERROR: Sender jurisdiction is restricted");
        }
        if (isCountryRestricted[recipientCountry]) {
            return (false, "COMPLIANCE_ERROR: Recipient jurisdiction is restricted");
        }

        // 4. Maximum Holder Threshold Check
        if (!isHolder[to] && currentHolders >= maxHolders) {
            return (false, "COMPLIANCE_ERROR: Maximum number of token holders reached");
        }

        return (true, "");
    }

    /**
     * @dev Hook called after token transfer to update holder counts.
     */
    function recordTransfer(
        address from,
        address to,
        uint256 toBalanceAfter,
        uint256 fromBalanceAfter
    ) external onlyToken {
        if (to != address(0) && !isHolder[to] && toBalanceAfter > 0) {
            isHolder[to] = true;
            currentHolders++;
        }

        if (from != address(0) && isHolder[from] && fromBalanceAfter == 0) {
            isHolder[from] = false;
            if (currentHolders > 0) {
                currentHolders--;
            }
        }
    }
}
