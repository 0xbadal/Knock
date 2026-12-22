import { performance } from "node:perf_hooks";
import { prisma } from "../lib/prisma";

async function test_ConnectionPerformance() {
  const connectStart = performance.now();
  await prisma.$connect();
  console.log("Connect:", (performance.now() - connectStart).toFixed(2), "ms");

  const queryStart = performance.now();
  await prisma.user.findUnique({
    where: { email: "test@example.com" },
  });
  console.log("First query:", (performance.now() - queryStart).toFixed(2), "ms");

  // Run a second query to confirm warm state
  const queryStart2 = performance.now();
  await prisma.user.findUnique({
    where: { email: "test@example.com" },
  });
  console.log("Second query:", (performance.now() - queryStart2).toFixed(2), "ms");

  await prisma.$disconnect();
}


async function benchmark() {
  await prisma.$connect();

  // Warm-up query
  await prisma.user.findUnique({
    where: {
      email: "test@example.com"
    },
    select: {
      id: true,
      username: true
    }
  });

  const times: number[] = [];

  // Actual benchmark
  for (let i = 0; i < 100; i++) {
    const start = performance.now();

    await prisma.user.findUnique({
      where: {
        email: "test@example.com"
      },
      select: {
        id: true,
        username: true
      }
    });

    times.push(performance.now() - start);
  }

  times.sort((a, b) => a - b);

  const average =
    times.reduce((sum, time) => sum + time, 0) / times.length;

  console.log("Average:", average.toFixed(2), "ms");
  console.log("Median:", times[49].toFixed(2), "ms");
  console.log("P95:", times[94].toFixed(2), "ms");

  await prisma.$disconnect();
}

benchmark().catch(console.error);
test_ConnectionPerformance();
