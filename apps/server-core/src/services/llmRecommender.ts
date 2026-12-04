export interface VerifiedPoi {
  name: string;
  category: string;
  distance_meters: number;
}

export interface CandidateListingWithPois {
  id: string;
  title: string;
  price: number;
  area: number;
  bedrooms: number;
  property_type: string;
  address: string;
  latitude?: number;
  longitude?: number;
  verified_pois: VerifiedPoi[];
}

export interface PersonaProfile {
  persona_title: string;
  lifestyle_tags: string[];
  target_segment: string;
  summary: string;
  dominant_property_types?: string[];
  budget_range?: {
    min: number;
    max: number;
    target: number;
  };
  target_districts?: string[];
  must_have_pois?: string[];
}

export interface ScoredRecommendation {
  listing_id: string;
  match_score: number;
  personalized_pitch: string;
}

/**
 * Robust JSON extraction parser to peel away markdown code fences and whitespace.
 */
export function robustJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;

  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    return JSON.parse(cleaned);
  } catch {
    try {
      const firstBracket = raw.indexOf('[');
      const lastBracket = raw.lastIndexOf(']');
      if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
        return JSON.parse(raw.substring(firstBracket, lastBracket + 1));
      }

      const firstBrace = raw.indexOf('{');
      const lastBrace = raw.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        return JSON.parse(raw.substring(firstBrace, lastBrace + 1));
      }
    } catch {
      // Ignore and fallback
    }
  }

  return fallback;
}

/**
 * Generates factual, grounded explanation pitch strictly adhering to real verified POIs and metrics.
 * 100% deterministic, zero hallucination.
 */
function generateGroundedPitch(
  listing: CandidateListingWithPois,
  persona: PersonaProfile,
  bestPoi: VerifiedPoi | null
): string {
  const pBillion = (listing.price / 1e9).toFixed(1);
  const typeLabel =
    listing.property_type === 'APARTMENT'
      ? 'Căn hộ'
      : listing.property_type === 'VILLA'
      ? 'Biệt thự'
      : listing.property_type === 'LAND'
      ? 'Đất nền'
      : 'Nhà phố';

  if (bestPoi) {
    const distText =
      bestPoi.distance_meters < 1000
        ? `${bestPoi.distance_meters}m`
        : `${(bestPoi.distance_meters / 1000).toFixed(1)}km`;

    if (bestPoi.distance_meters < 500) {
      return `${typeLabel} ~${pBillion} Tỷ, chỉ vài bước đi bộ đến ${bestPoi.name} (${distText}).`;
    } else if (bestPoi.distance_meters <= 1500) {
      return `${typeLabel} ~${pBillion} Tỷ, chỉ 3-5 phút lái xe tới ${bestPoi.name} (${distText}).`;
    } else {
      return `${typeLabel} ~${pBillion} Tỷ, kết nối thuận tiện trong bán kính ${distText} tới ${bestPoi.name}.`;
    }
  }

  const district = persona.target_districts?.[0] || 'TP.HCM';
  return `${typeLabel} phân khúc ~${pBillion} Tỷ tại ${district}, diện tích ${listing.area}m² phù hợp nhu cầu tìm kiếm.`;
}

/**
 * Deterministic multi-factor ranking algorithm.
 * Replaces hallucinated LLM score with mathematical relevance:
 * - District alignment (Weight: 35%)
 * - Price proximity decay (Weight: 30%)
 * - POI proximity & category matching (Weight: 20%)
 * - Property type compatibility (Weight: 15%)
 */
export function rankListingsDeterministically(
  persona: PersonaProfile,
  candidates: CandidateListingWithPois[]
): ScoredRecommendation[] {
  if (!candidates || candidates.length === 0) {
    return [];
  }

  const primaryDistrict = (persona.target_districts?.[0] || '').toLowerCase();
  const secondaryDistricts = (persona.target_districts?.slice(1) || []).map((d) => d.toLowerCase());

  const targetBudget = persona.budget_range?.target || 4_500_000_000;
  const dominantTypes = (persona.dominant_property_types || ['APARTMENT']).map((t) => t.toUpperCase());
  const mustHavePois = (persona.must_have_pois || ['METRO', 'SCHOOL']).map((p) => p.toUpperCase());

  const scored = candidates.map((cand) => {
    // 1. District Score (Weight: 35%)
    let districtScore = 0.4;
    const addr = (cand.address || '').toLowerCase();
    if (primaryDistrict && addr.includes(primaryDistrict)) {
      districtScore = 1.0;
    } else if (secondaryDistricts.some((d) => addr.includes(d))) {
      districtScore = 0.8;
    } else if (persona.target_districts && persona.target_districts.length === 0) {
      districtScore = 0.7;
    }

    // 2. Price Proximity Score (Weight: 30%)
    let priceScore = 0.5;
    if (cand.price && cand.price > 0 && targetBudget > 0) {
      const relDiff = Math.abs(cand.price - targetBudget) / targetBudget;
      if (relDiff <= 0.10) {
        priceScore = 1.0;
      } else if (relDiff <= 0.25) {
        priceScore = 1.0 - (relDiff - 0.10) * 2;
      } else {
        priceScore = Math.max(0.3, 1.0 - relDiff);
      }
    }

    // 3. POI Proximity & Matching Score (Weight: 20%)
    let poiScore = 0.4;
    let bestPoi: VerifiedPoi | null = null;
    if (cand.verified_pois && cand.verified_pois.length > 0) {
      const matchingPois = cand.verified_pois.filter((p) =>
        mustHavePois.includes((p.category || '').toUpperCase())
      );

      const candidatePois = matchingPois.length > 0 ? matchingPois : cand.verified_pois;
      bestPoi = candidatePois.reduce((prev, curr) =>
        curr.distance_meters < prev.distance_meters ? curr : prev
      );

      const d = bestPoi.distance_meters;
      const isPriorityCategory = matchingPois.length > 0;
      const categoryBonus = isPriorityCategory ? 1.0 : 0.8;

      if (d < 500) {
        poiScore = 1.0 * categoryBonus;
      } else if (d <= 1000) {
        poiScore = 0.85 * categoryBonus;
      } else if (d <= 1500) {
        poiScore = 0.70 * categoryBonus;
      } else {
        poiScore = Math.max(0.3, 1.0 - d / 5000) * categoryBonus;
      }
    }

    // 4. Property Type Score (Weight: 15%)
    let typeScore = 0.5;
    const candType = (cand.property_type || '').toUpperCase();
    if (dominantTypes[0] && candType === dominantTypes[0]) {
      typeScore = 1.0;
    } else if (dominantTypes.includes(candType)) {
      typeScore = 0.8;
    }

    // Composite Deterministic Score
    const composite = districtScore * 0.35 + priceScore * 0.30 + poiScore * 0.20 + typeScore * 0.15;
    const matchScore = Math.round(75 + composite * 24);

    const pitch = generateGroundedPitch(cand, persona, bestPoi);

    return {
      listing_id: cand.id,
      match_score: matchScore,
      personalized_pitch: pitch,
    };
  });

  // Sort deterministically by highest match_score first
  scored.sort((a, b) => b.match_score - a.match_score);
  return scored;
}

/**
 * Re-ranks candidates deterministically and returns scored recommendations.
 * Replaces old LLM prompt with instant deterministic math.
 */
export async function rerankAndPitchListings(
  persona: PersonaProfile,
  candidates: CandidateListingWithPois[]
): Promise<ScoredRecommendation[]> {
  return rankListingsDeterministically(persona, candidates);
}
