import { getDb, closeDb } from '../apps/api/src/db/client.js';
import { seedDatabase } from '../apps/api/src/db/seed-runner.js';

async function main() {
  console.log('Resetting and reseeding Twiggy Genie database...');
  const db = await getDb();
  const result = await seedDatabase(db, { forceReset: true });
  console.log(`Database reset complete: ${result.restaurants} restaurants, ${result.dishes} dishes.`);
  await closeDb();
}

main().catch((err) => {
  console.error('Database reset failed:', err);
  process.exit(1);
});
