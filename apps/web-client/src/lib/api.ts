// Auto-detect client IP hostname for seamless mobile / LAN testing (only for private LAN IPs)
function isPrivateIp(host: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(host);
}

export function getCoreApiUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_CORE_API_URL;
  // If explicitly configured for production with a real domain (not localhost/127.0.0.1), always use it
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl;
  }

  // In client browser during dev / local / tunnel:
  // Use same-origin relative URLs ('') so Next.js rewrites proxy to backend without CORS or Mixed Content
  if (typeof window !== 'undefined') {
    return '';
  }

  // In Node.js / SSR environment:
  return envUrl || 'http://localhost:5001';
}

export function getAiApiUrl(): string {
  return getCoreApiUrl();
}

export const CORE_API_URL = getCoreApiUrl();
export const AI_API_URL = getCoreApiUrl();

const inFlightRequests = new Map<string, Promise<any>>();

export async function fetchWithDeduplication<T = any>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key)!;
  }
  const promise = (async () => {
    try {
      return await fetcher();
    } finally {
      inFlightRequests.delete(key);
    }
  })();
  inFlightRequests.set(key, promise);
  return promise;
}

export async function fetchListings(params?: Record<string, any>) {
  const query = new URLSearchParams(params).toString();
  const url = `${getCoreApiUrl()}/api/listings?${query}`;
  return fetchWithDeduplication(url, async () => {
    const res = await fetch(url, { cache: 'no-store' });
    return res.json();
  });
}

export async function fetchListingDetail(id: string, radius: number = 3000) {
  const res = await fetch(`${getCoreApiUrl()}/api/listings/${id}?radius=${radius}`, { cache: 'no-store' });
  return res.json();
}

export async function fetchNearbyRadius(lat: number, lon: number, radiusMeters: number = 3000) {
  const res = await fetch(`${getCoreApiUrl()}/api/spatial/radius?lat=${lat}&lon=${lon}&radius=${radiusMeters}`, { cache: 'no-store' });
  return res.json();
}

export async function fetchListingsInBounds(minLat: number, minLon: number, maxLat: number, maxLon: number, limit: number = 1000) {
  const res = await fetch(`${getCoreApiUrl()}/api/spatial/bounds?minLat=${minLat}&minLon=${minLon}&maxLat=${maxLat}&maxLon=${maxLon}&limit=${limit}`, { cache: 'no-store' });
  return res.json();
}

export async function fetchPois(category?: string) {
  const url = category ? `${getCoreApiUrl()}/api/spatial/pois?category=${category}` : `${getCoreApiUrl()}/api/spatial/pois`;
  const res = await fetch(url, { cache: 'no-store' });
  return res.json();
}

// AI & Core Endpoints (Unified in Server Core :5001)
export async function nlpExtract(rawText: string) {
  const res = await fetch(`${getCoreApiUrl()}/api/v1/nlp/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw_text: rawText }),
  });
  return res.json();
}

export async function generatePropertyImages(propertyType: string) {
  const res = await fetch(`${getCoreApiUrl()}/api/v1/nlp/generate-images`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ property_type: propertyType }),
  });
  return res.json();
}

export async function hybridSearch(query: string, lat?: number, lon?: number, propertyType?: string) {
  const payload: any = { query, lat, lon };
  if (propertyType && propertyType !== 'ALL') {
    payload.property_type = propertyType;
  }
  const res = await fetch(`${getCoreApiUrl()}/api/v1/search/hybrid`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export function getGuestSessionId(): string {
  if (typeof window === 'undefined') {
    return 'guest_server_render';
  }
  let sid = localStorage.getItem('geo_guest_session_id');
  if (!sid) {
    sid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem('geo_guest_session_id', sid);
  }
  return sid;
}

export async function fetchSimilarRecommendations(listingId: string) {
  const res = await fetch(`${getCoreApiUrl()}/api/v1/recommend/similar/${listingId}`);
  return res.json();
}

export async function fetchPersonalizedRecommendations(identifier?: string, limit: number = 18, refresh: boolean = false) {
  const targetId = identifier || getGuestSessionId();
  const query = refresh ? `?limit=${limit}&refresh=true` : `?limit=${limit}`;
  const url = `${getCoreApiUrl()}/api/v1/recommend/personalized/${targetId}${query}`;

  if (refresh) {
    const res = await fetch(url, { cache: 'no-store' });
    return res.json();
  }

  return fetchWithDeduplication(url, async () => {
    const res = await fetch(url, { cache: 'no-store' });
    return res.json();
  });
}

export async function fetchTrendingRecommendations(limit: number = 18) {
  const url = `${getCoreApiUrl()}/api/v1/recommend/trending?limit=${limit}`;
  return fetchWithDeduplication(url, async () => {
    const res = await fetch(url, { cache: 'no-store' });
    return res.json();
  });
}

export async function trackInteraction(
  listingId: string | null,
  actionType: 'VIEW' | 'CLICK' | 'SAVE' | 'SEARCH' = 'VIEW',
  properties?: Record<string, any>,
  userId?: string
) {
  try {
    const sessionId = getGuestSessionId();
    await fetch(`${getCoreApiUrl()}/api/v1/recommend/interaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        listing_id: listingId,
        action_type: actionType,
        properties: properties || {},
        session_id: sessionId,
        user_id: userId || null,
      }),
    });
  } catch (err) {
    // Non-blocking interaction recording
  }
}

export async function trackSearchInteraction(
  query: string,
  filters?: Record<string, any>,
  totalMatched?: number,
  userId?: string
) {
  if (!query || !query.trim()) return;
  return trackInteraction(null, 'SEARCH', {
    query: query.trim(),
    filters: filters || {},
    total_matched: totalMatched,
  }, userId);
}

export const recordInteraction = trackInteraction;

export interface AgentStreamProgress {
  step: number;
  totalSteps?: number;
  text: string;
  iconType: 'sparkles' | 'search' | 'scale' | 'chart' | 'layers' | 'bot';
  tool?: any;
}

export async function askAiConsultantStream(
  messages: Array<{ role: string; content: string }>,
  compareIds?: string[],
  onProgress?: (event: AgentStreamProgress) => void
): Promise<{ reply: string; suggested_listings?: any[]; executed_tools?: any[] }> {
  const res = await fetch(`${getCoreApiUrl()}/api/v1/chat/consultant?stream=true`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ messages, compare_ids: compareIds }),
  });

  if (!res.ok) {
    throw new Error(`HTTP error! status: ${res.status}`);
  }

  if (!res.body) {
    return res.json();
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: any = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data:')) {
        const jsonStr = trimmed.replace(/^data:\s*/, '');
        if (!jsonStr) continue;
        try {
          const parsed = JSON.parse(jsonStr);
          if (parsed.type === 'progress') {
            onProgress?.(parsed);
          } else if (parsed.type === 'done') {
            finalResult = parsed;
          } else if (parsed.type === 'error') {
            throw new Error(parsed.error || 'Lỗi xử lý từ máy chủ AI');
          }
        } catch (e: any) {
          if (e.message && e.message.includes('Lỗi xử lý')) throw e;
          console.warn('Failed to parse SSE payload:', jsonStr);
        }
      }
    }
  }

  if (buffer.trim().startsWith('data:')) {
    const jsonStr = buffer.trim().replace(/^data:\s*/, '');
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed.type === 'done') finalResult = parsed;
    } catch (e) {}
  }

  if (!finalResult) {
    throw new Error('Không nhận được phản hồi từ AI');
  }

  return finalResult;
}

export async function askAiConsultant(messages: Array<{ role: string; content: string }>, compareIds?: string[]) {
  const res = await fetch(`${getCoreApiUrl()}/api/v1/chat/consultant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, compare_ids: compareIds }),
  });
  return res.json();
}
