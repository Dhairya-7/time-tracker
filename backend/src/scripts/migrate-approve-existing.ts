import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/time-tracker';

async function migrateApproveExisting(): Promise<void> {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Set isApproved = true for all existing users that don't have the field yet
    const result = await mongoose.connection.db!.collection('users').updateMany(
      { isApproved: { $exists: false } },
      { $set: { isApproved: true } }
    );

    console.log(`Updated ${result.modifiedCount} existing users to isApproved: true`);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

migrateApproveExisting();
