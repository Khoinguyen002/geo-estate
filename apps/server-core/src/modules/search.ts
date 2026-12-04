import { Router, Request, Response } from 'express';
import { db } from '../db/index.js';
import { getEmbedding, callOpenRouter } from '../services/openrouter.js';

export const searchRouter = Router();

export const HCMC_DISTRICTS: Record<string, [number, number]> = {
  'quận 1': [10.7769, 106.7009],
  'quận 2': [10.7872, 106.7498],
  'quận 3': [10.7844, 106.6844],
  'quận 4': [10.7629, 106.7058],
  'quận 5': [10.7556, 106.6669],
  'quận 6': [10.7481, 106.6353],
  'quận 7': [10.734, 106.7218],
  'quận 8': [10.7241, 106.6286],
  'quận 9': [10.8428, 106.8287],
  'quận 10': [10.7715, 106.6677],
  'quận 11': [10.7674, 106.6508],
  'quận 12': [10.8672, 106.6413],
  'bình thạnh': [10.8106, 106.7091],
  'thủ đức': [10.8494, 106.7537],
  'gò vấp': [10.8387, 106.6653],
  'phú nhuận': [10.7992, 106.6806],
  'tân bình': [10.8015, 106.6534],
  'tân phú': [10.7924, 106.6284],
  'bình tân': [10.7653, 106.6039],
  'nhà bè': [10.6582, 106.7289],
  'hóc môn': [10.8841, 106.5912],
  'bình chánh': [10.6874, 106.5939],
  'củ chi': [10.9733, 106.4939],
  'cần giờ': [10.4114, 106.9546],
};

export const DISTRICT_VARIANTS: Record<string, { name: string; coords: [number, number] }> = {
  'quận 1': { name: 'Quận 1', coords: [10.7769, 106.7009] },
  'quan 1': { name: 'Quận 1', coords: [10.7769, 106.7009] },
  'q1': { name: 'Quận 1', coords: [10.7769, 106.7009] },
  'q.1': { name: 'Quận 1', coords: [10.7769, 106.7009] },
  'quận 2': { name: 'Quận 2', coords: [10.7872, 106.7498] },
  'quan 2': { name: 'Quận 2', coords: [10.7872, 106.7498] },
  'q2': { name: 'Quận 2', coords: [10.7872, 106.7498] },
  'q.2': { name: 'Quận 2', coords: [10.7872, 106.7498] },
  'quận 3': { name: 'Quận 3', coords: [10.7844, 106.6844] },
  'quan 3': { name: 'Quận 3', coords: [10.7844, 106.6844] },
  'q3': { name: 'Quận 3', coords: [10.7844, 106.6844] },
  'q.3': { name: 'Quận 3', coords: [10.7844, 106.6844] },
  'quận 4': { name: 'Quận 4', coords: [10.7629, 106.7058] },
  'quan 4': { name: 'Quận 4', coords: [10.7629, 106.7058] },
  'q4': { name: 'Quận 4', coords: [10.7629, 106.7058] },
  'q.4': { name: 'Quận 4', coords: [10.7629, 106.7058] },
  'quận 5': { name: 'Quận 5', coords: [10.7556, 106.6669] },
  'quan 5': { name: 'Quận 5', coords: [10.7556, 106.6669] },
  'q5': { name: 'Quận 5', coords: [10.7556, 106.6669] },
  'q.5': { name: 'Quận 5', coords: [10.7556, 106.6669] },
  'quận 6': { name: 'Quận 6', coords: [10.7481, 106.6353] },
  'quan 6': { name: 'Quận 6', coords: [10.7481, 106.6353] },
  'q6': { name: 'Quận 6', coords: [10.7481, 106.6353] },
  'q.6': { name: 'Quận 6', coords: [10.7481, 106.6353] },
  'quận 7': { name: 'Quận 7', coords: [10.734, 106.7218] },
  'quan 7': { name: 'Quận 7', coords: [10.734, 106.7218] },
  'q7': { name: 'Quận 7', coords: [10.734, 106.7218] },
  'q.7': { name: 'Quận 7', coords: [10.734, 106.7218] },
  'quận 8': { name: 'Quận 8', coords: [10.7241, 106.6286] },
  'quan 8': { name: 'Quận 8', coords: [10.7241, 106.6286] },
  'q8': { name: 'Quận 8', coords: [10.7241, 106.6286] },
  'q.8': { name: 'Quận 8', coords: [10.7241, 106.6286] },
  'quận 9': { name: 'Quận 9', coords: [10.8428, 106.8287] },
  'quan 9': { name: 'Quận 9', coords: [10.8428, 106.8287] },
  'q9': { name: 'Quận 9', coords: [10.8428, 106.8287] },
  'q.9': { name: 'Quận 9', coords: [10.8428, 106.8287] },
  'quận 10': { name: 'Quận 10', coords: [10.7715, 106.6677] },
  'quan 10': { name: 'Quận 10', coords: [10.7715, 106.6677] },
  'q10': { name: 'Quận 10', coords: [10.7715, 106.6677] },
  'q.10': { name: 'Quận 10', coords: [10.7715, 106.6677] },
  'quận 11': { name: 'Quận 11', coords: [10.7674, 106.6508] },
  'quan 11': { name: 'Quận 11', coords: [10.7674, 106.6508] },
  'q11': { name: 'Quận 11', coords: [10.7674, 106.6508] },
  'q.11': { name: 'Quận 11', coords: [10.7674, 106.6508] },
  'quận 12': { name: 'Quận 12', coords: [10.8672, 106.6413] },
  'quan 12': { name: 'Quận 12', coords: [10.8672, 106.6413] },
  'q12': { name: 'Quận 12', coords: [10.8672, 106.6413] },
  'q.12': { name: 'Quận 12', coords: [10.8672, 106.6413] },
  'bình thạnh': { name: 'Bình Thạnh', coords: [10.8106, 106.7091] },
  'binh thanh': { name: 'Bình Thạnh', coords: [10.8106, 106.7091] },
  'bthanh': { name: 'Bình Thạnh', coords: [10.8106, 106.7091] },
  'b.thanh': { name: 'Bình Thạnh', coords: [10.8106, 106.7091] },
  'thủ đức': { name: 'Thủ Đức', coords: [10.8494, 106.7537] },
  'thu duc': { name: 'Thủ Đức', coords: [10.8494, 106.7537] },
  'tp thủ đức': { name: 'Thủ Đức', coords: [10.8494, 106.7537] },
  'tp thu duc': { name: 'Thủ Đức', coords: [10.8494, 106.7537] },
  'gò vấp': { name: 'Gò Vấp', coords: [10.8387, 106.6653] },
  'go vap': { name: 'Gò Vấp', coords: [10.8387, 106.6653] },
  'phú nhuận': { name: 'Phú Nhuận', coords: [10.7992, 106.6806] },
  'phu nhuan': { name: 'Phú Nhuận', coords: [10.7992, 106.6806] },
  'tân bình': { name: 'Tân Bình', coords: [10.8015, 106.6534] },
  'tan binh': { name: 'Tân Bình', coords: [10.8015, 106.6534] },
  'tân phú': { name: 'Tân Phú', coords: [10.7924, 106.6284] },
  'tan phu': { name: 'Tân Phú', coords: [10.7924, 106.6284] },
  'bình tân': { name: 'Bình Tân', coords: [10.7653, 106.6039] },
  'binh tan': { name: 'Bình Tân', coords: [10.7653, 106.6039] },
  'nhà bè': { name: 'Nhà Bè', coords: [10.6582, 106.7289] },
  'nha be': { name: 'Nhà Bè', coords: [10.6582, 106.7289] },
  'hóc môn': { name: 'Hóc Môn', coords: [10.8841, 106.5912] },
  'hoc mon': { name: 'Hóc Môn', coords: [10.8841, 106.5912] },
  'bình chánh': { name: 'Bình Chánh', coords: [10.6874, 106.5939] },
  'binh chanh': { name: 'Bình Chánh', coords: [10.6874, 106.5939] },
  'củ chi': { name: 'Củ Chi', coords: [10.9733, 106.4939] },
  'cu chi': { name: 'Củ Chi', coords: [10.9733, 106.4939] },
  'cần giờ': { name: 'Cần Giờ', coords: [10.4114, 106.9546] },
  'can gio': { name: 'Cần Giờ', coords: [10.4114, 106.9546] },
};

const SORTED_DISTRICT_KEYS = Object.keys(DISTRICT_VARIANTS).sort((a, b) => b.length - a.length);

const STOP_WORDS = new Set([
  'tìm', 'cần', 'mua', 'bán', 'nhà', 'căn', 'hộ', 'chung', 'cư', 'ở', 'gần', 'tại',
  'khu', 'vực', 'giá', 'tốt', 'đẹp', 'rẻ', 'và', 'hoặc', 'cho', 'thuê', 'với', 'các', 'những',
]);

function parsePriceValue(numStr: string, hasRuoi: boolean = false): number {
  let v = parseFloat(numStr.replace(',', '.'));
  if (hasRuoi) {
    v += 0.5;
  }
  return v * 1_000_000_000;
}

export function parseSearchIntent(query: string): Record<string, any> {
  const q = (query || '').toLowerCase().trim();
  const filters: Record<string, any> = {};

  // 1. District extraction (with full aliases, unaccented, and abbreviations)
  for (const key of SORTED_DISTRICT_KEYS) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^\\p{L}\\d])${escaped}(?:$|[^\\p{L}\\d])`, 'iu');
    if (regex.test(q)) {
      const match = DISTRICT_VARIANTS[key];
      filters.district = match.name;
      filters.district_coords = match.coords;
      break;
    }
  }

  // 2. Budget constraints (tỷ, tỏi, triệu, củ, rưỡi, ranges)
  const rangeMatch = q.match(/(?:từ|tu|trong khoảng|trong khoang|khoảng|khoang|tầm|tam|cỡ|co|dao động|dao dong)?\s*(\d+[.,]?\d*)\s*(?:đến|den|-)\s*(\d+[.,]?\d*)\s*(?:tỷ|ty|tỉ|ti|tỏi|toi)(?:$|[^\p{L}\d])/iu);
  if (rangeMatch) {
    filters.min_price = parseFloat(rangeMatch[1].replace(',', '.')) * 1_000_000_000;
    filters.max_price = parseFloat(rangeMatch[2].replace(',', '.')) * 1_000_000_000;
  } else {
    const underMatch = q.match(/(?:dưới|duoi|<|nhỏ hơn|nho hon|toi da|tối đa)\s*(\d+[.,]?\d*)\s*(?:(?:tỷ|ty|tỉ|ti|tỏi|toi)\s*(rưỡi|ruoi)|(?:tỷ|ty|tỉ|ti|tỏi|toi))(?:$|[^\p{L}\d])/iu);
    if (underMatch) {
      const hasRuoi = Boolean(underMatch[2]);
      filters.max_price = parsePriceValue(underMatch[1], hasRuoi);
    } else {
      const aboveMatch = q.match(/(?:trên|tren|>|lớn hơn|lon hon|toi thieu|tối thiểu)\s*(\d+[.,]?\d*)\s*(?:(?:tỷ|ty|tỉ|ti|tỏi|toi)\s*(rưỡi|ruoi)|(?:tỷ|ty|tỉ|ti|tỏi|toi))(?:$|[^\p{L}\d])/iu);
      if (aboveMatch) {
        const hasRuoi = Boolean(aboveMatch[2]);
        filters.min_price = parsePriceValue(aboveMatch[1], hasRuoi);
      } else {
        const aroundMatch = q.match(/(?:khoảng|khoang|tầm|tam|quanh|cỡ|co|giá|gia|tài chính|tai chinh)?\s*(\d+[.,]?\d*)\s*(?:(?:tỷ|ty|tỉ|ti|tỏi|toi)\s*(rưỡi|ruoi)|(?:tỷ|ty|tỉ|ti|tỏi|toi))(?:$|[^\p{L}\d])/iu);
        if (aroundMatch) {
          const hasRuoi = Boolean(aroundMatch[2]);
          const val = parsePriceValue(aroundMatch[1], hasRuoi);
          filters.min_price = val * 0.85;
          filters.max_price = val * 1.15;
          filters.target_price = val;
        }
      }
    }
  }

  const trieuMatch = q.match(/(?:khoảng|khoang|tầm|tam|dưới|duoi|<)?\s*(\d+[.,]?\d*)\s*(?:triệu|trieu|củ|cu|\btr\b)(?:$|[^\p{L}\d])/iu);
  if (trieuMatch && !filters.min_price && !filters.max_price) {
    const val = parseFloat(trieuMatch[1].replace(',', '.')) * 1_000_000;
    filters.max_price = val * 1.2;
  }

  // 3. Bedrooms constraint (2pn, 3 phòng ngủ, 3 phong ngur)
  const bedMatch = q.match(/(\d+)\s*(?:phòng ngủ|phong ngu|phong ngur|pn)(?:$|[^\p{L}\d])/iu);
  if (bedMatch) {
    filters.bedrooms = parseInt(bedMatch[1], 10);
  }

  // 4. Property type constraint with Negative Guard and Typo / Slang normalization
  const isNegated = (phrase: string, text: string) => {
    const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(?:không|khong|chẳng|chang|chả|cha|trừ|tru|đừng|dung|né|ne|bỏ|bo|ngoài|ngoai|khác|khac)\\s+(?:thích\\s+|cần\\s+|phải\\s+|muốn\\s+)?(?:lấy\\s+|mua\\s+|tìm\\s+|ở\\s+)?(?:là\\s+)?${esc}`, 'iu');
    return pattern.test(text);
  };

  const typeMapping: [string[], string][] = [
    [['căn hộ', 'can ho', 'cawn họ', 'cawn ho', 'chung cư', 'chung cu', 'chugn cư', 'chugn cu', 'condo', 'chcc'], 'APARTMENT'],
    [['biệt thự', 'biet thu', 'villa'], 'VILLA'],
    [['đất nền', 'dat nen', 'đất thổ cư', 'dat tho cu', 'đất', 'dat'], 'LAND'],
    [['nhà phố', 'nha pho', 'nhà riêng', 'nha rieng', 'nhà hẻm', 'nha hem', 'nhà hèm', 'nhà mặt tiền', 'nha mat tien', 'nhà nát', 'nha nat', 'nhà hxh', 'nhà hxt', 'nhà nở hậu', 'nhà', 'nha'], 'HOUSE'],
  ];

  // Studio unit check
  if (/\bstudio\b/i.test(q)) {
    filters.property_type = 'APARTMENT';
    if (!filters.bedrooms) {
      filters.bedrooms = 1;
    }
  }

  // Handle 'nhà đất' (general houses / real estate, not pure land)
  if (/\b(?:nhà đất|nha dat)\b/iu.test(q)) {
    filters.property_type = 'HOUSE';
  }

  // CHDV (căn hộ dịch vụ) modifier when looking for houses to operate CHDV
  if (/nhà\s+.*(?:căn hộ dịch vụ|chdv)/i.test(q)) {
    filters.property_type = 'HOUSE';
  }

  for (const [keywords, pType] of typeMapping) {
    for (const kw of keywords) {
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const kwRegex = new RegExp(`(?:^|[^\\p{L}\\d])${esc}(?:$|[^\\p{L}\\d])`, 'iu');
      if (kwRegex.test(q)) {
        if (isNegated(kw, q)) {
          filters.excluded_property_type = pType;
        } else if (!filters.property_type) {
          if (['nhà', 'nha'].includes(kw) && ['xe máy', 'thời tiết'].some((x) => q.includes(x))) {
            continue;
          }
          filters.property_type = pType;
        }
        break;
      }
    }
  }

  // 5. Multi POI categories & specific POI name intent
  const detectedCategories: string[] = [];
  if (['bệnh viện', 'benh vien', 'bv', 'y tế', 'y te', 'chợ rẫy', 'cho ray', 'vinmec', 'từ dũ', 'tu du', 'y dược', 'y duoc'].some((k) => q.includes(k))) {
    detectedCategories.push('HOSPITAL');
  }
  if (['trường', 'truong', 'đại học', 'dai hoc', 'học viện', 'hoc vien', 'bách khoa', 'bach khoa', 'rmit', 'vinschool', 'tiểu học', 'thcs', 'thpt'].some((k) => q.includes(k))) {
    detectedCategories.push('SCHOOL');
  }
  if (/\b(?:chợ|siêu thị|sieu thi|bến thành|ben thanh|coopmart|winmart|circle\s*k|circlek|family\s*mart|familymart|family\s*mark|7-eleven|7\s*eleven|gs25|ministop|bách hóa xanh|bach hoa xanh)\b/i.test(q) && !['cho thuê', 'cho thue'].some((ct) => q.includes(ct))) {
    detectedCategories.push('MARKET');
  }
  if (['trung tâm thương mại', 'tttm', 'mall', 'vincom', 'landmark 81', 'landmark', 'crescent mall'].some((k) => q.includes(k))) {
    detectedCategories.push('MALL');
  }
  if (['công viên', 'cong vien', 'tao đàn', 'tao dan', 'gia định', 'gia dinh'].some((k) => q.includes(k))) {
    detectedCategories.push('PARK');
  }
  if (['bến xe', 'ben xe', 'ga metro', 'metro', 'sân bay', 'san bay', 'phi trường'].some((k) => q.includes(k))) {
    detectedCategories.push('BUS_STATION');
  }

  if (detectedCategories.length > 0) {
    filters.poi_categories = detectedCategories;
    filters.poi_intent = detectedCategories[0]; // backward compatibility
  }

  // Detect specific POI name if mentioned
  const specificPoiCandidates = [
    'sân bay tân sơn nhất', 'san bay tan son nhat', 'tân sơn nhất', 'tan son nhat',
    'bách khoa', 'bach khoa', 'chợ rẫy', 'cho ray', 'từ dũ', 'tu du', 'y dược', 'y duoc',
    'rmit', 'vinmec', 'bến thành', 'ben thanh', 'landmark 81', 'landmark', 'vincom', 'tao đàn', 'tao dan',
    'circle k', 'circlek', 'family mart', 'familymart', 'family mark', '7-eleven', '7 eleven', 'gs25', 'winmart'
  ];
  for (const cand of specificPoiCandidates) {
    if (q.includes(cand)) {
      if (cand === 'family mark') {
        filters.poi_name = 'FamilyMart';
      } else if (cand.includes('tân sơn nhất') || cand.includes('tan son nhat')) {
        filters.poi_name = 'Sân bay Quốc tế Tân Sơn Nhất';
      } else {
        filters.poi_name = cand;
      }
      break;
    }
  }

  // 6. Direction & Legal Status & Area constraints
  if (['đông nam', 'dong nam'].some((k) => q.includes(k))) filters.direction = 'DONG_NAM';
  else if (['tây nam', 'tay nam'].some((k) => q.includes(k))) filters.direction = 'TAY_NAM';
  else if (['đông bắc', 'dong bac'].some((k) => q.includes(k))) filters.direction = 'DONG_BAC';
  else if (['tây bắc', 'tay bac'].some((k) => q.includes(k))) filters.direction = 'TAY_BAC';
  else if (/\bhướng đông\b|huong dong/i.test(q)) filters.direction = 'DONG';
  else if (/\bhướng tây\b|huong tay/i.test(q)) filters.direction = 'TAY';
  else if (/\bhướng nam\b|huong nam/i.test(q)) filters.direction = 'NAM';
  else if (/\bhướng bắc\b|huong bac/i.test(q)) filters.direction = 'BAC';

  if (['sổ hồng', 'so hong', 'sổ hồng riêng', 'so hong rieng'].some((k) => q.includes(k))) filters.legal_status = 'SO_HONG';
  else if (['sổ đỏ', 'so do', 'sổ đỏ chính chủ'].some((k) => q.includes(k))) filters.legal_status = 'SO_DO';
  else if (['hđmb', 'hdmb', 'hợp đồng mua bán'].some((k) => q.includes(k))) filters.legal_status = 'HOP_DONG_MUA_BAN';

  const areaRangeMatch = q.match(/(?:diện tích|dt|khoảng|từ)?\s*(\d+[.,]?\d*)\s*(?:đến|-)\s*(\d+[.,]?\d*)\s*(?:m2|m²|mét vuông)/iu);
  if (areaRangeMatch) {
    filters.min_area = parseFloat(areaRangeMatch[1].replace(',', '.'));
    filters.max_area = parseFloat(areaRangeMatch[2].replace(',', '.'));
  } else {
    const areaMinMatch = q.match(/(?:trên|>|lớn hơn|tối thiểu|dt\s*trên)\s*(\d+[.,]?\d*)\s*(?:m2|m²|mét vuông)/iu);
    if (areaMinMatch) {
      filters.min_area = parseFloat(areaMinMatch[1].replace(',', '.'));
    }
  }

  return filters;
}

export interface SearchBranch {
  property_type?: string | null;
  district?: string | null;
  min_price?: number | null;
  max_price?: number | null;
  target_price?: number | null;
  bedrooms?: number | null;
  min_area?: number | null;
  max_area?: number | null;
  direction?: string | null;
  legal_status?: string | null;
  excluded_property_type?: string | null;
  poi_categories?: string[] | null;
  poi_name?: string | null;
  poi_intent?: string | null;
  semantic_keywords?: string;
}

export interface LLMSearchDecision {
  intent_type: 'SINGLE' | 'DISJUNCTIVE_OR' | 'OUT_OF_DOMAIN';
  summary?: string;
  branches: SearchBranch[];
}

export async function parseSearchIntentWithLLM(query: string): Promise<LLMSearchDecision> {
  const q = (query || '').trim();
  if (!q) {
    return { intent_type: 'SINGLE', branches: [] };
  }

  const systemPrompt = `You are the Core Real Estate AI Decision Engine for Geo-Estate TP.HCM.
Analyze the user's Vietnamese search query and extract structured search criteria into strict JSON.

Rules:
1. Handle Vietnamese slang & currency:
   - 'tỏi' = 1,000,000,000 VND. 'củ' = 1,000,000 VND.
   - '4 tỏi rưỡi' = 4,500,000,000 VND.
   - '5 tỷ', 'tầm 5 tỷ', 'khoảng 5 tỷ': ALWAYS set target_price: 5,000,000,000, min_price: 4,250,000,000, max_price: 5,750,000,000 (15% tolerance window around target).
   - 'trong khoảng 3 - 7 tỷ', 'từ 3 đến 7 tỷ' = min 3,000,000,000, max 7,000,000,000.
   - 'dưới 5 tỷ' = max 5,000,000,000, target 5,000,000,000.
   - 'trên 10 tỷ' = min 10,000,000,000.
2. District abbreviations:
   - 'q1' -> 'Quận 1', 'q2' -> 'Quận 2', 'q7' -> 'Quận 7', 'bthanh' -> 'Bình Thạnh', 'go vap' -> 'Gò Vấp', 'phú nhuận' -> 'Phú Nhuận', 'thủ đức' -> 'Thủ Đức', etc.
3. Property types:
   - 'chugn cư', 'cawn họ', 'chcc', 'condo', 'căn hộ' -> 'APARTMENT'
   - 'nhà phố', 'nhà hxh', 'nhà nát', 'nhà đất', 'nhà' -> 'HOUSE'
   - 'biệt thự', 'villa' -> 'VILLA'
   - 'đất nền', 'đất thổ cư', 'đất' -> 'LAND'
4. Negative exclusion:
   - 'đừng lấy chung cư', 'né chung cư', 'không mua căn hộ' -> excluded_property_type: 'APARTMENT'
   - 'không lấy nhà phố' -> excluded_property_type: 'HOUSE'
   - 'trừ đất nền' -> excluded_property_type: 'LAND'
5. Multi-POI intent & nearby amenities:
   - 'poi_categories': Array of enum ['SCHOOL', 'HOSPITAL', 'MARKET', 'MALL', 'PARK', 'BUS_STATION'].
     If query mentions one or MULTIPLE amenities (e.g. 'gần trường học và bệnh viện', 'gần chợ với công viên'), extract ALL into the array! Example: ['SCHOOL', 'HOSPITAL'].
   - 'poi_name': If user mentions a specific landmark, airport, station or named school/hospital/mall (e.g. 'Sân bay Tân Sơn Nhất', 'Đại học Bách Khoa', 'BV Chợ Rẫy', 'Landmark 81', 'RMIT', 'Vincom Đồng Khởi', 'Chợ Bến Thành'), extract it as string, otherwise null.
6. Orientation, Legal Status & Area:
   - 'direction': 'DONG' | 'TAY' | 'NAM' | 'BAC' | 'DONG_NAM' | 'DONG_BAC' | 'TAY_NAM' | 'TAY_BAC' | null.
   - 'legal_status': 'SO_HONG' | 'SO_DO' | 'HOP_DONG_MUA_BAN' | 'DANG_CHO_SO' | null.
   - 'min_area', 'max_area': numbers in m² or null.
7. Disjunctive logic (OR):
   - When user specifies alternative conditions connected by 'hoặc', 'hay', or 'or' (e.g. '5 PN ở Gò Vấp hoặc 3 PN ở Phú Nhuận'), create multiple independent branches in the 'branches' array! Set intent_type = 'DISJUNCTIVE_OR'.
   - Global constraints (such as overall budget or property type like 'nhà ở ... tầm 7 tỷ') must apply to ALL branches unless overridden by a branch-specific constraint!
8. Out of Domain:
   - If query is about motorbikes, cars, weather, football, cooking, or completely unrelated to real estate, set intent_type = 'OUT_OF_DOMAIN'.
   - CRITICAL: Proper nouns, building/project names, compound brand names (e.g. 'Makoawez', 'Vinhomes', 'Akari', 'Masteri', 'Novaland', 'Ehome') are VALID real estate search queries! NEVER mark them as OUT_OF_DOMAIN! Classify them as intent_type = 'SINGLE' with semantic_keywords set to the project name.

Respond STRICTLY with raw JSON:
{
  "intent_type": "SINGLE" | "DISJUNCTIVE_OR" | "OUT_OF_DOMAIN",
  "summary": "Brief summary",
  "branches": [
    {
      "property_type": "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | null,
      "district": string | null,
      "min_price": number | null,
      "max_price": number | null,
      "target_price": number | null,
      "bedrooms": integer | null,
      "min_area": number | null,
      "max_area": number | null,
      "direction": string | null,
      "legal_status": string | null,
      "excluded_property_type": "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | null,
      "poi_categories": string[] | null,
      "poi_name": string | null,
      "poi_intent": string | null,
      "semantic_keywords": string
    }
  ]
}`;

  try {
    const raw = await callOpenRouter([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Parse this search query: "${q}"` },
    ], { jsonMode: true });

    if (raw) {
      const clean = raw.replace(/```json\s*|\s*```/g, '').trim();
      const parsed = JSON.parse(clean);
      if (parsed && Array.isArray(parsed.branches)) {
        return parsed;
      }
    }
  } catch (err: any) {
    console.error('[LLM Search Parser Error]:', err.message);
  }

  // Defensive fallback if OpenRouter is unreachable
  const fb = parseSearchIntent(q);
  return {
    intent_type: 'SINGLE',
    summary: 'Fallback rule parsed',
    branches: [
      {
        property_type: fb.property_type || null,
        district: fb.district || null,
        min_price: fb.min_price || null,
        max_price: fb.max_price || null,
        target_price: fb.target_price || null,
        bedrooms: fb.bedrooms || null,
        min_area: fb.min_area || null,
        max_area: fb.max_area || null,
        direction: fb.direction || null,
        legal_status: fb.legal_status || null,
        excluded_property_type: fb.excluded_property_type || null,
        poi_categories: fb.poi_categories || (fb.poi_intent ? [fb.poi_intent] : null),
        poi_name: fb.poi_name || null,
        poi_intent: fb.poi_intent || null,
        semantic_keywords: q,
      },
    ],
  };
}

export function calculateTextSemanticScore(query: string, title: string, description: string, address: string = ''): number {
  const qLower = (query || '').toLowerCase().trim();
  const titleLower = (title || '').toLowerCase();
  const descLower = (description || '').toLowerCase();
  const addrLower = (address || '').toLowerCase();

  const words = qLower.match(/\p{L}+/gu) || [];
  const coreTokens = words.filter((w) => !STOP_WORDS.has(w));
  const corePhrase = coreTokens.join(' ');

  if (corePhrase && corePhrase.length >= 2) {
    if (titleLower.includes(corePhrase)) return 1.0;
    if (addrLower.includes(corePhrase)) return 0.95;
    if (descLower.includes(corePhrase)) return 0.85;
  }

  const qSet = new Set(coreTokens.length > 0 ? coreTokens : words);
  const docTokens = (`${titleLower} ${descLower} ${addrLower}`).match(/\p{L}+/gu) || [];
  const docSet = new Set(docTokens);

  if (qSet.size === 0 || docSet.size === 0) return 0.0;

  let overlap = 0;
  for (const w of qSet) {
    if (docSet.has(w)) overlap++;
  }

  return Number(Math.min(1.0, overlap / qSet.size).toFixed(3));
}

export interface NearestPoiInfo {
  category: string;
  name: string;
  distance_meters: number;
}

export interface HybridSearchParams {
  query?: string;
  lat?: number;
  lon?: number;
  radius_meters?: number;
  min_price?: number;
  max_price?: number;
  target_price?: number;
  min_bedrooms?: number;
  min_bathrooms?: number;
  min_area?: number;
  max_area?: number;
  property_type?: string;
  exclude_property_type?: string;
  direction?: string;
  legal_status?: string;
  district?: string;
  poi_categories?: string[];
  poi_name?: string;
  sort_by?: string;
  limit?: number;
  offset?: number;
  skip_llm?: boolean;
}

export interface SearchResultItem {
  id: string;
  title: string;
  description: string;
  price: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  property_type: string;
  address: string;
  latitude: number;
  longitude: number;
  thumbnail_url: string | null;
  ranking_score: number;
  semantic_score: number;
  distance_score: number;
  freshness_score: number;
  distance_meters: number | null;
  nearbyPoiCount?: number;
  nearest_pois?: NearestPoiInfo[];
  nearest_poi?: NearestPoiInfo | null;
  photo_completeness_score?: number;
}

export function buildBranchesFilterCondition(
  branches: SearchBranch[],
  explicitParams: HybridSearchParams = {},
  startIndex: number = 1
): { whereClause: string; queryParams: any[]; branchClauses: string[] } {
  const queryParams: any[] = [];
  let pIdx = startIndex;
  const branchClauses: string[] = [];

  for (const b of branches) {
    const subConds: string[] = [];

    const minPrice = b.min_price || (branches.length === 1 ? explicitParams.min_price : null);
    const maxPrice = b.max_price || (branches.length === 1 ? explicitParams.max_price : null);
    const bedrooms = b.bedrooms || (branches.length === 1 ? explicitParams.min_bedrooms : null);
    const propType = b.property_type || (branches.length === 1 ? explicitParams.property_type : null);
    const excludedPropType = b.excluded_property_type || (branches.length === 1 ? explicitParams.exclude_property_type : null);
    const district = b.district || (branches.length === 1 ? explicitParams.district : null);
    const minArea = b.min_area || (branches.length === 1 ? explicitParams.min_area : null);
    const maxArea = b.max_area || (branches.length === 1 ? explicitParams.max_area : null);
    const direction = b.direction || (branches.length === 1 ? explicitParams.direction : null);
    const legalStatus = b.legal_status || (branches.length === 1 ? explicitParams.legal_status : null);

    if (minPrice) {
      queryParams.push(minPrice);
      subConds.push(`l.price >= $${pIdx++}`);
    }
    if (maxPrice) {
      queryParams.push(maxPrice);
      subConds.push(`l.price <= $${pIdx++}`);
    }
    if (bedrooms) {
      queryParams.push(bedrooms);
      subConds.push(`l.bedrooms >= $${pIdx++}`);
    }
    if (propType) {
      queryParams.push(propType);
      subConds.push(`l.property_type = $${pIdx++}`);
    } else if (excludedPropType) {
      queryParams.push(excludedPropType);
      subConds.push(`l.property_type != $${pIdx++}`);
    }
    if (minArea) {
      queryParams.push(minArea);
      subConds.push(`l.area >= $${pIdx++}`);
    }
    if (maxArea) {
      queryParams.push(maxArea);
      subConds.push(`l.area <= $${pIdx++}`);
    }
    if (direction) {
      queryParams.push(direction.toUpperCase());
      subConds.push(`l.direction = $${pIdx++}`);
    }
    if (legalStatus) {
      const lsUpper = legalStatus.toUpperCase();
      if (lsUpper === 'SO_HONG' || lsUpper === 'SO_DO') {
        // In Vietnamese real estate, both Sổ Hồng and Sổ Đỏ certify legal title deeds and are often used interchangeably
        subConds.push(`(l.legal_status = 'SO_HONG' OR l.legal_status = 'SO_DO')`);
      } else {
        queryParams.push(lsUpper);
        subConds.push(`l.legal_status = $${pIdx++}`);
      }
    }
    if (district) {
      const dTrim = district.trim().toLowerCase();
      if (dTrim.includes('thủ đức') || dTrim.includes('thu duc') || dTrim === 'quận 2' || dTrim === 'quan 2' || dTrim === 'q2' || dTrim === 'quận 9' || dTrim === 'quan 9' || dTrim === 'q9') {
        const dAliases = ['%thủ đức%', '%thu duc%', '%quận 2%', '%quan 2%', '%q.2%', '%quận 9%', '%quan 9%', '%q.9%'];
        const aliasConds: string[] = [];
        for (const alias of dAliases) {
          queryParams.push(alias);
          const aIdx = pIdx++;
          aliasConds.push(`(immutable_unaccent(l.address) ILIKE immutable_unaccent($${aIdx}) OR immutable_unaccent(l.title) ILIKE immutable_unaccent($${aIdx}))`);
        }
        subConds.push(`(${aliasConds.join(' OR ')})`);
      } else {
        queryParams.push(`%${district.trim()}%`);
        const dIdx = pIdx++;
        subConds.push(`(immutable_unaccent(l.address) ILIKE immutable_unaccent($${dIdx}) OR immutable_unaccent(l.title) ILIKE immutable_unaccent($${dIdx}))`);
      }
    }

    if (subConds.length > 0) {
      branchClauses.push(`(${subConds.join(' AND ')})`);
    }
  }

  let whereClause = '';
  if (branchClauses.length === 1) {
    whereClause = branchClauses[0];
  } else if (branchClauses.length > 1) {
    whereClause = `(${branchClauses.join(' OR ')})`;
  }

  return { whereClause, queryParams, branchClauses };
}


/**
 * Core Hybrid Search function used across the entire system:
 * 1. AI Search Bar (web-client homepage & map)
 * 2. AI Consultant Chatbot Tool
 * 3. Personalized Recommendation Engine
 */
export async function executeHybridSearch(params: HybridSearchParams): Promise<{
  query: string;
  extracted_filters: Record<string, any>;
  results: SearchResultItem[];
}> {
  const queryText = (params.query || '').trim();

  // Concurrently prefetch embedding while LLM intent parsing executes
  const embeddingPromise: Promise<number[] | null> =
    queryText && !params.skip_llm
      ? getEmbedding(queryText)
      : Promise.resolve(null);

  // 1. LLM Decision Parser (bóc tách intent, branches và domain validity)
  let llmDecision: LLMSearchDecision;
  if (queryText && !params.skip_llm) {
    llmDecision = await parseSearchIntentWithLLM(queryText);
  } else if (queryText) {
    const fb = parseSearchIntent(queryText);
    llmDecision = {
      intent_type: 'SINGLE',
      summary: 'Parsed by rule-based heuristic',
      branches: [
        {
          min_price: params.min_price || fb.min_price || null,
          max_price: params.max_price || fb.max_price || null,
          target_price: params.target_price || fb.target_price || null,
          bedrooms: params.min_bedrooms || fb.bedrooms || null,
          property_type: params.property_type || fb.property_type || null,
          district: params.district || fb.district || null,
          min_area: params.min_area || fb.min_area || null,
          max_area: params.max_area || fb.max_area || null,
          direction: params.direction || fb.direction || null,
          legal_status: params.legal_status || fb.legal_status || null,
          excluded_property_type: params.exclude_property_type || fb.excluded_property_type || null,
          poi_categories: params.poi_categories || fb.poi_categories || (fb.poi_intent ? [fb.poi_intent] : null),
          poi_name: params.poi_name || fb.poi_name || null,
          poi_intent: fb.poi_intent || null,
          semantic_keywords: queryText,
        },
      ],
    };
  } else {
    llmDecision = {
      intent_type: 'SINGLE',
      branches: [
        {
          min_price: params.min_price || null,
          max_price: params.max_price || null,
          bedrooms: params.min_bedrooms || null,
          property_type: params.property_type || null,
          district: params.district || null,
          semantic_keywords: undefined,
        },
      ],
    };
  }

  // 2. Out-of-domain handling: reject immediately if query is completely unrelated to real estate
  if (llmDecision.intent_type === 'OUT_OF_DOMAIN') {
    // Safety Net: Check if query contains any proper noun/keyword that actually exists in our database listings!
    // Often LLM thinks a unique project/building name (e.g. 'Makoawez') is gibberish or out-of-domain.
    const normalizedQ = queryText.trim().toLowerCase();
    let dbHasMatch = false;
    if (normalizedQ.length >= 2) {
      try {
        const testMatch = await db.query(
          `SELECT id FROM listings 
           WHERE status = 'PUBLISHED' 
             AND (
               LOWER(title) LIKE $1 
               OR LOWER(address) LIKE $1 
               OR LOWER(description) LIKE $1
             ) 
           LIMIT 1`,
          [`%${normalizedQ}%`]
        );
        if (testMatch.rows.length > 0) {
          dbHasMatch = true;
        }
      } catch (checkErr) {
        console.error('[Search Fallback Check Error]:', checkErr);
      }
    }

    if (dbHasMatch) {
      console.log(`[Search] Overriding OUT_OF_DOMAIN for "${queryText}" because matching listing exists in DB!`);
      llmDecision.intent_type = 'SINGLE';
      llmDecision.summary = `Tìm kiếm theo từ khóa dự án/tên riêng: ${queryText}`;
      llmDecision.branches = [
        {
          property_type: null,
          district: null,
          min_price: null,
          max_price: null,
          target_price: null,
          bedrooms: null,
          excluded_property_type: null,
          poi_intent: null,
          semantic_keywords: queryText,
        },
      ];
    } else {
      return {
        query: queryText,
        extracted_filters: {
          intent_type: 'OUT_OF_DOMAIN',
          summary: llmDecision.summary || 'Yêu cầu không thuộc phạm vi tìm kiếm bất động sản TP.HCM.',
          total_matched: 0,
          branches: [],
        },
        results: [],
      };
    }
  }

  let branches = llmDecision.branches;
  if (!branches || branches.length === 0) {
    branches = [
      {
        min_price: params.min_price || null,
        max_price: params.max_price || null,
        bedrooms: params.min_bedrooms || null,
        property_type: params.property_type || null,
        district: params.district || null,
      },
    ];
  }

  // Defensive guard: If target_price is provided (e.g. "5 tỷ") but min_price/max_price are not set by LLM,
  // apply a 15% tolerance window (e.g. 4.25 tỷ - 5.75 tỷ) to prevent absurd outliers (like 20 tỷ) from matching.
  for (const b of branches) {
    if (b.target_price && !b.min_price && !b.max_price) {
      b.min_price = Math.round(b.target_price * 0.85);
      b.max_price = Math.round(b.target_price * 1.15);
    } else if (b.target_price && !b.max_price) {
      b.max_price = Math.round(b.target_price * 1.15);
    }
  }

  // Thu thập tọa độ địa lý của các branches hoặc explicit coords & named POIs
  const branchCoords: [number, number][] = [];
  const requestedDistricts: string[] = [];

  // Identify if any specific POI name is requested (e.g. "Sân bay Tân Sơn Nhất", "Bách Khoa", "Chợ Rẫy", "Landmark 81")
  let specificPoiName = params.poi_name || branches.find((b) => b.poi_name)?.poi_name || null;
  let matchedPoi: { id: string; name: string; category: string; lat: number; lon: number } | null = null;

  if (specificPoiName) {
    if (specificPoiName.toLowerCase().includes('family mark')) {
      specificPoiName = 'FamilyMart';
    }
    try {
      const spClean = specificPoiName.trim();
      const spPattern = `%${spClean}%`;
      const spRes = await db.query(
        `SELECT id, ST_Y(location::geometry) as lat, ST_X(location::geometry) as lon, name, category 
         FROM pois 
         WHERE immutable_unaccent(name) ILIKE immutable_unaccent($1)
            OR to_tsvector('simple', immutable_unaccent(name)) @@ plainto_tsquery('simple', immutable_unaccent($2))
            OR similarity(immutable_unaccent(name), immutable_unaccent($2)) > 0.3
         ORDER BY 
           CASE 
             WHEN immutable_unaccent(name) ILIKE immutable_unaccent($1) THEN 0
             WHEN to_tsvector('simple', immutable_unaccent(name)) @@ plainto_tsquery('simple', immutable_unaccent($2)) THEN 1
             ELSE 2
           END,
           similarity(immutable_unaccent(name), immutable_unaccent($2)) DESC
         LIMIT 1`,
        [spPattern, spClean]
      );
      if (spRes.rows.length > 0) {
        const sp = spRes.rows[0];
        matchedPoi = {
          id: sp.id,
          name: sp.name,
          category: sp.category,
          lat: parseFloat(sp.lat),
          lon: parseFloat(sp.lon),
        };
        branchCoords.push([matchedPoi.lat, matchedPoi.lon]);
      }
    } catch (spErr) {
      console.error('[Specific POI Lookup Error]:', spErr);
    }
  }

  for (const b of branches) {
    if (b.district) {
      requestedDistricts.push(b.district);
      const dKey = b.district.toLowerCase().trim();
      if (DISTRICT_VARIANTS[dKey]) {
        branchCoords.push(DISTRICT_VARIANTS[dKey].coords);
      } else {
        for (const k of Object.keys(DISTRICT_VARIANTS)) {
          if (dKey.includes(k) || k.includes(dKey)) {
            branchCoords.push(DISTRICT_VARIANTS[k].coords);
            break;
          }
        }
      }
    }
  }

  // Collect target generic POI categories (e.g. ['SCHOOL', 'HOSPITAL'])
  const targetPoiCategories: string[] = Array.from(new Set([
    ...(params.poi_categories || []),
    ...branches.flatMap((b) => b.poi_categories || (b.poi_intent ? [b.poi_intent] : [])),
  ])).filter(Boolean);

  let refLat = params.lat;
  let refLon = params.lon;
  if (refLat == null && refLon == null && branchCoords.length > 0) {
    refLat = branchCoords[0][0];
    refLon = branchCoords[0][1];
  }

  // 3. Await query vector embedding (prefetched concurrently in step 1)
  let queryEmb: number[] | null = await embeddingPromise;

  // 4. Full-Text Search and lexical rank
  const words = queryText.toLowerCase().match(/\p{L}+/gu) || [];
  const coreTokens = words.filter((w) => !STOP_WORDS.has(w));
  const corePhrase = coreTokens.length >= 2 ? coreTokens.join(' ') : queryText.toLowerCase();

  let ftsSelect = '0.0 as fts_score, 3 as keyword_rank';
  const queryParams: any[] = [];
  let pIdx = 1;

  let embParamIdx = -1;
  if (queryEmb) {
    queryParams.push(`[${queryEmb.join(',')}]`);
    embParamIdx = pIdx++;
  }

  if (corePhrase && corePhrase.length >= 2) {
    queryParams.push(corePhrase); // $pIdx: for unaccent tsquery
    const ftsQueryIdx = pIdx++;
    queryParams.push(`%${corePhrase}%`); // $pIdx: for title like
    const kwTitleIdx = pIdx++;
    queryParams.push(corePhrase); // $pIdx: for unaccent search_vector @@
    const kwVectorIdx = pIdx++;
    queryParams.push(`%${corePhrase}%`); // $pIdx: for address like
    const kwAddrIdx = pIdx++;

    ftsSelect = `
      COALESCE(ts_rank(l.search_vector, plainto_tsquery('simple', immutable_unaccent($${ftsQueryIdx}))), 0.0) as fts_score,
      CASE 
        WHEN LOWER(l.title) LIKE $${kwTitleIdx} THEN 0
        WHEN l.search_vector @@ plainto_tsquery('simple', immutable_unaccent($${kwVectorIdx})) THEN 1
        WHEN LOWER(l.address) LIKE $${kwAddrIdx} THEN 2
        ELSE 3
      END as keyword_rank
    `;
  }

  const vectorSelect = embParamIdx !== -1
    ? `(1 - (l.embedding <=> $${embParamIdx}::vector)) as vector_similarity`
    : 'NULL as vector_similarity';

  // Multi-POI subquery for nearest POIs per category or specific named POI
  let poiSelect = 'NULL as nearest_pois';
  let poiCategoryParamIdx = -1;
  let specificPoiParamIdx = -1;
  if (matchedPoi) {
    queryParams.push(matchedPoi.id);
    const poiIdParamIdx = pIdx++;
    poiSelect = `(
      SELECT json_agg(np) FROM (
        SELECT 
          p.category,
          p.name,
          ROUND(ST_Distance(l.location::geography, p.location::geography))::int as distance_meters,
          0 as priority
        FROM pois p
        WHERE p.id = $${poiIdParamIdx}
        UNION ALL
        (
          SELECT 
            p2.category,
            p2.name,
            ROUND(ST_Distance(l.location::geography, p2.location::geography))::int as distance_meters,
            1 as priority
          FROM pois p2
          WHERE p2.id != $${poiIdParamIdx} AND ST_DWithin(l.location::geography, p2.location::geography, 3000)
          ORDER BY ST_Distance(l.location::geography, p2.location::geography) ASC
          LIMIT 3
        )
        ORDER BY priority ASC, distance_meters ASC
        LIMIT 4
      ) np
    ) as nearest_pois`;
  } else if (specificPoiName) {
    const poiSearchPattern = `%${specificPoiName.trim()}%`;
    const spClean = specificPoiName.trim();
    queryParams.push(poiSearchPattern, spClean);
    const pPatIdx = pIdx++;
    const pCleanIdx = pIdx++;
    poiSelect = `(
      SELECT json_agg(np) FROM (
        SELECT 
          p.category,
          p.name,
          ROUND(ST_Distance(l.location::geography, p.location::geography))::int as distance_meters
        FROM pois p
        WHERE immutable_unaccent(p.name) ILIKE immutable_unaccent($${pPatIdx})
           OR to_tsvector('simple', immutable_unaccent(p.name)) @@ plainto_tsquery('simple', immutable_unaccent($${pCleanIdx}))
           OR similarity(immutable_unaccent(p.name), immutable_unaccent($${pCleanIdx})) > 0.3
        ORDER BY ST_Distance(l.location::geography, p.location::geography) ASC
        LIMIT 3
      ) np
    ) as nearest_pois`;
  } else if (targetPoiCategories.length > 0) {
    queryParams.push(targetPoiCategories);
    poiCategoryParamIdx = pIdx++;
    poiSelect = `(
      SELECT json_agg(np) FROM (
        SELECT DISTINCT ON (p.category)
          p.category,
          p.name,
          ROUND(ST_Distance(l.location::geography, p.location::geography))::int as distance_meters
        FROM pois p
        WHERE p.category = ANY($${poiCategoryParamIdx}::text[])
        ORDER BY p.category, ST_Distance(l.location::geography, p.location::geography) ASC
        LIMIT 6
      ) np
    ) as nearest_pois`;
  } else {
    poiSelect = `(
      SELECT json_agg(np) FROM (
        SELECT DISTINCT ON (p.category)
          p.category,
          p.name,
          ROUND(ST_Distance(l.location::geography, p.location::geography))::int as distance_meters
        FROM pois p
        WHERE ST_DWithin(l.location::geography, p.location::geography, 3000)
        ORDER BY p.category, ST_Distance(l.location::geography, p.location::geography) ASC
        LIMIT 6
      ) np
    ) as nearest_pois`;
  }

  let sql = `
    SELECT 
      l.id, l.title, l.description, l.price, l.area, l.bedrooms, l.bathrooms,
      l.property_type, l.direction, l.legal_status, l.address, l.created_at,
      l.photo_completeness_score,
      ST_Y(l.location::geometry) as latitude,
      ST_X(l.location::geometry) as longitude,
      (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url,
      (SELECT COUNT(*)::int FROM pois p WHERE ST_DWithin(p.location::geography, l.location::geography, 3000)) as "nearbyPoiCount",
      ${poiSelect},
      ${vectorSelect},
      ${ftsSelect}
    FROM listings l
    WHERE l.status = 'PUBLISHED'
  `;

  // 5. Build dynamic Disjunctive/Conjunctive SQL from branches
  const { whereClause: branchesWhere, queryParams: branchParams, branchClauses } = buildBranchesFilterCondition(
    branches,
    params,
    pIdx
  );
  if (branchesWhere) {
    sql += ` AND ${branchesWhere}`;
    queryParams.push(...branchParams);
    pIdx += branchParams.length;
  }

  // 6. Ordering: When user searches for a specific location/POI, prioritize spatial distance over textual keywords
  const orderClauses: string[] = [];
  if (refLat != null && refLon != null && branchCoords.length <= 1) {
    queryParams.push(refLon, refLat);
    orderClauses.push(`ST_Distance(l.location::geography, ST_SetSRID(ST_MakePoint($${pIdx++}, $${pIdx++}), 4326)::geography) ASC`);
  } else if (matchedPoi) {
    queryParams.push(matchedPoi.id);
    orderClauses.push(`(
      SELECT ST_Distance(l.location::geography, p.location::geography)
      FROM pois p
      WHERE p.id = $${pIdx++}
    ) ASC NULLS LAST`);
  } else if (specificPoiName) {
    const spClean = specificPoiName.trim();
    queryParams.push(`%${spClean}%`, spClean);
    const pPatIdx = pIdx++;
    const pCleanIdx = pIdx++;
    orderClauses.push(`(
      SELECT MIN(ST_Distance(l.location::geography, p.location::geography))
      FROM pois p
      WHERE immutable_unaccent(p.name) ILIKE immutable_unaccent($${pPatIdx})
         OR to_tsvector('simple', immutable_unaccent(p.name)) @@ plainto_tsquery('simple', immutable_unaccent($${pCleanIdx}))
         OR similarity(immutable_unaccent(p.name), immutable_unaccent($${pCleanIdx})) > 0.3
    ) ASC NULLS LAST`);
  } else if (targetPoiCategories.length > 0 && poiCategoryParamIdx !== -1) {
    orderClauses.push(`(
      SELECT MIN(ST_Distance(l.location::geography, p.location::geography))
      FROM pois p
      WHERE p.category = ANY($${poiCategoryParamIdx}::text[])
    ) ASC NULLS LAST`);
  }
  if (corePhrase && corePhrase.length >= 2 && llmDecision.intent_type !== 'DISJUNCTIVE_OR') {
    orderClauses.push('keyword_rank ASC', 'fts_score DESC');
  }
  if (embParamIdx !== -1) {
    orderClauses.push(`(l.embedding <=> $${embParamIdx}::vector) ASC NULLS LAST`);
  }
  orderClauses.push('l.created_at DESC');

  sql += ` ORDER BY ${orderClauses.join(', ')} LIMIT ${Math.min(params.limit || 100, 100)}`;

  const res = await db.query(sql, queryParams);
  const rows = res.rows;

  const results: SearchResultItem[] = [];
  const now = new Date();
  const hasTextQuery = Boolean(queryText && queryText.length > 0);
  const hasHardFilter = branchClauses.length > 0;
  const primaryBranch = branches[0] || {};
  const isSpatialQuery = branchCoords.length > 0 || Boolean(specificPoiName) || targetPoiCategories.length > 0;

  for (const row of rows) {
    const lexScore = calculateTextSemanticScore(queryText, row.title, row.description, row.address || '');
    let vecScore: number | null = null;
    if (row.vector_similarity != null) {
      vecScore = Math.max(0, Math.min(1, parseFloat(row.vector_similarity)));
    }

    const ftsScore = Math.max(0, Math.min(1, parseFloat(row.fts_score || 0)));
    const kwRank = parseInt(row.keyword_rank ?? 3, 10);

    let semScore = 0;
    if (kwRank === 0) {
      semScore = 1.0;
    } else if (kwRank === 1) {
      semScore = Math.max(0.92, Math.max(lexScore, ftsScore), vecScore || 0);
    } else if (kwRank === 2) {
      semScore = 0.90;
    } else if (lexScore >= 0.8) {
      semScore = Math.max(lexScore, vecScore || 0, ftsScore);
    } else if (vecScore != null) {
      semScore = Number((0.5 * vecScore + 0.5 * Math.max(lexScore, ftsScore)).toFixed(3));
    } else {
      semScore = Math.max(lexScore, ftsScore);
    }

    // Do not discard listings in spatial / POI search just because the title doesn't contain the POI name
    if (hasTextQuery && !hasHardFilter && !isSpatialQuery && kwRank > 2 && semScore < 0.20) {
      continue;
    }

    let nearestPois: NearestPoiInfo[] = [];
    if (row.nearest_pois) {
      try {
        nearestPois = typeof row.nearest_pois === 'string' ? JSON.parse(row.nearest_pois) : row.nearest_pois;
      } catch (err) {
        nearestPois = [];
      }
    }

    let distMeters: number | null = null;
    let distScore = 0.8;

    const lat2 = parseFloat(row.latitude);
    const lon2 = parseFloat(row.longitude);

    if (matchedPoi) {
      // Find distance to the specific matched POI
      const poiMatch = nearestPois.find((p) => p.name === matchedPoi.name);
      if (poiMatch && typeof poiMatch.distance_meters === 'number') {
        distMeters = poiMatch.distance_meters;
      } else {
        const R = 6371000;
        const dLat = ((lat2 - matchedPoi.lat) * Math.PI) / 180;
        const dLon = ((lon2 - matchedPoi.lon) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((matchedPoi.lat * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        distMeters = Math.round(R * c);
      }
      if (distMeters != null) {
        distScore = Math.exp(-distMeters / 3500.0);
        if (distMeters <= 3000) {
          distScore = Math.min(1.0, distScore * 1.25);
        }
      }
    } else if (targetPoiCategories.length > 0 && nearestPois.length > 0) {
      // Multi-POI scoring: calculate proximity to each requested POI category
      const poiScores = targetPoiCategories.map((cat) => {
        const match = nearestPois.find((p) => p.category === cat);
        if (match && typeof match.distance_meters === 'number') {
          return Math.exp(-match.distance_meters / 2500.0);
        }
        return 0.1;
      });

      const avgPoiScore = poiScores.reduce((sum, s) => sum + s, 0) / targetPoiCategories.length;
      distScore = avgPoiScore;

      const validDists = nearestPois.map((p) => p.distance_meters).filter((d) => !isNaN(d));
      if (validDists.length > 0) {
        distMeters = Math.min(...validDists);
      }

      const allWithinRadius = targetPoiCategories.every((cat) => {
        const m = nearestPois.find((p) => p.category === cat);
        return m && m.distance_meters <= (params.radius_meters || 2500);
      });
      if (allWithinRadius) {
        distScore = Math.min(1.0, distScore * 1.15);
      }

      if (requestedDistricts.length > 0) {
        const addrLower = (row.address || '').toLowerCase();
        const titleLower = (row.title || '').toLowerCase();
        if (requestedDistricts.some((d) => addrLower.includes(d.toLowerCase()) || titleLower.includes(d.toLowerCase()))) {
          distScore = Math.min(1.0, distScore + 0.1);
        }
      }
    } else if (branchCoords.length > 0) {
      // Calculate minimum distance to any target branch center (e.g. named POI or district coords)
      let minDist = Infinity;
      const R = 6371000;
      for (const [cLat, cLon] of branchCoords) {
        const dLat = ((lat2 - cLat) * Math.PI) / 180;
        const dLon = ((lon2 - cLon) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((cLat * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const d = Math.round(R * c);
        if (d < minDist) minDist = d;
      }
      distMeters = minDist === Infinity ? null : minDist;
      if (distMeters != null) {
        distScore = Math.exp(-distMeters / 2500.0);
      }

      if (requestedDistricts.length > 0) {
        const addrLower = (row.address || '').toLowerCase();
        const titleLower = (row.title || '').toLowerCase();
        if (requestedDistricts.some((d) => addrLower.includes(d.toLowerCase()) || titleLower.includes(d.toLowerCase()))) {
          distScore = 1.0;
        }
      }
    } else if (refLat != null && refLon != null) {
      const R = 6371000;
      const dLat = ((lat2 - refLat) * Math.PI) / 180;
      const dLon = ((lon2 - refLon) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((refLat * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      distMeters = Math.round(R * c);
      distScore = Math.exp(-distMeters / 2500.0);
    }

    const createdAt = row.created_at ? new Date(row.created_at) : null;
    const daysDiff = createdAt ? Math.max(0, (now.getTime() - createdAt.getTime()) / (1000 * 3600 * 24)) : 10;
    const freshScore = Math.exp(-daysDiff / 30.0);

    let rankingScore = 0;
    if (matchedPoi) {
      rankingScore = 0.70 * distScore + 0.20 * semScore + 0.10 * freshScore;
    } else if (targetPoiCategories.length > 0 || branchCoords.length > 0 || (refLat != null && refLon != null)) {
      rankingScore = 0.45 * distScore + 0.45 * semScore + 0.1 * freshScore;
    } else if (hasTextQuery) {
      rankingScore = 0.6 * semScore + 0.25 * distScore + 0.15 * freshScore;
    } else {
      rankingScore = 0.5 * distScore + 0.5 * freshScore;
    }

    // Target Price Proximity Curve (smooth penalty for deviating from target price)
    const targetPrice = primaryBranch.target_price || params.target_price;
    if (targetPrice && targetPrice > 0) {
      const priceDiffRatio = Math.abs(parseFloat(row.price) - targetPrice) / targetPrice;
      const priceCloseness = Math.exp(-priceDiffRatio / 0.15);
      rankingScore = rankingScore * (0.8 + 0.2 * priceCloseness);
    }

    // Photo Completeness Tie-breaker (Damped Multiplier <= 8%)
    const completeness = row.photo_completeness_score != null ? parseInt(row.photo_completeness_score, 10) : 50;
    const visualMultiplier = 1 + 0.08 * (Math.max(0, Math.min(100, completeness)) / 100);
    rankingScore = Number(Math.min(1.0, Math.max(0, rankingScore * visualMultiplier)).toFixed(4));

    const nearestPoi = nearestPois.length > 0
      ? (matchedPoi
          ? nearestPois.find((p) => p.name === matchedPoi.name) || nearestPois[0]
          : nearestPois.reduce((closest, cur) => cur.distance_meters < closest.distance_meters ? cur : closest, nearestPois[0]))
      : null;

    results.push({
      id: String(row.id),
      title: row.title,
      description: row.description,
      price: parseFloat(row.price),
      area: parseFloat(row.area),
      bedrooms: parseInt(row.bedrooms, 10),
      bathrooms: parseInt(row.bathrooms, 10),
      property_type: row.property_type,
      address: row.address,
      latitude: parseFloat(row.latitude),
      longitude: parseFloat(row.longitude),
      thumbnail_url: row.thumbnail_url || null,
      ranking_score: Number(rankingScore.toFixed(4)),
      semantic_score: Number(semScore.toFixed(4)),
      distance_score: Number(distScore.toFixed(4)),
      freshness_score: Number(freshScore.toFixed(4)),
      photo_completeness_score: completeness,
      distance_meters: distMeters,
      nearbyPoiCount: row.nearbyPoiCount != null ? parseInt(row.nearbyPoiCount, 10) : 0,
      nearest_pois: nearestPois,
      nearest_poi: nearestPoi,
    });
  }

  // Final sorting
  const sortBy = (params.sort_by || '').toLowerCase().replace('-', '_');
  if (sortBy === 'price_asc') {
    results.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price_desc') {
    results.sort((a, b) => b.price - a.price);
  } else if (sortBy === 'area_desc') {
    results.sort((a, b) => b.area - a.area);
  } else if (sortBy === 'newest') {
    // Already ordered by created_at DESC
  } else {
    results.sort((a, b) => b.ranking_score - a.ranking_score);
  }

  return {
    query: queryText,
    extracted_filters: {
      intent_type: llmDecision.intent_type,
      summary: llmDecision.summary || null,
      branches: llmDecision.branches,
      district: primaryBranch.district || params.district || null,
      min_price: primaryBranch.min_price || params.min_price || null,
      max_price: primaryBranch.max_price || params.max_price || null,
      target_price: primaryBranch.target_price || params.target_price || null,
      bedrooms: primaryBranch.bedrooms || params.min_bedrooms || null,
      min_area: primaryBranch.min_area || params.min_area || null,
      max_area: primaryBranch.max_area || params.max_area || null,
      direction: primaryBranch.direction || params.direction || null,
      legal_status: primaryBranch.legal_status || params.legal_status || null,
      property_type: primaryBranch.property_type || params.property_type || null,
      excluded_property_type: primaryBranch.excluded_property_type || params.exclude_property_type || null,
      poi_categories: matchedPoi && !targetPoiCategories.includes(matchedPoi.category)
        ? [matchedPoi.category, ...targetPoiCategories]
        : targetPoiCategories,
      poi_name: matchedPoi ? matchedPoi.name : specificPoiName,
      poi_intent: matchedPoi ? matchedPoi.category : (targetPoiCategories[0] || null),
      total_matched: results.length,
    },
    results,
  };
}


// Route: POST /hybrid
searchRouter.post('/hybrid', async (req: Request, res: Response) => {
  try {
    const data = await executeHybridSearch(req.body);
    return res.json(data);
  } catch (err: any) {
    console.error('Hybrid Search Error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Route: POST /embed/:id
searchRouter.post('/embed/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const r = await db.query(
      `SELECT id, title, description, price, area, bedrooms, bathrooms, 
              property_type, legal_status, direction, address 
       FROM listings WHERE id = $1;`,
      [id]
    );
    if (r.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const row = r.rows[0];
    const priceTy = row.price ? `${(parseFloat(row.price) / 1e9).toFixed(2)} Tỷ VNĐ` : '';
    const descSnippet = (row.description || '').split(/\s+/).slice(0, 50).join(' ');
    const text = `Tiêu đề: ${row.title}. Loại: ${row.property_type}. Giá: ${priceTy}. Diện tích: ${row.area}m². Phòng ngủ: ${row.bedrooms} PN, ${row.bathrooms} WC. Pháp lý: ${row.legal_status}. Hướng: ${row.direction || 'Đang cập nhật'}. Vị trí: ${row.address}. Mô tả: ${descSnippet}`;

    const emb = await getEmbedding(text);
    if (!emb) {
      return res.status(502).json({ error: 'Failed to generate vector embedding from OpenRouter' });
    }

    await db.query('UPDATE listings SET embedding = $1::vector WHERE id = $2;', [
      `[${emb.join(',')}]`,
      id,
    ]);

    return res.json({ status: 'success', listing_id: id, dimension: emb.length });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});
