/**
 * Photo Completeness Engine (Client Utility)
 * Provides pure reactive evaluation for Real Estate listings based on Apple HIG standards.
 */

export interface ListingSpecs {
  property_type?: string;
  layout_type?: 'STANDARD' | 'STUDIO';
  handover_status?: 'FULL' | 'RAW';
  bedrooms?: number;
  bathrooms?: number;
}

export interface StudioPhotoItem {
  id?: string;
  filename: string;
  caption?: string;
  room_tag: string;
  blur_score?: number | null;
  is_blurry?: boolean;
  dhash?: string;
  is_low_texture?: boolean;
  rejection_risk?: 'LOW' | 'MEDIUM' | 'HIGH';
  is_real_estate?: boolean;
  is_recommended_thumbnail?: boolean;
  preview_url?: string;
  url?: string;
  fileRef?: File;
  is_inspecting?: boolean;
  rejection_reason?: string | null;
  is_duplicate?: boolean;
  duplicate_of?: string | null;
  duplicate_reason?: string | null;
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
  grade: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL' | 'EMPTY';
  total_photos: number;
  unique_angles_count: number;
  duplicate_warnings: string[];
  annotated_photos: StudioPhotoItem[];
  checklist: ChecklistSlot[];
  actionable_suggestions: string[];
  has_violations?: boolean;
  violation_count?: number;
}

export function computeHammingDistance(hashA?: string, hashB?: string): number {
  if (!hashA || !hashB || hashA.length !== hashB.length) return 64;
  let dist = 0;
  for (let i = 0; i < hashA.length; i++) {
    const valA = parseInt(hashA[i], 16);
    const valB = parseInt(hashB[i], 16);
    if (isNaN(valA) || isNaN(valB)) return 64;
    let xor = valA ^ valB;
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

export function evaluatePhotoCompletenessClient(
  photos: StudioPhotoItem[] = [],
  specs: ListingSpecs = {}
): PhotoCompletenessResult {
  const propertyType = (specs.property_type || 'APARTMENT').toUpperCase();
  const layoutType = specs.layout_type || (propertyType === 'APARTMENT' && specs.bedrooms === 0 ? 'STUDIO' : 'STANDARD');
  const handoverStatus = specs.handover_status || 'FULL';
  const targetBedrooms = Math.max(1, specs.bedrooms || 1);
  const targetBathrooms = Math.max(1, specs.bathrooms || 1);

  // 1. Dynamic Near-Duplicate Detection (Evaluated strictly against CURRENT co-existing photos)
  const annotatedPhotos: StudioPhotoItem[] = photos.map((p, idx) => ({
    ...p,
    id: p.id || `photo_${idx}`,
    is_duplicate: false, // Reset and re-evaluate dynamically
    duplicate_of: undefined,
    duplicate_reason: undefined,
  }));

  const isViolationPhoto = (p: StudioPhotoItem) =>
    p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.room_tag === 'SPAM_OR_AD';

  const violationPhotos = annotatedPhotos.filter(isViolationPhoto);
  const violationCount = violationPhotos.length;
  const hasViolations = violationCount > 0;

  const duplicateIndices = new Set<number>();
  const duplicateWarnings: string[] = [];
  const duplicateGroups: Set<number>[] = [];

  for (let i = 0; i < annotatedPhotos.length; i++) {
    const photoA = annotatedPhotos[i];
    if (isViolationPhoto(photoA)) continue;

    for (let j = i + 1; j < annotatedPhotos.length; j++) {
      const photoB = annotatedPhotos[j];
      if (isViolationPhoto(photoB)) continue;

      let isDup = false;
      let reason = '';

      // Check 1: dHash Hamming distance
      if (photoA.dhash && photoB.dhash && !photoA.is_low_texture && !photoB.is_low_texture) {
        const dist = computeHammingDistance(photoA.dhash, photoB.dhash);
        if (dist <= 16) {
          isDup = true;
          reason = `Ảnh "${photoB.filename || 'Ảnh ' + (j + 1)}" bị trùng lặp góc chụp với "${photoA.filename || 'Ảnh ' + (i + 1)}" (sai khác ${dist}/64 bits).`;
        }
      }

      // Check 2: Server-side reported duplicate relationship (e.g. Vision LLM)
      // Only valid if BOTH partners photoA and photoB still co-exist in the current photo list!
      const rawA = photos[i];
      const rawB = photos[j];
      if (!isDup) {
        const aMatchesB =
          (rawA.duplicate_of && (rawA.duplicate_of === rawB.id || rawA.duplicate_of === rawB.filename)) ||
          (rawB.duplicate_of && (rawB.duplicate_of === rawA.id || rawB.duplicate_of === rawA.filename));
        if (aMatchesB) {
          isDup = true;
          reason = rawB.duplicate_reason || rawA.duplicate_reason || `Ảnh "${photoB.filename}" trùng góc với "${photoA.filename}".`;
        }
      }

      if (isDup) {
        duplicateIndices.add(i);
        duplicateIndices.add(j);
        if (!duplicateWarnings.includes(reason)) {
          duplicateWarnings.push(reason);
        }

        // Group connected components to count true redundant duplicates
        let foundGroup = duplicateGroups.find((g) => g.has(i) || g.has(j));
        if (foundGroup) {
          foundGroup.add(i);
          foundGroup.add(j);
        } else {
          duplicateGroups.push(new Set([i, j]));
        }
      }
    }
  }

  // Mark only photos that actually have an active duplicate partner in the current list
  duplicateIndices.forEach((idx) => {
    if (annotatedPhotos[idx]) {
      annotatedPhotos[idx].is_duplicate = true;
    }
  });

  // 2. Count UNIQUE valid photos per room tag (deduplicate ONLY within the SAME room tag)
  const nonViolationPhotos = annotatedPhotos.filter(
    (p) => !isViolationPhoto(p)
  );

  const tagToHashes: Record<string, string[]> = {};
  const validPhotosForChecklist: StudioPhotoItem[] = [];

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
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền đường.' : 'Thiếu ảnh mặt tiền đường trước thửa đất.',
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
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền tòa nhà.' : 'Nên có ảnh chụp sảnh hoặc toàn cảnh tòa chung cư.',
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
      tip: ((tagCounts['KITCHEN'] || 0) + (tagCounts['OPEN_KITCHEN_LIVING'] || 0)) >= 1 ? 'Đã có ảnh bếp.' : 'Thiếu ảnh khu vực bếp/chậu rửa.',
    });
    checklist.push({
      slot_key: 'BATHROOM',
      title: 'Phòng tắm / WC',
      required: true,
      current_count: tagCounts['BATHROOM'] || 0,
      target_count: 1,
      status: (tagCounts['BATHROOM'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['BATHROOM'] || 0) >= 1 ? 'Đã có ảnh WC.' : 'Thiếu ảnh phòng tắm / vệ sinh sạch sẽ.',
    });
  } else if (handoverStatus === 'RAW') {
    checklist.push({
      slot_key: 'FACADE',
      title: 'Mặt tiền / Tòa nhà',
      required: true,
      current_count: tagCounts['FACADE'] || 0,
      target_count: 1,
      status: (tagCounts['FACADE'] || 0) >= 1 ? 'FULFILLED' : 'MISSING',
      tip: (tagCounts['FACADE'] || 0) >= 1 ? 'Đã có ảnh mặt tiền.' : 'Thiếu ảnh mặt tiền bên ngoài.',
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
      tip: 'Nhà thô cần chụp rõ dầm cột, sàn bê tông và hệ thống điện nước chờ.',
    });
  } else {
    // STANDARD RESIDENTIAL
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
      grade: 'EMPTY',
      total_photos: 0,
      unique_angles_count: 0,
      duplicate_warnings: [],
      annotated_photos: [],
      checklist,
      actionable_suggestions: [],
      has_violations: false,
      violation_count: 0,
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

  // Calculate actual redundant duplicates (excluding 1 primary photo per group)
  let redundantDuplicateCount = 0;
  duplicateGroups.forEach((group) => {
    redundantDuplicateCount += Math.max(0, group.size - 1);
  });
  score -= Math.min(10, redundantDuplicateCount * 4);

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  let grade: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL' = 'CRITICAL';
  if (hasViolations) grade = 'CRITICAL';
  else if (finalScore >= 85) grade = 'EXCELLENT';
  else if (finalScore >= 70) grade = 'GOOD';
  else if (finalScore >= 50) grade = 'NEEDS_IMPROVEMENT';

  // 5. Actionable Suggestions (Chỉ chứa hành động cần cải thiện thực tế)
  const suggestions: string[] = [];

  if (hasViolations) {
    suggestions.push(`Xóa hoặc thay thế ${violationCount} ảnh không hợp lệ (nội dung quảng cáo hoặc không liên quan BĐS thực tế).`);
  }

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
  if (redundantDuplicateCount > 0) {
    suggestions.push(`Phát hiện ${redundantDuplicateCount} ảnh bị trùng lặp. Hãy thay thế bằng góc nhìn khác hoặc xóa bớt ảnh trùng.`);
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
    has_violations: hasViolations,
    violation_count: violationCount,
  };
}
