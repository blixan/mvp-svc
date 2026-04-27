const fs = require('fs');
const path = require('path');
const { pool, connectDB } = require('../src/config/db');

async function runMigrations() {
  await connectDB();

  const files = fs
    .readdirSync(__dirname)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
    console.log(`Running migration ${file}`);
    await pool.query(sql);
  }

  await pool.end();
  console.log('Migrations completed');
}

runMigrations().catch(async (error) => {
  console.error(error);
  await pool.end();
  process.exit(1);
});
