import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Firebase's web config is public by design (it ships in every web app).
  // Next only inlines NEXT_PUBLIC_* vars into the browser bundle, so mirror the
  // existing names here to keep the current .env untouched.
  env: {
    FIREBASE_APIKEY: process.env.FIREBASE_APIKEY ?? "",
    FIREBASE_AUTH_DOMAIN: process.env.FIREBASE_AUTH_DOMAIN ?? "",
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID ?? "",
    FIREBASE_STORAGE_BUCKET: process.env.FIREBASE_STORAGE_BUCKET ?? "",
    FIREBASE_SENDER_ID: process.env.FIREBASE_SENDER_ID ?? "",
    FIREBASE_APP_ID: process.env.FIREBASE_APP_ID ?? "",
    FIREBASE_MEAUREMENT_ID: process.env.FIREBASE_MEAUREMENT_ID ?? "",
  },
};

export default nextConfig;
