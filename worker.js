import dotenv from 'dotenv';
import { Pool } from 'pg';
import { Worker } from 'bullmq';
import redis from './redis.js';

dotenv.config();

const pool = new Pool({ connectionString: 'postgresql://karthiknadar1204:Fvph9DyfVm2L@ep-restless-credit-a1c7489o-pooler.ap-southeast-1.aws.neon.tech/surge?sslmode=require&channel_binding=require' });

// BullMQ Worker                  worker name is registration
const worker = new Worker(
  'registration',                  
  async (job) => {
    const { email, name } = job.data;

    const query = `
      INSERT INTO users (email, name)
      VALUES ($1, $2)
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;

    const res = await pool.query(query, [email, name]);

    if (res.rowCount === 0) {
      await redis.del(`dedupe:${email}`);
      console.log(`Duplicate blocked: ${email}`);
      return { status: 'duplicate' };
    }

    await redis.del(`dedupe:${email}`);
    console.log(`Registered: ${email} (ID: ${res.rows[0].id})`);
    return { status: 'success', userId: res.rows[0].id };
  },
  {
    connection: redis,
    concurrency: 5,
  }
);

worker.on('failed', (job, err) => {
  console.log(`Job ${job?.id} failed: ${err.message}`);
});