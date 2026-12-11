import mongoose from 'mongoose';

const bankAccountSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    bankName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    currency: { type: String, default: 'INR' },
    type: { type: String, enum: ['current', 'savings', 'credit', 'wallet'], default: 'current' },
    openingBalance: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'dormant', 'closed'], default: 'active' },
    color: { type: String, default: '#175B58' }
  },
  { timestamps: true }
);

export default mongoose.model('BankAccount', bankAccountSchema);
