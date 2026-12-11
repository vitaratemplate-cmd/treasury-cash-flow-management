import mongoose from 'mongoose';

const forecastItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ['inflow', 'outflow'], required: true },
    amount: { type: Number, required: true, min: 0 },
    expectedDate: { type: Date, required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    recurrence: { type: String, enum: ['none', 'weekly', 'monthly'], default: 'none' },
    status: { type: String, enum: ['expected', 'realized', 'cancelled'], default: 'expected' },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('ForecastItem', forecastItemSchema);
