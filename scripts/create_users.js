require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

async function create(email, password, role) {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });
  const hashed = await bcrypt.hash(password, 10);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('exists', email);
    await prisma.$disconnect();
    return;
  }
  await prisma.user.create({ data: { email, password: hashed, name: email.split('@')[0], role, status: 'ACTIVE', forcePasswordChange: true } });
  console.log('created', email, role);
  await prisma.$disconnect();
}

async function main() {
  const users = [
    { email: 'trainer@xyro.test', password: process.env.SEED_TRAINER_PASSWORD, role: 'TRAINER' },
    { email: 'reception@xyro.test', password: process.env.SEED_RECEPTION_PASSWORD, role: 'RECEPTIONIST' },
    { email: 'member@xyro.test', password: process.env.SEED_MEMBER_PASSWORD, role: 'CUSTOMER' },
  ];

  const missing = users.filter((u) => !u.password);
  if (missing.length > 0) {
    console.error(
      'Missing passwords. Set SEED_TRAINER_PASSWORD, SEED_RECEPTION_PASSWORD and SEED_MEMBER_PASSWORD in .env.'
    );
    process.exit(1);
  }

  for (const user of users) {
    await create(user.email, user.password, user.role);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
