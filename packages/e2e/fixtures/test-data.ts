/**
 * Centralized Test Data and Configuration Constants for Geo-Estate E2E Testing
 */

export const PORTS = {
  WEB_CLIENT: 3002,
  WEB_ADMIN: 3003,
  SERVER_CORE: 5001,
  SERVER_AI: 8000,
  POSTGRES: 5433,
} as const;

export const BASE_URLS = {
  WEB_CLIENT: process.env.WEB_CLIENT_URL || `http://localhost:${PORTS.WEB_CLIENT}`,
  WEB_ADMIN: process.env.WEB_ADMIN_URL || `http://localhost:${PORTS.WEB_ADMIN}`,
  CORE_API: process.env.CORE_API_URL || `http://localhost:${PORTS.SERVER_CORE}`,
  AI_SERVICE: process.env.AI_SERVICE_URL || `http://localhost:${PORTS.SERVER_AI}`,
} as const;

export const ENDPOINTS = {
  CORE_HEALTH: `${BASE_URLS.CORE_API}/health`,
  AI_HEALTH: `${BASE_URLS.AI_SERVICE}/health`,
  AUTH_LOGIN: `${BASE_URLS.CORE_API}/api/auth/login`,
  LISTINGS: `${BASE_URLS.CORE_API}/api/listings`,
  SPATIAL_RADIUS: `${BASE_URLS.CORE_API}/api/spatial/radius`,
  AI_PARSE: `${BASE_URLS.AI_SERVICE}/api/v1/nlp/extract`,
  AI_INSPECT: `${BASE_URLS.AI_SERVICE}/api/v1/cv/inspect`,
  AI_CHAT: `${BASE_URLS.AI_SERVICE}/api/v1/chat/consultant`,
} as const;

export interface TestUser {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly role: 'ADMIN' | 'SELLER' | 'END_USER';
  readonly quickButtonLabel: string;
}

export const USERS: Record<'ADMIN' | 'SELLER' | 'USER', TestUser> = {
  ADMIN: {
    name: 'Nguyễn Quản Trị',
    email: 'admin@geoestate.com',
    password: '123456',
    role: 'ADMIN',
    quickButtonLabel: 'Nguyễn Quản Trị',
  },
  SELLER: {
    name: 'Trần Môi Giới',
    email: 'seller@geoestate.com',
    password: '123456',
    role: 'SELLER',
    quickButtonLabel: 'Trần Môi Giới',
  },
  USER: {
    name: 'Lê Người Dùng',
    email: 'user@geoestate.com',
    password: '123456',
    role: 'END_USER',
    quickButtonLabel: 'Lê Người Dùng',
  },
} as const;

export const TIMEOUTS = {
  SHORT: 5_000,
  STANDARD: 15_000,
  NAVIGATION: 30_000,
  DEFAULT_TEST: 60_000,
  AI_EXTENDED: 90_000,
} as const;
