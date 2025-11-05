// index.js
import dotenv from 'dotenv';
import express from 'express';
import { Queue } from 'bullmq';
import redis from './redis.js';

dotenv.config();

const app = express();
app.use(express.json());

const registrationQueue = new Queue('registration', {
  connection: redis,               
});

const RATE_LIMIT = 100;
const WINDOW_MS = 60_000;

app.post('/register', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  const { email, name } = req.body;

  if (!email || !name) 
    return res.status(400).json({ error: 'Email and name required' });

  // ---- Rate limiting ----
  const rateKey = `rate:${ip}`;
  const requests = await redis.incr(rateKey);
  if (requests === 1) 
    await redis.expire(rateKey, Math.floor(WINDOW_MS / 1000));
  if (requests > RATE_LIMIT) {
    return res.status(429).json({ error: 'Rate limited', retryAfter: 60 });
  }

  // ---- Dedupe ----
  const dedupeKey = `dedupe:${email}`;
  const exists = await redis.set(dedupeKey, '1', 'EX', 300, 'NX');
  if (!exists) {
    return res.status(409).json({ error: 'Registration already in progress', retry: true });
  }

  // ---- Enqueue ----
  const job = await registrationQueue.add('register-user', { email, name, ip }, {
    attempts: 3,
    backoff: { type: 'fixed', delay: 1000 },
  });

  res.status(202).json({
    message: 'Registration queued',
    jobId: job.id,
    status: 'pending',
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API → http://localhost:${PORT}`));