import mongoose, { Document, Schema } from 'mongoose';

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  key: string; // short project key like "TT", "PRJ"
  description: string;
  owner: mongoose.Types.ObjectId;
  members: mongoose.Types.ObjectId[];
  loggingEnabled: boolean;
  loggingLevel: 'basic' | 'detailed';
  retentionDays: number; // 0 = forever
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    key: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 10,
      match: /^[A-Z][A-Z0-9]{1,9}$/,
    },
    description: { type: String, default: '', maxlength: 500 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    loggingEnabled: { type: Boolean, default: true },
    loggingLevel: {
      type: String,
      enum: ['basic', 'detailed'],
      default: 'basic',
    },
    retentionDays: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

projectSchema.index({ owner: 1 });
projectSchema.index({ members: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);
