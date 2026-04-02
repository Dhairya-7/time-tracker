import mongoose, { Document, Schema } from 'mongoose';

export interface IEditRequest extends Document {
  _id: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  requestedPunchIn: Date | null;
  requestedPunchOut: Date | null;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const editRequestSchema = new Schema<IEditRequest>(
  {
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestedPunchIn: {
      type: Date,
      default: null,
    },
    requestedPunchOut: {
      type: Date,
      default: null,
    },
    reason: {
      type: String,
      required: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: null,
      maxlength: 500,
    },
  },
  { timestamps: true }
);

editRequestSchema.index({ sessionId: 1, status: 1 });

export const EditRequest = mongoose.model<IEditRequest>(
  'EditRequest',
  editRequestSchema
);
