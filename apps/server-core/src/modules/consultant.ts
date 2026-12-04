import { Router, Request, Response } from 'express';
import { db } from '../db/index.js';
import { callOpenRouterAgent } from '../services/openrouter.js';
import { executeHybridSearch } from './search.js';

export const consultantRouter = Router();

const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_listings',
      description: 'Tìm kiếm các bất động sản trong cơ sở dữ liệu dựa trên nhiều tiêu chí (từ khóa, mức giá, khu vực quận/huyện, loại hình, diện tích, sắp xếp). Gọi tool này khi người dùng muốn tìm nhà, hỏi căn đắt nhất/rẻ nhất/lớn nhất, hoặc tìm theo tiêu chí.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Từ khóa tìm kiếm ngữ nghĩa hoặc vị trí (VD: ven sông, view Landmark, gần Metro)' },
          district: { type: 'string', description: 'Quận/Huyện tại TP.HCM (VD: Quận 1, Quận 7, Bình Thạnh, Thủ Đức)' },
          property_type: { type: 'string', enum: ['APARTMENT', 'HOUSE', 'VILLA', 'LAND'], description: 'Loại hình BĐS' },
          exclude_property_type: { type: 'string', enum: ['APARTMENT', 'HOUSE', 'VILLA', 'LAND'], description: 'Loại hình BĐS cần LOẠI TRỪ (khi user dùng câu phủ định VD: không lấy chung cư)' },
          min_price: { type: 'number', description: 'Giá tối thiểu (VNĐ)' },
          max_price: { type: 'number', description: 'Giá tối đa (VNĐ)' },
          min_bedrooms: { type: 'integer', description: 'Số phòng ngủ tối thiểu' },
          min_area: { type: 'number', description: 'Diện tích tối thiểu (m²)' },
          max_area: { type: 'number', description: 'Diện tích tối đa (m²)' },
          direction: { type: 'string', description: 'Hướng nhà/ban công (VD: DONG_NAM, TAY_BAC)' },
          legal_status: { type: 'string', description: 'Pháp lý (SO_HONG, SO_DO, HOP_DONG_MUA_BAN)' },
          poi_categories: {
            type: 'array',
            items: { type: 'string', enum: ['SCHOOL', 'HOSPITAL', 'MARKET', 'MALL', 'PARK', 'BUS_STATION'] },
            description: 'Danh sách các nhóm tiện ích cần gần (VD: ["SCHOOL", "HOSPITAL"])'
          },
          poi_name: { type: 'string', description: 'Tên địa danh/tiện ích cụ thể nếu có (VD: Đại học Bách Khoa, Chợ Rẫy, Landmark 81)' },
          sort_by: { type: 'string', enum: ['relevance', 'price_asc', 'price_desc', 'area_desc', 'newest'], description: 'Sắp xếp kết quả' },
          limit: { type: 'integer', description: 'Số lượng kết quả cần lấy (mặc định 4)' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_market_statistics',
      description: 'Tra cứu số liệu thống kê thị trường BĐS thực tế trong cơ sở dữ liệu: tổng số tin đang bán, giá thấp nhất/cao nhất/trung bình, đơn giá trung bình/m², các quận có nhiều nhà nhất.',
      parameters: {
        type: 'object',
        properties: {
          district: { type: 'string', description: 'Quận/Huyện cần xem thống kê' },
          property_type: { type: 'string', enum: ['APARTMENT', 'HOUSE', 'VILLA', 'LAND'], description: 'Loại hình BĐS' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_listing_details',
      description: 'Lấy chi tiết đầy đủ của một căn BĐS qua UUID (mô tả, pháp lý, tiện ích xung quanh).',
      parameters: {
        type: 'object',
        properties: {
          listing_id: { type: 'string', description: 'UUID của bất động sản' },
        },
        required: ['listing_id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'compare_listings',
      description: 'So sánh thông số chi tiết của 2 hoặc nhiều căn BĐS cạnh nhau.',
      parameters: {
        type: 'object',
        properties: {
          listing_ids: {
            type: 'array',
            items: { type: 'string' },
            description: 'Danh sách các UUID cần so sánh',
          },
        },
        required: ['listing_ids'],
      },
    },
  },
];

export function cleanAgentReply(text: string): string {
  if (!text) return '';
  let cleaned = text.replace(/\[\/listings\/[a-zA-Z0-9-]+\]/g, '');
  cleaned = cleaned.replace(/\b(thực tế trong database|trong database|database|cơ sở dữ liệu|react loop|tool_search_listings)\b/gi, '');
  cleaned = cleaned.replace(/^>\s*💡.*$/gm, '');
  cleaned = cleaned.replace(/ +(?=\n)/g, '');
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  return cleaned.trim();
}

export function formatListingItem(l: any): any {
  let nearestPoiStr = 'Khu vực dân cư sầm uất';
  if (typeof l.nearest_poi === 'string') {
    nearestPoiStr = l.nearest_poi;
  } else if (l.nearest_poi && l.nearest_poi.name) {
    nearestPoiStr = `${l.nearest_poi.name} (cách ${l.nearest_poi.distance_meters}m)`;
  } else if (Array.isArray(l.nearest_pois) && l.nearest_pois.length > 0) {
    nearestPoiStr = l.nearest_pois.map((p: any) => `${p.name} (cách ${p.distance_meters}m)`).join(', ');
  }

  return {
    id: String(l.id),
    title: l.title,
    price: parseFloat(l.price),
    area: parseFloat(l.area),
    bedrooms: parseInt(l.bedrooms || 1, 10),
    address: l.address,
    nearest_poi: nearestPoiStr,
    thumbnail_url: l.thumbnail_url || null,
  };
}

// Tool 1: Hybrid Search Wrapper
async function toolSearchListings(args: any): Promise<any[]> {
  const hybridRes = await executeHybridSearch({
    query: args.query,
    district: args.district,
    property_type: args.property_type,
    exclude_property_type: args.exclude_property_type,
    min_price: args.min_price,
    max_price: args.max_price,
    min_bedrooms: args.min_bedrooms,
    min_area: args.min_area,
    max_area: args.max_area,
    direction: args.direction,
    legal_status: args.legal_status,
    poi_categories: args.poi_categories,
    poi_name: args.poi_name,
    sort_by: args.sort_by,
    limit: args.limit || 4,
  });

  return hybridRes.results.map((r) => {
    const poiSummary = r.nearest_poi
      ? `${r.nearest_poi.name} (cách ${r.nearest_poi.distance_meters}m)`
      : (r.nearest_pois && r.nearest_pois.length > 0
          ? r.nearest_pois.map((p) => `${p.name} (cách ${p.distance_meters}m)`).join(', ')
          : 'Khu dân cư hiện hữu');

    return {
      id: r.id,
      title: r.title,
      description: r.description,
      price: r.price,
      area: r.area,
      bedrooms: r.bedrooms,
      bathrooms: r.bathrooms,
      property_type: r.property_type,
      address: r.address,
      thumbnail_url: r.thumbnail_url,
      nearest_poi: poiSummary,
      nearest_pois: r.nearest_pois || [],
    };
  });
}

// Tool 2: Market Statistics
export async function toolGetMarketStatistics(args: any): Promise<any> {
  const whereClauses = ["status = 'PUBLISHED'"];
  const params: any[] = [];
  let pIdx = 1;

  if (args.district) {
    whereClauses.push(`(LOWER(address) LIKE $${pIdx} OR LOWER(title) LIKE $${pIdx})`);
    params.push(`%${args.district.toLowerCase()}%`);
    pIdx++;
  }
  if (args.property_type) {
    whereClauses.push(`property_type = $${pIdx++}`);
    params.push(args.property_type.toUpperCase());
  }

  const whereSql = whereClauses.join(' AND ');
  const aggSql = `
    SELECT 
      COUNT(*) as total_listings,
      COALESCE(MIN(price), 0) as min_price,
      COALESCE(MAX(price), 0) as max_price,
      COALESCE(ROUND(AVG(price)), 0) as avg_price,
      COALESCE(MIN(area), 0) as min_area,
      COALESCE(MAX(area), 0) as max_area,
      COALESCE(ROUND(AVG(price / NULLIF(area, 0))), 0) as avg_price_per_m2
    FROM listings
    WHERE ${whereSql};
  `;
  const aggRes = await db.query(aggSql, params);

  const typeSql = `
    SELECT property_type, COUNT(*) as count, COALESCE(ROUND(AVG(price)), 0) as avg_price
    FROM listings
    WHERE ${whereSql}
    GROUP BY property_type
    ORDER BY count DESC;
  `;
  const typeRes = await db.query(typeSql, params);

  return {
    ...aggRes.rows[0],
    property_type_breakdown: typeRes.rows,
  };
}

// Tool 3: Listing Details
async function toolGetListingDetails(args: any): Promise<any> {
  const sql = `
    SELECT 
      l.id, l.title, l.description, l.price, l.area, l.bedrooms, l.bathrooms,
      l.property_type, l.legal_status, l.direction, l.address,
      (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url,
      (SELECT p.name FROM pois p WHERE ST_DWithin((l.location)::geography, (p.location)::geography, 2500) 
       ORDER BY ST_Distance((l.location)::geography, (p.location)::geography) ASC LIMIT 1) as nearest_poi
    FROM listings l
    WHERE l.id = $1;
  `;
  const res = await db.query(sql, [args.listing_id]);
  return res.rows[0] || null;
}

// Tool 4: Compare Listings
async function toolCompareListings(args: any): Promise<any[]> {
  if (!args.listing_ids || args.listing_ids.length === 0) return [];
  const sql = `
    SELECT 
      l.id, l.title, l.description, l.price, l.area, l.bedrooms, l.bathrooms,
      l.property_type, l.legal_status, l.direction, l.address,
      ROUND(l.price / NULLIF(l.area, 0)) as price_per_m2,
      (SELECT url FROM listing_images WHERE listing_id = l.id AND is_thumbnail = true LIMIT 1) as thumbnail_url,
      (SELECT p.name FROM pois p WHERE ST_DWithin((l.location)::geography, (p.location)::geography, 2500) 
       ORDER BY ST_Distance((l.location)::geography, (p.location)::geography) ASC LIMIT 1) as nearest_poi
    FROM listings l
    WHERE l.id = ANY($1::uuid[]);
  `;
  const res = await db.query(sql, [args.listing_ids]);
  return res.rows;
}

export interface AgentProgressEvent {
  step: number;
  totalSteps: number;
  text: string;
  iconType: 'sparkles' | 'search' | 'scale' | 'chart' | 'layers' | 'bot';
  tool?: {
    name: string;
    label: string;
    args?: any;
    summary?: string;
  };
}

export interface ExecutedToolInfo {
  name: string;
  label: string;
  args: any;
  summary: string;
}

export async function runDiscoveryAgent(
  query: string,
  chatHistory?: any[],
  compareIds?: string[],
  onProgress?: (event: AgentProgressEvent) => void
): Promise<{ reply: string; suggested_listings: any[]; executed_tools: ExecutedToolInfo[] }> {
  onProgress?.({
    step: 1,
    totalSteps: 4,
    text: 'Đang phân tích câu hỏi & lập kế hoạch truy vấn...',
    iconType: 'sparkles'
  });

  const countRes = await db.query("SELECT COUNT(*) as total FROM listings WHERE status = 'PUBLISHED';");
  const totalCount = countRes.rows[0]?.total || 0;

  const systemPrompt = `Bạn là Chuyên gia Tư vấn Bất Động Sản TP.HCM (Geo-Estate AI Consultant).
Hệ thống hiện có ${totalCount} bất động sản thực tế đang mở bán tại TP.HCM.

BẠN CÓ CÁC CÔNG CỤ (TOOLS) ĐỂ TRUY VẤN DỮ LIỆU BĐS:
1. search_listings: Tìm kiếm nhà qua động cơ Hybrid Search (từ khóa, quận/huyện, ngân sách, số PN, loại hình).
2. get_market_statistics: Lấy số liệu thống kê thật (giá min, max, avg, đơn giá/m2).
3. get_listing_details: Xem chi tiết 1 căn cụ thể qua UUID.
4. compare_listings: So sánh nhiều căn theo danh sách UUID.

HƯỚNG DẪN XỬ LÝ & TƯƠNG TÁC:
- Chào hỏi & Trò chuyện xã giao (ví dụ: "chào bạn", "hello", "bạn là ai", "bạn giúp được gì cho tôi", "cảm ơn"):
  + KHÔNG gọi bất kỳ tool nào.
  + Trả lời ngắn gọn, lịch sự, giới thiệu bạn là AI Consultant của Geo-Estate và tóm tắt những gì bạn có thể hỗ trợ (tìm nhà theo tiêu chí, thống kê thị trường, so sánh BĐS).
  + Khuyến khích người dùng chia sẻ nhu cầu cụ thể (khu vực quận/huyện, tầm giá, số phòng ngủ).

- Tìm kiếm, Hỏi giá & Thống kê BĐS:
  + BẮT BUỘC gọi tool phù hợp (search_listings, get_market_statistics,...) để lấy dữ liệu thực tế từ hệ thống.
  + TUYỆT ĐỐI KHÔNG tự bịa đặt thông số, mức giá hay căn nhà không có trong kết quả trả về từ tool.
  + Khi giới thiệu các căn nhà, hãy trình bày rõ ràng:
    ### 🏡 [Tên căn nhà]
    - **Mức giá:** [Giá] Tỷ VNĐ
    - **Thông số:** [Diện tích] m² • [Số phòng] PN
    - **Vị trí:** [Địa chỉ]
    - **Tiện ích gần nhất:** [Tên tiện ích & khoảng cách theo mét lấy từ nearest_poi, VD: Circle K (cách 106m)]
    - [Xem chi tiết căn này](/listings/[ID])

- Phong cách trả lời: Tự nhiên, ngắn gọn, súc tích, chuyên nghiệp, đúng trọng tâm.`;

  const messages: any[] = [{ role: 'system', content: systemPrompt }];

  if (chatHistory && chatHistory.length > 0) {
    for (const msg of chatHistory.slice(-6)) {
      if (['user', 'assistant'].includes(msg.role)) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }
  }

  let userContent = query;
  if (compareIds && compareIds.length >= 2) {
    userContent += `\n[Yêu cầu so sánh các căn có ID: ${compareIds.join(', ')}]`;
  }
  messages.push({ role: 'user', content: userContent });

  const accumulatedListings: Record<string, any> = {};
  const executedTools: ExecutedToolInfo[] = [];
  let finalReply = '';

  for (let turn = 0; turn < 3; turn++) {
    if (turn === 0) {
      onProgress?.({
        step: 1,
        totalSteps: 4,
        text: 'Agent đang lập luận và xác định công cụ truy vấn...',
        iconType: 'sparkles'
      });
    } else {
      onProgress?.({
        step: 3,
        totalSteps: 4,
        text: 'Đang tổng hợp dữ liệu & phân tích kết quả...',
        iconType: 'layers'
      });
    }

    const assistantMsg = await callOpenRouterAgent(messages, AGENT_TOOLS);
    if (!assistantMsg) break;

    const toolCalls = assistantMsg.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      finalReply = assistantMsg.content || '';
      onProgress?.({
        step: 4,
        totalSteps: 4,
        text: 'Đang hoàn tất phản hồi tư vấn...',
        iconType: 'bot'
      });
      break;
    }

    messages.push(assistantMsg);

    for (const tc of toolCalls) {
      const fnName = tc.function?.name;
      const rawArgs = tc.function?.arguments || '{}';
      let fnArgs: any = {};
      try {
        fnArgs = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs;
      } catch (e) {
        fnArgs = {};
      }

      let toolResult: any = null;
      if (fnName === 'search_listings') {
        const districtStr = fnArgs.district ? ` tại ${fnArgs.district}` : '';
        const priceStr = fnArgs.max_price ? ` dưới ${(fnArgs.max_price / 1e9).toFixed(1)} tỷ` : '';
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đang tìm kiếm BĐS${districtStr}${priceStr} qua Hybrid Search...`,
          iconType: 'search'
        });

        const rawListings = await toolSearchListings(fnArgs);
        for (const item of rawListings) {
          const formatted = formatListingItem(item);
          accumulatedListings[formatted.id] = formatted;
        }
        toolResult = rawListings;

        let desc = 'Tìm kiếm bất động sản';
        if (fnArgs.district) desc += ` tại ${fnArgs.district}`;
        if (fnArgs.max_price) desc += ` tầm giá dưới ${(fnArgs.max_price / 1e9).toFixed(1)} tỷ`;
        const toolInfo: ExecutedToolInfo = {
          name: 'search_listings',
          label: 'Tìm kiếm BĐS phù hợp',
          args: fnArgs,
          summary: `${desc} (${rawListings.length} căn khớp)`,
        };
        executedTools.push(toolInfo);
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đã tìm thấy ${rawListings.length} căn BĐS phù hợp trong hệ thống`,
          iconType: 'search',
          tool: toolInfo
        });
      } else if (fnName === 'get_market_statistics') {
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đang tra cứu dữ liệu giá & biến động thị trường ${fnArgs.district || 'TP.HCM'}...`,
          iconType: 'chart'
        });

        toolResult = await toolGetMarketStatistics(fnArgs);
        const toolInfo: ExecutedToolInfo = {
          name: 'get_market_statistics',
          label: 'Thống kê thị trường BĐS',
          args: fnArgs,
          summary: `Phân tích dữ liệu giá thị trường ${fnArgs.district || 'TP.HCM'}`,
        };
        executedTools.push(toolInfo);
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đã hoàn tất tính toán thống kê thị trường`,
          iconType: 'chart',
          tool: toolInfo
        });
      } else if (fnName === 'get_listing_details') {
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đang truy vấn chi tiết & tiện ích bất động sản...`,
          iconType: 'layers'
        });

        const item = await toolGetListingDetails(fnArgs);
        if (item) {
          const formatted = formatListingItem(item);
          accumulatedListings[formatted.id] = formatted;
        }
        toolResult = item;
        const toolInfo: ExecutedToolInfo = {
          name: 'get_listing_details',
          label: 'Truy vấn chi tiết BĐS',
          args: fnArgs,
          summary: `Trích xuất thông số & tiện ích căn ${item?.title ? `"${item.title.slice(0, 30)}..."` : fnArgs.listing_id}`,
        };
        executedTools.push(toolInfo);
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đã trích xuất thông số & tiện ích chi tiết`,
          iconType: 'layers',
          tool: toolInfo
        });
      } else if (fnName === 'compare_listings') {
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đang đối chiếu thông số giữa các bất động sản...`,
          iconType: 'scale'
        });

        const rawListings = await toolCompareListings(fnArgs);
        for (const item of rawListings) {
          const formatted = formatListingItem(item);
          accumulatedListings[formatted.id] = formatted;
        }
        toolResult = rawListings;
        const toolInfo: ExecutedToolInfo = {
          name: 'compare_listings',
          label: 'So sánh bất động sản',
          args: fnArgs,
          summary: `Đối chiếu thông số giữa ${rawListings.length} bất động sản`,
        };
        executedTools.push(toolInfo);
        onProgress?.({
          step: 2,
          totalSteps: 4,
          text: `Đã đối chiếu thông số giữa ${rawListings.length} căn BĐS`,
          iconType: 'scale',
          tool: toolInfo
        });
      } else {
        toolResult = { error: `Tool ${fnName} not recognized` };
      }

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

    if (finalReply) {
    onProgress?.({
      step: 4,
      totalSteps: 4,
      text: 'Đã hoàn tất câu trả lời tư vấn!',
      iconType: 'bot'
    });
    return {
      reply: cleanAgentReply(finalReply),
      suggested_listings: Object.values(accumulatedListings),
      executed_tools: executedTools,
    };
  }

  // Fast Fallback: If LLM synthesis timed out or failed but tool already retrieved listings, synthesize immediately
  const accumulatedList = Object.values(accumulatedListings);
  if (accumulatedList.length > 0) {
    onProgress?.({
      step: 4,
      totalSteps: 4,
      text: 'Đã hoàn tất tổng hợp dữ liệu BĐS từ hệ thống!',
      iconType: 'bot',
    });

    const replyParts = [
      `Tôi đã tìm thấy **${accumulatedList.length} bất động sản phù hợp** trong hệ thống Geo-Estate TP.HCM:\n`,
    ];
    for (let idx = 0; idx < accumulatedList.length; idx++) {
      const l = accumulatedList[idx];
      const priceTy = (l.price / 1e9).toFixed(2);
      replyParts.push(
        `### 🏡 ${idx + 1}. ${l.title}\n` +
        `- **Mức giá:** ${priceTy} Tỷ VNĐ\n` +
        `- **Thông số:** ${l.area}m² • ${l.bedrooms} Phòng ngủ\n` +
        `- **Vị trí:** ${l.address}\n` +
        (l.nearest_poi ? `- **Tiện ích gần nhất:** ${l.nearest_poi}\n` : '') +
        `- [Xem chi tiết căn này](/listings/${l.id})\n`
      );
    }
    replyParts.push('👉 *Bấm vào từng căn để xem hình ảnh và bản đồ chi tiết.*');

    return {
      reply: replyParts.join('\n'),
      suggested_listings: accumulatedList,
      executed_tools: executedTools,
    };
  }

  // Fallback if LLM didn't return text and no tools ran: Execute unified hybrid search directly
  onProgress?.({
    step: 2,
    totalSteps: 4,
    text: 'Đang kích hoạt tìm kiếm dự phòng kết hợp...',
    iconType: 'search'
  });

  const fallbackRes = await executeHybridSearch({ query, limit: 4 });
  const formattedFallback = fallbackRes.results.map((r) => formatListingItem(r));

  if (formattedFallback.length === 0) {
    return {
      reply: 'Hiện tại hệ thống chưa tìm thấy bất động sản nào khớp hoàn toàn với tiêu chí này. Bạn có thể thử tìm theo khu vực hoặc mức giá khác nhé!',
      suggested_listings: [],
      executed_tools: [
        {
          name: 'search_listings',
          label: 'Tìm kiếm BĐS',
          args: { query },
          summary: 'Không có căn nhà nào khớp tiêu chí lọc',
        },
      ],
    };
  }

  const replyParts = [
    `Tôi đã tìm thấy **${formattedFallback.length} bất động sản phù hợp** trong hệ thống Geo-Estate TP.HCM qua công cụ tìm kiếm kết hợp:\n`,
  ];
  for (let idx = 0; idx < formattedFallback.length; idx++) {
    const l = formattedFallback[idx];
    const priceTy = (l.price / 1e9).toFixed(2);
    replyParts.push(
      `### 🏡 ${idx + 1}. ${l.title}\n` +
      `- **Mức giá:** ${priceTy} Tỷ VNĐ\n` +
      `- **Thông số:** ${l.area}m² • ${l.bedrooms} Phòng ngủ\n` +
      `- **Vị trí:** ${l.address}\n` +
      (l.nearest_poi ? `- **Tiện ích gần nhất:** ${l.nearest_poi}\n` : '') +
      `- [Xem chi tiết căn này](/listings/${l.id})\n`
    );
  }
  replyParts.push('👉 *Bấm vào từng căn để xem hình ảnh và bản đồ chi tiết.*');

  onProgress?.({
    step: 4,
    totalSteps: 4,
    text: 'Đã hoàn tất chuẩn bị dữ liệu BĐS!',
    iconType: 'bot'
  });

  return {
    reply: replyParts.join('\n'),
    suggested_listings: formattedFallback,
    executed_tools: [
      {
        name: 'search_listings',
        label: 'Tìm kiếm BĐS kết hợp',
        args: { query },
        summary: `Tìm kiếm nhanh • ${formattedFallback.length} căn phù hợp`,
      },
    ],
  };
}

// Route: POST /consultant
consultantRouter.post('/consultant', async (req: Request, res: Response) => {
  const isStream = req.headers.accept?.includes('text/event-stream') || req.query.stream === 'true';

  if (isStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') {
      (res as any).flushHeaders();
    }

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Heartbeat every 2s to keep SSE connection lively & prevent browser timeout
    const heartbeatTimer = setInterval(() => {
      sendEvent({ type: 'heartbeat', timestamp: Date.now() });
    }, 2000);

    try {
      const { messages, compare_ids } = req.body;
      if (!messages || messages.length === 0) {
        sendEvent({ type: 'error', error: 'Messages cannot be empty' });
        return res.end();
      }

      const userQuery = messages[messages.length - 1].content;
      if (!userQuery || !userQuery.trim()) {
        sendEvent({ type: 'error', error: 'User query cannot be blank' });
        return res.end();
      }

      const chatHistory = messages.slice(0, -1);
      const result = await runDiscoveryAgent(userQuery, chatHistory, compare_ids, (progress) => {
        sendEvent({ type: 'progress', ...progress });
      });

      sendEvent({ type: 'done', ...result });
      return res.end();
    } catch (err: any) {
      console.error('Chat Consultant Stream Error:', err);
      sendEvent({ type: 'error', error: err.message || 'Internal server error' });
      return res.end();
    } finally {
      clearInterval(heartbeatTimer);
    }
  }

  // Non-streaming fallback
  try {
    const { messages, compare_ids } = req.body;
    if (!messages || messages.length === 0) {
      return res.status(400).json({ error: 'Messages cannot be empty' });
    }

    const userQuery = messages[messages.length - 1].content;
    if (!userQuery || !userQuery.trim()) {
      return res.status(400).json({ error: 'User query cannot be blank' });
    }

    const chatHistory = messages.slice(0, -1);
    const result = await runDiscoveryAgent(userQuery, chatHistory, compare_ids);

    return res.json(result);
  } catch (err: any) {
    console.error('Chat Consultant Error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Analytics Router for Direct Market Insights
export const analyticsRouter = Router();

analyticsRouter.get('/market', async (req: Request, res: Response) => {
  try {
    const { district, property_type } = req.query;
    const stats = await toolGetMarketStatistics({
      district: district ? String(district) : undefined,
      property_type: property_type ? String(property_type) : undefined,
    });
    return res.json({ success: true, data: stats });
  } catch (err: any) {
    console.error('Analytics Market API Error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

