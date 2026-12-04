import React, { useState, useMemo, useRef } from 'react';
import {
  Sparkles, Upload, MapPin, CheckCircle, AlertTriangle, AlertCircle, ShieldAlert,
  Image as ImageIcon, ArrowRight, ArrowLeft, Trash2, Star, RefreshCw, FileText, X
} from 'lucide-react';
import LocationPickerComponent from './LocationPickerComponent';
import Button from './Button';
import PhotoCompletenessCard from './PhotoCompletenessCard';
import {
  evaluatePhotoCompletenessClient,
  StudioPhotoItem,
  PhotoCompletenessResult,
} from '../utils/photoCompleteness';
import { CORE_API_URL, AI_API_URL } from '../config';

const ROOM_LABELS: Record<string, string> = {
  UNINSPECTED: 'Chưa kiểm định',
  FACADE: 'Mặt tiền / Tòa nhà',
  LIVING_ROOM: 'Phòng khách',
  BEDROOM: 'Phòng ngủ',
  KITCHEN: 'Phòng bếp',
  BATHROOM: 'Phòng tắm / WC',
  BALCONY: 'Ban công / View',
  LIVING_BED_COMBO: 'Studio (Khách & Ngủ)',
  OPEN_KITCHEN_LIVING: 'Khách liền bếp',
  STRUCTURE: 'Kết cấu / Thô',
  OTHER: 'Khu vực khác',
  SPAM_OR_AD: 'Không hợp lệ (Quảng cáo/Rác)',
};

interface AiListingStudioProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: 'ADMIN' | 'SELLER';
  };
  token: string;
  onSuccess: () => void;
  onCancel?: () => void;
}

export default function AiListingStudio({ user, token, onSuccess, onCancel }: AiListingStudioProps) {
  // Form states
  const [rawText, setRawText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractSuccess, setExtractSuccess] = useState(false);

  // Staged LLM extraction cache: Holds pure LLM-extracted metadata for Thước đo thị giác in Phase 1
  // WITHOUT prematurely auto-filling editable form inputs below!
  const [stagedNlpData, setStagedNlpData] = useState<any>(null);
  const [stagedText, setStagedText] = useState<string>('');
  const inFlightExtractionRef = useRef<{ text: string; promise: Promise<any> } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState<number | ''>('');
  const [area, setArea] = useState<number | ''>('');
  const [bedrooms, setBedrooms] = useState<number | ''>('');
  const [bathrooms, setBathrooms] = useState<number | ''>('');
  const [propertyType, setPropertyType] = useState('');
  const [layoutType, setLayoutType] = useState<'STANDARD' | 'STUDIO'>('STANDARD');
  const [handoverStatus, setHandoverStatus] = useState<'FULL' | 'RAW'>('FULL');
  const [legalStatus, setLegalStatus] = useState('');
  const [direction, setDirection] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(10.7769);
  const [longitude, setLongitude] = useState<number>(106.7009);
  const [adminPublishDirectly, setAdminPublishDirectly] = useState<boolean>(user.role === 'ADMIN');

  // Photos & Inspection state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [inspectedPhotos, setInspectedPhotos] = useState<StudioPhotoItem[]>([]);
  const [isInspecting, setIsInspecting] = useState(false);
  const [hasInspectedOnce, setHasInspectedOnce] = useState(false);
  const [hasUninspectedChanges, setHasUninspectedChanges] = useState(false);
  const [inspectProgress, setInspectProgress] = useState<{
    current: number;
    total: number;
    percent: number;
    currentName: string;
    stepText: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Target specs for Thước đo thị giác AI:
  // 100% LLM-driven / User form-driven. Absolutely ZERO hardcoded regex word guessing!
  // Prioritizes user's manual form modifications if any.
  // Otherwise, uses structured metadata extracted by the LLM (stagedNlpData), or standard defaults.
  const targetSpecs = useMemo(() => {
    return {
      property_type: propertyType || stagedNlpData?.property_type || 'HOUSE',
      layout_type: layoutType || stagedNlpData?.layout_type || 'STANDARD',
      handover_status: handoverStatus || stagedNlpData?.handover_status || 'FULL',
      bedrooms: bedrooms !== '' ? Number(bedrooms) : (stagedNlpData?.bedrooms ?? 1),
      bathrooms: bathrooms !== '' ? Number(bathrooms) : (stagedNlpData?.bathrooms ?? 1),
    };
  }, [propertyType, layoutType, handoverStatus, bedrooms, bathrooms, stagedNlpData]);

  // Pure Reactive Completeness Evaluation (Apple HIG)
  const completenessResult = useMemo(() => {
    return evaluatePhotoCompletenessClient(inspectedPhotos, targetSpecs);
  }, [inspectedPhotos, targetSpecs]);

  // Identify any invalid photos (ads, non-real estate, spam)
  const hasInvalidPhotos = inspectedPhotos.some(
    (p) => p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.room_tag === 'SPAM_OR_AD'
  );

  // Identify any photos that are not yet inspected by AI (newly uploaded or added later)
  const hasUninspectedPhotos = inspectedPhotos.some(
    (p) => p.room_tag === 'UNINSPECTED' || p.blur_score === null || p.blur_score === undefined
  );

  // Validation: Inspection only valid when BOTH description and photos are provided
  const hasDesc = Boolean((rawText && rawText.trim().length > 0) || (description && description.trim().length > 0));
  const hasPhotos = inspectedPhotos.length > 0;
  const canInspect = hasDesc && hasPhotos;

  // Helper: Apply extracted NLP data to form state and checklist specs
  const applyNlpData = (data: any, text: string) => {
    if (!data) return;
    if (data.title) setTitle(data.title);
    if (data.price !== null && data.price !== undefined) setPrice(data.price);
    if (data.area !== null && data.area !== undefined) setArea(data.area);
    if (data.bedrooms !== null && data.bedrooms !== undefined) setBedrooms(data.bedrooms);
    if (data.bathrooms !== null && data.bathrooms !== undefined) setBathrooms(data.bathrooms);
    if (data.property_type) setPropertyType(data.property_type);
    if (data.legal_status) setLegalStatus(data.legal_status);
    if (data.direction) setDirection(data.direction);
    if (data.address) setAddress(data.address);
    if (data.latitude) setLatitude(data.latitude);
    if (data.longitude) setLongitude(data.longitude);

    if (data.layout_type) setLayoutType(data.layout_type);
    if (data.handover_status) setHandoverStatus(data.handover_status);

    if (data.generated_description) {
      setDescription(data.generated_description);
    } else {
      setDescription(text);
    }

    setExtractSuccess(true);
  };

  // Pure LLM extraction via server /api/v1/nlp/extract (100% LLM understanding, NO regex guessing!)
  const fetchNlpExtraction = async (text: string) => {
    const trimmed = (text || '').trim();
    if (!trimmed) return null;

    if (stagedText === trimmed && stagedNlpData) {
      return stagedNlpData;
    }

    if (inFlightExtractionRef.current?.text === trimmed) {
      return inFlightExtractionRef.current.promise;
    }

    const promise = (async () => {
      try {
        const res = await fetch(`${CORE_API_URL}/api/v1/nlp/extract`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ raw_text: trimmed }),
        });
        if (!res.ok) {
          throw new Error(`NLP Extract API failed with status ${res.status}`);
        }
        const data = await res.json();
        setStagedNlpData(data);
        setStagedText(trimmed);
        return data;
      } catch (err) {
        console.error('[NLP Extract Error]:', err);
        return null;
      } finally {
        if (inFlightExtractionRef.current?.text === trimmed) {
          inFlightExtractionRef.current = null;
        }
      }
    })();

    inFlightExtractionRef.current = { text: trimmed, promise };
    return promise;
  };

  // 1. Standalone Multimodal AI Extraction Trigger (Phase 2: Fill Form)
  const handleAiExtract = async () => {
    if (hasInvalidPhotos) {
      alert('Phát hiện hình ảnh không hợp lệ (ảnh rác hoặc quảng cáo). Vui lòng xóa bỏ các ảnh vi phạm trước khi phân tích!');
      return;
    }

    if (inspectedPhotos.length > 0 && hasUninspectedPhotos) {
      alert('Phát hiện có hình ảnh chưa qua kiểm định AI (hoặc vừa được tải thêm). Vui lòng bấm "Kiểm định" trước khi phân tích tin!');
      return;
    }

    const textToExtract = (rawText || description || '').trim();
    if (!textToExtract && inspectedPhotos.length === 0) {
      alert('Vui lòng nhập đoạn văn bài đăng hoặc tải ảnh lên để AI phân tích!');
      return;
    }

    setIsExtracting(true);
    setExtractSuccess(false);
    try {
      let data = stagedNlpData;
      // If not yet staged or text was edited, call the LLM endpoint
      if (!data || stagedText !== textToExtract) {
        data = await fetchNlpExtraction(textToExtract);
      }
      if (data) {
        applyNlpData(data, textToExtract);
      }
    } finally {
      setIsExtracting(false);
    }
  };

  // 2. User Uploads Local Images (Staged with UNINSPECTED status, awaiting single source of truth inspection)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const newIncomingFiles = Array.from(e.target.files);
    e.target.value = '';

    const newPhotos: StudioPhotoItem[] = newIncomingFiles.map((file, idx) => ({
      id: `photo_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 6)}`,
      filename: file.name,
      preview_url: URL.createObjectURL(file),
      fileRef: file,
      is_ai_generated: false,
      is_inspecting: false,
      room_tag: 'UNINSPECTED',
      blur_score: null,
      is_blurry: false,
      is_real_estate: true,
      rejection_risk: 'LOW',
      rejection_reason: null,
      is_recommended_thumbnail: false,
      dhash: undefined,
      is_low_texture: false,
    }));

    setInspectedPhotos((prev) => [...prev, ...newPhotos]);
    setSelectedFiles((prev) => [...prev, ...newIncomingFiles]);
    setHasUninspectedChanges(true);
  };

  // 3. User explicitly triggers or re-runs Computer Vision Inspection (Optimized: Only inspect uninspected photos)
  const handleRunInspection = async () => {
    if (!canInspect || isInspecting) return;
    setIsInspecting(true);

    // Identify only uninspected photos (newly uploaded or not yet audited)
    const photosToInspect = inspectedPhotos.filter(
      (p) => p.room_tag === 'UNINSPECTED' || p.blur_score === null || p.blur_score === undefined
    );

    // If all photos are already inspected, complete immediately
    if (photosToInspect.length === 0) {
      const textToAnalyze = (rawText || description || '').trim();
      if (textToAnalyze && stagedText !== textToAnalyze) {
        await fetchNlpExtraction(textToAnalyze);
      }
      setHasInspectedOnce(true);
      setHasUninspectedChanges(false);
      setInspectProgress({
        current: 1,
        total: 1,
        percent: 100,
        currentName: '',
        stepText: 'Toàn bộ hình ảnh đã được kiểm định! Thước đo thị giác đã cập nhật.',
      });
      setTimeout(() => {
        setInspectProgress(null);
        setIsInspecting(false);
      }, 700);
      return;
    }

    // Mark scanning spinner ONLY on photos that need inspection
    const targetIds = new Set(photosToInspect.map((p) => p.id));
    setInspectedPhotos((current) =>
      current.map((p) => (targetIds.has(p.id) ? { ...p, is_inspecting: true } : p))
    );

    const totalToInspect = photosToInspect.length;
    setInspectProgress({
      current: 0,
      total: totalToInspect,
      percent: 20,
      currentName: '',
      stepText: `Đang tải lên và phân tích ${totalToInspect} ảnh mới qua AI Vision...`,
    });

    try {
      // 1 Batch Request only for staged uninspected photos with fileRef
      const formData = new FormData();
      photosToInspect.forEach((photo) => {
        if (photo.fileRef) {
          const safeName = `${photo.id}___${photo.filename}`;
          formData.append('files', photo.fileRef, safeName);
          formData.append('photo_ids', photo.id || '');
        }
      });

      setInspectProgress({
        current: Math.floor(totalToInspect / 2),
        total: totalToInspect,
        percent: 60,
        currentName: '',
        stepText: `AI đang kiểm định ${totalToInspect} ảnh mới, đo độ nét, quét trùng lặp & trích xuất tiêu chuẩn...`,
      });

      // Concurrently run Computer Vision inspection on images AND LLM extraction on text (if not yet staged)
      const textToAnalyze = (rawText || description || '').trim();
      const nlpPromise =
        textToAnalyze && stagedText !== textToAnalyze
          ? fetchNlpExtraction(textToAnalyze)
          : Promise.resolve(stagedNlpData);

      // Run Vision CV inspection AND LLM extraction concurrently (Phase 1)
      // Notice: LLM result is staged for Thước đo thị giác, NOT prematurely filled into form inputs!
      const [res] = await Promise.all([
        fetch(`${AI_API_URL}/api/v1/cv/inspect?skip_duplicate_llm=true`, {
          method: 'POST',
          body: formData,
        }),
        nlpPromise,
      ]);

      if (!res.ok) {
        throw new Error(`Inspect API failed with status ${res.status}`);
      }

      const data = await res.json();
      console.log('[Inspect API Response]:', data);
      const incomingList: any[] = data?.results || data?.images || [];

      // Build robust lookup map strictly by ID
      const cvById = new Map<string, any>();
      incomingList.forEach((img) => {
        if (img.id) {
          cvById.set(img.id, img);
        }
      });

      // Update photos: ONLY update target photos, preserving already-inspected photos untouched!
      setInspectedPhotos((current) => {
        const updated = current.map((p) => {
          if (!p.id || !targetIds.has(p.id)) {
            return { ...p, is_inspecting: false };
          }
          const cvData = cvById.get(p.id);
          if (cvData) {
            const { is_recommended_thumbnail: _discardThumb, id: _discardId, ...cvProps } = cvData;
            console.log(`[Mapped CV Photo] "${p.filename}" (id: ${p.id}) -> tag: ${cvProps.room_tag}, risk: ${cvProps.rejection_risk}, blur: ${cvProps.blur_score}`);
            return {
              ...p,
              ...cvProps,
              is_inspecting: false,
            };
          }
          return {
            ...p,
            is_inspecting: false,
          };
        });

        // Enforce ONE thumbnail across all photos (Keep existing thumbnail if valid)
        const hasViolation = (item: any) =>
          item.rejection_risk === 'HIGH' || item.is_real_estate === false || item.room_tag === 'SPAM_OR_AD';

        const existingValidThumbIndex = updated.findIndex((item) => item.is_recommended_thumbnail && !hasViolation(item));
        let chosenIndex = existingValidThumbIndex;

        if (chosenIndex === -1) {
          const tagPriority = (tag: string) => {
            if (tag === 'FACADE') return 1;
            if (tag === 'LIVING_ROOM') return 2;
            if (tag === 'BEDROOM') return 3;
            if (tag === 'KITCHEN') return 4;
            return 10;
          };

          let bestScore = -999999;
          updated.forEach((item, idx) => {
            if (hasViolation(item)) return;
            const priorityScore = 1000 - tagPriority(item.room_tag) * 100;
            const sharpness = item.blur_score || 0;
            const totalScore = priorityScore + sharpness;
            if (totalScore > bestScore) {
              bestScore = totalScore;
              chosenIndex = idx;
            }
          });

          if (chosenIndex === -1 && updated.length > 0) {
            chosenIndex = 0;
          }
        }

        return updated.map((item, idx) => ({
          ...item,
          is_recommended_thumbnail: idx === chosenIndex,
        }));
      });

      setHasInspectedOnce(true);
      setHasUninspectedChanges(false);

      setInspectProgress({
        current: totalToInspect,
        total: totalToInspect,
        percent: 100,
        currentName: '',
        stepText: `Đã hoàn tất kiểm định ${totalToInspect} ảnh mới! Thước đo thị giác đã kích hoạt.`,
      });
    } catch (err) {
      console.error('Batch inspect error:', err);
      setInspectProgress({
        current: totalToInspect,
        total: totalToInspect,
        percent: 100,
        currentName: '',
        stepText: `Đã xảy ra lỗi khi kiểm định ảnh. Vui lòng thử lại.`,
      });
    } finally {
      setTimeout(() => {
        setInspectProgress(null);
        setIsInspecting(false);
      }, 700);
    }
  };

  // Toggle Thumbnail
  const handleSetThumbnail = (idxToSet: number) => {
    setInspectedPhotos((prev) =>
      prev.map((photo, idx) => ({
        ...photo,
        is_recommended_thumbnail: idx === idxToSet,
      }))
    );
  };

  // Remove Photo
  const handleRemovePhoto = (idxToRemove: number) => {
    const removedPhoto = inspectedPhotos[idxToRemove];
    setInspectedPhotos((prev) => {
      const filtered = prev
        .filter((_, idx) => idx !== idxToRemove)
        .map((p) => {
          if (
            removedPhoto &&
            (p.duplicate_of === removedPhoto.filename || p.duplicate_of === removedPhoto.id)
          ) {
            return { ...p, is_duplicate: false, duplicate_of: null, duplicate_reason: null };
          }
          return p;
        });
      if (filtered.length > 0 && !filtered.some((p) => p.is_recommended_thumbnail)) {
        filtered[0].is_recommended_thumbnail = true;
      }
      const stillHasUninspected = filtered.some(
        (p) => p.room_tag === 'UNINSPECTED' || p.blur_score === null || p.blur_score === undefined
      );
      setHasUninspectedChanges(stillHasUninspected);
      return filtered;
    });
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  // Update room tag for a photo
  const handleRoomTagChange = (idx: number, newTag: string) => {
    setInspectedPhotos((prev) =>
      prev.map((photo, i) => (i === idx ? { ...photo, room_tag: newTag } : photo))
    );
  };

  // 4. Submit Listing
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !price || !area || !address) {
      setErrorMsg('Vui lòng điền đầy đủ tiêu đề, giá, diện tích và địa chỉ.');
      return;
    }

    const hasViolations = inspectedPhotos.some((p) => p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.room_tag === 'SPAM_OR_AD');
    if (hasViolations) {
      const confirmSubmit = window.confirm(
        '⚠️ CẢNH BÁO AI KIỂM ĐỊNH: Tin đăng của bạn có chứa hình ảnh vi phạm tiêu chuẩn (quảng cáo, ảnh rác, không phải BĐS thực tế). Tin này có nguy cơ cao sẽ bị Admin TỪ CHỐI (REJECT). Bạn có chắc chắn muốn nộp không?'
      );
      if (!confirmSubmit) return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const finalImages: any[] = [];
      for (let i = 0; i < inspectedPhotos.length; i++) {
        const photo = inspectedPhotos[i];
        let url = photo.url;

        if (photo.fileRef) {
          try {
            const formData = new FormData();
            formData.append('file', photo.fileRef);
            const headers: Record<string, string> = {};
            if (token) {
              headers['Authorization'] = `Bearer ${token}`;
            }
            const upRes = await fetch(`${CORE_API_URL}/api/upload`, {
              method: 'POST',
              headers,
              body: formData,
            });
            const upData = await upRes.json();
            if (upData && upData.url) {
              url = upData.url;
            } else {
              console.error('Upload failed, response:', upData);
            }
          } catch (uploadErr) {
            console.error('File upload error:', uploadErr);
          }
        }

        if (!url || url.startsWith('blob:')) {
          url = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800';
        }

        finalImages.push({
          url,
          roomTag: photo.room_tag || 'OTHER',
          isThumbnail: Boolean(photo.is_recommended_thumbnail),
          blurScore: photo.blur_score || null,
          isBlurry: photo.is_blurry || false,
          orderIndex: i + 1,
        });
      }

      const initialStatus = user.role === 'ADMIN' && adminPublishDirectly ? 'PUBLISHED' : 'PENDING';

      const payload = {
        title,
        description: description || title,
        price: Number(price),
        area: Number(area),
        bedrooms: bedrooms !== '' ? Number(bedrooms) : 1,
        bathrooms: bathrooms !== '' ? Number(bathrooms) : 1,
        propertyType: propertyType || 'APARTMENT',
        legalStatus: legalStatus || 'SO_HONG',
        direction: direction || null,
        address,
        latitude: Number(latitude),
        longitude: Number(longitude),
        status: initialStatus,
        photoCompletenessScore: completenessResult.completeness_score,
        images: finalImages,
      };

      const res = await fetch(`${CORE_API_URL}/api/listings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        alert(
          initialStatus === 'PUBLISHED'
            ? 'Đăng tin thành công! Tin đã được xuất bản trực tiếp lên sàn.'
            : 'Đăng tin thành công! Tin đang ở trạng thái Chờ duyệt (PENDING).'
        );
        onSuccess();
      } else {
        const data = await res.json();
        setErrorMsg(data.error || 'Có lỗi xảy ra khi tạo tin đăng.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi kết nối máy chủ');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn text-slate-900">
      {/* Header Bar */}
      <header data-testid="admin-header" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 p-4 sm:p-6 rounded-3xl shadow-2xs">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold uppercase bg-blue-50 text-[#007AFF] border border-blue-200">
              {user.role === 'ADMIN' ? 'Admin Portal' : 'Seller Workspace'}
            </span>
            <span className="text-[11px] text-slate-500 truncate">• {user.fullName} ({user.email})</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
            AI Listing Studio • Đăng Tin Thông Minh
          </h1>
        </div>
        {onCancel && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onCancel}
            icon={<ArrowLeft className="w-4 h-4" />}
            className="self-start sm:self-auto shrink-0"
          >
            Quay lại danh sách
          </Button>
        )}
      </header>

      {/* TOP MULTIMODAL AI STUDIO */}
      <div className="bg-white border border-slate-200/80 p-4 sm:p-6 md:p-8 rounded-3xl shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#007AFF] text-white rounded-2xl shadow-md shadow-blue-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">
                AI Multimodal Extraction & Vision
              </h2>
              <p className="text-xs text-slate-500">
                Tự động bóc tách tin từ văn bản bài đăng và thẩm định chất lượng hình ảnh thông minh.
              </p>
            </div>
          </div>
          {extractSuccess && (
            <span className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-1.5 rounded-full font-bold flex items-center gap-1.5 shadow-2xs self-start sm:self-auto animate-fadeIn">
              <CheckCircle className="w-4 h-4 text-emerald-600" /> Đã trích xuất xong!
            </span>
          )}
        </div>

        {/* 2-Columns: Text Ingestion & Image Upload side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left Column: Raw Text */}
          <div className="space-y-2 flex flex-col justify-between">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                <FileText className="w-4 h-4 text-[#007AFF]" />
                <span>1. Đoạn văn bài đăng (Zalo / Facebook)</span>
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setHasUninspectedChanges(true);
                  if (stagedNlpData && stagedText !== e.target.value) {
                    setStagedNlpData(null);
                    setStagedText('');
                  }
                }}
                placeholder="Dán đoạn tin rao vặt vào đây... (Ví dụ: 'Cần bán gấp chung cư Masteri Thảo Điền 2PN 2WC diện tích 75m2 giá 4.2 tỷ sổ hồng riêng tại 159 Xa Lộ Hà Nội, Quận 2, view sông...')"
                className="w-full p-3.5 rounded-2xl border border-slate-200 text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none bg-slate-50 placeholder-slate-400 leading-relaxed"
              />
            </div>
            <div className="flex justify-between items-center pt-1">
              <button
                type="button"
                onClick={() => {
                  const sample =
                    'Bán gấp nhà HXH Huỳnh Tấn Phát, P. Tân Thuận Đông, Quận 7.\nDT: 4x15m (60m2 thổ cư), kết cấu 1 trệt 2 lầu, 4pn 3wc, sân để xe rộng rãi. Hẻm xe hơi 5m thông thoáng, cách mặt tiền 30m.\nKhu dân trí cao, gần trường ĐH Tôn Đức Thắng, BV FV, cách Crescent Mall chỉ 5p chạy xe.\nGiá chốt nhanh: 5 tỏi 2 (thương lượng bớt lộc cho khách thiện chí). Sổ hồng riêng chính chủ, công chứng trong ngày.\nLiên hệ xem nhà: 0909.123.456 (Miễn trung gian).';
                  setRawText(sample);
                  setHasUninspectedChanges(true);
                }}
                className="text-xs font-semibold text-[#007AFF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                + Chèn đoạn tin mẫu
              </button>
              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawText('');
                    setStagedNlpData(null);
                    setStagedText('');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Xoá văn bản
                </button>
              )}
            </div>
          </div>

          {/* Right Column: IMAGE UPLOAD DIRECTLY ON TOP */}
          <div className="space-y-2 flex flex-col justify-between">
            <div>
              <label className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#007AFF]" />
                  <span>2. Hình ảnh BĐS ({inspectedPhotos.length} ảnh)</span>
                </span>
                {isInspecting && (
                  <span className="text-[11px] text-[#007AFF] font-semibold flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Đang kiểm định AI...
                  </span>
                )}
              </label>

              {/* Upload Dropzone Container */}
              <div className="border-2 border-dashed border-blue-200 bg-blue-50/40 hover:bg-blue-50/80 p-4 rounded-2xl text-center space-y-2 transition-colors flex flex-col items-center justify-center min-h-[125px]">
                <Upload className="w-6 h-6 text-[#007AFF]" />
                <div className="text-xs font-semibold text-slate-700">
                  Kéo thả hoặc chạm để chọn ảnh từ thiết bị
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="top-file-upload-admin"
                />
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <label
                    htmlFor="top-file-upload-admin"
                    className="inline-flex items-center gap-2 px-5 py-2.5 font-bold rounded-full text-xs cursor-pointer transition-all shadow-xs active:scale-[0.98] bg-[#007AFF] hover:bg-[#0071E3] text-white shadow-blue-500/20"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{inspectedPhotos.length > 0 ? 'Thêm ảnh từ thiết bị' : 'Chọn ảnh từ thiết bị'}</span>
                  </label>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 pt-1">
              {!hasDesc && !hasPhotos
                ? 'Nhập đoạn tin bài đăng và chọn ảnh để kích hoạt nút Kiểm định AI.'
                : !hasDesc
                ? 'Vui lòng nhập thêm đoạn tin bài đăng (bên trái) để mở khóa nút Kiểm định.'
                : !hasPhotos
                ? 'Vui lòng chọn thêm ảnh từ thiết bị để mở khóa nút Kiểm định.'
                : 'Đã sẵn sàng! Bấm nút "Kiểm định" để AI phân loại phòng, đo độ nét và tính độ đầy đủ.'}
            </p>
          </div>
        </div>


        {/* Photos Preview Strip in AI Studio */}
        {inspectedPhotos.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#007AFF]" />
                <span>Bộ sưu tập hình ảnh đã nạp ({inspectedPhotos.length} ảnh):</span>
              </span>

              <div className="flex items-center gap-2.5 self-start sm:self-auto">
                <label
                  htmlFor="top-file-upload-admin"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-full text-xs cursor-pointer transition-all border border-slate-200 shadow-2xs active:scale-95"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>+ Thêm ảnh</span>
                </label>

                <button
                  type="button"
                  onClick={handleRunInspection}
                  disabled={!canInspect || isInspecting}
                  title={
                    !canInspect
                      ? !hasDesc && !hasPhotos
                        ? 'Vui lòng nhập đoạn tin bài đăng và chọn ảnh để kiểm định'
                        : !hasDesc
                        ? 'Vui lòng nhập đoạn tin bài đăng (bên trái) để mở khóa nút Kiểm định'
                        : 'Vui lòng chọn ít nhất 1 ảnh để mở khóa nút Kiểm định'
                      : 'Bấm để AI kiểm định hình ảnh'
                  }
                  className={`inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-2.5 font-black rounded-full text-xs sm:text-sm transition-all shadow-md ${
                    !canInspect
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                      : hasUninspectedChanges
                      ? 'bg-[#007AFF] hover:bg-[#0071E3] text-white shadow-blue-500/25 ring-2 ring-blue-400/40 cursor-pointer active:scale-95'
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/20 cursor-pointer active:scale-95'
                  }`}
                >
                  {isInspecting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Đang kiểm định...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className={`w-4 h-4 ${canInspect ? 'text-amber-300' : 'text-slate-400'}`} />
                      <span>Kiểm định</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {inspectedPhotos.map((item, idx) => {
                const isViolation = item.rejection_risk === 'HIGH' || item.is_real_estate === false || item.room_tag === 'SPAM_OR_AD';
                const annotatedItem = completenessResult.annotated_photos[idx];
                const isDuplicate = Boolean(annotatedItem?.is_duplicate);

                return (
                  <div
                    key={item.preview_url || item.url || `${item.filename}_${idx}`}
                    className={`group relative rounded-2xl overflow-hidden border-2 transition-all bg-slate-50 flex flex-col justify-between shadow-2xs ${
                      isViolation
                        ? 'border-red-500 bg-red-50 ring-2 ring-red-400/40'
                        : isDuplicate
                        ? 'border-rose-500 bg-rose-50/60 ring-2 ring-rose-400/40'
                        : item.is_recommended_thumbnail
                        ? 'border-[#007AFF] ring-2 ring-[#007AFF]/30'
                        : item.is_blurry
                        ? 'border-amber-400 bg-amber-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="relative h-28 w-full bg-slate-100 overflow-hidden">
                      <img
                        src={item.preview_url || item.url}
                        alt={item.caption || item.filename || 'preview'}
                        className="w-full h-full object-cover"
                      />

                      {/* Live Scanning Overlay when inspecting this image */}
                      {item.is_inspecting && (
                        <div className="absolute inset-0 bg-white/80 backdrop-blur-2xs flex flex-col items-center justify-center text-slate-900 text-[10px] font-bold gap-1.5 z-10 animate-fadeIn">
                          <RefreshCw className="w-4 h-4 animate-spin text-[#007AFF]" />
                          <span>Đang quét...</span>
                        </div>
                      )}

                      {isViolation ? (
                        <span className="absolute top-1.5 left-1.5 bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow flex items-center gap-1 animate-pulse z-10">
                          <AlertTriangle className="w-2.5 h-2.5" /> Không hợp lệ
                        </span>
                      ) : isDuplicate ? (
                        <span className="absolute top-1.5 left-1.5 bg-rose-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full shadow flex items-center gap-1 z-10 animate-pulse">
                          <AlertTriangle className="w-2.5 h-2.5" /> Trùng lặp
                        </span>
                      ) : item.is_recommended_thumbnail && item.room_tag !== 'UNINSPECTED' ? (
                        <span className="absolute top-1.5 left-1.5 bg-[#007AFF] text-white text-[9px] font-extrabold px-2 py-0.5 rounded-full shadow flex items-center gap-1 z-10">
                          <Star className="w-2.5 h-2.5 fill-current" /> Ảnh Bìa
                        </span>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-1.5 right-1.5 bg-black/60 hover:bg-red-600 text-white rounded-full p-1 transition-colors z-20 cursor-pointer"
                        title="Xoá ảnh này"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="p-2 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        {item.room_tag === 'UNINSPECTED' ? (
                          <div
                            className="text-[10px] font-semibold rounded-lg px-2 py-1 bg-amber-50 text-amber-800 border border-amber-200/90 text-center w-full cursor-not-allowed select-none"
                            title="Chỉ được phân loại phòng sau khi kiểm định xong"
                          >
                            <span>Chưa kiểm định</span>
                          </div>
                        ) : (
                          <select
                            value={item.room_tag}
                            onChange={(e) => handleRoomTagChange(idx, e.target.value)}
                            disabled={item.is_inspecting}
                            className={`text-[10px] font-bold rounded-lg px-1.5 py-1 border focus:outline-none w-full cursor-pointer ${
                              isViolation
                                ? 'bg-red-100 text-red-800 border-red-300'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <option value="FACADE">Mặt tiền / Tòa nhà</option>
                            <option value="LIVING_ROOM">Phòng khách</option>
                            <option value="LIVING_BED_COMBO">Studio (Khách & Ngủ)</option>
                            <option value="OPEN_KITCHEN_LIVING">Khách liền bếp</option>
                            <option value="BEDROOM">Phòng ngủ</option>
                            <option value="KITCHEN">Phòng bếp</option>
                            <option value="BATHROOM">Phòng tắm / WC</option>
                            <option value="BALCONY">Ban công / View</option>
                            <option value="STRUCTURE">Kết cấu thô / Dầm cột</option>
                            <option value="OTHER">Khu vực khác</option>
                            <option value="SPAM_OR_AD">Ảnh không hợp lệ</option>
                          </select>
                        )}
                      </div>

                      {/* Duplicate Notice */}
                      {isDuplicate && !isViolation && (
                        <div className="text-[10px] text-rose-700 bg-rose-50 p-1.5 rounded-lg border border-rose-200 font-bold leading-tight flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                          <span>Trùng lặp</span>
                        </div>
                      )}

                      {/* Rejection Reason Notice (only for violations or blurry/questionable photos) */}
                      {item.rejection_reason && (isViolation || item.is_blurry || item.rejection_risk === 'MEDIUM') && (
                        <div
                          className="text-[10px] text-red-700 bg-red-50 p-2 rounded-xl border border-red-200 font-medium leading-snug break-words"
                          title={item.rejection_reason}
                        >
                          ⚠️ {item.rejection_reason}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                        <span className={item.is_blurry ? 'text-amber-600 font-bold' : ''}>
                          {item.blur_score !== null && item.blur_score !== undefined ? (
                            item.is_blurry ? (
                              <span className="text-amber-600 font-bold">⚠️ Mờ nét ({Math.round(item.blur_score)}đ)</span>
                            ) : (
                              <span>Độ nét: {Math.round(item.blur_score)}đ</span>
                            )
                          ) : (
                            <span className="text-slate-400 font-medium">Chờ kiểm định</span>
                          )}
                        </span>
                        {!item.is_recommended_thumbnail && !isViolation && !isDuplicate && !item.is_inspecting && item.room_tag !== 'UNINSPECTED' && (
                          <button
                            type="button"
                            onClick={() => handleSetThumbnail(idx)}
                            className="text-[#007AFF] hover:text-blue-800 font-bold cursor-pointer"
                          >
                            Làm bìa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Photo Completeness Gauge & Room Checklist Audit (Apple HIG) - Displayed Below Photos */}
        <PhotoCompletenessCard
          result={completenessResult}
          specs={{
            property_type: propertyType,
            layout_type: layoutType,
            handover_status: handoverStatus,
            bedrooms: bedrooms !== '' ? Number(bedrooms) : 1,
            bathrooms: bathrooms !== '' ? Number(bathrooms) : 1,
          }}
          isInspecting={isInspecting}
          hasInspectedOnce={hasInspectedOnce}
          hasUninspectedChanges={hasUninspectedChanges}
          onRunInspection={handleRunInspection}
        />

        {/* Action Row: Primary AI Trigger */}
        <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            {hasInvalidPhotos ? (
              <div className="flex items-center gap-2 text-rose-600 font-semibold bg-rose-50 px-3 py-1.5 rounded-full border border-rose-200">
                <div className="w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-2.5 h-2.5" />
                </div>
                <span>Phát hiện ảnh vi phạm tiêu chuẩn (quảng cáo/rác). Vui lòng xóa ảnh này để tiếp tục.</span>
              </div>
            ) : hasUninspectedPhotos && inspectedPhotos.length > 0 ? (
              <div className="flex items-center gap-2 text-amber-700 font-semibold bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200">
                <div className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-2.5 h-2.5" />
                </div>
                <span>Có ảnh chưa qua kiểm định AI. Vui lòng bấm &quot;Kiểm định&quot; ở trên trước khi phân tích.</span>
              </div>
            ) : inspectedPhotos.length > 0 ? (
              <div className="flex items-center gap-2 text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Toàn bộ {inspectedPhotos.length} ảnh đã được kiểm định hợp lệ.</span>
              </div>
            ) : (
              <span className="text-slate-500">Chưa có ảnh. Vui lòng chọn ảnh thực tế từ máy.</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="primary"
              size="lg"
              onClick={handleAiExtract}
              loading={isExtracting}
              disabled={isExtracting || hasInvalidPhotos || (inspectedPhotos.length > 0 && hasUninspectedPhotos)}
              loadingText="AI Đang Xử Lý..."
              icon={<Sparkles className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              AI Phân Tích & Điền Tin
            </Button>
          </div>
        </div>
      </div>

      {/* FORM REVIEW & SUBMIT */}
      <form onSubmit={handleSubmit} className="bg-white p-4 sm:p-6 md:p-8 rounded-3xl border border-slate-200/80 shadow-2xs space-y-6 sm:space-y-8">
        {errorMsg && (
          <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-2xl text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Basic Specs */}
        <div className="space-y-5">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#007AFF] text-white flex items-center justify-center text-xs font-black">1</span>
              <span>Thông tin chi tiết BĐS</span>
            </h2>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Tiêu đề tin đăng *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Căn hộ cao cấp Masteri Thảo Điền 2PN 2WC view sông"
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Loại hình BĐS</label>
              <select
                value={propertyType}
                onChange={(e) => setPropertyType(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="">-- Chọn loại hình BĐS --</option>
                <option value="APARTMENT">Chung cư / Căn hộ</option>
                <option value="HOUSE">Nhà phố / Nhà riêng</option>
                <option value="VILLA">Biệt thự (Villa)</option>
                <option value="LAND">Đất nền</option>
                <option value="OFFICE">Văn phòng</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Giá bán (VNĐ) *</label>
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="VD: 4200000000 (4.2 Tỷ)"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
              {price ? (
                <span className="text-[11px] text-[#007AFF] font-bold mt-1 block">
                  ~ {(Number(price) / 1e9).toFixed(2)} Tỷ VNĐ
                </span>
              ) : null}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Diện tích (m²) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={area}
                onChange={(e) => setArea(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="VD: 75"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
              {price && area ? (
                <span className="text-[11px] text-slate-500 mt-1 block">
                  ~ {(Number(price) / Number(area) / 1e6).toFixed(1)} triệu/m²
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Số phòng ngủ</label>
              <input
                type="number"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="VD: 2"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Số phòng tắm (WC)</label>
              <input
                type="number"
                value={bathrooms}
                onChange={(e) => setBathrooms(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="VD: 2"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Hướng nhà</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="">-- Hướng nhà (Tùy chọn) --</option>
                <option value="DONG_NAM">Đông Nam</option>
                <option value="DONG_BAC">Đông Bắc</option>
                <option value="TAY_NAM">Tây Nam</option>
                <option value="TAY_BAC">Tây Bắc</option>
                <option value="DONG">Chính Đông</option>
                <option value="TAY">Chính Tây</option>
                <option value="NAM">Chính Nam</option>
                <option value="BAC">Chính Bắc</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Pháp lý</label>
              <select
                value={legalStatus}
                onChange={(e) => setLegalStatus(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 focus:bg-white focus:outline-none"
              >
                <option value="">-- Pháp lý --</option>
                <option value="SO_HONG">Sổ hồng riêng</option>
                <option value="SO_DO">Sổ đỏ chính chủ</option>
                <option value="HOP_DONG_MUA_BAN">Hợp đồng mua bán</option>
                <option value="DANG_CHO_SO">Đang chờ cấp sổ</option>
                <option value="KHAC">Khác</option>
              </select>
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-bold text-slate-700 mb-1.5">
              <MapPin className="w-4 h-4 text-[#007AFF]" />
              <span>Địa chỉ bất động sản *</span>
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="VD: 159 Xa Lộ Hà Nội, Phường Thảo Điền, Quận 2, TP.HCM"
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none"
            />
          </div>

          {/* Interactive Map Pin Picker */}
          <div className="bg-slate-50 border border-slate-200 p-3 sm:p-4 rounded-3xl">
            <LocationPickerComponent
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lon) => {
                setLatitude(lat);
                setLongitude(lon);
              }}
            />
          </div>
        </div>

        {/* Section 2: Description */}
        <div className="space-y-3 pt-6 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#007AFF] text-white flex items-center justify-center text-xs font-black">2</span>
              <span>Mô tả chi tiết</span>
            </h2>
            {!hasInvalidPhotos && (
              <Button
                variant="blue-subtle"
                size="xs"
                onClick={handleAiExtract}
                loading={isExtracting}
                loadingText="Đang viết lại..."
                disabled={!rawText.trim()}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Viết lại
              </Button>
            )}
          </div>

          <textarea
            rows={8}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nội dung mô tả chi tiết căn nhà..."
            className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-900 leading-relaxed focus:bg-white focus:ring-2 focus:ring-[#007AFF] focus:outline-none font-sans"
          />
        </div>

        {/* Section 3: Publishing Option for ADMIN */}
        {user.role === 'ADMIN' && (
          <div className="p-4 bg-blue-50 border border-blue-200/80 rounded-2xl space-y-2">
            <div className="text-xs font-bold text-[#007AFF] flex items-center gap-2">
              <span>Đặc quyền Quản Trị Viên (Admin Privilege)</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={adminPublishDirectly}
                onChange={(e) => setAdminPublishDirectly(e.target.checked)}
                className="rounded text-[#007AFF] focus:ring-[#007AFF] w-4 h-4 bg-white border-slate-300"
              />
              <span>Phê duyệt xuất bản ngay lên sàn công khai (Trạng thái PUBLISHED)</span>
            </label>
            <p className="text-[11px] text-slate-500">
              Nếu bỏ chọn, tin đăng sẽ lưu ở trạng thái Chờ duyệt (PENDING) để kiểm duyệt sau.
            </p>
          </div>
        )}

        {/* Submit Action */}
        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            {user.role === 'ADMIN' && adminPublishDirectly
              ? 'Tin đăng sẽ xuất hiện ngay lập tức trên bản đồ và công cụ tìm kiếm của khách hàng.'
              : 'Tin đăng sẽ được lưu ở trạng thái PENDING chờ Admin phê duyệt.'}
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {onCancel && (
              <Button
                variant="secondary"
                size="lg"
                onClick={onCancel}
                className="w-full sm:w-auto"
              >
                Hủy bỏ
              </Button>
            )}
            <Button
              variant="primary"
              size="lg"
              type="submit"
              loading={isSubmitting}
              loadingText="Đang gửi tin đăng..."
              icon={<ArrowRight className="w-4 h-4" />}
              iconPosition="right"
              className="w-full sm:w-auto"
            >
              Đăng Tin BĐS Ngay
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
