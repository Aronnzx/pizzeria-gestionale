const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

// Un solo client per tutto il processo, collegato a PostgreSQL tramite il driver "pg"
function create() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const prisma = global.__prisma || create();
if (process.env.NODE_ENV !== 'production') global.__prisma = prisma;

module.exports = prisma;
