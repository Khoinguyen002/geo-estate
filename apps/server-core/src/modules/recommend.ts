import { Router, Request, Response } from 'express';
import { db } from '../db/index.js';
import { executeHybridSearch } from './search.js';
import {
  getCachedPersonaRecommendations,
  triggerBackgroundPersonaSynthesis,
} from '../services/userPersonaService.js';

export const recommendRouter = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Route: POST /interaction (Event-Driven Telemetry with Smart Action-Specific Dedup)
recommendRouter.post('/interaction', async (req: Request, res: Response) => {
  try {
    const { user_id, session_id, listing_id, action_type = 'VIEW', properties = {} } = req.body;
    
    if (!user_id && !session_id) {
      return res.status(400).json({ error: 'Either user_id or session_id is required' });
    }

    const validAction = ['SEARCH', 'VIEW', 'CLICK', 'SAVE'].includes(action_type) ? action_type : 'VIEW';
    if (validAction !== 'SEARCH' && !listing_id) {
      return res.status(400).json({ error: 'listing_id is required for VIEW, CLICK, and SAVE actions' });
    }

    const validUserId = user_id && UUID_REGEX.test(user_id) ? user_id : null;
    const validSessionId = session_id ? String(session_id).slice(0, 100) : null;
    const validListingId = listing_id && UUID_REGEX.test(listing_id) ? listing_id : null;

    // 1. Dedup for SEARCH (30-second sliding window with query normalization)
    if (validAction === 'SEARCH') {
      const rawQuery = typeof properties?.query === 'string' ? properties.query : '';
      const cleanQuery = rawQuery.trim().slice(0, 100);

      const checkSearchSql = `
        SELECT id FROM user_interactions
        WHERE action_type = 'SEARCH'
          AND created_at >= NOW() - INTERVAL '30 seconds'
          AND (
            ($1::uuid IS NOT NULL AND user_id = $1::uuid) OR
            ($2::varchar IS NOT NULL AND session_id = $2::varchar)
          )
          AND properties->>'query' = $3
        LIMIT 1;
      `;
      const searchRes = await db.query(checkSearchSql, [validUserId, validSessionId, cleanQuery]);
      if (searchRes.rows.length > 0) {
        await db.query(
          'UPDATE user_interactions SET created_at = NOW(), properties = $1 WHERE id = $2',
          [JSON.stringify(properties), searchRes.rows[0].id]
        );
        return res.json({ status: 'debounced', message: 'Search interaction updated within 30s sliding window' });
      }
    }

    // 2. Dedup for VIEW (24-hour debounce to prevent profile skew)
    if (validAction === 'VIEW' && validListingId) {
      const checkViewSql = `
        SELECT id FROM user_interactions
        WHERE listing_id = $1
          AND action_type = 'VIEW'
          AND created_at >= NOW() - INTERVAL '24 hours'
          AND (
            ($2::uuid IS NOT NULL AND user_id = $2::uuid) OR
            ($3::varchar IS NOT NULL AND session_id = $3::varchar)
          )
        LIMIT 1;
      `;
      const checkRes = await db.query(checkViewSql, [validListingId, validUserId, validSessionId]);
      if (checkRes.rows.length > 0) {
        return res.json({ status: 'debounced', message: 'View interaction already recorded within 24 hours' });
      }
    }

    // 3. Dedup for CLICK (5-minute cooldown against rapid clicks)
    if (validAction === 'CLICK' && validListingId) {
      const checkClickSql = `
        SELECT id FROM user_interactions
        WHERE listing_id = $1
          AND action_type = 'CLICK'
          AND created_at >= NOW() - INTERVAL '5 minutes'
          AND (
            ($2::uuid IS NOT NULL AND user_id = $2::uuid) OR
            ($3::varchar IS NOT NULL AND session_id = $3::varchar)
          )
        LIMIT 1;
      `;
      const clickRes = await db.query(checkClickSql, [validListingId, validUserId, validSessionId]);
      if (clickRes.rows.length > 0) {
        return res.json({ status: 'debounced', message: 'Click interaction throttled within 5 minutes' });
      }
    }

    // Direct High-Speed Insert (< 5ms)
    await db.query(
      'INSERT INTO user_interactions (user_id, session_id, listing_id, action_type, properties) VALUES ($1, $2, $3, $4, $5)',
      [validUserId, validSessionId, validListingId, validAction, JSON.stringify(properties || {})]
    );

    return res.json({ status: 'success', message: 'Interaction recorded successfully' });
  } catch (err: any) {
    if (err.code === '23503') {
      return res.json({ status: 'ignored', message: 'Listing does not exist in database' });
    }
    console.error('[Record Interaction Error]:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Route: GET /similar/:id (Content-Based)
recommendRouter.get('/similar/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const limit = Math.min(parseInt(String(req.query.limit || 4), 10), 12);

    const targetRes = await db.query(
      'SELECT id, price, area, bedrooms, property_type, location FROM listings WHERE id = $1',
      [id]
    );
    if (targetRes.rows.length === 0) {
      return res.status(404).json({ error: 'Target listing not found' });
    }

    const target = targetRes.rows[0];
    const targetPrice = parseFloat(target.price);
    const minPrice = targetPrice * 0.75;
    const maxPrice = targetPrice * 1.25;

    const sql = `
      SELECT 
        l.id, l.title, l.price::numeric as price, l.area::numeric as area, 
        l.bedrooms, l.property_type, l.address,
        ROUND(ST_Distance(l.location::geography, $1::geography)) as distance_meters,
        (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url
      FROM listings l
      WHERE l.id != $2
        AND l.status = 'PUBLISHED'
        AND (
          (l.price BETWEEN $3 AND $4)
          OR l.property_type = $5
        )
      ORDER BY 
        CASE WHEN l.property_type = $6 THEN 0 ELSE 1 END,
        ABS(l.price - $7) ASC,
        distance_meters ASC
      LIMIT $8;
    `;

    const simRes = await db.query(sql, [
      target.location,
      id,
      minPrice,
      maxPrice,
      target.property_type,
      target.property_type,
      targetPrice,
      limit,
    ]);

    const results = simRes.rows.map((r) => {
      const pDiff = Math.abs(parseFloat(r.price) - targetPrice) / Math.max(targetPrice, 1);
      const simScore = Math.max(0.5, Number((1.0 - Math.min(1.0, pDiff * 0.5)).toFixed(2)));

      return {
        id: String(r.id),
        title: r.title,
        price: parseFloat(r.price),
        area: parseFloat(r.area),
        bedrooms: parseInt(r.bedrooms, 10),
        property_type: r.property_type,
        address: r.address,
        thumbnail_url: r.thumbnail_url || null,
        similarity_score: simScore,
        recommendation_reason: `Bất động sản cùng phân khúc ${target.property_type} lân cận`,
      };
    });

    return res.json(results);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export const CANONICAL_DISTRICT_MAP: Record<string, string> = {
  'quận 1': 'Quận 1', 'q1': 'Quận 1',
  'quận 2': 'Quận 2', 'q2': 'Quận 2',
  'quận 3': 'Quận 3', 'q3': 'Quận 3',
  'quận 4': 'Quận 4', 'q4': 'Quận 4',
  'quận 5': 'Quận 5', 'q5': 'Quận 5',
  'quận 6': 'Quận 6', 'q6': 'Quận 6',
  'quận 7': 'Quận 7', 'q7': 'Quận 7',
  'quận 8': 'Quận 8', 'q8': 'Quận 8',
  'quận 9': 'Quận 9', 'q9': 'Quận 9',
  'quận 10': 'Quận 10', 'q10': 'Quận 10',
  'quận 11': 'Quận 11', 'q11': 'Quận 11',
  'quận 12': 'Quận 12', 'q12': 'Quận 12',
  'bình thạnh': 'Bình Thạnh', 'quận bình thạnh': 'Bình Thạnh', 'q bình thạnh': 'Bình Thạnh',
  'thủ đức': 'Thủ Đức', 'tp thủ đức': 'Thủ Đức', 'thành phố thủ đức': 'Thủ Đức', 'quận thủ đức': 'Thủ Đức',
  'gò vấp': 'Gò Vấp', 'quận gò vấp': 'Gò Vấp', 'q gò vấp': 'Gò Vấp',
  'phú nhuận': 'Phú Nhuận', 'quận phú nhuận': 'Phú Nhuận', 'q phú nhuận': 'Phú Nhuận',
  'tân bình': 'Tân Bình', 'quận tân bình': 'Tân Bình', 'q tân bình': 'Tân Bình',
  'tân phú': 'Tân Phú', 'quận tân phú': 'Tân Phú', 'q tân phú': 'Tân Phú',
  'bình tân': 'Bình Tân', 'quận bình tân': 'Bình Tân', 'q bình tân': 'Bình Tân',
  'nhà bè': 'Nhà Bè', 'huyện nhà bè': 'Nhà Bè',
  'hóc môn': 'Hóc Môn', 'huyện hóc môn': 'Hóc Môn',
  'bình chánh': 'Bình Chánh', 'huyện bình chánh': 'Bình Chánh',
  'củ chi': 'Củ Chi', 'huyện củ chi': 'Củ Chi',
  'cần giờ': 'Cần Giờ', 'huyện cần giờ': 'Cần Giờ',
};

export function toCanonicalDistrict(input: string): string {
  if (!input) return '';
  const clean = input.trim().toLowerCase().replace(/^tp\.?\s*/i, '');
  return CANONICAL_DISTRICT_MAP[clean] || input.trim();
}

function extractDistricts(addresses: string[]): string[] {
  const districtRegex = /(Quận\s*\d+|Quận\s*[A-Za-zÀ-ỹ\s]+|Huyện\s*[A-Za-zÀ-ỹ\s]+|TP\.?\s*Thủ\s*Đức|Thành\s*phố\s*Thủ\s*Đức|Bình\s*Thạnh|Phú\s*Nhuận|Gò\s*Vấp|Tân\s*Bình|Tân\s*Phú|Bình\s*Tân)/gi;
  const countMap: Record<string, number> = {};

  for (const addr of addresses) {
    if (!addr) continue;
    const matches = addr.match(districtRegex);
    if (matches) {
      for (const m of matches) {
        const canonical = toCanonicalDistrict(m);
        if (canonical) {
          countMap[canonical] = (countMap[canonical] || 0) + 1;
        }
      }
    }
  }

  return Object.entries(countMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => name);
}

// Route: GET /personalized/:identifier (Two-Stage LLM Personalized Architecture)
recommendRouter.get('/personalized/:identifier', async (req: Request, res: Response) => {
  try {
    const identifier = String(req.params.identifier);
    const limit = Math.min(parseInt(String(req.query.limit || 6), 10), 12);
    const isRefresh = req.query.refresh === 'true' || req.query.force === 'true';
    const isUuid = UUID_REGEX.test(identifier);

    // 1. Stage 2 Cache Check: Real-time Hydrated Cache (< 30ms)
    const cachedResult = await getCachedPersonaRecommendations(identifier, limit);
    if (cachedResult && cachedResult.recommendations && cachedResult.recommendations.length > 0) {
      // Intent score check: SEARCH=5, SAVE=4, VIEW=2, CLICK=1.
      const auditSql = `
        SELECT 
          COUNT(*)::int as count,
          COALESCE(SUM(
            CASE action_type
              WHEN 'SEARCH' THEN 5
              WHEN 'SAVE' THEN 4
              WHEN 'VIEW' THEN 2
              WHEN 'CLICK' THEN 1
              ELSE 1
            END
          ), 0)::int as intent_score,
          EXISTS(
            SELECT 1 FROM user_interactions 
            WHERE (user_id::text = $1 OR session_id = $1) 
              AND action_type = 'SEARCH' 
              AND created_at > (SELECT updated_at FROM user_personas WHERE (user_id::text = $1 OR session_id = $1) LIMIT 1)
          ) as has_newer_search
        FROM user_interactions 
        WHERE (user_id::text = $1 OR session_id = $1)
          AND created_at > COALESCE((SELECT updated_at FROM user_personas WHERE (user_id::text = $1 OR session_id = $1) LIMIT 1), '1970-01-01');
      `;
      const auditRes = await db.query(auditSql, [identifier]);
      const currentCount = auditRes.rows[0]?.count || 0;
      const intentScore = auditRes.rows[0]?.intent_score || 0;
      const hasNewerSearch = Boolean(auditRes.rows[0]?.has_newer_search);

      // If user has actively searched something new OR explicitly clicked "Làm mới" with new interactions:
      // Trigger background synthesis and bypass stale cache so user sees fresh intent results immediately!
      if (hasNewerSearch || (isRefresh && intentScore > 0)) {
        triggerBackgroundPersonaSynthesis(identifier);
        // Fall through to Stage 1 Fast Intent Heuristic below!
      } else if (!isRefresh) {
        // Normal passive load (e.g. Back button or page load): keep feed frozen & return cache
        if (intentScore >= 10) {
          triggerBackgroundPersonaSynthesis(identifier);
        }

        const profile = cachedResult.persona_profile || ({} as any);
        const bRange: any = profile.budget_range || {};

        const recPrices = cachedResult.recommendations.map((r) => r.price).filter((p) => p > 0);
        const avgRecPrice = recPrices.length > 0 ? recPrices.reduce((a, b) => a + b, 0) / recPrices.length : 4_000_000_000;
        
        const priceMin = bRange.min && bRange.min > 0 ? Number(bRange.min) : Math.round(avgRecPrice * 0.8);
        const priceMax = bRange.max && bRange.max > 0 ? Number(bRange.max) : Math.round(avgRecPrice * 1.2);
        const targetPrice = bRange.target && bRange.target > 0 ? Number(bRange.target) : Math.round(avgRecPrice);

        const recAreas = extractDistricts(cachedResult.recommendations.map((r) => r.address));
        const profileDistricts = (Array.isArray(profile.target_districts) ? profile.target_districts : []).map(toCanonicalDistrict);
        const mergedAreas = Array.from(new Set([...profileDistricts, ...recAreas])).filter(Boolean);

        const recTypes = Array.from(
          new Set(cachedResult.recommendations.map((r) => r.property_type).filter(Boolean))
        );
        const profileTypes = Array.isArray(profile.dominant_property_types) ? profile.dominant_property_types : [];
        const mergedTypes = Array.from(new Set([...profileTypes, ...recTypes])).filter(Boolean);

        return res.json({
          identifier,
          strategy: 'LLM_TWO_STAGE_CACHED',
          persona_title: cachedResult.persona_title,
          persona_profile: cachedResult.persona_profile,
          preference_summary: {
            dominant_property_type: mergedTypes[0] || 'APARTMENT',
            dominant_property_types: mergedTypes.length > 0 ? mergedTypes : ['APARTMENT'],
            target_price_avg: targetPrice,
            price_min: priceMin,
            price_max: priceMax,
            target_areas: mergedAreas.length > 0 ? mergedAreas : ['TP.HCM'],
            interactions_counted: currentCount,
          },
          recommendations: cachedResult.recommendations,
        });
      } else {
        // isRefresh is true, but no new interactions:
        // Rotate candidate listings matching the persona so clicking "Làm mới" displays other matching properties!
        const profile = cachedResult.persona_profile || ({} as any);
        const bRange: any = profile.budget_range || {};
        const pTypes = profile.dominant_property_types || ['APARTMENT'];
        const pDistricts = (profile.target_districts || ['Bình Thạnh']).map(toCanonicalDistrict);
        const pMin = bRange.min || 3_500_000_000;
        const pMax = bRange.max || 6_000_000_000;

        const freshCandidatesRes = await executeHybridSearch({
          query: `${pTypes[0]} ${pDistricts[0]}`,
          property_type: pTypes[0],
          district: pDistricts[0],
          min_price: pMin,
          max_price: pMax,
          limit: limit + 6,
          skip_llm: true,
        });

        const shuffled = [...freshCandidatesRes.results]
          .sort(() => 0.5 - Math.random())
          .slice(0, limit);

        const recAreas = extractDistricts(shuffled.map((r) => r.address));
        const mergedAreas = Array.from(new Set([...pDistricts, ...recAreas])).filter(Boolean);

        return res.json({
          identifier,
          strategy: 'LLM_TWO_STAGE_ROTATED',
          persona_title: cachedResult.persona_title,
          persona_profile: cachedResult.persona_profile,
          preference_summary: {
            dominant_property_type: pTypes[0] || 'APARTMENT',
            dominant_property_types: pTypes,
            target_price_avg: bRange.target || 5_000_000_000,
            price_min: pMin,
            price_max: pMax,
            target_areas: mergedAreas.length > 0 ? mergedAreas : ['TP.HCM'],
            interactions_counted: currentCount,
          },
          recommendations: shuffled.length > 0 ? shuffled.map(r => ({
            ...r,
            recommendation_reason: `Gợi ý phù hợp phân khúc ${profile.target_segment || 'bạn đang quan tâm'}`,
          })) : cachedResult.recommendations,
        });
      }
    }

    // 2. Fetch user/session interactions for Stage 1 Fast Retrieval (< 30ms)
    // Uses LEFT JOIN listings to preserve SEARCH events
    const interSql = `
      SELECT 
        ui.id, ui.listing_id, ui.action_type, ui.properties, ui.created_at,
        l.title, l.property_type, l.price, l.address,
        ST_Y(l.location::geometry) as lat,
        ST_X(l.location::geometry) as lon
      FROM user_interactions ui
      LEFT JOIN listings l ON ui.listing_id = l.id
      WHERE ui.user_id::text = $1 OR ui.session_id = $1
      ORDER BY ui.created_at DESC
      LIMIT 30;
    `;
    const queryParams = [identifier];

    const interRes = await db.query(interSql, queryParams);
    const history = interRes.rows;

    // Cấp 0: Cold-Start Fallback if user has 0 interactions
    if (history.length === 0) {
      const coldSql = `
        SELECT 
          l.id, l.title, l.price::numeric as price, l.area::numeric as area,
          l.bedrooms, l.property_type, l.address,
          ST_Y(l.location::geometry) as latitude,
          ST_X(l.location::geometry) as longitude,
          (SELECT COUNT(*)::int FROM pois p WHERE ST_DWithin(p.location::geography, l.location::geography, 3000)) as "nearbyPoiCount",
          (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url,
          0.85 as match_score,
          'Gợi ý bất động sản nổi bật thịnh hành trên hệ thống' as recommendation_reason
        FROM listings l
        WHERE l.status = 'PUBLISHED'
        ORDER BY l.created_at DESC
        LIMIT $1;
      `;
      const coldRes = await db.query(coldSql, [limit]);
      return res.json({
        identifier,
        strategy: 'COLD_START_TRENDING',
        persona_title: 'Khám phá bất động sản nổi bật tại TP.HCM',
        persona_profile: {
          summary: 'Chào mừng bạn đến với Geo-Estate! Dưới đây là các bất động sản nổi bật thịnh hành nhất tại TP.HCM vừa được cập nhật.',
          dominant_property_types: ['APARTMENT', 'HOUSE'],
          target_districts: ['TP.HCM'],
          lifestyle_tags: ['Nổi bật', 'Thịnh hành', 'Vị trí đắc địa'],
        },
        preference_summary: null,
        recommendations: coldRes.rows.map((r) => ({
          ...r,
          price: parseFloat(r.price),
          area: parseFloat(r.area),
          bedrooms: parseInt(r.bedrooms, 10),
          latitude: r.latitude ? parseFloat(r.latitude) : null,
          longitude: r.longitude ? parseFloat(r.longitude) : null,
          nearbyPoiCount: r.nearbyPoiCount != null ? parseInt(r.nearbyPoiCount, 10) : 0,
        })),
      });
    }

    // Intent score: SEARCH=5, SAVE=4, VIEW=2, CLICK=1
    const totalIntentScore = history.reduce((acc: number, h: any) => {
      if (h.action_type === 'SEARCH') return acc + 5;
      if (h.action_type === 'SAVE') return acc + 4;
      if (h.action_type === 'VIEW') return acc + 2;
      return acc + 1;
    }, 0);

    // Cấp 2: Trigger async background LLM synthesis only if total intent score >= 10
    if (totalIntentScore >= 10) {
      triggerBackgroundPersonaSynthesis(identifier);
    }

    // Cấp 1: Fast Intent Heuristic Fallback (< 25ms) when Persona cache is building
    const recentSearch = history.find((h) => h.action_type === 'SEARCH' && h.properties?.query);
    const listingInteractions = history.filter((h: any) => h.listing_id && h.price);

    let searchParams: any = { limit: limit + 4, skip_llm: true };
    let fallbackReason = 'Gợi ý phù hợp khẩu vị của bạn';
    let dominantType = 'APARTMENT';
    let avgPrice = 4_000_000_000;

    if (recentSearch) {
      const sProps = recentSearch.properties || {};
      const qText = String(sProps.query || '').trim();
      const filters = sProps.filters || sProps.extracted_filters || {};
      dominantType = filters.property_type || 'APARTMENT';
      searchParams.query = qText || `${dominantType} TP.HCM`;
      searchParams.property_type = filters.property_type || undefined;
      searchParams.district = filters.district ? toCanonicalDistrict(filters.district) : undefined;
      searchParams.min_price = filters.min_price || undefined;
      searchParams.max_price = filters.max_price || undefined;
      fallbackReason = `Dựa trên tìm kiếm "${qText.slice(0, 35)}" gần đây của bạn`;
      if (filters.target_price) avgPrice = Number(filters.target_price);
    } else if (listingInteractions.length > 0) {
      // Smooth average price and dominant property type across interacted listings (no whiplash)
      const prices = listingInteractions.map((h: any) => parseFloat(h.price)).filter((p: number) => p > 0);
      avgPrice = prices.length > 0 ? prices.reduce((a: number, b: number) => a + b, 0) / prices.length : 4_000_000_000;

      const typeCounts: Record<string, number> = {};
      for (const h of listingInteractions) {
        if (h.property_type) {
          typeCounts[h.property_type] = (typeCounts[h.property_type] || 0) + 1;
        }
      }
      dominantType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'APARTMENT';

      searchParams.query = `${dominantType} TP.HCM`;
      searchParams.property_type = dominantType;
      searchParams.min_price = Math.round(avgPrice * 0.7);
      searchParams.max_price = Math.round(avgPrice * 1.3);
      fallbackReason = `Phù hợp phân khúc ${dominantType === 'APARTMENT' ? 'Căn hộ' : dominantType === 'VILLA' ? 'Biệt thự' : 'Nhà phố'} bạn đang quan tâm`;
    } else {
      searchParams.query = 'Căn hộ TP.HCM';
      searchParams.property_type = 'APARTMENT';
    }

    const searchRes = await executeHybridSearch(searchParams);

    // Keep all candidates (do not delete listings user interacted with)
    const filtered = searchRes.results
      .slice(0, limit)
      .map((r) => ({
        id: r.id,
        title: r.title,
        price: r.price,
        area: r.area,
        bedrooms: r.bedrooms,
        bathrooms: r.bathrooms,
        property_type: r.property_type,
        address: r.address,
        latitude: r.latitude,
        longitude: r.longitude,
        nearbyPoiCount: r.nearbyPoiCount != null ? r.nearbyPoiCount : (r.nearest_pois ? r.nearest_pois.length : 0),
        thumbnail_url: r.thumbnail_url,
        match_score: r.ranking_score,
        recommendation_reason: fallbackReason,
        nearest_pois: r.nearest_pois || [],
      }));

    let finalRecs = filtered;
    if (finalRecs.length < limit) {
      const remainingNeeded = limit - finalRecs.length;
      const fallbackList = searchRes.results
        .filter((r) => !finalRecs.some((f) => f.id === r.id))
        .slice(0, remainingNeeded)
        .map((r) => ({
          id: r.id,
          title: r.title,
          price: r.price,
          area: r.area,
          bedrooms: r.bedrooms,
          bathrooms: r.bathrooms,
          property_type: r.property_type,
          address: r.address,
          latitude: r.latitude,
          longitude: r.longitude,
          nearbyPoiCount: r.nearbyPoiCount != null ? r.nearbyPoiCount : (r.nearest_pois ? r.nearest_pois.length : 0),
          thumbnail_url: r.thumbnail_url,
          match_score: r.ranking_score,
          recommendation_reason: fallbackReason,
          nearest_pois: r.nearest_pois || [],
        }));
      finalRecs = [...finalRecs, ...fallbackList];
    }

    const targetAreas = extractDistricts(history.map((h: any) => h.address).filter(Boolean));
    const typeLabel = dominantType === 'APARTMENT' ? 'Căn hộ chung cư' : dominantType === 'VILLA' ? 'Biệt thự' : 'Nhà phố';
    const pBillion = (avgPrice / 1e9).toFixed(1);
    const areaStr = targetAreas.length > 0 ? targetAreas.join(', ') : 'TP.HCM';

    const instantPitch = recentSearch
      ? `Dựa trên tìm kiếm "${String(recentSearch.properties?.query || '').slice(0, 35)}" gần đây của bạn, chúng tôi đang chọn lọc các bất động sản ${typeLabel} phù hợp nhất trong phân khúc ~${pBillion} Tỷ.`
      : `Dựa trên các căn bạn vừa xem, chúng tôi nhận thấy bạn đang quan tâm đến phân khúc ${typeLabel} tầm giá ~${pBillion} Tỷ tại khu vực ${areaStr}.`;

    const fallbackProfile = {
      persona_title: recentSearch
        ? `Khẩu vị tìm kiếm: ${String(recentSearch.properties?.query || '').slice(0, 35)}`
        : `Chân dung: Tìm kiếm ${typeLabel} phân khúc ~${pBillion} Tỷ`,
      lifestyle_tags: [typeLabel, `~${pBillion} Tỷ`, 'Vị trí thuận tiện'],
      target_segment: `${typeLabel} tầm giá ${pBillion} Tỷ VNĐ`,
      summary: instantPitch,
      dominant_property_types: [dominantType],
      budget_range: { min: Math.round(avgPrice * 0.75), max: Math.round(avgPrice * 1.25), target: Math.round(avgPrice) },
      target_districts: targetAreas.length > 0 ? targetAreas : ['Bình Thạnh', 'Quận 2'],
      must_have_pois: ['METRO', 'SCHOOL'],
    };

    return res.json({
      identifier,
      strategy: 'FAST_INTENT_FALLBACK',
      persona_title: fallbackProfile.persona_title,
      persona_profile: fallbackProfile,
      preference_summary: {
        dominant_property_type: dominantType,
        dominant_property_types: [dominantType],
        target_price_avg: Math.round(avgPrice),
        price_min: Math.round(avgPrice * 0.75),
        price_max: Math.round(avgPrice * 1.25),
        target_areas: targetAreas.length > 0 ? targetAreas : ['Bình Thạnh', 'Quận 2'],
        interactions_counted: history.length,
        summary: instantPitch,
      },
      recommendations: finalRecs,
    });
  } catch (err: any) {
    console.error('[Personalized Recommendation Error]:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Route: GET /trending (Cold-start top viewed in last 7 days)
recommendRouter.get('/trending', async (req: Request, res: Response) => {
  try {
    const limit = Math.min(parseInt(String(req.query.limit || 6), 10), 12);
    const sql = `
      SELECT 
        l.id, l.title, l.price::numeric as price, l.area::numeric as area,
        l.bedrooms, l.property_type, l.address,
        ST_Y(l.location::geometry) as latitude,
        ST_X(l.location::geometry) as longitude,
        (SELECT COUNT(*)::int FROM pois p WHERE ST_DWithin(p.location::geography, l.location::geography, 3000)) as "nearbyPoiCount",
        (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url,
        COUNT(ui.id) as interaction_count
      FROM listings l
      LEFT JOIN user_interactions ui ON l.id = ui.listing_id AND ui.created_at >= NOW() - INTERVAL '7 days'
      WHERE l.status = 'PUBLISHED'
      GROUP BY l.id
      ORDER BY interaction_count DESC, l.created_at DESC
      LIMIT $1;
    `;
    const r = await db.query(sql, [limit]);
    return res.json({
      strategy: 'SEVEN_DAY_TRENDING',
      trending: r.rows.map((row) => ({
        ...row,
        price: parseFloat(row.price),
        area: parseFloat(row.area),
        bedrooms: parseInt(row.bedrooms, 10),
        latitude: row.latitude ? parseFloat(row.latitude) : null,
        longitude: row.longitude ? parseFloat(row.longitude) : null,
        nearbyPoiCount: row.nearbyPoiCount != null ? parseInt(row.nearbyPoiCount, 10) : 0,
        interaction_count: parseInt(row.interaction_count, 10),
        recommendation_reason: 'Bất động sản thịnh hành được nhiều người quan tâm nhất 7 ngày qua',
      })),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});
