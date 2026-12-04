const path = require('path');

module.exports = {
  apps: [
    {
      name: 'geo-estate-core',
      script: 'dist/server.js',
      cwd: path.join(__dirname, 'apps/server-core'),
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 5001,
        PATH: process.env.PATH,
      },
    },

    {
      name: 'geo-estate-client',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3002',
      cwd: path.join(__dirname, 'apps/web-client'),
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
        PATH: process.env.PATH,
      },
    },
    {
      name: 'geo-estate-admin',
      script: 'node_modules/vite/bin/vite.js',
      args: 'preview --port 3003 --host 0.0.0.0',
      cwd: path.join(__dirname, 'apps/web-admin'),
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3003,
        PATH: process.env.PATH,
      },
    },
    {
      name: 'geo-estate-ai',
      script: 'main.py',
      cwd: path.join(__dirname, 'apps/server-ai'),
      interpreter: path.join(__dirname, 'apps/server-ai/.venv/bin/python'),
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        PORT: 8000,
        DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres:postgrespassword@localhost:5434/geo_estate',
        CORE_API_URL: process.env.CORE_API_URL || 'http://localhost:5001',
        EVAL_INTERVAL_HOURS: 6,
        PATH: process.env.PATH,
      },
    },
  ],
};
