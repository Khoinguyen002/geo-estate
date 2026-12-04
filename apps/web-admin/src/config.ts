function isPrivateIp(host: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(host);
}

export function getCoreApiUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_CORE_API_URL;
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl;
  }

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return `${window.location.protocol}//${host}:5001`;
    }
    if (isPrivateIp(host)) {
      return `${window.location.protocol}//${host}:5001`;
    }
    // Production domains (e.g. geo-estate-admin.example.com) use current origin via Nginx reverse proxy
    return window.location.origin;
  }
  return envUrl || 'http://localhost:5001';
}

export function getServerAiUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_SERVER_AI_URL;
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl;
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return `${window.location.protocol}//${host}:8000`;
    }
    if (isPrivateIp(host)) {
      return `${window.location.protocol}//${host}:8000`;
    }
    return `${window.location.origin}/ai-api`;
  }
  return envUrl || 'http://localhost:8000';
}

export const API_URL = getCoreApiUrl();
export const CORE_API_URL = getCoreApiUrl();
export const AI_API_URL = getCoreApiUrl();
export const SERVER_AI_URL = getServerAiUrl();

export function resolveImageUrl(url?: string | null): string {
  if (!url) return 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800';
  if (url.includes(':3001/uploads/')) {
    return url.replace(':3001/uploads/', ':5001/uploads/');
  }
  if (url.startsWith('/uploads/')) {
    return `${CORE_API_URL}${url}`;
  }
  return url;
}
