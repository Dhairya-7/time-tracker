import mongoose, { Document, Schema } from 'mongoose';

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done' | 'cancelled';

export interface ITicket extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  sprintId: mongoose.Types.ObjectId | null;
  ticketKey: string; // e.g. "TT-42"
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignee: mongoose.Types.ObjectId | null;
  reporter: mongoose.Types.ObjectId;
  fixVersion: string;
  storyPoints: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    sprintId: {
      type: Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
      index: true,
    },
    ticketKey: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 5000 },
    status: {
      type: String,
      enum: ['backlog', 'todo', 'in-progress', 'review', 'done', 'cancelled'],
      default: 'backlog',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reporter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fixVersion: { type: String, default: '', trim: true, maxlength: 50 },
    storyPoints: { type: Number, default: 0, min: 0 },
    tags: [{ type: String, trim: true, maxlength: 30 }],
  },
  { timestamps: true }
);

ticketSchema.index({ projectId: 1, status: 1 });
ticketSchema.index({ assignee: 1 });
ticketSchema.index({ sprintId: 1, status: 1 });

export const Ticket = mongoose.model<ITicket>('Ticket', ticketSchema);
