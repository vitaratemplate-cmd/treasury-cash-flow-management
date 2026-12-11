import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    alertThreshold: { type: Number, default: 500000 },
    baseCurrency: { type: String, default: 'INR' },
    companyName: { type: String, default: 'My Company' }
  },
  { timestamps: true }
);

export default mongoose.model('Setting', settingSchema);
