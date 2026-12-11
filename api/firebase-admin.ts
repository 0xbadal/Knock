import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;

// const missing = [
//   FIREBASE_PROJECT_ID && 'FIREBASE_PROJECT_ID',
//   FIREBASE_CLIENT_EMAIL && 'FIREBASE_CLIENT_EMAIL',
//   FIREBASE_PRIVATE_KEY && 'FIREBASE_PRIVATE_KEY',
// ].filter(Boolean);

// if (missing.length) {
//   throw new Error(`Missing Firebase config: ${missing.join(', ')}`);
// }

const admin = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  }),
});

export const adminAuth = getAuth(admin);
