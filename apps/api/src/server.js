const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { app } = require('./app');
const { connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function bootstrap() {
  try {
    console.log('[Server] Connecting to MongoDB Atlas...');
    await connectDB();
    console.log('[Server] Database connected successfully.');

    app.listen(PORT, () => {
      console.log(`=================================================`);
      console.log(`  RWA Tokenization Platform - Backend API (JS)`);
      console.log(`  Server running on: http://localhost:${PORT}`);
      console.log(`  Health Check:     http://localhost:${PORT}/api/health`);
      console.log(`  Database:         Connected to MongoDB`);
      console.log(`  Environment:      ${process.env.NODE_ENV || 'development'}`);
      console.log(`=================================================`);
    });
  } catch (error) {
    console.error(`=================================================`);
    console.error(`  [Server Startup Failed]`);
    console.error(`  Could not connect to MongoDB Atlas.`);
    console.error(`  Reason: ${error.message}`);
    console.error(`  Please verify MONGODB_URI in apps/api/.env`);
    console.error(`=================================================`);
    process.exit(1);
  }
}

bootstrap();
