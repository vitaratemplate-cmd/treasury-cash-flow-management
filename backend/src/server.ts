import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import { connectDatabase } from './config/database';

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, '0.0.0.0', () => {
  console.log('╔════════════════════════════════════╗');
  console.log('║   Backend Server Started           ║');
  console.log('╚════════════════════════════════════╝');
  console.log(`   Port: ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('════════════════════════════════════');
  console.log('API Endpoints:');
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log('════════════════════════════════════\n');

  connectDatabase()
    .then(() => {
      console.log('✅ MongoDB connection established');
      console.log('✅ All systems operational\n');
    })
    .catch(err => {
      console.warn('⚠️  MongoDB connection failed:', err.message);
      console.warn('⚠️  Server running without database\n');
    });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 SIGTERM received, shutting down gracefully...');
  process.exit(0);
});
