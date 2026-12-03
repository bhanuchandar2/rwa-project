# RWA Tokenization Platform

An institutional Real-World Asset (RWA) Tokenization Platform focused on regulated commercial real estate, built with **Next.js 14 (JavaScript/JSX)**, **Express.js (JavaScript)**, **MongoDB Atlas (Mongoose)**, and **Solidity Smart Contracts (Hardhat + ethers.js v6)**.

---

## Architecture & Monorepo Structure

```text
RWA-Tokenization-Platform/
├── apps/
│   ├── api/                 # Express.js REST API, Mongoose models, services & audit engine
│   └── web/                 # Next.js 14 App Router frontend (JavaScript/JSX)
├── packages/
│   ├── contracts/           # Solidity smart contracts (Hardhat, OpenZeppelin, ERC-3643 pattern)
│   └── shared/              # Shared enums, role definitions, compliance reason codes
└── docs/                    # Product Requirements Document (PRD), roadmap, and progress log
```

---

## Role-Based Access Control (6 Roles)

1. **`investor`**: KYC/accreditation onboarding, Web3 wallet challenge-signing, marketplace discovery, offering subscriptions with SHA-256 e-signature, portfolio tracking, transfer compliance pre-checks, and dividend statements.
2. **`asset_manager`**: Commercial real estate onboarding wizard, due diligence document uploads (SHA-256 fingerprinted), property valuations, primary offering configuration, bank wire payment reconciliation, token minting, and rental income distributions.
3. **`compliance_officer`**: Investor KYC review queue, automated risk-score triage, on-chain wallet freeze/unfreeze, emergency global circuit breaker pause/unpause, and dual-approval dividend checks.
4. **`legal_officer`**: SPV due diligence checklist review, tokenization legal clearance, and court-ordered forced recovery transfers.
5. **`auditor`**: Read-only tamper-evident audit trail explorer, cryptographic hash-chain integrity verification, drag-and-drop SHA-256 document verifier, and ZIP audit evidence pack export.
6. **`admin`**: Platform administration, diagnostics, and full governance controls.

---

## Core API Modules (`/api/v1`)

| Prefix | Purpose |
| :--- | :--- |
| `/api/health` | Service and MongoDB Atlas connectivity health check |
| `/api/v1/auth` | Registration, bcrypt login, JWT access/refresh rotation, role guards |
| `/api/v1/kyc` & `/api/v1/compliance` | Investor KYC submission, simulated risk scoring, compliance approval queue |
| `/api/v1/wallet` | EVM challenge-response wallet ownership verification |
| `/api/v1/assets` & `/api/v1/legal` | Property onboarding, SHA-256 doc uploads, legal DD checklist, maker-checker valuations, tokenization & minting |
| `/api/v1/offerings` | Primary offerings, E-signed subscriptions, payment reconciliation, cap tables, investor holdings |
| `/api/v1/transfers` | Regulatory secondary transfer compliance pre-check engine |
| `/api/v1/distributions` | Rental income ingestion, record-date snapshot engine, maker-checker dividend approval |
| `/api/v1/blockchain` | Live/simulated EVM status, wallet freeze, circuit breaker pause, court-ordered forced recovery, event feed |
| `/api/v1/audit` & `/api/v1/reports` | Append-only SHA-256 hash-chained audit logs, chain integrity verification, document hash verifier, ZIP evidence pack export |

---

## Environment Configuration

Configure `apps/api/.env`:

```env
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/rwa_platform
JWT_ACCESS_SECRET=<secret>
JWT_REFRESH_SECRET=<secret>
# Optional for live EVM execution (falls back to deterministic simulation when unset/unreachable):
BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545
DEPLOYER_PRIVATE_KEY=0x...
```

Configure `apps/web/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

---

## Development & Verification Commands

```bash
# Install dependencies
npm install

# Run API and Web concurrently
npm run dev

# Build Next.js production bundle
npm run build --workspace=@rwa/web

# Smart contract unit tests (Hardhat)
npm run test:contracts

# Automated End-to-End Integration Suites (Milestones 1–8)
npm run test:auth
npm run test:milestone2
npm run test:milestone3
npm run test:milestone4
npm run test:milestone5
npm run test:milestone6
npm run test:milestone7
npm run test:milestone8
```
