import mongoose from 'mongoose';

const categoryRuleSchema = new mongoose.Schema(
  {
    keyword: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    source: { type: String, enum: ['seed', 'learned'], default: 'learned' },
    hits: { type: Number, default: 1 }
  },
  { timestamps: true }
);

export default mongoose.model('CategoryRule', categoryRuleSchema);
