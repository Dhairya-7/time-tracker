import mongoose, { Document, Schema, Query } from 'mongoose';
import bcrypt from 'bcryptjs';
import { encrypt, decrypt, hashEmail } from '../utils/encryption';
import { logger } from '../utils/logger';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;            // virtual — decrypted from encryptedEmail, never stored in DB
  encryptedEmail: string;   // AES-256-GCM encrypted (stored in DB)
  emailHash: string;        // HMAC-SHA256 hash for lookup (stored in DB)
  password: string;
  name: string;
  role: 'user' | 'admin';
  isActive: boolean;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    encryptedEmail: {
      type: String,
      required: true,
    },
    emailHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isApproved: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Virtual: `email` is not stored in DB — it's derived from encryptedEmail
// Setting `email` stores it temporarily for the pre-save hook to encrypt
userSchema.virtual('email')
  .get(function () {
    // Decrypted value (set by post-find hooks or by the virtual setter cache)
    return (this as any)._decryptedEmail || '';
  })
  .set(function (value: string) {
    (this as any)._rawEmail = value;
    (this as any)._decryptedEmail = value;
  });

// ---------------------------------------------------------------------------
// Helper: decrypt a single user doc (Mongoose document or plain object)
// ---------------------------------------------------------------------------
function decryptUserEmail(doc: any): void {
  if (!doc) return;
  try {
    if (doc.encryptedEmail) {
      const decrypted = decrypt(doc.encryptedEmail);
      // For Mongoose documents, set the virtual cache
      if (doc._decryptedEmail !== undefined || typeof doc.set === 'function') {
        doc._decryptedEmail = decrypted;
      }
      // For lean objects, add email property directly
      doc.email = decrypted;
    }
  } catch (err) {
    logger.error('UserModel', 'Failed to decrypt email', { error: String(err) });
  }
  // Strip sensitive fields (especially for lean docs)
  delete doc.encryptedEmail;
  delete doc.emailHash;
  delete doc.password;
}

// ---------------------------------------------------------------------------
// PRE-SAVE: encrypt email → encryptedEmail + emailHash before persisting
// ---------------------------------------------------------------------------
userSchema.pre('save', async function (next) {
  // Encrypt email if set via virtual setter
  const rawEmail = (this as any)._rawEmail;
  if (rawEmail) {
    const normalized = rawEmail.toLowerCase().trim();
    this.encryptedEmail = encrypt(normalized);
    this.emailHash = hashEmail(normalized);
    logger.debug('UserModel', `Encrypting email for user ${this.name}`);
    delete (this as any)._rawEmail;
  }

  // Hash password if modified
  if (this.isModified('password')) {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
  }

  next();
});

// ---------------------------------------------------------------------------
// POST hooks: decrypt email after every find/read operation
// ---------------------------------------------------------------------------

// After findOne / findById
userSchema.post('findOne', function (doc: any) {
  decryptUserEmail(doc);
});

// After find (returns array)
userSchema.post('find', function (docs: any[]) {
  if (Array.isArray(docs)) {
    docs.forEach(decryptUserEmail);
  }
});

// After findOneAndUpdate / findByIdAndUpdate
userSchema.post('findOneAndUpdate', function (doc: any) {
  decryptUserEmail(doc);
});

// ---------------------------------------------------------------------------
// PRE hooks for findOneAndUpdate: encrypt if email is being updated
// ---------------------------------------------------------------------------
userSchema.pre('findOneAndUpdate', function (this: Query<any, any>, next) {
  const update = this.getUpdate() as any;
  if (update?.email) {
    const normalized = update.email.toLowerCase().trim();
    update.encryptedEmail = encrypt(normalized);
    update.emailHash = hashEmail(normalized);
    logger.debug('UserModel', 'Encrypting email in findOneAndUpdate');
  }
  if (update?.$set?.email) {
    const normalized = update.$set.email.toLowerCase().trim();
    update.$set.encryptedEmail = encrypt(normalized);
    update.$set.emailHash = hashEmail(normalized);
    logger.debug('UserModel', 'Encrypting email in findOneAndUpdate $set');
  }
  next();
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc: any, ret: any) => {
    delete ret.password;
    delete ret.encryptedEmail;
    delete ret.emailHash;
    delete ret._decryptedEmail;
    delete ret._rawEmail;
    return ret;
  },
});

userSchema.set('toObject', {
  virtuals: true,
  transform: (_doc: any, ret: any) => {
    delete ret.encryptedEmail;
    delete ret.emailHash;
    delete ret._decryptedEmail;
    delete ret._rawEmail;
    return ret;
  },
});

export const User = mongoose.model<IUser>('User', userSchema);
