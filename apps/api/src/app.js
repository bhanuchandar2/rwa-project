const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { authRouter } = require('./routes/auth.routes');
const { kycRouter, complianceRouter } = require('./routes/kyc.routes');
const { walletRouter } = require('./routes/wallet.routes');
const { assetRouter, legalRouter } = require('./routes/asset.routes');
const { offeringRouter } = require('./routes/offering.routes');
const { transferRouter } = require('./routes/transfer.routes');
const { distributionRouter } = require('./routes/distribution.routes');
const { blockchainRouter } = require('./routes/blockchain.routes');
const { auditRouter } = require('./routes/audit.routes');
const { reportsRouter } = require('./routes/reports.routes');

const app = express();

// Middlewares
const allowedOrigins = [
  'http://localhost:3000',
  'https://rwa-project-web.vercel.app'
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Server boot timestamp for uptime tracking
const startTime = Date.now();

// Ensure MongoDB connection in serverless environments (e.g., Vercel) where server.js is not invoked
app.use(async (req, _res, next) => {
  if (mongoose.connection.readyState === 1 || !process.env.MONGODB_URI) {
    return next();
  }
  try {
    await connectDB();
    return next();
  } catch (err) {
    if (req.path === '/api/health') {
      return next();
    }
    return next(err);
  }
});

// Health Check Endpoint (PRD Component Verification)
app.get('/api/health', (_req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  const dbState = mongoose.connection.readyState;
  let databaseStatus = 'disconnected';
  if (dbState === 1) databaseStatus = 'connected';
  else if (dbState === 2) databaseStatus = 'connecting';

  res.status(200).json({
    success: true,
    message: 'RWA Tokenization Backend API is healthy and operational',
    data: {
      status: databaseStatus === 'connected' ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      service: 'rwa-backend-api',
      version: '0.1.0',
      uptimeSeconds,
      database: databaseStatus,
    },
  });
});

// Mount Routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/kyc', kycRouter);
app.use('/api/v1/compliance', complianceRouter);
app.use('/api/v1/wallet', walletRouter);
app.use('/api/v1/assets', assetRouter);
app.use('/api/v1/legal', legalRouter);
app.use('/api/v1/offerings', offeringRouter);
app.use('/api/v1/transfers', transferRouter);
app.use('/api/v1/distributions', distributionRouter);
app.use('/api/v1/blockchain', blockchainRouter);
app.use('/api/v1/audit', auditRouter);
app.use('/api/v1/reports', reportsRouter);

// Static file serving for uploads (development document inspection)
const staticUploadsDir =
  process.env.VERCEL || process.env.VERCEL_ENV
    ? path.join('/tmp', 'rwa-uploads')
    : path.resolve(__dirname, '../uploads');
app.use('/uploads', express.static(staticUploadsDir));

// 404 handler for unknown routes
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'The requested API route does not exist.',
    },
  });
});

// Centralized error handling middleware
app.use((err, _req, res, _next) => {
  console.error('[Unhandled API Error]:', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected internal server error occurred.',
    },
  });
});

// Export the Express app directly as default CommonJS export for Vercel serverless runtime,
// while preserving `{ app }` named property for existing local scripts.
app.app = app;
module.exports = app;
