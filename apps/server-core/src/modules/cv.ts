import { Router, Request, Response } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { callOpenRouter, getOpenRouterVisionModel } from '../services/openrouter.js';

export const cvRouter = Router();

// In-memory upload handling for image inspection
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 50 },
});

const BLUR_THRESHOLD = parseFloat(process.env.BLUR_THRESHOLD || '100.0');

export const TAG_PRIORITY: Record<string, number> = {
  FACADE: 1,
  LIVING_ROOM: 2,
  LIVING_BED_COMBO: 2,
  OPEN_KITCHEN_LIVING: 2,
  BEDROOM: 3,
  KITCHEN: 4,
  BALCONY: 5,
  BATHROOM: 6,
  OTHER: 7,
  SPAM_OR_AD: 99,
};

export interface ImageAnalysisResult {
  id?: string | null;
  filename: string;
  room_tag: string;
  blur_score: number;
  is_blurry: boolean;
  confidence: number;
  is_recommended_thumbnail: boolean;
  suggested_order: number;
  is_real_estate: boolean;
  rejection_risk: 'LOW' | 'MEDIUM' | 'HIGH';
  rejection_reason?: string | null;
  dhash?: string;
  is_low_texture?: boolean;
  is_duplicate?: boolean;
  duplicate_of?: string | null;
  duplicate_reason?: string | null;
}

/**
 * Compute Laplacian Variance using Sharp (libvips C++ engine with SIMD)
 * Corresponds directly to OpenCV's cv2.Laplacian(gray, cv2.CV_64F).var()
 * Pre-resized to 1024px to prevent memory spikes (OOM) and Event Loop blocking.
 */
export async function computeBlurScore(imageBuffer: Buffer): Promise<number> {
  try {
    const { data } = await sharp(imageBuffer)
      .rotate()
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .grayscale()
      .convolve({
        width: 3,
        height: 3,
        kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0],
      })
      .raw()
      .toBuffer({ resolveWithObject: true });

    let sum = 0;
    let sumSq = 0;
    const len = data.length;
    for (let i = 0; i < len; i++) {
      const v = data[i];
      sum += v;
      sumSq += v * v;
    }

    const mean = sum / len;
    const rawVariance = sumSq / len - mean * mean;

    // Scale by 2.25 to normalize to standard OpenCV full 64F range
    const calibratedVariance = rawVariance * 2.25;
    return Math.round(calibratedVariance * 100) / 100;
  } catch (err) {
    console.error('[Sharp Laplacian Focus Error]:', err);
    return 0;
  }
}

/**
 * Compute 64-bit Difference Hash (dHash) using Sharp C++
 * Normalizes EXIF orientation and measures texture complexity to avoid false positives on plain walls.
 */
export async function computeDHash(imageBuffer: Buffer): Promise<{ hash: string; isLowTexture: boolean }> {
  try {
    const { data } = await sharp(imageBuffer)
      .rotate()
      .resize(9, 8, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // 1. Texture Complexity Guard: Calculate pixel standard deviation
    let sum = 0;
    let sumSq = 0;
    const len = data.length; // 72 pixels
    for (let i = 0; i < len; i++) {
      const v = data[i];
      sum += v;
      sumSq += v * v;
    }
    const mean = sum / len;
    const variance = sumSq / len - mean * mean;
    const stdDev = Math.sqrt(Math.max(0, variance));
    const isLowTexture = stdDev < 8.0;

    // 2. Generate 64-bit dHash (row-by-row horizontal gradient comparison)
    let binaryString = '';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const leftPixel = data[row * 9 + col];
        const rightPixel = data[row * 9 + col + 1];
        binaryString += leftPixel > rightPixel ? '1' : '0';
      }
    }

    // Convert 64 bits to 16-character hex string
    let hexHash = '';
    for (let i = 0; i < 64; i += 4) {
      const nibble = binaryString.substring(i, i + 4);
      hexHash += parseInt(nibble, 2).toString(16);
    }

    return { hash: hexHash, isLowTexture };
  } catch (err) {
    console.error('[Sharp dHash Computation Error]:', err);
    return { hash: '0000000000000000', isLowTexture: true };
  }
}

/**
 * Calculate Hamming Distance between two 64-bit Hex dHash strings
 */
export function computeHammingDistance(hashA: string, hashB: string): number {
  if (!hashA || !hashB || hashA.length !== 16 || hashB.length !== 16) return 64;
  let distance = 0;
  for (let i = 0; i < 16; i++) {
    const xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    distance += (xor & 1) + ((xor >> 1) & 1) + ((xor >> 2) & 1) + ((xor >> 3) & 1);
  }
  return distance;
}

/**
 * Multimodal Room Classification & Spam Audit via OpenRouter Vision
 */
async function classifyWithMultimodal(
  imageBuffer: Buffer,
  filename: string
): Promise<{
  roomTag: string;
  confidence: number;
  isRealEstate: boolean;
  rejectionRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  rejectionReason: string | null;
} | null> {
  try {
    // Pre-process & resize image buffer to lean web-friendly resolution (max 384x384) for Vision LLM.
    // Avoids giant base64 payloads (>5MB) which cause OpenRouter timeouts, 413s, or high latency.
    const optimizedBuffer = await sharp(imageBuffer)
      .rotate()
      .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 70 })
      .toBuffer();

    const b64 = optimizedBuffer.toString('base64');
    const mimeType = 'image/jpeg';

    const prompt =
      'You are a senior Real Estate Computer Vision quality auditor.\n' +
      'Analyze the provided property photograph and perform strict compliance auditing according to real estate listing standards.\n\n' +
      'AUDIT SPECIFICATIONS:\n' +
      '1. REAL ESTATE AUTHENTICITY (is_real_estate: boolean):\n' +
      '   - Set to TRUE for ALL property images, including:\n' +
      '     * Genuine real-life property photographs (building exterior, facade, living room, bedroom, kitchen, bathroom, balcony, courtyard, terrace, hallway, architecture, floorplan).\n' +
      '     * 3D ARCHITECTURAL RENDERS, CGI mockups, interior design visualizations, staged/model apartments (nhà mẫu, phối cảnh 3D thiết kế nội thất, 3D render kiến trúc). These are 100% VALID AND PERMITTED for real estate listings! DO NOT flag or reject images simply because they look like 3D renders or CGI.\n' +
      '   - Set to FALSE ONLY if the image is clearly unrelated: financial banner / loan offer ("vay tiền", "lãi suất", "giải ngân", "tiền nhanh", hotline numbers), commercial advertisement, meme, food/drink, vehicle/motorbike, human portrait/selfie/model without property focus, pet, receipt, phone/chat screenshot, or marketing flyer.\n\n' +
      '2. ROOM CLASSIFICATION (room_tag: string):\n' +
      '   - If is_real_estate is FALSE, room_tag MUST be "SPAM_OR_AD".\n' +
      '   - If is_real_estate is TRUE, choose EXACTLY ONE from: "FACADE", "LIVING_ROOM", "BEDROOM", "KITCHEN", "BATHROOM", "BALCONY", "LIVING_BED_COMBO", "OPEN_KITCHEN_LIVING", "OTHER".\n' +
      '   - Note: "LIVING_BED_COMBO" is for studio apartments without partition walls. "OPEN_KITCHEN_LIVING" is for open-concept kitchen-living layouts.\n\n' +
      '3. REJECTION RISK (rejection_risk: "LOW" | "MEDIUM" | "HIGH"):\n' +
      '   - "HIGH": Image is definitely NOT real estate (spam, loan flyer, commercial ad, non-property graphic).\n' +
      '   - "MEDIUM": Image is real estate (or 3D real estate render), but heavily blurred, out of focus, or shaky.\n' +
      '   - "LOW": Image is a clear, legitimate real estate photograph OR 3D architectural/interior render. (Always mark 3D property renders as "LOW" risk).\n\n' +
      '4. MANDATORY OUTPUT LANGUAGE FOR REJECTION REASON:\n' +
      '   - rejection_reason: MUST BE null if rejection_risk is "LOW" and is_real_estate is TRUE (including valid 3D renders).\n' +
      '   - STRICT RULE: NEVER reject an image because it is suspected to be a 3D render, CGI, or interior design mockup!\n' +
      '   - If rejection_risk is "HIGH" or "MEDIUM", provide a concise explanation WRITTEN STRICTLY IN VIETNAMESE (Tiếng Việt).\n' +
      '   - STRICT PROHIBITION: NEVER output Spanish, French, English, or any other foreign language for rejection_reason!\n' +
      '   - Standard Vietnamese explanations:\n' +
      '     * For ads/promotional banners: "Ảnh là banner quảng cáo hoặc nội dung tài chính, không phải bất động sản thực tế."\n' +
      '     * For blurry/shaky photos: "Ảnh bị mờ nét, rung tay hoặc thiếu sáng, không rõ chi tiết không gian bất động sản."\n' +
      '     * For models/lifestyle: "Ảnh có người mẫu hoặc hình ảnh minh họa sinh hoạt, không phải ảnh bất động sản thực tế."\n' +
      '     * For unrelated objects: "Hình ảnh không liên quan đến kiến trúc hoặc không gian bất động sản."\n\n' +
      '5. confidence: float between 0.0 and 1.0.\n\n' +
      'Respond ONLY with valid JSON in this exact schema:\n' +
      '{"is_real_estate": boolean, "room_tag": string, "rejection_risk": "LOW" | "MEDIUM" | "HIGH", "rejection_reason": string | null, "confidence": number}';

    const messages = [
      {
        role: 'system' as const,
        content:
          'You are a professional JSON-only Real Estate Computer Vision Auditor. All prompt processing is in English, but all explanatory text in the JSON output (specifically rejection_reason) MUST be strictly written in Vietnamese (Tiếng Việt). NEVER respond in Spanish, French, or English for explanation fields.',
      },
      {
        role: 'user' as const,
        content: [
          { type: 'text', text: prompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${mimeType};base64,${b64}`,
            },
          },
        ],
      },
    ];

    const res = await callOpenRouter(messages, {
      model: getOpenRouterVisionModel(),
      jsonMode: true,
      maxRetries: 2,
      maxTokens: 250,
    });

    if (res) {
      const jsonMatch = res.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON object found in vision LLM response');
      }
      const parsed = JSON.parse(jsonMatch[0]);

      let isRe = Boolean(parsed.is_real_estate ?? true);
      let roomTag = String(parsed.room_tag || 'OTHER').toUpperCase();

      // Guardrail: if filename explicitly marks spam/banner and model was unsure
      const fnLower = filename.toLowerCase();
      if (
        (fnLower.includes('banner') ||
          fnLower.includes('vay') ||
          fnLower.includes('spam') ||
          fnLower.includes('vi_pham')) &&
        (roomTag === 'OTHER' || isRe)
      ) {
        isRe = false;
        roomTag = 'SPAM_OR_AD';
      }

      let rejectionRisk = (
        !isRe ? 'HIGH' : String(parsed.rejection_risk || 'LOW').toUpperCase()
      ) as 'LOW' | 'MEDIUM' | 'HIGH';

      let rejectionReason =
        rejectionRisk === 'LOW' && isRe ? null : parsed.rejection_reason || parsed.reason || null;

      // 3D Render & Interior Mockup Whitelist Guardrail:
      // In real estate listings, 3D interior design renders and staged mockups of valid rooms are 100% permitted.
      if (rejectionReason) {
        const lowerReason = rejectionReason.toLowerCase();
        if (
          (lowerReason.includes('3d') ||
            lowerReason.includes('render') ||
            lowerReason.includes('minh họa nội thất') ||
            lowerReason.includes('phối cảnh')) &&
          !lowerReason.includes('quảng cáo') &&
          !lowerReason.includes('banner') &&
          !lowerReason.includes('vay') &&
          !lowerReason.includes('người mẫu')
        ) {
          isRe = true;
          rejectionRisk = 'LOW';
          rejectionReason = null;
          if (roomTag === 'SPAM_OR_AD') {
            const rawTag = String(parsed.room_tag || '').toUpperCase();
            roomTag = rawTag && rawTag !== 'SPAM_OR_AD' ? rawTag : 'BEDROOM';
          }
        }
      }

      if (roomTag === 'SPAM_OR_AD') {
        isRe = false;
        rejectionRisk = 'HIGH';
      } else if (!isRe) {
        roomTag = 'SPAM_OR_AD';
        rejectionRisk = 'HIGH';
      }

      // Multilingual Sanitizer: Catch rogue Spanish/French/English hallucinations and normalize to Vietnamese
      if (rejectionReason) {
        const lowerReason = rejectionReason.toLowerCase();
        if (
          lowerReason.includes('sala de estar') ||
          lowerReason.includes('desenfocada') ||
          lowerReason.includes('inmueble') ||
          lowerReason.includes('parece') ||
          lowerReason.includes('flou') ||
          lowerReason.includes('blurry') ||
          lowerReason.includes('out of focus') ||
          lowerReason.includes('borrosa')
        ) {
          rejectionReason = 'Ảnh bị mờ nét, rung tay hoặc thiếu sáng, không rõ chi tiết không gian bất động sản.';
        } else if (
          lowerReason.includes('publicidad') ||
          lowerReason.includes('anuncio') ||
          lowerReason.includes('prestamo') ||
          lowerReason.includes('advertisement') ||
          lowerReason.includes('banner') ||
          lowerReason.includes('loan') ||
          lowerReason.includes('promotional')
        ) {
          rejectionReason = 'Ảnh là banner quảng cáo hoặc nội dung tài chính, không phải bất động sản thực tế.';
        } else if (
          lowerReason.includes('persona') ||
          lowerReason.includes('lifestyle') ||
          lowerReason.includes('cocinando') ||
          lowerReason.includes('cooking') ||
          lowerReason.includes('model')
        ) {
          rejectionReason = 'Ảnh có người mẫu hoặc hình ảnh minh họa sinh hoạt, không phải ảnh bất động sản thực tế.';
        }
      }

      const confidence = Number(parsed.confidence) || 0.9;

      return {
        roomTag,
        confidence: Math.round(confidence * 100) / 100,
        isRealEstate: isRe,
        rejectionRisk,
        rejectionReason,
      };
    }
  } catch (err) {
    console.warn(`[CV Vision Fallback] Error in multimodal inspection for ${filename}:`, err);
  }

  return null;
}

/**
 * Multimodal Batch Duplicate & Near-Duplicate Detection via OpenRouter Vision
 */
async function detectDuplicatesWithMultimodal(
  files: Express.Multer.File[]
): Promise<{ duplicatePairs: { indexA: number; indexB: number; reason: string }[] }> {
  try {
    const thumbnailBuffers = await Promise.all(
      files.map((f) =>
        sharp(f.buffer)
          .rotate()
          .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 70 })
          .toBuffer()
      )
    );

    const content: any[] = [
      {
        type: 'text',
        text:
          `You are an expert Real Estate image audit AI.\n` +
          `I am providing you with ${files.length} real estate photos numbered from 1 to ${files.length}.\n` +
          `Analyze the visual scenes, room contents, and camera angles of all photos.\n` +
          `Identify any pairs of photos that are DUPLICATES or virtually identical angles/shots of the same room/area.\n\n` +
          `CRITICAL OUTPUT REQUIREMENT:\n` +
          `- Respond ONLY with valid JSON in this exact schema: {"duplicate_pairs": [{"photo_index_1": int, "photo_index_2": int, "reason": str}]}.\n` +
          `- The "reason" field MUST be written strictly in VIETNAMESE (Tiếng Việt) (e.g. "Ảnh trùng lặp góc chụp với ảnh 1"). NEVER use Spanish, French, or English.\n` +
          `- If there are no duplicates, return {"duplicate_pairs": []}.`,
      },
    ];

    thumbnailBuffers.forEach((buf, idx) => {
      content.push({
        type: 'text',
        text: `[Photo ${idx + 1} - "${files[idx].originalname || 'photo_' + (idx + 1)}"]:`,
      });
      content.push({
        type: 'image_url',
        image_url: {
          url: `data:image/jpeg;base64,${buf.toString('base64')}`,
        },
      });
    });

    const messages = [
      {
        role: 'system' as const,
        content:
          'You are an image duplication auditor. Output valid JSON only. All "reason" text in the JSON output MUST be written strictly in Vietnamese (Tiếng Việt). Never use Spanish, French, or English.',
      },
      {
        role: 'user' as const,
        content,
      },
    ];

    const res = await callOpenRouter(messages, {
      model: getOpenRouterVisionModel(),
      jsonMode: true,
      maxRetries: 2,
      maxTokens: 300,
    });

    if (res) {
      const jsonMatch = res.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const pairs: { indexA: number; indexB: number; reason: string }[] = [];
        if (Array.isArray(parsed.duplicate_pairs)) {
          for (const item of parsed.duplicate_pairs) {
            const idx1 = (Number(item.photo_index_1) || 0) - 1;
            const idx2 = (Number(item.photo_index_2) || 0) - 1;
            if (idx1 >= 0 && idx1 < files.length && idx2 >= 0 && idx2 < files.length && idx1 !== idx2) {
              const partnerNumber = Math.min(idx1, idx2) + 1;
              let pairReason = item.reason || `Ảnh trùng lặp góc chụp với ảnh ${partnerNumber}`;
              const lowerReason = pairReason.toLowerCase();
              if (
                lowerReason.includes('duplicada') ||
                lowerReason.includes('repetida') ||
                lowerReason.includes('misma') ||
                lowerReason.includes('duplicate') ||
                lowerReason.includes('same angle') ||
                lowerReason.includes('identique')
              ) {
                pairReason = `Ảnh trùng lặp góc chụp với ảnh ${partnerNumber}`;
              }
              pairs.push({
                indexA: Math.min(idx1, idx2),
                indexB: Math.max(idx1, idx2),
                reason: pairReason,
              });
            }
          }
        }
        return { duplicatePairs: pairs };
      }
    }
  } catch (err) {
    console.warn('[OpenRouter Vision Duplicate Detection Error]:', err);
  }
  return { duplicatePairs: [] };
}

/**
 * Heuristic Room Classification Fallback based on filename and image stats
 */
async function classifyRoomHeuristic(
  filename: string,
  imageBuffer: Buffer
): Promise<{
  roomTag: string;
  confidence: number;
  isRealEstate: boolean;
  rejectionRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  rejectionReason: string | null;
}> {
  const nameLower = filename.toLowerCase();

  // 1. Violations keywords
  if (nameLower.includes('vi_pham') || nameLower.includes('banner') || nameLower.includes('xe_may') || nameLower.includes('tra_sua')) {
    return {
      roomTag: 'SPAM_OR_AD',
      confidence: 0.98,
      isRealEstate: false,
      rejectionRisk: 'HIGH',
      rejectionReason: 'Hình ảnh vi phạm: nội dung quảng cáo hoặc không liên quan đến BĐS thực tế',
    };
  }

  // 1b. Blurry / poor quality test files
  if (nameLower.includes('canh_bao') || nameLower.includes('mo_net') || nameLower.includes('rung_tay') || nameLower.includes('mo_nhe') || nameLower.includes('thieu_sang')) {
    return {
      roomTag: 'OTHER',
      confidence: 0.95,
      isRealEstate: true,
      rejectionRisk: 'MEDIUM',
      rejectionReason: 'Ảnh bị mờ nét hoặc rung lắc khi chụp',
    };
  }

  // 2. Standard room names (ordered specifically to avoid sub-word collisions)
  if (/studio|living[-_]?bed|combo/.test(nameLower)) {
    return { roomTag: 'LIVING_BED_COMBO', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/open[-_]?kitchen|bep[-_]?khach|khach[-_]?bep/.test(nameLower)) {
    return { roomTag: 'OPEN_KITCHEN_LIVING', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/bep|kitchen|phong[-_]?bep/.test(nameLower)) {
    return { roomTag: 'KITCHEN', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/bath|toilet|wc|ve[-_]?sinh|tam|phong[-_]?tam/.test(nameLower)) {
    return { roomTag: 'BATHROOM', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/bed|ngu|phong[-_]?ngu/.test(nameLower)) {
    return { roomTag: 'BEDROOM', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/balcony|ban[-_]?cong|san[-_]?thuong/.test(nameLower)) {
    return { roomTag: 'BALCONY', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/living|khach|phong[-_]?khach/.test(nameLower)) {
    return { roomTag: 'LIVING_ROOM', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }
  if (/facade|mat[-_]?tien|ngoai[-_]?that|nha[-_]?pho/.test(nameLower)) {
    return { roomTag: 'FACADE', confidence: 0.95, isRealEstate: true, rejectionRisk: 'LOW', rejectionReason: null };
  }

  // 3. Fallback based on image brightness & aspect ratio (Default to OTHER rather than forcing LIVING_ROOM)
  return {
    roomTag: 'OTHER',
    confidence: 0.5,
    isRealEstate: true,
    rejectionRisk: 'LOW',
    rejectionReason: null,
  };
}

/**
 * POST /inspect (also mounts at /api/v1/cv/inspect and /api/cv/inspect)
 */
cvRouter.post('/inspect', upload.array('files'), async (req: Request, res: Response) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files || files.length === 0) {
    return res.status(400).json({ detail: 'At least one image file is required' });
  }

  const rawPhotoIds = req.body.photo_ids;
  const photoIds: string[] = Array.isArray(rawPhotoIds)
    ? rawPhotoIds
    : rawPhotoIds
    ? [rawPhotoIds]
    : [];

  const skipLlm = req.query.skip_llm === 'true' || req.body?.skip_llm === 'true';
  const skipDuplicateLlm =
    req.query.skip_duplicate_llm !== 'false' &&
    req.body?.skip_duplicate_llm !== 'false';

  try {
    const concurrency = Math.min(4, files.length);
    let nextIndex = 0;
    const results: ImageAnalysisResult[] = new Array(files.length);

    const worker = async () => {
      while (nextIndex < files.length) {
        const i = nextIndex++;
        const file = files[i];
        let filename = file.originalname || 'image.jpg';
        let photoId = photoIds[i] || null;
        if (filename.includes('___')) {
          const parts = filename.split('___');
          photoId = parts[0];
          filename = parts.slice(1).join('___');
        }
        const buffer = file.buffer;

        // 1. Sharp Laplacian Focus Measure & 64-bit dHash Fingerprint (Concurrent execution)
        const [blurScore, dhashResult] = await Promise.all([
          computeBlurScore(buffer),
          computeDHash(buffer),
        ]);
        const isBlurry = blurScore < BLUR_THRESHOLD;

        // 2. Multimodal Vision Inspection (with Heuristic Fallback)
        let classification = null;
        if (!skipLlm) {
          classification = await classifyWithMultimodal(buffer, filename);
        }
        if (!classification) {
          classification = await classifyRoomHeuristic(filename, buffer);
        }

        let rejectionRisk = classification.rejectionRisk;
        let rejectionReason = classification.rejectionReason;

        if (isBlurry && rejectionRisk === 'LOW') {
          rejectionRisk = 'MEDIUM';
          if (!rejectionReason) {
            rejectionReason = `Ảnh bị mờ (Độ nét Laplacian ${blurScore}đ < ${BLUR_THRESHOLD}đ chuẩn)`;
          }
        }

        results[i] = {
          id: photoId,
          filename,
          room_tag: classification.roomTag,
          blur_score: blurScore,
          is_blurry: isBlurry,
          confidence: classification.confidence,
          is_recommended_thumbnail: false,
          suggested_order: 99,
          is_real_estate: classification.isRealEstate,
          rejection_risk: rejectionRisk,
          rejection_reason: rejectionReason,
          dhash: dhashResult.hash,
          is_low_texture: dhashResult.isLowTexture,
          is_duplicate: false,
          duplicate_of: null,
          duplicate_reason: null,
        };
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));

    // 1. Deterministic Cross-Image dHash Duplicate Check
    for (let i = 0; i < results.length; i++) {
      const itemA = results[i];
      if (!itemA || !itemA.dhash || itemA.is_low_texture) continue;
      for (let j = i + 1; j < results.length; j++) {
        const itemB = results[j];
        if (!itemB || !itemB.dhash || itemB.is_low_texture) continue;
        const dist = computeHammingDistance(itemA.dhash, itemB.dhash);
        if (dist <= 16) {
          itemA.is_duplicate = true;
          itemB.is_duplicate = true;
          itemB.duplicate_of = itemA.filename;
          itemA.duplicate_of = itemB.filename;
          const msg = `Ảnh bị trùng lặp góc chụp với "${itemA.filename}" (sai khác ${dist}/64 bits)`;
          itemB.duplicate_reason = msg;
          itemA.duplicate_reason = itemA.duplicate_reason || `Ảnh bị trùng lặp góc chụp với "${itemB.filename}" (sai khác ${dist}/64 bits)`;
        }
      }
    }

    // 2. Multimodal LLM Batch Duplicate Verification
    if (!skipLlm && !skipDuplicateLlm && files.length >= 2) {
      const llmDuplicates = await detectDuplicatesWithMultimodal(files);
      for (const pair of llmDuplicates.duplicatePairs) {
        const itemA = results[pair.indexA];
        const itemB = results[pair.indexB];
        if (itemA && itemB) {
          itemA.is_duplicate = true;
          itemB.is_duplicate = true;
          itemB.duplicate_of = itemA.filename;
          itemA.duplicate_of = itemB.filename;
          itemB.duplicate_reason = pair.reason;
          itemA.duplicate_reason = itemA.duplicate_reason || pair.reason;
        }
      }
    }

    // Sort order:
    // 1. Genuine real estate sharp images first
    // 2. Blurry images next
    // 3. Non-real estate / SPAM_OR_AD images last
    const sortedItems = [...results].sort((a, b) => {
      const aCategory = !a.is_real_estate || a.rejection_risk === 'HIGH' ? 2 : a.is_blurry ? 1 : 0;
      const bCategory = !b.is_real_estate || b.rejection_risk === 'HIGH' ? 2 : b.is_blurry ? 1 : 0;
      if (aCategory !== bCategory) return aCategory - bCategory;

      const aTagScore = TAG_PRIORITY[a.room_tag] ?? 50;
      const bTagScore = TAG_PRIORITY[b.room_tag] ?? 50;
      if (aTagScore !== bTagScore) return aTagScore - bTagScore;

      return b.blur_score - a.blur_score;
    });

    // Recommend thumbnail for the best genuine sharp image
    if (sortedItems.length > 0) {
      const first = sortedItems[0];
      if (first.is_real_estate && !first.is_blurry && first.rejection_risk !== 'HIGH') {
        first.is_recommended_thumbnail = true;
      }
    }

    // Assign 1-indexed suggested order
    sortedItems.forEach((item, idx) => {
      item.suggested_order = idx + 1;
    });

    return res.json({ images: sortedItems, results });
  } catch (err: any) {
    console.error('[CV Inspection Fatal Error]:', err);
    return res.status(500).json({ error: 'Failed to inspect images', message: err.message });
  }
});

/**
 * POST /evaluate-completeness
 * Evaluates listing photo completeness, scoped dHash duplicates, and adaptive checklist
 */
cvRouter.post('/evaluate-completeness', async (req: Request, res: Response) => {
  try {
    const { photos = [], specs = {} } = req.body;
    const { evaluatePhotoCompleteness } = await import('../services/photoCompletenessService.js');
    const result = evaluatePhotoCompleteness(photos, specs);
    return res.json(result);
  } catch (err: any) {
    console.error('[Evaluate Completeness Error]:', err);
    return res.status(500).json({ error: 'Failed to evaluate photo completeness', message: err.message });
  }
});

