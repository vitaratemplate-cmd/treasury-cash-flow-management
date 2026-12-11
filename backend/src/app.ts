import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler';
import { authenticate } from './middleware/auth';
import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import accountRoutes from './routes/accounts';
import categoryRoutes from './routes/categories';
import transactionRoutes from './routes/transactions';
import forecastRoutes from './routes/forecast';
import paymentRoutes from './routes/payments';
import reportRoutes from './routes/reports';
import userRoutes from './routes/users';
import settingsRoutes from './routes/settings';
import aiRoutes from './routes/ai';

const app = express();

app.set('trust proxy', true);

app.use(cors());
app.use(express.json({ limit: '3mb' }));
app.use(express.urlencoded({ extended: true }));

const healthHandler = (req, res) => {
  res.status(200).json({ success: true, status: 'OK', timestamp: new Date().toISOString() });
};
app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// ROUTES: import each feature router above and mount it here, e.g. app.use('/api/auth', authRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin/dashboard', authenticate, dashboardRoutes);
app.use('/api/admin/accounts', authenticate, accountRoutes);
app.use('/api/admin/categories', authenticate, categoryRoutes);
app.use('/api/admin/transactions', authenticate, transactionRoutes);
app.use('/api/admin/forecast', authenticate, forecastRoutes);
app.use('/api/admin/payments', authenticate, paymentRoutes);
app.use('/api/admin/reports', authenticate, reportRoutes);
app.use('/api/admin/users', authenticate, userRoutes);
app.use('/api/admin/settings', authenticate, settingsRoutes);
app.use('/api/admin/ai', authenticate, aiRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found', statusCode: 404 });
});

app.use(errorHandler);

export default app;
