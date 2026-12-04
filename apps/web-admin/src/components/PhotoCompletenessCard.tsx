import React from 'react';
import {
  Sparkles, CheckCircle2, AlertTriangle, AlertCircle, RefreshCw,
  Home, Bed, Utensils, Bath, Sun, Layers, HelpCircle, ArrowRight, Zap
} from 'lucide-react';
import {
  PhotoCompletenessResult,
  ChecklistSlot,
  ListingSpecs
} from '../utils/photoCompleteness';

interface PhotoCompletenessCardProps {
  result: PhotoCompletenessResult;
  specs: ListingSpecs;
  isInspecting?: boolean;
  hasUninspectedChanges?: boolean;
  hasInspectedOnce?: boolean;
  onRunInspection?: () => void;
}

const SLOT_ICONS: Record<string, React.ReactNode> = {
  FACADE: <Home className="w-4 h-4" />,
  LIVING_ROOM: <Sun className="w-4 h-4" />,
  LIVING_BED_COMBO: <Layers className="w-4 h-4" />,
  BEDROOM: <Bed className="w-4 h-4" />,
  KITCHEN: <Utensils className="w-4 h-4" />,
  BATHROOM: <Bath className="w-4 h-4" />,
  BALCONY: <Sun className="w-4 h-4" />,
  STRUCTURE: <Layers className="w-4 h-4" />,
  OTHER: <HelpCircle className="w-4 h-4" />,
};

export default function PhotoCompletenessCard({
  result,
  specs,
  isInspecting = false,
  hasUninspectedChanges = false,
  hasInspectedOnce,
  onRunInspection,
}: PhotoCompletenessCardProps) {
  const {
    completeness_score,
    grade,
    total_photos,
    checklist,
    duplicate_warnings,
    actionable_suggestions,
    has_violations,
    violation_count = 0,
  } = result;

  const hasPhotos = total_photos > 0;

  const hasViolations =
    has_violations ??
    (result.annotated_photos?.some(
      (p) => p.rejection_risk === 'HIGH' || p.is_real_estate === false || p.room_tag === 'SPAM_OR_AD'
    ) ?? false);

  // Determine if photos have actually been inspected by CV/multimodal AI
  const isInspected =
    hasInspectedOnce ??
    (hasPhotos &&
      result.annotated_photos.some(
        (p) => p.room_tag !== 'UNINSPECTED' && p.blur_score !== null && p.blur_score !== undefined
      ));

  // Grade styling when photos exist and inspected
  const getGradeStyle = () => {
    if (hasViolations) {
      return {
        stroke: '#FF3B30', // Apple System Red
        bg: 'bg-rose-50',
        text: 'text-rose-700',
        border: 'border-rose-200',
        label: 'Có ảnh không hợp lệ',
        boostBadge: 'Chưa đạt chuẩn',
      };
    }
    if (completeness_score >= 85) {
      return {
        stroke: '#34C759', // Apple System Green
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        label: 'Xuất sắc • Tối ưu hiển thị',
        boostBadge: 'Tối ưu hiển thị',
      };
    }
    if (completeness_score >= 70) {
      return {
        stroke: '#007AFF', // Apple System Blue
        bg: 'bg-blue-50',
        text: 'text-[#007AFF]',
        border: 'border-blue-200',
        label: 'Tốt • Đủ góc cơ bản',
        boostBadge: 'Đạt tiêu chuẩn',
      };
    }
    if (completeness_score >= 50) {
      return {
        stroke: '#FF9500', // Apple System Orange
        bg: 'bg-amber-50',
        text: 'text-amber-700',
        border: 'border-amber-200',
        label: 'Cần bổ sung thêm phòng',
        boostBadge: 'Cần thêm góc chụp',
      };
    }
    return {
      stroke: '#FF3B30', // Apple System Red
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      label: 'Còn thiếu nhiều không gian',
      boostBadge: 'Chưa đạt chuẩn',
    };
  };

  const style = getGradeStyle();

  // Circular gauge calculations
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completeness_score / 100) * circumference;

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-6 shadow-2xs space-y-5">
      {/* Header: Dynamic based on Loading vs Pending vs Active vs Empty state */}
      {isInspecting ? (
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="relative w-18 h-18 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center bg-blue-50/80 rounded-full border border-blue-200">
            <RefreshCw className="w-8 h-8 text-[#007AFF] animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Thước đo thị giác AI
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border bg-blue-50 text-[#007AFF] border-blue-200 animate-pulse">
                Đang quét phân loại...
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1 flex items-center gap-1.5">
              <span>Đang Kiểm Toán & Đo Lường Không Gian...</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Hệ thống đang trích xuất mã dHash chống trùng lặp, đo độ nét Laplacian và nhận diện từng phòng...
            </p>
          </div>
        </div>
      ) : !hasPhotos ? (
        /* Empty State: Friendly Guide, NO Red warning, NO 10% score */
        <div className="flex items-start sm:items-center gap-3.5 border-b border-slate-100 pb-5">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#007AFF] flex items-center justify-center shrink-0 border border-blue-200/80 shadow-2xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>Kiểm Toán Không Gian AI</span>
              <span className="text-[11px] font-bold text-[#007AFF] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                Tự động 100%
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Bạn chỉ cần chọn hoặc kéo thả toàn bộ ảnh BĐS ở ô bên trên. AI Vision sẽ tự động phân loại từng phòng, đo độ sắc nét và chấm điểm độ đầy đủ.
            </p>
          </div>
        </div>
      ) : !isInspected ? (
        /* Pending Inspection State: Photos staged but user has not clicked Run yet */
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            <div className="relative w-18 h-18 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center rounded-full border-2 border-dashed border-amber-300 bg-amber-50/70">
              <Sparkles className="w-8 h-8 text-amber-500" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Thước đo thị giác AI
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border bg-amber-50 text-amber-800 border-amber-200">
                  Chờ kiểm định
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1 flex items-center gap-1.5">
                <span>Đã nạp {total_photos} ảnh</span>
                <span className="text-slate-400 font-normal">•</span>
                <span className="text-sm font-extrabold text-amber-700">Chưa kích hoạt thước đo</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Bấm nút &quot;Kiểm định&quot; ở danh sách ảnh phía trên để nhận diện từng phòng, đo độ sắc nét và tính điểm hoàn thiện.
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* Active Score State: Photos have been analyzed by AI */
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-4">
            {/* Apple HIG Circular Progress Gauge */}
            <div className="relative w-18 h-18 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  className="text-slate-100 stroke-current"
                  strokeWidth="7"
                  fill="transparent"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke={style.stroke}
                  strokeWidth="7"
                  strokeDasharray={circumference}
                  strokeDashoffset={hasViolations ? 0 : strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                {hasViolations ? (
                  <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-[#FF3B30]" />
                ) : (
                  <span className="text-2xl font-black text-slate-900 tracking-tight leading-none">
                    {completeness_score}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Thước đo thị giác AI
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase border ${style.bg} ${style.text} ${style.border}`}
                >
                  {style.boostBadge}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 mt-1 flex items-center gap-1.5">
                <span>Độ Đầy Đủ Hình Ảnh</span>
                <span className="text-slate-400 font-normal">•</span>
                <span className={`text-sm font-extrabold ${style.text}`}>{style.label}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {hasViolations
                  ? 'Phát hiện hình ảnh vi phạm tiêu chuẩn (quảng cáo, spam hoặc không phải BĐS). Cần xóa ảnh vi phạm để được tính điểm hiển thị.'
                  : 'AI tự động nhận diện các phòng từ ảnh tải lên và kiểm tra mức độ đa dạng góc nhìn cho người mua.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200/80">
              Đã nhận diện: {checklist.filter((s) => s.status === 'FULFILLED').length}/{checklist.length} khu vực
            </span>
          </div>
        </div>
      )}

      {/* Room Audit Visual Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800 tracking-tight flex items-center gap-1.5">
            <span>Danh mục không gian cần có:</span>
          </span>
          {isInspecting ? (
            <span className="text-[11px] text-[#007AFF] font-bold animate-pulse">
              Đang phân tích hình ảnh...
            </span>
          ) : hasPhotos ? (
            <span className="text-[11px] text-slate-400 font-medium">
              (AI tự động cập nhật khi bạn thêm hoặc xóa ảnh)
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {checklist.map((slot) => {
            const isFulfilled = slot.status === 'FULFILLED';
            const isPartial = slot.status === 'PARTIAL';
            const icon = SLOT_ICONS[slot.slot_key] || <HelpCircle className="w-4 h-4" />;

            return (
              <div
                key={slot.slot_key}
                className={`p-3 rounded-2xl border transition-all text-left flex flex-col justify-between ${
                  isInspecting
                    ? 'bg-slate-50/50 border-slate-200/60 animate-pulse'
                    : !hasPhotos || !isInspected
                    ? 'bg-slate-50/70 border-slate-200/80'
                    : isFulfilled
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : isPartial
                    ? 'bg-blue-50/40 border-blue-200'
                    : 'bg-slate-50/80 border-slate-200/80'
                }`}
                title={slot.tip}
              >
                <div className="flex items-start justify-between gap-1 mb-2">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                      isInspecting || !hasPhotos || !isInspected
                        ? 'bg-slate-200/80 text-slate-500'
                        : isFulfilled
                        ? 'bg-emerald-600 text-white'
                        : isPartial
                        ? 'bg-[#007AFF] text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {icon}
                  </div>

                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                      isInspecting
                        ? 'bg-slate-200/60 text-slate-400'
                        : !hasPhotos || !isInspected
                        ? 'bg-slate-200/60 text-slate-500'
                        : isFulfilled
                        ? 'bg-emerald-100 text-emerald-800'
                        : isPartial
                        ? 'bg-blue-100 text-[#007AFF]'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isInspecting ? '...' : !hasPhotos ? 'Cần có' : !isInspected ? 'Chờ quét' : `${slot.current_count}/${slot.target_count}`}
                  </span>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-900 truncate tracking-tight">{slot.title}</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                    {isInspecting ? 'Đang nhận diện...' : !hasPhotos ? 'Chờ tải ảnh để AI quét' : !isInspected ? 'Chờ chạy kiểm định' : slot.tip}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actionable Suggestions (Chỉ hiển thị khi có điều cần cải thiện) */}
      {!isInspecting && hasPhotos && isInspected && actionable_suggestions.length > 0 && (
        <div className={`border rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3 animate-fadeIn ${
          hasViolations
            ? 'bg-gradient-to-br from-rose-50/90 via-red-50/40 to-slate-50 border-rose-200/90'
            : 'bg-gradient-to-br from-blue-50/90 via-indigo-50/40 to-slate-50 border-blue-200/90'
        }`}>
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3 ${
            hasViolations ? 'border-rose-100/80' : 'border-blue-100/80'
          }`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-7 h-7 rounded-xl text-white flex items-center justify-center shadow-sm shrink-0 ${
                hasViolations
                  ? 'bg-gradient-to-tr from-rose-500 to-red-600 shadow-rose-500/25'
                  : 'bg-gradient-to-tr from-[#007AFF] to-indigo-600 shadow-blue-500/25'
              }`}>
                {hasViolations ? <AlertTriangle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <span>Gợi Ý Hoàn Thiện Từ AI Vision</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Thực hiện các gợi ý dưới đây để mở khóa tối đa điểm thị giác và tăng vị thế hiển thị tin đăng.
                </p>
              </div>
            </div>
            <span className={`self-start sm:self-auto text-[11px] font-extrabold px-2.5 py-1 rounded-full border shadow-2xs ${
              hasViolations
                ? 'text-rose-700 bg-white border-rose-200'
                : 'text-[#007AFF] bg-white border-blue-200'
            }`}>
              {actionable_suggestions.length} hành động cần thiết
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {actionable_suggestions.map((sug, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl shadow-2xs flex items-start gap-2.5 transition-all bg-white/95 border ${
                  hasViolations
                    ? 'border-rose-100/90 hover:border-rose-300'
                    : 'border-blue-100/90 hover:border-blue-300'
                }`}
              >
                <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
                  hasViolations
                    ? 'bg-rose-50 text-rose-600 border-rose-200/60'
                    : 'bg-blue-50 text-[#007AFF] border-blue-200/60'
                }`}>
                  <ArrowRight className="w-3 h-3 font-bold" />
                </div>
                <span className="text-xs font-semibold text-slate-800 leading-snug">{sug}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
