const mongoose = require('mongoose');

let cachedConnectPromise = null;

/**
 * Reusable MongoDB Connection Manager using Mongoose (Standard JavaScript).
 * Reads the connection string from the MONGODB_URI environment variable.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (cachedConnectPromise) {
    return cachedConnectPromise;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not defined in environment variables.\n' +
        'Please configure MONGODB_URI in apps/api/.env with your MongoDB Atlas connection string.'
    );
  }

  cachedConnectPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 15000, // 15-second timeout for reliable cloud handshake
      socketTimeoutMS: 45000,
      connectTimeoutMS: 15000,
      maxPoolSize: 10,
    })
    .then((conn) => {
      console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}`);
      console.log(`[MongoDB] Database name: ${conn.connection.name}`);
      return conn;
    })
    .catch((error) => {
      cachedConnectPromise = null;
      console.error('[MongoDB] Connection error:', error.message);
      throw error;
    });

  return cachedConnectPromise;
}

/**
 * Disconnects from MongoDB (useful for test teardown and graceful shutdown).
 */
async function disconnectDB() {
  try {
    cachedConnectPromise = null;
    await mongoose.disconnect();
    console.log('[MongoDB] Disconnected successfully');
  } catch (error) {
    console.error('[MongoDB] Error during disconnect:', error.message);
  }
}

// Runtime connection event listeners
mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Warning: Connection disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Runtime connection error:', err);
});

module.exports = { connectDB, disconnectDB };
