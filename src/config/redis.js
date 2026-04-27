const { createClient } = require('redis');

let client;

async function connectRedis() {
  client = createClient({ url: process.env.REDIS_URL });

  client.on('error', (err) => console.error('❌ Redis error:', err));
  client.on('connect', () => console.log('✅ Redis connected'));

  await client.connect();
}

function getRedis() {
  if (!client) throw new Error('Redis not initialized');
  return client;
}

async function setEx(key, seconds, value) {
  return getRedis().setEx(key, seconds, JSON.stringify(value));
}

async function get(key) {
  const data = await getRedis().get(key);
  return data ? JSON.parse(data) : null;
}

async function del(key) {
  return getRedis().del(key);
}

async function exists(key) {
  return getRedis().exists(key);
}

module.exports = { connectRedis, getRedis, setEx, get, del, exists };