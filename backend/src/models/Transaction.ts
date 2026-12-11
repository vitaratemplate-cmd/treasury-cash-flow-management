import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true },
    date: { type: Date, required: true },
    description: { type: String, required: true, trim: true },
    payee: { type: String, default: '', trim: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['inflow', 'outflow'], required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    categorySource: { type: String, enum: ['manual', 'ai', 'rule'], default: 'manual' },
    aiConfidence: { type: Number, default: 0 },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    reference: { type: String, default: '' }
  },
  { timestamps: true }
);

transactionSchema.index({ date: -1 });
transactionSchema.index({ account: 1, date: -1 });

export default mongoose.model('Transaction', transactionSchema);
