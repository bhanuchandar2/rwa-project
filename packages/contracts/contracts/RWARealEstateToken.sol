// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "./IdentityRegistry.sol";
import "./Compliance.sol";

/**
 * @title RWARealEstateToken
 * @dev Permissioned ERC-20 Security Token representing fractional real estate ownership.
 * Implements strict compliance verification on every transfer, plus regulatory asset manager controls:
 * - mint & burn
 * - wallet freeze / unfreeze
 * - emergency pause / unpause
 */
contract RWARealEstateToken is ERC20, Ownable, Pausable {
    IdentityRegistry public identityRegistry;
    Compliance public compliance;

    // Freeze list for regulatory / court orders
    mapping(address => bool) public isFrozen;

    // Real estate metadata references
    string public propertySymbol;
    string public spvRegistrationNumber;

    // Events
    event AddressFrozen(address indexed wallet, bool status);
    event ComplianceUpdated(address indexed newCompliance);
    event IdentityRegistryUpdated(address indexed newRegistry);
    event TokensRecovered(address indexed from, address indexed to, uint256 amount, string legalReference);

    constructor(
        string memory _name,
        string memory _symbol,
        string memory _spvRegNum,
        address _identityRegistry,
        address _compliance,
        address _assetManager
    ) ERC20(_name, _symbol) Ownable(_assetManager) {
        require(_identityRegistry != address(0), "RWA: invalid registry");
        require(_compliance != address(0), "RWA: invalid compliance");
        require(_assetManager != address(0), "RWA: invalid asset manager");

        propertySymbol = _symbol;
        spvRegistrationNumber = _spvRegNum;
        identityRegistry = IdentityRegistry(_identityRegistry);
        compliance = Compliance(_compliance);
    }

    /**
     * @dev Updates the Compliance contract reference.
     */
    function setCompliance(address _compliance) external onlyOwner {
        require(_compliance != address(0), "RWA: zero compliance address");
        compliance = Compliance(_compliance);
        emit ComplianceUpdated(_compliance);
    }

    /**
     * @dev Updates the Identity Registry reference.
     */
    function setIdentityRegistry(address _identityRegistry) external onlyOwner {
        require(_identityRegistry != address(0), "RWA: zero registry address");
        identityRegistry = IdentityRegistry(_identityRegistry);
        emit IdentityRegistryUpdated(_identityRegistry);
    }

    /**
     * @dev Freezes or unfreezes a wallet address (Regulatory compliance action).
     */
    function setAddressFrozen(address wallet, bool frozen) external onlyOwner {
        require(wallet != address(0), "RWA: zero address");
        isFrozen[wallet] = frozen;
        emit AddressFrozen(wallet, frozen);
    }

    /**
     * @dev Emergency Circuit Breaker: pause all token transfers.
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Unpause token transfers.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev Mints security tokens to a verified investor address.
     */
    function mint(address to, uint256 amount) external onlyOwner {
        require(!paused(), "RWA: token is paused");
        require(!isFrozen[to], "RWA: recipient is frozen");

        (bool allowed, string memory reason) = compliance.canTransfer(address(0), to, amount);
        require(allowed, reason);

        _mint(to, amount);
        compliance.recordTransfer(address(0), to, balanceOf(to), 0);
    }

    /**
     * @dev Burns security tokens (e.g. for SPV liquidation or redemption).
     */
    function burn(address from, uint256 amount) external onlyOwner {
        require(!paused(), "RWA: token is paused");
        _burn(from, amount);
        compliance.recordTransfer(from, address(0), 0, balanceOf(from));
    }

    /**
     * @dev Forced recovery of tokens for legal compliance, court order, or lost keys (PRD Section 14.5).
     * Bypasses sender frozen flags to ensure legal enforcement, but enforces recipient KYC compliance.
     */
    function forcedTransfer(
        address from,
        address to,
        uint256 amount,
        string calldata legalReference
    ) external onlyOwner {
        require(from != address(0), "RWA: zero from address");
        require(to != address(0), "RWA: zero to address");
        require(balanceOf(from) >= amount, "RWA: insufficient balance for recovery");
        require(bytes(legalReference).length > 0, "RWA: legal reference required");

        (bool allowed, string memory reason) = compliance.canTransfer(address(0), to, amount);
        require(allowed, reason);

        _transfer(from, to, amount);
        compliance.recordTransfer(from, to, balanceOf(to), balanceOf(from));

        emit TokensRecovered(from, to, amount, legalReference);
    }

    /**
     * @dev Standard transfer function with compliance enforcement.
     */
    function transfer(address to, uint256 amount) public override returns (bool) {
        address from = _msgSender();
        _verifyAndExecuteTransfer(from, to, amount);
        return true;
    }

    /**
     * @dev Standard transferFrom function with compliance enforcement.
     */
    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        address spender = _msgSender();
        _spendAllowance(from, spender, amount);
        _verifyAndExecuteTransfer(from, to, amount);
        return true;
    }

    /**
     * @dev Internal helper verifying freeze checks and compliance before moving balances.
     */
    function _verifyAndExecuteTransfer(address from, address to, uint256 amount) internal {
        require(!paused(), "RWA: token is paused");
        require(!isFrozen[from], "RWA: sender wallet is frozen");
        require(!isFrozen[to], "RWA: recipient wallet is frozen");

        (bool allowed, string memory reason) = compliance.canTransfer(from, to, amount);
        require(allowed, reason);

        _transfer(from, to, amount);
        compliance.recordTransfer(from, to, balanceOf(to), balanceOf(from));
    }
}
