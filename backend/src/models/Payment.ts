import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true },
    payee: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    dueDate: { type: Date, required: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    status: { type: String, enum: ['pending', 'approved', 'paid', 'rejected'], default: 'pending' },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    paidAt: Date,
    transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
    anomalies: [
      {
        code: String,
        severity: { type: String, enum: ['low', 'medium', 'high'] },
        message: String
      }
    ]
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1, dueDate: 1 });

export default mongoose.model('Payment', paymentSchema);
