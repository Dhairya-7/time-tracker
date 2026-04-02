import mongoose, { Document, Schema } from 'mongoose';

export interface ISavedFilter extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  filters: {
    projectId?: string;
    sprintId?: string;
    fixVersion?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    assignee?: string;
    keyword?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const savedFilterSchema = new Schema<ISavedFilter>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    filters: {
      projectId: String,
      sprintId: String,
      fixVersion: String,
      startDate: String,
      endDate: String,
      status: String,
      assignee: String,
      keyword: String,
    },
  },
  { timestamps: true }
);

savedFilterSchema.index({ userId: 1, name: 1 }, { unique: true });

export const SavedFilter = mongoose.model<ISavedFilter>(
  'SavedFilter',
  savedFilterSchema
);
