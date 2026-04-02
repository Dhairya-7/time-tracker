import mongoose, { Document, Schema } from 'mongoose';

export interface IActivityLog extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  ticketId: mongoose.Types.ObjectId | null;
  sprintId: mongoose.Types.ObjectId | null;
  userId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  hours: number;
  task: string;
  notes: string;
  status: 'logged' | 'in-progress' | 'completed';
  entryType: 'text' | 'form' | 'grid';
  createdAt: Date;
  updatedAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    ticketId: {
      type: Schema.Types.ObjectId,
      ref: 'Ticket',
      default: null,
    },
    sprintId: {
      type: Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    startTime: {
      type: String,
      default: '',
      match: /^(\d{2}:\d{2})?$/,
    },
    hours: { type: Number, required: true, min: 0, max: 24 },
    task: { type: String, required: true, trim: true, maxlength: 300 },
    notes: { type: String, default: '', maxlength: 2000 },
    status: {
      type: String,
      enum: ['logged', 'in-progress', 'completed'],
      default: 'logged',
    },
    entryType: {
      type: String,
      enum: ['text', 'form', 'grid'],
      default: 'form',
    },
  },
  { timestamps: true }
);

activityLogSchema.index({ projectId: 1, date: -1 });
activityLogSchema.index({ userId: 1, date: -1 });
activityLogSchema.index({ sprintId: 1 });

export const ActivityLog = mongoose.model<IActivityLog>(
  'ActivityLog',
  activityLogSchema
);
