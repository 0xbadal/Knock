import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

// Define the adapter with connection pooling for serverless/production
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  max: 10, // Optional: Limit connections for serverless
  connectionTimeoutMillis: 5000,
});

// Global singleton pattern to prevent HMR issues and memory leaks
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Create or reuse the client
const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export { prisma };
