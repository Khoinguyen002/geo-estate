import pg from 'pg';
import dotenv from 'dotenv';

import path from 'path';
import fs from 'fs';

dotenv.config();

if (!process.env.DATABASE_URL) {
  let dir = process.cwd();
  while (dir !== '/' && !fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
    dir = path.dirname(dir);
  }
  dotenv.config({ path: path.join(dir, '.env') });
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgrespassword@localhost:5433/geo_estate',
});

export const db = {
  query: (text: string, params?: any[]) => pool.query(text, params),
  pool,
};
