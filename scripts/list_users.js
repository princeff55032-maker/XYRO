require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { requireLocalDatabase } = require('./guard-local-db');

// Read-only helper: lists local users. It must not change any account.
async function main() {
  requireLocalDatabase();

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true, status: true },
  });
  console.log('Current users in the local database:');
  console.table(users);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
