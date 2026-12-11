import mongoose from 'mongoose';

export const connectDatabase = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;
    const dbName = process.env.DB_NAME;

    if (!mongoUri) {
      console.warn('⚠️  MONGODB_URI is not defined - running without database');
      return;
    }
    if (!dbName) {
      console.warn('⚠️  DB_NAME is not defined - running without database');
      return;
    }

    console.log(`🔌 Connecting to MongoDB: ${dbName}...`);
    await mongoose.connect(mongoUri, {
      dbName: dbName,
      retryWrites: false,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 5000
    });
    console.log(`✅ MongoDB connected successfully to database: ${dbName}`);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    console.warn('⚠️  Server will continue without database connection');
    console.warn('⚠️  Database-dependent routes may not work');
  }
};

mongoose.connection.on('disconnected', () => { console.log('MongoDB disconnected'); });
mongoose.connection.on('error', (err) => { console.error('MongoDB connection error:', err); });
