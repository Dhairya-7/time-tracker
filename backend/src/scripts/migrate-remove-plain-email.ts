import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/time-tracker';

async function migrateRemovePlainEmail(): Promise<void> {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Remove the raw `email` field from all user documents
    // (email is now a virtual, decrypted from encryptedEmail)
    const result = await mongoose.connection.db!.collection('users').updateMany(
      { email: { $exists: true } },
      { $unset: { email: '' } }
    );

    console.log(`Removed plain email field from ${result.modifiedCount} user documents`);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

migrateRemovePlainEmail();
