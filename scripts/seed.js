require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

/**
 * Minimal seed: one gym owner, one gym, its settings and one default plan.
 * Passwords come from the environment and are never printed.
 */
async function seed() {
  const email = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD;
  const gymName = process.env.SEED_GYM_NAME?.trim() || 'My Gym';
  const ownerName = process.env.SEED_OWNER_NAME?.trim() || 'Gym Owner';

  if (!email || !password) {
    console.error('Set SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD in .env before seeding.');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('SEED_OWNER_PASSWORD must be at least 12 characters.');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set.');
    process.exit(1);
  }

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  const passwordHash = await bcrypt.hash(password, 10);

  const owner = await prisma.user.upsert({
    where: { email },
    update: { status: 'ACTIVE' },
    create: {
      email,
      name: ownerName,
      password: passwordHash,
      role: 'GYM_OWNER',
      status: 'ACTIVE',
      emailVerified: new Date(),
      forcePasswordChange: false,
    },
  });

  let gym = await prisma.gym.findFirst({ where: { ownerId: owner.id, deletedAt: null } });

  if (!gym) {
    const gymCount = await prisma.gym.count();
    let sequence = gymCount + 1;
    let gymCode = `GYM_${String(sequence).padStart(3, '0')}`;
    while (await prisma.gym.findUnique({ where: { gymCode } })) {
      sequence += 1;
      gymCode = `GYM_${String(sequence).padStart(3, '0')}`;
    }

    const baseSlug = gymName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'gym';
    let slug = baseSlug;
    let slugSuffix = 1;
    while (await prisma.gym.findUnique({ where: { slug } })) {
      slugSuffix += 1;
      slug = `${baseSlug}-${slugSuffix}`;
    }

    gym = await prisma.gym.create({
      data: {
        name: gymName,
        slug,
        gymCode,
        email,
        phone: '+910000000000',
        ownerId: owner.id,
        status: 'ACTIVE',
        onboarded: true,
      },
    });
  }

  await prisma.gymSettings.upsert({
    where: { gymId: gym.id },
    update: {},
    create: { gymId: gym.id, enableQrCheckin: true, enableEmail: true },
  });

  const plan = await prisma.membershipPlan.findFirst({
    where: { gymId: gym.id, deletedAt: null },
  });
  if (!plan) {
    await prisma.membershipPlan.create({
      data: {
        gymId: gym.id,
        name: 'Monthly',
        description: 'Standard monthly gym access',
        price: 1500,
        durationDays: 30,
        isActive: true,
      },
    });
  }

  console.log('Seed complete.');
  console.log(`Owner: ${email}`);
  console.log(`Gym: ${gym.name} (${gym.gymCode})`);

  await prisma.$disconnect();
}

seed().catch((e) => {
  console.error('Seed error:', e);
  process.exit(1);
});
