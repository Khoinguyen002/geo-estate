import { Router, Request, Response } from 'express';
import { callOpenRouter } from '../services/openrouter.js';
import { HCMC_DISTRICTS, DISTRICT_VARIANTS } from './search.js';

export const nlpRouter = Router();

export interface GeneratedImage {
  url: string;
  room_tag: string;
  caption: string;
  blur_score: number;
  is_blurry: boolean;
  is_recommended_thumbnail: boolean;
  suggested_order: number;
}

export const CURATED_PROPERTY_IMAGES: Record<string, GeneratedImage[]> = {
  APARTMENT: [
    {
      url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'FACADE',
      caption: 'Phối cảnh toà nhà căn hộ cao cấp sang trọng',
      is_recommended_thumbnail: true,
      blur_score: 480.0,
      is_blurry: false,
      suggested_order: 1,
    },
    {
      url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'LIVING_ROOM',
      caption: 'Phòng khách hiện đại, ánh sáng tự nhiên ngập tràn',
      is_recommended_thumbnail: false,
      blur_score: 450.0,
      is_blurry: false,
      suggested_order: 2,
    },
    {
      url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BEDROOM',
      caption: 'Phòng ngủ Master ấm cúng, thiết kế tinh tế',
      is_recommended_thumbnail: false,
      blur_score: 410.0,
      is_blurry: false,
      suggested_order: 3,
    },
    {
      url: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'KITCHEN',
      caption: 'Khu bếp tiện nghi đầy đủ trang thiết bị',
      is_recommended_thumbnail: false,
      blur_score: 420.0,
      is_blurry: false,
      suggested_order: 4,
    },
    {
      url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BALCONY',
      caption: 'Ban công thoáng mát với tầm nhìn bao trọn thành phố',
      is_recommended_thumbnail: false,
      blur_score: 395.0,
      is_blurry: false,
      suggested_order: 5,
    },
  ],
  HOUSE: [
    {
      url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'FACADE',
      caption: 'Mặt tiền nhà phố phong cách kiến trúc hiện đại',
      is_recommended_thumbnail: true,
      blur_score: 490.0,
      is_blurry: false,
      suggested_order: 1,
    },
    {
      url: 'https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'LIVING_ROOM',
      caption: 'Phòng khách bề thế, không gian sinh hoạt chung rộng rãi',
      is_recommended_thumbnail: false,
      blur_score: 460.0,
      is_blurry: false,
      suggested_order: 2,
    },
    {
      url: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BEDROOM',
      caption: 'Phòng ngủ ấm áp, sàn gỗ cao cấp đón ánh sáng',
      is_recommended_thumbnail: false,
      blur_score: 425.0,
      is_blurry: false,
      suggested_order: 3,
    },
    {
      url: 'https://images.unsplash.com/photo-1556909212-d5b604d0c90d?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'KITCHEN',
      caption: 'Không gian bếp ăn gia đình đầm ấm',
      is_recommended_thumbnail: false,
      blur_score: 415.0,
      is_blurry: false,
      suggested_order: 4,
    },
    {
      url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BALCONY',
      caption: 'Sân thượng thoáng mát, thích hợp trồng hoa ngắm cảnh',
      is_recommended_thumbnail: false,
      blur_score: 405.0,
      is_blurry: false,
      suggested_order: 5,
    },
  ],
  VILLA: [
    {
      url: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'FACADE',
      caption: 'Biệt thự đơn lập sân vườn hồ bơi phong cách resort',
      is_recommended_thumbnail: true,
      blur_score: 530.0,
      is_blurry: false,
      suggested_order: 1,
    },
    {
      url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'LIVING_ROOM',
      caption: 'Phòng khách siêu sang với nội thất nhập khẩu cao cấp',
      is_recommended_thumbnail: false,
      blur_score: 490.0,
      is_blurry: false,
      suggested_order: 2,
    },
    {
      url: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BEDROOM',
      caption: 'Phòng ngủ tổng thống view trọn vẹn sân vườn',
      is_recommended_thumbnail: false,
      blur_score: 440.0,
      is_blurry: false,
      suggested_order: 3,
    },
    {
      url: 'https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'BALCONY',
      caption: 'Khu vực sân vườn BBQ và thư giãn ngoài trời',
      is_recommended_thumbnail: false,
      blur_score: 470.0,
      is_blurry: false,
      suggested_order: 4,
    },
  ],
  LAND: [
    {
      url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'FACADE',
      caption: 'Lô đất vuông vức, hạ tầng đồng bộ, đường nhựa thông thoáng',
      is_recommended_thumbnail: true,
      blur_score: 490.0,
      is_blurry: false,
      suggested_order: 1,
    },
    {
      url: 'https://images.unsplash.com/photo-1524813686514-a57563d77d66?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'OTHER',
      caption: 'Khu dân cư hiện hữu, an ninh, tiềm năng phát triển mạnh',
      is_recommended_thumbnail: false,
      blur_score: 420.0,
      is_blurry: false,
      suggested_order: 2,
    },
  ],
  OFFICE: [
    {
      url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'FACADE',
      caption: 'Toà nhà văn phòng chuẩn thương mại hiện đại',
      is_recommended_thumbnail: true,
      blur_score: 470.0,
      is_blurry: false,
      suggested_order: 1,
    },
    {
      url: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1200&auto=format&fit=crop&q=80',
      room_tag: 'LIVING_ROOM',
      caption: 'Không gian làm việc mở, sàn vuông vức dễ bố trí',
      is_recommended_thumbnail: false,
      blur_score: 440.0,
      is_blurry: false,
      suggested_order: 2,
    },
  ],
};

export function geocodeDistrictCoords(text: string): [number, number] {
  const lower = (text || '').toLowerCase();
  for (const [dName, coords] of Object.entries(HCMC_DISTRICTS)) {
    if (lower.includes(dName)) {
      return coords;
    }
  }
  return [10.7769, 106.7009];
}

export function generateListingDescription(
  title: string,
  propType: string,
  price: number | null,
  area: number | null,
  bedrooms: number,
  bathrooms: number,
  address: string,
  direction?: string | null,
  legalStatus?: string | null
): string {
  const priceStr = price && price >= 1e9
    ? `${(price / 1e9).toFixed(2)} Tỷ VNĐ`
    : price
    ? `${(price / 1e6).toFixed(0)} Triệu VNĐ`
    : 'Thỏa thuận / Thương lượng';
  const areaStr = area ? `${area} m²` : 'Rộng rãi tiêu chuẩn';

  const directionMap: Record<string, string> = {
    DONG_NAM: 'Đông Nam (đón gió mát mẻ quanh năm, vượng khí sinh tài)',
    DONG_BAC: 'Đông Bắc (thoáng mát, đón nắng sớm dịu nhẹ)',
    TAY_NAM: 'Tây Nam (tài lộc hanh thông)',
    TAY_BAC: 'Tây Bắc (thông thoáng)',
    DONG: 'Chính Đông (sinh khí dồi dào)',
    TAY: 'Chính Tây (tầm nhìn hoàng hôn tuyệt đẹp)',
    NAM: 'Chính Nam (hướng mát, hợp phong thủy an cư)',
    BAC: 'Chính Bắc (yên bình, thoáng khí)',
  };
  const dirStr = directionMap[direction || ''] || 'Hướng phong thủy tốt, không gian chan hòa ánh sáng';

  const legalMap: Record<string, string> = {
    SO_HONG: 'Sổ hồng riêng chính chủ, pháp lý minh bạch 100%, sẵn sàng công chứng sang tên ngay trong ngày',
    SO_DO: 'Sổ đỏ trao tay, đất ở đô thị lâu dài, không tranh chấp hay quy hoạch',
    HOP_DONG_MUA_BAN: 'Hợp đồng mua bán trực tiếp chủ đầu tư, tiến độ thanh toán linh hoạt',
    DANG_CHO_SO: 'Hồ sơ pháp lý hoàn chỉnh, đang chờ nhận sổ đợt tới',
    KHAC: 'Pháp lý rõ ràng, đầy đủ hồ sơ giấy tờ hợp pháp',
  };
  const legalStr = legalMap[legalStatus || ''] || 'Pháp lý minh bạch, giao dịch an toàn';

  const typeName: Record<string, string> = {
    APARTMENT: 'Căn hộ chung cư cao cấp',
    HOUSE: 'Nhà phố khang trang hiện đại',
    VILLA: 'Biệt thự sang trọng đẳng cấp',
    LAND: 'Đất nền vị trí kim cương',
    OFFICE: 'Mặt bằng / Văn phòng thương mại',
  };
  const typeStr = typeName[propType] || 'Bất động sản chất lượng';

  return `✨ ${title.toUpperCase()} ✨

📍 VỊ TRÍ ĐẮC ĐỊA & KẾT NỐI KHÔNG GIAN:
• Tọa lạc tại: ${address}
• Kết nối giao thông thuận tiện, di chuyển nhanh chóng đến các trục đường huyết mạch, trung tâm thương mại và khu tài chính TP.HCM.
• Khu vực dân trí cao, môi trường sống văn minh, yên tĩnh và an ninh đảm bảo 24/7.

🏡 THÔNG SỐ KỸ THUẬT & THIẾT KẾ CÔNG NĂNG:
• Loại hình bất động sản: ${typeStr}
• Diện tích sử dụng: ${areaStr}
• Bố trí không gian tối ưu: ${bedrooms} Phòng ngủ - ${bathrooms} Phòng tắm/WC
• Hướng nhà: ${dirStr}
• Thiết kế hiện đại, tận dụng tối đa ánh sáng tự nhiên và gió trời thông thoáng, mang lại cảm giác thư thái cho gia chủ.

💎 TIỆN ÍCH NGOẠI KHU HOÀN HẢO:
• Trong bán kính 1 - 3km: Đầy đủ trường học các cấp, bệnh viện quốc tế, siêu thị, chợ dân sinh và các cụm công viên sinh thái xanh.
• Hệ thống giao thông đồng bộ, vỉa hè rộng rãi, khu vực không bị ngập nước.

📜 PHÁP LÝ & MỨC GIÁ:
• Mức giá chào bán: ${priceStr} (Ưu tiên thương lượng trực tiếp cho khách hàng thiện chí).
• Hiện trạng pháp lý: ${legalStr}.
• Hỗ trợ tư vấn vay vốn ngân hàng lên đến 70% giá trị với lãi suất ưu đãi.

📞 LIÊN HỆ XEM NHÀ & THƯƠNG LƯỢNG:
Quý khách hàng quan tâm vui lòng liên hệ ngay để nhận thông tin chi tiết và sắp xếp lịch xem nhà thực tế 24/7!`;
}

export function extractDistrictFromText(text: string): string {
  const lower = (text || '').toLowerCase();
  const sortedKeys = Object.keys(DISTRICT_VARIANTS).sort((a, b) => b.length - a.length);
  for (const k of sortedKeys) {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9à-ỹ])${escaped}([^a-z0-9à-ỹ]|$)`, 'i');
    if (regex.test(lower)) {
      return DISTRICT_VARIANTS[k].name;
    }
  }
  return 'TP.HCM';
}

export function extractLandmarkFromText(text: string): string | null {
  // Generic heuristic extraction: e.g. "sát X", "gần X", "đối diện X", "mặt tiền X"
  const m = text.match(/(?:sát|gần|đối diện|ngay cạnh|mặt tiền|trục đường)\s+([A-ZÀ-Ỹa-zà-ỹ0-9\s+]+?)(?=\s+(?:quận|q\d|diện tích|giá|phường|tp|,|\.|$))/i);
  if (m && m[1].trim().length > 3) {
    return m[1].trim();
  }
  return null;
}

export function fallbackRegexExtract(text: string): Record<string, any> {
  const lower = (text || '').toLowerCase();
  let propType = 'APARTMENT';
  const hasHouseSignals = [
    'nhà phố', 'nhà hẻm', 'nhà riêng', 'nhà 1 trệt', 'nhà mặt tiền',
    'nhà cấp 4', 'nhà nát', 'bán nhà', 'nhà hxh', 'nhà hxt', 'nhà đẹp',
    '1 trệt', '2 lầu', '3 lầu', '4 lầu', 'trệt lầu', 'sân để xe',
    'kết cấu'
  ].some((k) => lower.includes(k)) || /\bnhà\b/i.test(lower);

  const hasVillaSignals = ['biệt thự', 'villa'].some((k) => lower.includes(k));
  const hasOfficeSignals = ['văn phòng', 'tòa nhà', 'mặt bằng', 'shophouse'].some((k) => lower.includes(k));
  const hasLandSignals = ['đất nền', 'lô đất', 'đất vườn', 'bán đất', 'đất biệt thự', 'thửa đất'].some((k) => lower.includes(k)) ||
    (lower.includes('thổ cư') && !hasHouseSignals);
  const hasApartmentSignals = ['chung cư', 'căn hộ', 'condo', 'studio', 'penthouse', 'duplex'].some((k) => lower.includes(k));

  if (lower.includes('không lấy chung cư') || lower.includes('không lấy căn hộ')) {
    propType = 'HOUSE';
  } else if (hasVillaSignals) {
    propType = 'VILLA';
  } else if (hasOfficeSignals) {
    propType = 'OFFICE';
  } else if (hasHouseSignals) {
    propType = 'HOUSE';
  } else if (hasLandSignals) {
    propType = 'LAND';
  } else if (hasApartmentSignals) {
    propType = 'APARTMENT';
  } else if (lower.includes('đất')) {
    propType = 'LAND';
  }

  // Price
  let price: number | null = null;
  const priceTyRuoiMatch = lower.match(/(\d+)\s*(tỷ|ty|tỉ|tỏi)\s*rưỡi/);
  if (priceTyRuoiMatch) {
    price = parseFloat(priceTyRuoiMatch[1]) * 1_000_000_000 + 500_000_000;
  } else {
    const priceTyMatch = lower.match(/(\d+[.,]?\d*)\s*(tỷ|ty|tỉ|tỏi)/);
    if (priceTyMatch) {
      price = parseFloat(priceTyMatch[1].replace(',', '.')) * 1_000_000_000;
    } else {
      const priceTrMatch = lower.match(/(\d+[.,]?\d*)\s*(triệu|trieu|tr)/);
      if (priceTrMatch) {
        price = parseFloat(priceTrMatch[1].replace(',', '.')) * 1_000_000;
      }
    }
  }

  // Area
  let area: number | null = null;
  const areaMatch = lower.match(/(\d+[.,]?\d*)\s*(m2|m²|mét vuông)/);
  if (areaMatch) {
    area = parseFloat(areaMatch[1].replace(',', '.'));
  } else {
    const dimMatch = lower.match(/(\d+[.,]?\d*)\s*[x*]\s*(\d+[.,]?\d*)\s*m?/);
    if (dimMatch) {
      const w = parseFloat(dimMatch[1].replace(',', '.'));
      const l = parseFloat(dimMatch[2].replace(',', '.'));
      if (w > 0 && l > 0 && w * l < 10000) {
        area = Math.round(w * l * 10) / 10;
      }
    }
  }
  if (!area) {
    if (propType === 'APARTMENT') area = 70.0;
    else if (propType === 'HOUSE') area = 100.0;
    else if (propType === 'VILLA') area = 250.0;
  }

  // Bedrooms: Support range like "từ 4 đến 6 phòng ngủ" -> take base 4
  let bedrooms: number | null = null;
  const bedRangeMatch = lower.match(/(?:từ\s*)?(\d+)\s*(?:đến|-)\s*(\d+)\s*(pn|phòng ngủ|phong ngu)/);
  if (bedRangeMatch) {
    bedrooms = parseInt(bedRangeMatch[1], 10);
  } else {
    const bedMatch = lower.match(/(\d+)\s*(pn|phòng ngủ|phong ngu)/);
    if (bedMatch) bedrooms = parseInt(bedMatch[1], 10);
  }

  // Bathrooms
  let bathrooms: number | null = null;
  const bathRangeMatch = lower.match(/(?:từ\s*)?(\d+)\s*(?:đến|-)\s*(\d+)\s*(wc|toilet|phòng tắm|phong tam|nhà vệ sinh)/);
  if (bathRangeMatch) {
    bathrooms = parseInt(bathRangeMatch[1], 10);
  } else {
    const bathMatch = lower.match(/(\d+)\s*(wc|toilet|phòng tắm|phong tam|nhà vệ sinh)/);
    if (bathMatch) bathrooms = parseInt(bathMatch[1], 10);
  }

  // Direction (null if not explicitly mentioned)
  let direction: string | null = null;
  if (lower.includes('đông nam') || lower.includes('dong nam')) direction = 'DONG_NAM';
  else if (lower.includes('đông bắc') || lower.includes('dong bac')) direction = 'DONG_BAC';
  else if (lower.includes('tây nam') || lower.includes('tay nam')) direction = 'TAY_NAM';
  else if (lower.includes('tây bắc') || lower.includes('tay bac')) direction = 'TAY_BAC';
  else if (lower.includes('đông') || lower.includes('dong')) direction = 'DONG';
  else if (lower.includes('tây') || lower.includes('tay')) direction = 'TAY';
  else if (lower.includes('nam')) direction = 'NAM';
  else if (lower.includes('bắc') || lower.includes('bac')) direction = 'BAC';

  // Legal
  let legalStatus = 'SO_HONG';
  if (['sổ hồng', 'so hong', 'sh'].some((k) => lower.includes(k))) legalStatus = 'SO_HONG';
  else if (['sổ đỏ', 'so do', 'sd'].some((k) => lower.includes(k))) legalStatus = 'SO_DO';
  else if (['hđmb', 'hợp đồng mua bán'].some((k) => lower.includes(k))) legalStatus = 'HOP_DONG_MUA_BAN';
  else if (['chờ sổ', 'đang chờ'].some((k) => lower.includes(k))) legalStatus = 'DANG_CHO_SO';

  // District & Landmark
  const district = extractDistrictFromText(text);
  const landmark = extractLandmarkFromText(text);

  // Layout & Handover status
  let layoutType = 'STANDARD';
  if (/\bstudio\b/i.test(lower) || bedrooms === 0) layoutType = 'STUDIO';
  else if (/\bduplex\b/i.test(lower)) layoutType = 'DUPLEX';
  else if (/\bpenthouse\b/i.test(lower)) layoutType = 'PENTHOUSE';

  let handoverStatus = 'BASIC';
  if (/bàn giao thô|nhà thô|hoàn thiện mặt ngoài|thô bên trong/i.test(lower)) handoverStatus = 'RAW';
  else if (/full nội thất|đầy đủ nội thất|nội thất cao cấp|xách vali/i.test(lower)) handoverStatus = 'FULLY_FURNISHED';

  // Address
  let address = district === 'TP.HCM' ? 'TP. Hồ Chí Minh' : `${district}, TP. Hồ Chí Minh`;
  const addrMatch = lower.match(/(tại|địa chỉ|đường|quận|phường|tp\.?)\s*([^,.\n]+(?:,\s*[^,.\n]+)*)/);
  if (addrMatch) {
    address = addrMatch[0].trim().replace(/\b\w/g, (l) => l.toUpperCase());
  }

  // Title
  const firstLine = (text.split('\n')[0] || '').trim();
  const title = firstLine.length > 10 ? firstLine.slice(0, 80) : `Bán ${propType} ${address} - Giá tốt chính chủ`;

  const [lat, lon] = geocodeDistrictCoords(`${district} ${address} ${text}`);
  const desc = generateListingDescription(title, propType, price, area, bedrooms ?? 2, bathrooms ?? 2, address, direction, legalStatus);
  const suggestedImgs = CURATED_PROPERTY_IMAGES[propType] || CURATED_PROPERTY_IMAGES.APARTMENT;

  return {
    title,
    property_type: propType,
    layout_type: layoutType,
    handover_status: handoverStatus,
    price,
    area,
    bedrooms,
    bathrooms,
    direction,
    legal_status: legalStatus,
    district,
    landmark,
    address,
    latitude: lat,
    longitude: lon,
    generated_description: desc,
    raw_summary: text.slice(0, 200),
    suggested_images: suggestedImgs,
  };
}

// Route: POST /extract
nlpRouter.post('/extract', async (req: Request, res: Response) => {
  try {
    const rawText = (req.body?.raw_text || '').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'raw_text cannot be empty' });
    }

    if (req.body?.skip_llm === true) {
      return res.json(fallbackRegexExtract(rawText));
    }

    const prompt = `
    You are an expert AI Real Estate Agent in Vietnam. 
    Analyze this raw real estate post and extract/generate comprehensive structured listing data.
    Raw post:
    """${rawText}"""

    Instructions:
    1. Extract all basic fields (price, area, bedrooms, bathrooms, direction, legal_status, address).
       - Price: Convert Vietnamese slang properly (e.g. "4 tỏi rưỡi" = 4500000000 VND; "8.5 tỷ" = 8500000000 VND; "tỏi" = 1000000000 VND; "rưỡi" = +500000000).
       - Bedrooms/Bathrooms: If range like "từ 4 đến 6 phòng ngủ", set bedrooms to the base number 4. If suburban land or tear-down house without room info, set bedrooms and bathrooms to null.
       - Direction: If direction is not explicitly mentioned in the raw post, set direction to null. Do not hallucinate or guess direction.
       - Layout Type: If studio apartment or open space with 0 separate bedrooms, choose STUDIO. If 2-floor apartment, choose DUPLEX. If luxury top floor, choose PENTHOUSE. Otherwise STANDARD.
       - Handover Status: If raw delivery, rough interior, unfinished inside (bàn giao thô, nhà thô, hoàn thiện mặt ngoài), choose RAW. If fully furnished (full nội thất, đầy đủ đồ, xách vali vào ở), choose FULLY_FURNISHED. If basic, choose BASIC.
    2. Extract district:
       - Match any district in TP.HCM (e.g. "Quận 1", "Quận 2", "Quận 5", "Quận 7", "Quận 10", "Bình Thạnh", "Tân Bình", "Nhà Bè", etc.).
       - IMPORTANT: If no specific district is mentioned in the text, DEFAULT district to "TP.HCM".
    3. Extract landmark:
       - Extract specific POIs, hospitals, shopping malls, convenience stores, or apartment projects (e.g. "Circle K, WinMart", "Bệnh viện Chợ Rẫy", "Đường Lý Thường Kiệt", "Chung cư Sunrise City", "Masteri Thảo Điền, view sông", "Đường Hoàng Sa", "KDC Sadeco Phước Kiển"). If none, set to null.
    4. Create a compelling, professional title under 80 characters.
    5. GENERATE a comprehensive, persuasive, professional Vietnamese real estate description ('generated_description') organized with sections:
       - ✨ THÔNG TIN NỔI BẬT
       - 📍 VỊ TRÍ ĐẮC ĐỊA & KẾT NỐI
       - 🏡 THIẾT KẾ & CÔNG NĂNG
       - 💎 TIỆN ÍCH HOÀN HẢO
       - 📜 PHÁP LÝ & GIÁ BÁN
       - 📞 LIÊN HỆ XEM NHÀ

    Respond STRICTLY in valid JSON with this schema:
    {
        "title": "Compelling title under 80 chars",
        "property_type": "APARTMENT" | "HOUSE" | "VILLA" | "LAND" | "OFFICE",
        "layout_type": "STANDARD" | "STUDIO" | "DUPLEX" | "PENTHOUSE",
        "handover_status": "FULLY_FURNISHED" | "BASIC" | "RAW",
        "price": number in VND or null,
        "area": number in m2 or null,
        "bedrooms": integer or null,
        "bathrooms": integer or null,
        "district": string,
        "landmark": string or null,
        "direction": "DONG" | "TAY" | "NAM" | "BAC" | "DONG_NAM" | "DONG_BAC" | "TAY_NAM" | "TAY_BAC" | null,
        "legal_status": "SO_HONG" | "SO_DO" | "HOP_DONG_MUA_BAN" | "DANG_CHO_SO" | "KHAC" | null,
        "address": "Street, Ward, District, TP.HCM",
        "generated_description": "Full multi-paragraph professional description",
        "raw_summary": "1-2 sentence brief summary"
    }
    `;

    const messages: any[] = [
      { role: 'system', content: 'You are a professional JSON-only Vietnamese real estate agent.' },
      { role: 'user', content: prompt },
    ];

    const llmOutput = await callOpenRouter(messages, { jsonMode: true, maxTokens: 1500 });
    if (llmOutput) {
      try {
        const cleaned = llmOutput.replace(/```json\s*|\s*```/g, '').trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? jsonMatch[0] : cleaned;
        const parsed = JSON.parse(jsonStr);

        // LLM handles 100% of entity extraction natively (District, Landmark, Price, Rooms, etc.)
        if (!parsed.district || parsed.district.trim() === '' || parsed.district.toLowerCase() === 'không đề cập') {
          parsed.district = 'TP.HCM';
        }
        if (!parsed.layout_type) {
          parsed.layout_type = 'STANDARD';
        }
        if (!parsed.handover_status) {
          parsed.handover_status = 'BASIC';
        }

        const district = parsed.district || 'TP.HCM';
        const address = parsed.address || `${district}, TP. Hồ Chí Minh`;
        const [lat, lon] = geocodeDistrictCoords(`${district} ${address} ${rawText}`);
        parsed.latitude = lat;
        parsed.longitude = lon;

        const pType = parsed.property_type || 'APARTMENT';
        if (!parsed.generated_description) {
          parsed.generated_description = generateListingDescription(
            parsed.title || 'Bán BĐS',
            pType,
            parsed.price,
            parsed.area,
            parsed.bedrooms || 2,
            parsed.bathrooms || 2,
            address,
            parsed.direction,
            parsed.legal_status
          );
        }

        parsed.suggested_images = CURATED_PROPERTY_IMAGES[pType] || CURATED_PROPERTY_IMAGES.APARTMENT;
        return res.json(parsed);
      } catch (parseErr) {
        console.warn('[NLP Extract] JSON parse error, falling back to regex:', parseErr);
      }
    }

    return res.json(fallbackRegexExtract(rawText));
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Route: POST /generate-images
nlpRouter.post('/generate-images', async (req: Request, res: Response) => {
  const pType = (req.body?.property_type || 'APARTMENT').toUpperCase();
  const images = CURATED_PROPERTY_IMAGES[pType] || CURATED_PROPERTY_IMAGES.APARTMENT;
  return res.json({
    property_type: pType,
    images,
  });
});
