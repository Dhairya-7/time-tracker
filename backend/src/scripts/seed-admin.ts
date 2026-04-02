import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { User } from '../models/user.model';
import { hashEmail } from '../utils/encryption';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/time-tracker';

async function seedAdmin(): Promise<void> {
  const email = process.argv[2];
  const password = process.argv[3];
  const name = process.argv[4] || 'Admin';

  if (!email || !password) {
    console.error(
      'Usage: npx ts-node src/scripts/seed-admin.ts <email> <password> [name]'
    );
    console.error(
      'Example: npx ts-node src/scripts/seed-admin.ts admin@company.com Admin@123 "Super Admin"'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('Password must be at least 8 characters');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Look up by email hash
    const emailDigest = hashEmail(email);
    const existing = await User.findOne({ emailHash: emailDigest });
    if (existing) {
      if (existing.role === 'admin') {
        console.log(`User ${email} is already an admin.`);
      } else {
        existing.role = 'admin';
        await existing.save();
        console.log(`Existing user ${email} promoted to admin.`);
      }
    } else {
      const user = new User({
        email,
        password,
        name,
        role: 'admin',
        isApproved: true,
      });
      await user.save();
      console.log(`Admin user created: ${email}`);
    }
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
