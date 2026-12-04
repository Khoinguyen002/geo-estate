import { computeHammingDistance } from '../modules/cv.js';

export interface ListingSpecsDTO {
  property_type?: string;
  layout_type?: 'STANDARD' | 'STUDIO';
  handover_status?: 'FULL' | 'RAW';
  bedrooms?: number;
  bathrooms?: number;
}

export interface InspectedPhotoDTO {
  id?: string;
  filename: string;
  room_tag: string;
  blur_score?: number | null;
  is_blurry?: boolean;
  dhash?: string;
  is_low_texture?: boolean;
  rejection_risk?: 'LOW' | 'MEDIUM' | 'HIGH';
  is_real_estate?: boolean;
  is_recommended_thumbnail?: boolean;
  is_duplicate?: boolean;
  duplicate_of?: string;
}

export interface ChecklistSlot {
  slot_key: string;
  title: string;
  required: boolean;
  status: 'FULFILLED' | 'PARTIAL' | 'MISSING' | 'BLURRY' | 'DUPLICATE';
  current_count: number;
  target_count: number;
  tip: string;
}

export interface PhotoCompletenessResult {
  completeness_score: number;
  grade: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL';
  total_photos: number;
  unique_angles_count: number;
  duplicate_warnings: string[];
  annotated_photos: Array<InspectedPhotoDTO & { is_duplicate?: boolean; duplicate_of?: string }>;
  checklist: ChecklistSlot[];
  actionable_suggestions: string[];
}

/**
 * Pure evaluation function for Real Estate Photo Completeness
 * Features: Scoped dHash deduplication, texture complexity guard, adaptive matrix (studio, raw house, land)
 */
export function evaluatePhotoCompleteness(
  photos: InspectedPhotoDTO[] = [],
  specs: ListingSpecsDTO = {}
): PhotoCompletenessResult {
  const propertyType = (specs.property_type || 'APARTMENT').toUpperCase();
  const layoutType = specs.layout_type || (propertyType === 'APARTMENT' && specs.bedrooms === 0 ? 'STUDIO' : 'STANDARD');
  const handoverStatus = specs.handover_status || 'FULL';
  const targetBedrooms = Math.max(1, specs.bedrooms || 1);
  const targetBathrooms = Math.max(1, specs.bathrooms || 1);

  // 1. Scoped Near-Duplicate Detection (Deterministic Index i < j)
  const annotatedPhotos: Array<InspectedPhotoDTO & { is_duplicate?: boolean; duplicate_of?: string }> = photos.map(
    (p, idx) => ({ ...p, id: p.id || `photo_${idx}`, is_duplicate: Boolean(p.is_duplicate) })
  );

  const duplicateIndices = new Set<number>();
  const duplicateWarnings: string[] = [];

  for (let i = 0; i < annotatedPhotos.length; i++) {
    const photoA = annotatedPhotos[i];
    if (photoA.rejection_risk === 'HIGH' || photoA.is_real_estate === false) continue;
    if (photoA.is_duplicate) {
      duplicateIndices.add(i);
    }
    if (!photoA.dhash || photoA.is_low_texture) continue;

    for (let j = i + 1; j < annotatedPhotos.length; j++) {
      const photoB = annotatedPhotos[j];
      if (photoB.rejection_risk === 'HIGH' || photoB.is_real_estate === false) continue;
      if (photoB.is_duplicate) {
        duplicateIndices.add(j);
      }
      if (!photoB.dhash || photoB.is_low_texture) continue;

      const dist = computeHammingDistance(photoA.dhash, photoB.dhash);
      const maxDist = 16;
      if (dist <= maxDist) {
        duplicateIndices.add(i);
        duplicateIndices.add(j);
        duplicateWarnings.push(
          `Ảnh "${photoB.filename}" bị trùng lặp với "${photoA.filename}" (Hamming ${dist} bits).`
        );
      }
    }
  }

  for (let i = 0; i < annotatedPhotos.length; i++) {
    if (duplicateIndices.has(i)) {
      annotatedPhotos[i].is_duplicate = true;
    }
  }

  // 2. Count UNIQUE valid photos per room tag (deduplicate ONLY within the SAME room tag)
  const nonViolationPhotos = annotatedPhotos.filter(
    (p) => p.rejection_risk !== 'HIGH' && p.is_real_estate !== false
  );

  const tagToHashes: Record<string, string[]> = {};
  const validPhotosForChecklist: Array<InspectedPhotoDTO & { is_duplicate?: boolean; duplicate_of?: string }> = [];

  for (const p of nonViolationPhotos) {
    const tag = p.room_tag;
    if (!tagToHashes[tag]) tagToHashes[tag] = [];

    if (p.dhash && !p.is_low_texture) {
      let isDupInTag = false;
      for (const existingHash of tagToHashes[tag]) {
        if (computeHammingDistance(p.dhash, existingHash) <= 16) {
          isDupInTag = true;
          break;
        }
      }
      if (!isDupInTag) {
        tagToHashes[tag].push(p.dhash);
        validPhotosForChecklist.push(p);
      }
    } else {
      validPhotosForChecklist.push(p);
    }
  }

  const tagCounts: Record<string, number> = {};
  for (const p of validPhotosForChecklist) {
    tagCounts[p.room_tag] = (tagCounts[p.room_tag] || 0) + 1;
  }

  // 3. Adaptive Checklist Generation
  const checklist: ChecklistSlot[] = [];

  if (propertyType === 'LAND') {
    checklist.push({
      slot_key: 'FACADE',
      title: 'Mặt tiền đường & Lộ giới',
      required: true,
      current_count: tagCounts['FACADE'] || 0,
      target_count: 1,
      status: (tagCounts['FACADE'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền đường.' : 'Thiếu ảnh mặt tiền đường trước đất.',
    });
    checklist.push({
      slot_key: 'OTHER',
      title: 'Toàn cảnh ranh mốc thửa đất',
      required: true,
      current_count: (tagCounts['OTHER'] || 0) + (tagCounts['BALCONY'] || 0),
      target_count: 1,
      status: ((tagCounts['OTHER'] || 0) + (tagCounts['BALCONY'] || 0)) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: ((tagCounts['OTHER'] || 0) + (tagCounts['BALCONY'] || 0)) >= 1 ? 'Đã có ảnh toàn cảnh ranh đất.' : 'Cần thêm ảnh toàn cảnh thể hiện rõ ranh mốc thửa đất.',
    });
  } else if (propertyType === 'APARTMENT' && layoutType === 'STUDIO') {
    const studioLivingBedCount =
      (tagCounts['LIVING_BED_COMBO'] || 0) + (tagCounts['LIVING_ROOM'] || 0) + (tagCounts['BEDROOM'] || 0);

    checklist.push({
      slot_key: 'FACADE',
      title: 'Mặt tiền / Tòa nhà',
      required: true,
      current_count: tagCounts['FACADE'] || 0,
      target_count: 1,
      status: (tagCounts['FACADE'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh tòa nhà/mặt tiền.' : 'Thiếu ảnh mặt tiền/tòa nhà căn hộ.',
    });
    checklist.push({
      slot_key: 'LIVING_BED_COMBO',
      title: 'Không gian tích hợp Studio (Ngủ & Khách)',
      required: true,
      current_count: studioLivingBedCount,
      target_count: 2,
      status: studioLivingBedCount >= 2 ? 'FULFILLED' : studioLivingBedCount === 1 ? 'PARTIAL' : 'MISSING',
      tip: studioLivingBedCount >= 2 ? 'Đầy đủ ảnh không gian Studio.' : 'Căn Studio cần ít nhất 2 góc chụp toàn cảnh giường & không gian sinh hoạt.',
    });
    checklist.push({
      slot_key: 'KITCHEN',
      title: 'Khu vực bếp nấu',
      required: true,
      current_count: (tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0),
      target_count: 1,
      status: ((tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: ((tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'Đã có ảnh khu vực bếp.' : 'Thiếu ảnh khu vực bếp/chậu rửa.',
    });
    checklist.push({
      slot_key: 'BATHROOM',
      title: 'Phòng tắm / WC',
      required: true,
      current_count: tagCounts['BATHROOM'] || 0,
      target_count: 1,
      status: (tagCounts['BATHROOM'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['BATHROOM'] || 0) >= 1 ? 'Đã có ảnh phòng tắm/WC.' : 'Thiếu ảnh phòng tắm / vệ sinh sạch sẽ.',
    });
  } else if (handoverStatus === 'RAW') {
    checklist.push({
      slot_key: 'FACADE',
      title: 'Mặt tiền công trình',
      required: true,
      current_count: tagCounts['FACADE'] || 0,
      target_count: 1,
      status: (tagCounts['FACADE'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền.' : 'Thiếu ảnh mặt tiền công trình.',
    });
    checklist.push({
      slot_key: 'STRUCTURE',
      title: 'Kết cấu bê tông / Tường thô',
      required: true,
      current_count: (tagCounts['STRUCTURE'] || 0) + (tagCounts['LIVING_ROOM'] || 0) + (tagCounts['OTHER'] || 0),
      target_count: 2,
      status:
        ((tagCounts['STRUCTURE'] || 0) + (tagCounts['LIVING_ROOM'] || 0) + (tagCounts['OTHER'] || 0)) >= 2
          ? 'FULFILLED'
          : 'MISSING',
      tip: 'Nên có 2 ảnh chụp kết cấu sàn bê tông và trần nhà thô.',
    });
  } else {
    checklist.push({
      slot_key: 'FACADE',
      title: 'Mặt tiền / Tòa nhà',
      required: true,
      current_count: tagCounts['FACADE'] || 0,
      target_count: 1,
      status: (tagCounts['FACADE'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền chuẩn.' : 'Thiếu ảnh mặt tiền/sảnh tòa nhà.',
    });

    checklist.push({
      slot_key: 'LIVING_ROOM',
      title: 'Phòng khách',
      required: true,
      current_count: (tagCounts['LIVING_ROOM'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0),
      target_count: 1,
      status: ((tagCounts['LIVING_ROOM'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: ((tagCounts['LIVING_ROOM'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'Đã có ảnh phòng khách.' : 'Thiếu ảnh phòng khách chính.',
    });

    checklist.push({
      slot_key: 'BEDROOM',
      title: `Phòng ngủ (${tagCounts['BEDROOM'] || 0}/${targetBedrooms})`,
      required: true,
      current_count: tagCounts['BEDROOM'] || 0,
      target_count: targetBedrooms,
      status:
        (tagCounts['BEDROOM'] || 0) >= targetBedrooms
          ? 'FULFILLED'
          : (tagCounts['BEDROOM'] || 0) > 0
          ? 'PARTIAL'
          : 'MISSING',
      tip:
        (tagCounts['BEDROOM'] || 0) >= targetBedrooms
          ? 'Đã đủ ảnh các phòng ngủ.'
          : `Đã có ${tagCounts['BEDROOM'] || 0}/${targetBedrooms} phòng ngủ. Cần bổ sung các phòng còn lại.`,
    });

    checklist.push({
      slot_key: 'KITCHEN',
      title: 'Phòng bếp',
      required: true,
      current_count: (tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0),
      target_count: 1,
      status: ((tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: ((tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'Đã có ảnh phòng bếp.' : 'Thiếu ảnh khu vực bếp/tủ bếp.',
    });

    checklist.push({
      slot_key: 'BATHROOM',
      title: `Phòng tắm/WC (${tagCounts['BATHROOM'] || 0}/${targetBathrooms})`,
      required: true,
      current_count: tagCounts['BATHROOM'] || 0,
      target_count: targetBathrooms,
      status:
        (tagCounts['BATHROOM'] || 0) >= targetBathrooms
          ? 'FULFILLED'
          : (tagCounts['BATHROOM'] || 0) > 0
          ? 'PARTIAL'
          : 'MISSING',
      tip:
        (tagCounts['BATHROOM'] || 0) >= targetBathrooms
          ? 'Đã có ảnh nhà vệ sinh.'
          : `Đã có ${tagCounts['BATHROOM'] || 0}/${targetBathrooms} nhà vệ sinh.`,
    });

    checklist.push({
      slot_key: 'BALCONY',
      title: 'Ban công / View nhìn / Lô gia',
      required: false,
      current_count: tagCounts['BALCONY'] || 0,
      target_count: 1,
      status: (tagCounts['BALCONY'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['BALCONY'] || 0) >= 1 ? 'Đã có ảnh view/ban công thoáng.' : 'Nên có ảnh ban công hoặc tầm nhìn từ phòng khách.',
    });
  }

  if (photos.length === 0) {
    return {
      completeness_score: 0,
      grade: 'CRITICAL',
      total_photos: 0,
      unique_angles_count: 0,
      duplicate_warnings: [],
      annotated_photos: [],
      checklist,
      actionable_suggestions: [],
    };
  }

  // 4. Scoring Algorithm (0 - 100)
  let score = 0;
  const requiredSlots = checklist.filter((s) => s.required);
  const optionalSlots = checklist.filter((s) => !s.required);

  const reqFulfilledCount = requiredSlots.filter((s) => s.status === 'FULFILLED').length;
  const reqPartialCount = requiredSlots.filter((s) => s.status === 'PARTIAL').length;

  if (requiredSlots.length > 0) {
    const reqProgress = (reqFulfilledCount + reqPartialCount * 0.5) / requiredSlots.length;
    score += reqProgress * 65;
  }

  const optFulfilledCount = optionalSlots.filter((s) => s.status === 'FULFILLED').length;
  if (optionalSlots.length > 0) {
    score += (optFulfilledCount / optionalSlots.length) * 15;
  }

  const uniqueAnglesCount = validPhotosForChecklist.length;
  const diversityBonus = Math.min(20, uniqueAnglesCount * 3);
  score += diversityBonus;

  // Penalties
  const blurryCount = photos.filter((p) => p.is_blurry).length;
  score -= Math.min(15, blurryCount * 4);

  const duplicateCount = annotatedPhotos.filter((p) => p.is_duplicate).length;
  score -= Math.min(10, duplicateCount * 3);

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  let grade: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL' = 'CRITICAL';
  if (finalScore >= 85) grade = 'EXCELLENT';
  else if (finalScore >= 70) grade = 'GOOD';
  else if (finalScore >= 50) grade = 'NEEDS_IMPROVEMENT';

  // 5. Actionable Suggestions
  const suggestions: string[] = [];
  const missingRequired = requiredSlots.filter((s) => s.status === 'MISSING');
  const partialRequired = requiredSlots.filter((s) => s.status === 'PARTIAL');

  if (missingRequired.length > 0) {
    suggestions.push(`Bổ sung gấp ảnh các khu vực bắt buộc: ${missingRequired.map((s) => s.title).join(', ')}.`);
  }
  if (partialRequired.length > 0) {
    suggestions.push(`Cần thêm ảnh cho các phòng còn thiếu: ${partialRequired.map((s) => s.title).join(', ')}.`);
  }
  if (blurryCount > 0) {
    suggestions.push(`Có ${blurryCount} ảnh bị mờ nét, nên chụp lại ở nơi đủ ánh sáng để không bị trừ điểm xếp hạng.`);
  }
  if (duplicateCount > 0) {
    suggestions.push(`Phát hiện ${duplicateCount} ảnh bị trùng lặp. Hãy thay thế bằng góc nhìn khác hoặc xóa bớt ảnh trùng.`);
  }
  if (finalScore >= 85) {
    suggestions.push('Bộ ảnh rất xuất sắc và đầy đủ! Tin đăng đạt tiêu chuẩn hiển thị tối ưu.');
  }

  return {
    completeness_score: finalScore,
    grade,
    total_photos: photos.length,
    unique_angles_count: uniqueAnglesCount,
    duplicate_warnings: duplicateWarnings,
    annotated_photos: annotatedPhotos,
    checklist,
    actionable_suggestions: suggestions,
  };
}
