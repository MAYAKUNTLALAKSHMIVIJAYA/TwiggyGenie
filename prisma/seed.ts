import { getDb, closeDb } from '../apps/api/src/db/client.js';
import { seedDatabase } from '../apps/api/src/db/seed-runner.js';

async function main() {
  const db = await getDb();
  const result = await seedDatabase(db);
  console.log(`Database seed complete: ${result.restaurants} restaurants, ${result.dishes} dishes.`);
  await closeDb();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
