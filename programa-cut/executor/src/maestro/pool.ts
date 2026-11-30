import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.MAESTRO_DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool do executor:', err);
});
