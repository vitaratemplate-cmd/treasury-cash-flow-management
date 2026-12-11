import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    type: { type: String, enum: ['inflow', 'outflow'], required: true },
    color: { type: String, default: '#8A9694' }
  },
  { timestamps: true }
);

export default mongoose.model('Category', categorySchema);
