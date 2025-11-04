// src/redis.js
import Redis from 'ioredis';

const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,   // required by BullMQ
  // optional but recommended for dev
  lazyConnect: true,
  // keep-alive (helps with long-running workers)
  enableReadyCheck: false,
  // you can add retryStrategy if you still want reconnections
  retryStrategy: (times) => Math.min(times * 50, 2000),
});

export default redis;