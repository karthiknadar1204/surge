// test-load.js
import axios from 'axios';

const TOTAL_USERS = 10000;
const DUPLICATE_RATE = 0.1; // 10% same email
const BASE_EMAIL = 'surge@example.com';

async function bombard() {
  console.log(`Firing ${TOTAL_USERS} concurrent registrations...`);

  const promises = [];
  for (let i = 0; i < TOTAL_USERS; i++) {
    const email = Math.random() < DUPLICATE_RATE 
      ? BASE_EMAIL 
      : `user${i}@example.com`;

    promises.push(
      axios.post('http://localhost:3000/register', {
        email,
        name: `User ${i}`
      }, {
        timeout: 5000,
        validateStatus: () => true // don't throw on 429/409
      })
      .then(res => ({ status: res.status, jobId: res.data.jobId }))
      .catch(() => ({ status: 500 }))
    );
  }

  const results = await Promise.all(promises);

  // === Summary ===
  const counts = results.reduce((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  console.log('Simulation Complete!');
  console.table(counts);

  // Check DB
  const { default: { Pool } } = await import('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const dbCount = await pool.query('SELECT COUNT(*) FROM users');
  console.log(`Final DB rows: ${dbCount.rows[0].count}`);
  await pool.end();
}

bombard();