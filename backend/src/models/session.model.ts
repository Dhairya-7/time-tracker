import mongoose, { Document, Schema } from 'mongoose';

export interface ISession extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  punchIn: Date;
  punchOut: Date | null;
  duration: number | null; // seconds
  status: 'open' | 'closed';
  istDate: string; // YYYY-MM-DD in IST for easy grouping
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    punchIn: {
      type: Date,
      required: true,
    },
    punchOut: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true,
    },
    istDate: {
      type: String,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Compound index for querying sessions by user and date
sessionSchema.index({ userId: 1, istDate: 1 });
// Ensure at most one open session per user
sessionSchema.index(
  { userId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'open' },
  }
);

export const Session = mongoose.model<ISession>('Session', sessionSchema);
