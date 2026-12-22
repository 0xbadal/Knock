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
  prisma: PrismaClient<'query'> | undefined;
};

// Create or reuse the client
const prisma = globalForPrisma.prisma ?? new PrismaClient({ 
  adapter,   
  log: ["query", "info", "warn", "error"],
});

prisma.$on("query", (e) => {
  console.log("Query: " + e.query);
  console.log("Params: " + e.params);
  console.log("Duration: " + e.duration + "ms");
  if (e.duration > 200) {
    console.warn(`[SLOW] ${e.duration}ms: ${e.query}`);
  }
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export { prisma };
