import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Seeding database...');

  // ── Roles ──────────────────────────────────────────────────────────────────
  const roles = ['SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'EMPLOYEE', 'RESIDENT'];
  const createdRoles: Record<string, string> = {};

  for (const name of roles) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    createdRoles[name] = role.id;
    console.log(`  ✔ Role: ${name}`);
  }

  // ── Departments ────────────────────────────────────────────────────────────
  const departments = [
    { name: 'Water Supply', code: 'WS' },
    { name: 'Sanitation', code: 'SAN' },
    { name: 'Roads', code: 'RD' },
    { name: 'Electricity', code: 'ELC' },
    { name: 'Public Safety', code: 'PS' },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { code: dept.code },
      update: {},
      create: dept,
    });
    console.log(`  ✔ Department: ${dept.name}`);
  }

  // ── Super Admin User ───────────────────────────────────────────────────────
  const hashedPassword = await bcrypt.hash('Admin@123', 10);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@smartcity.com' },
    update: {},
    create: {
      username: 'superadmin',
      email: 'superadmin@smartcity.com',
      password: hashedPassword,
      is_active: true,
      is_verified: true,
    },
  });

  await prisma.userRole.upsert({
    where: {
      user_id_role_id: {
        user_id: superAdmin.id,
        role_id: createdRoles['SUPER_ADMIN'],
      },
    },
    update: {},
    create: {
      user_id: superAdmin.id,
      role_id: createdRoles['SUPER_ADMIN'],
    },
  });

  console.log(`  ✔ Super Admin: ${superAdmin.email}`);
  console.log('\n✅ Seeding complete!');
  console.log('   Super Admin → email: superadmin@smartcity.com | password: Admin@123');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
