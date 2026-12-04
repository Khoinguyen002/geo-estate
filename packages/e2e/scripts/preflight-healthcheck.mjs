#!/usr/bin/env node

/**
 * Preflight Health Check Script for Geo-Estate E2E Testing
 * Probes all 4 frontend & backend services in parallel before firing up Playwright.
 */

const WEB_CLIENT_URL = process.env.WEB_CLIENT_URL || 'http://localhost:3002';
const WEB_ADMIN_URL = process.env.WEB_ADMIN_URL || 'http://localhost:3003';
const CORE_API_URL = process.env.CORE_API_URL || 'http://localhost:5001';
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const SERVICES = [
  {
    name: 'Web Client (Next.js)',
    url: WEB_CLIENT_URL,
    type: 'http-200',
    port: 3002,
  },
  {
    name: 'Web Admin Portal (Next.js/Vite)',
    url: WEB_ADMIN_URL,
    type: 'http-200',
    port: 3003,
  },
  {
    name: 'Core API Server (Express)',
    url: `${CORE_API_URL.replace(/\/$/, '')}/health`,
    type: 'json-ok',
    port: 5001,
  },
  {
    name: 'AI Microservice (FastAPI)',
    url: `${AI_SERVICE_URL.replace(/\/$/, '')}/health`,
    type: 'json-ok',
    port: 8000,
  },
];

const TIMEOUT_MS = 5000;

// ANSI Colors
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const GRAY = '\x1b[90m';

async function checkService(service) {
  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(service.url, {
      signal: controller.signal,
      headers: { Accept: 'application/json, text/html, */*' },
    });
    clearTimeout(timer);
    const duration = Math.round(performance.now() - start);

    if (service.type === 'json-ok') {
      if (!res.ok) {
        return {
          ...service,
          ok: false,
          status: res.status,
          duration,
          error: `HTTP ${res.status} ${res.statusText}`,
        };
      }
      try {
        const body = await res.json();
        if (body && body.status === 'ok') {
          return { ...service, ok: true, status: res.status, duration, body };
        } else {
          return {
            ...service,
            ok: false,
            status: res.status,
            duration,
            error: `Payload status != "ok": ${JSON.stringify(body)}`,
          };
        }
      } catch (err) {
        return {
          ...service,
          ok: false,
          status: res.status,
          duration,
          error: 'Non-JSON response received',
        };
      }
    } else {
      // http-200
      if (res.status === 200) {
        return { ...service, ok: true, status: res.status, duration };
      } else {
        return {
          ...service,
          ok: false,
          status: res.status,
          duration,
          error: `HTTP ${res.status} ${res.statusText}`,
        };
      }
    }
  } catch (err) {
    clearTimeout(timer);
    const duration = Math.round(performance.now() - start);
    const isTimeout = err.name === 'AbortError';
    return {
      ...service,
      ok: false,
      status: 'DOWN',
      duration,
      error: isTimeout ? `Timeout after ${TIMEOUT_MS}ms` : (err.cause?.code || err.message),
    };
  }
}

async function main() {
  console.log(`\n${BOLD}${CYAN}======================================================${RESET}`);
  console.log(`${BOLD}${CYAN}   Geo-Estate Monorepo — E2E Preflight Health Check   ${RESET}`);
  console.log(`${BOLD}${CYAN}======================================================${RESET}\n`);
  console.log(`${GRAY}Probing all services in parallel (timeout: ${TIMEOUT_MS}ms)...${RESET}\n`);

  const results = await Promise.all(SERVICES.map(checkService));

  // Print Table Header
  const pad = (str, len) => String(str).padEnd(len);
  const padRight = (str, len) => String(str).padStart(len);

  console.log(
    `${BOLD}${pad('Service', 28)} ${pad('Target URL', 34)} ${pad('Status', 12)} ${padRight('Latency', 10)}${RESET}`
  );
  console.log(`${GRAY}${'-'.repeat(88)}${RESET}`);

  let allPassed = true;
  const failed = [];

  for (const r of results) {
    const statusText = r.ok
      ? `${GREEN}✔ HEALTHY${RESET}`
      : `${RED}✖ DOWN${RESET}`;
    const latencyText = `${r.duration}ms`;

    console.log(
      `${pad(r.name, 28)} ${pad(r.url, 34)} ${statusText.padEnd(21)} ${padRight(latencyText, 10)}`
    );

    if (!r.ok) {
      allPassed = false;
      failed.push(r);
    }
  }

  console.log(`${GRAY}${'-'.repeat(88)}${RESET}\n`);

  if (allPassed) {
    console.log(`${GREEN}${BOLD}✔ All 4/4 services are online and responding correctly.${RESET}`);
    console.log(`${GREEN}Preflight health check PASSED. Proceeding to Playwright test execution...\n${RESET}`);
    process.exit(0);
  } else {
    console.error(`${RED}${BOLD}✖ PREFLIGHT FAILED: ${failed.length} service(s) unavailable!${RESET}\n`);
    for (const f of failed) {
      console.error(
        `${RED}  - [${f.name}] Port ${f.port} at ${f.url}: ${f.error || 'Connection refused'}${RESET}`
      );
    }
    console.error(`\n${YELLOW}To fix this, please ensure all services are started before running E2E tests:${RESET}`);
    console.error(`  - PostgreSQL container: docker start geo-estate-db (port 5433)`);
    console.error(`  - Server-Core: pnpm --filter @geo-estate/server-core dev (port 5001)`);

    console.error(`  - Web-Client: pnpm --filter @geo-estate/web-client dev (port 3000)`);
    console.error(`  - Web-Admin: pnpm --filter @geo-estate/web-admin dev (port 3001)\n`);
    process.exit(1);
  }
}

main();
