'use client';

import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  MapPin, BedDouble, Bath, Maximize2, Compass, ShieldCheck,
  Phone, Mail, ArrowLeft, HeartPulse, GraduationCap, ShoppingBag, Sparkles, Sliders,
  Trees, Bus, Building2, X, ChevronDown, ChevronUp, Layers, ChevronLeft, ChevronRight, Bookmark
} from 'lucide-react';
import { fetchListingDetail, fetchSimilarRecommendations, trackInteraction, CORE_API_URL } from '../../../lib/api';
import {
  formatPropertyType, formatLegalStatus, formatDirection, formatPoiCategory, formatRoomTag
} from '../../../lib/formatters';
import BottomSheetModal from '../../../components/BottomSheetModal';
import { useSavedListings } from '../../../hooks/useSavedListings';

const ListingMapComponent = dynamic(() => import('../../../components/ListingMapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 gap-2 min-h-[420px]">
      <div className="w-6 h-6 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
      <span className="text-xs">Đang tải vị trí bất động sản trên bản đồ...</span>
    </div>
  ),
});

const getSafeImageUrl = (rawUrl?: string, width = 1200) => {
  if (!rawUrl || rawUrl.startsWith('blob:')) {
    return `https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=${width}`;
  }
  if (rawUrl.startsWith('/uploads/')) {
    return `${CORE_API_URL}${rawUrl}`;
  }
  return rawUrl;
};

const POI_FILTER_CATEGORIES = [
  { key: 'ALL', label: 'Tất cả tiện ích', icon: Layers, color: '#007AFF' },
  { key: 'HOSPITAL', label: 'Bệnh viện', icon: HeartPulse, color: '#dc2626' },
  { key: 'SCHOOL', label: 'Trường học', icon: GraduationCap, color: '#f59e0b' },
  { key: 'MARKET', label: 'Chợ / Siêu thị', icon: ShoppingBag, color: '#8b5cf6' },
  { key: 'MALL', label: 'TTTM', icon: Building2, color: '#ec4899' },
  { key: 'PARK', label: 'Công viên', icon: Trees, color: '#10b981' },
  { key: 'BUS_STATION', label: 'Bến xe / Metro', icon: Bus, color: '#6366f1' },
];

export default function ListingDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [radius, setRadius] = useState<number>(2000);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [similar, setSimilar] = useState<any[]>([]);
  const [loadingPois, setLoadingPois] = useState(false);
  const [isPoiDrawerOpen, setIsPoiDrawerOpen] = useState(false);
  const [isMobileMapSheetOpen, setIsMobileMapSheetOpen] = useState(false);
  const { isSaved: checkIsSaved, toggleSave } = useSavedListings();
  const isSaved = checkIsSaved(id);

  // Multi-image list for Slider / Carousel
  const imagesList = useMemo(() => {
    if (data?.listing?.images && Array.isArray(data.listing.images) && data.listing.images.length > 0) {
      return data.listing.images;
    }
    if (data?.listing?.thumbnailUrl) {
      return [{ id: 'thumb', url: data.listing.thumbnailUrl, roomTag: 'FACADE' }];
    }
    return [{ id: 'default', url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200', roomTag: 'FACADE' }];
  }, [data?.listing?.images, data?.listing?.thumbnailUrl]);

  // Interactive Drag & Touch Slider (Desktop Drag + Mobile Swipe with Real-time Scrubbing)
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const dragCurrentXRef = useRef<number>(0);
  const wasDraggingRef = useRef<boolean>(false);

  const handlePrevImage = useCallback(() => {
    setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : imagesList.length - 1));
  }, [imagesList.length]);

  const handleNextImage = useCallback(() => {
    setActiveImageIndex((prev) => (prev < imagesList.length - 1 ? prev + 1 : 0));
  }, [imagesList.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only handle left mouse click or touch/pen
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Don't intercept clicks on control buttons (arrows, indicator dots, etc.)
    if ((e.target as HTMLElement).closest('button')) return;

    setIsDragging(true);
    wasDraggingRef.current = false;
    dragStartXRef.current = e.clientX;
    dragCurrentXRef.current = e.clientX;
    setDragOffset(0);

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    dragCurrentXRef.current = e.clientX;
    const diff = dragCurrentXRef.current - dragStartXRef.current;

    if (Math.abs(diff) > 5) {
      wasDraggingRef.current = true;
    }

    // Rubber-band resistance effect at boundaries (first or last image)
    const isAtFirst = activeImageIndex === 0 && diff > 0;
    const isAtLast = activeImageIndex === imagesList.length - 1 && diff < 0;

    if (isAtFirst || isAtLast) {
      setDragOffset(diff * 0.3);
    } else {
      setDragOffset(diff);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);

    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}

    const diff = dragCurrentXRef.current - dragStartXRef.current;
    const threshold = 50;

    if (diff < -threshold) {
      handleNextImage();
    } else if (diff > threshold) {
      handlePrevImage();
    }

    setDragOffset(0);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
    setDragOffset(0);
  };

  // Dynamic POI Filtering by Category (Placed at top before early returns to respect Rules of Hooks)
  const nearbyPois = useMemo(() => data?.nearbyPois || [], [data?.nearbyPois]);
  const filteredPois = useMemo(() => {
    if (selectedCategory === 'ALL') return nearbyPois;
    return nearbyPois.filter((p: any) => p.category === selectedCategory);
  }, [nearbyPois, selectedCategory]);

  const getCategoryCount = useCallback(
    (catKey: string) => {
      if (catKey === 'ALL') return nearbyPois.length;
      return nearbyPois.filter((p: any) => p.category === catKey).length;
    },
    [nearbyPois]
  );

  useEffect(() => {
    setSelectedPoiId(null);
  }, [radius]);

  useEffect(() => {
    if (!id) return;

    const loadData = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchListingDetail(id, radius);
        if (res && res.listing) {
          setData(res);
          setActiveImageIndex(0);
          // Load similar recommendations
          const simRes = await fetchSimilarRecommendations(id);
          if (Array.isArray(simRes)) {
            setSimilar(simRes);
          }
        } else if (res && res.error) {
          setErrorMsg(res.error);
        } else {
          setErrorMsg('Không tìm thấy bất động sản yêu cầu.');
        }
      } catch (err) {
        console.error(err);
        setErrorMsg('Không thể kết nối đến máy chủ.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [id]);

  // Auto Telemetry: Record VIEW after 2 seconds of dwell time
  useEffect(() => {
    if (!id) return;
    const timer = setTimeout(() => {
      trackInteraction(id, 'VIEW');
    }, 2000);
    return () => clearTimeout(timer);
  }, [id]);

  const handleToggleSave = () => {
    if (!id) return;
    toggleSave(id);
  };

  const handleRadiusChange = async (newRadius: number) => {
    setRadius(newRadius);
    setLoadingPois(true);
    try {
      const res = await fetchListingDetail(id, newRadius);
      if (res && res.nearbyPois) {
        setData((prev: any) => ({ ...prev, nearbyPois: res.nearbyPois }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPois(false);
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto py-20 text-center text-slate-500">Đang tải thông tin chi tiết bất động sản...</div>;
  }

  if (errorMsg || !data || !data.listing) {
    return (
      <div className="max-w-xl mx-auto py-24 px-6 text-center space-y-4">
        <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">
          Tin Đăng Chưa Sẵn Sàng Hoặc Đang Chờ Duyệt
        </h2>
        <p className="text-sm text-slate-500 leading-relaxed">
          {errorMsg || 'Bất động sản này hiện đang ở trạng thái chờ quản trị viên phê duyệt (Pending) hoặc không công khai.'}
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#007AFF] hover:bg-[#0071E3] text-white rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  const { listing } = data;
  const priceBillion = (Number(listing.price) / 1_000_000_000).toFixed(2);
  const centerCoordinates: [number, number] = [
    Number(listing?.latitude || 0),
    Number(listing?.longitude || 0),
  ];

  const renderCategoryFilterBar = (isDrawer = false) => (
    <div className={`flex items-center gap-2 overflow-x-auto py-1 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-full ${isDrawer ? 'px-4 py-2.5 bg-slate-50/70 border-b border-slate-100' : ''}`}>
      {POI_FILTER_CATEGORIES.map((cat) => {
        const count = getCategoryCount(cat.key);
        const isActive = selectedCategory === cat.key;
        const Icon = cat.icon;
        return (
          <button
            key={cat.key}
            type="button"
            onClick={() => {
              setSelectedCategory(cat.key);
              setSelectedPoiId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer active:scale-95 border ${
              isActive
                ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-xs font-bold'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200/80 shadow-2xs'
            }`}
          >
            <Icon
              className="w-3.5 h-3.5 shrink-0"
              style={!isActive && cat.color ? { color: cat.color } : undefined}
            />
            <span>{cat.label}</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-normal ${
                isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderPoiList = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full overflow-hidden">
      {!isMobileDrawer && (
        <div className="font-bold text-slate-800 text-xs pb-2.5 border-b border-slate-200/80 flex items-center justify-between shrink-0">
          <span className="flex items-center gap-1.5">
            <span>
              Tiện ích lân cận ({filteredPois.length}
              {selectedCategory !== 'ALL' && <span className="text-slate-400 font-normal"> / {nearbyPois.length}</span>})
            </span>
            {loadingPois && (
              <div className="w-3 h-3 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
            )}
          </span>
          <span className="text-[10px] text-slate-400 font-normal">Trong {radius / 1000}km</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto overscroll-contain space-y-2 pt-2.5 scrollbar-none pr-0.5">
        {filteredPois.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <p className="text-xs text-slate-400">
              Không có {POI_FILTER_CATEGORIES.find((c) => c.key === selectedCategory)?.label?.toLowerCase() || 'tiện ích'} nào trong phạm vi {radius / 1000}km.
            </p>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="inline-flex items-center gap-1 text-xs text-[#007AFF] font-bold hover:underline"
              >
                <span>Xem tất cả ({nearbyPois.length} tiện ích)</span>
              </button>
            )}
          </div>
        ) : (
          filteredPois.map((poi: any) => {
            const isSelected = selectedPoiId === poi.id;
            return (
              <div
                key={poi.id}
                onClick={() => {
                  setSelectedPoiId(isSelected ? null : poi.id);
                  if (isMobileDrawer) {
                    setIsPoiDrawerOpen(false);
                  }
                }}
                className={`flex items-center justify-between p-3 rounded-2xl transition-all cursor-pointer text-xs border ${
                  isSelected
                    ? 'bg-blue-50/80 border-[#007AFF] shadow-xs ring-2 ring-[#007AFF]/20'
                    : 'bg-white border-slate-100/90 hover:bg-slate-50/80 hover:border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                  <span className={`p-2 rounded-xl shrink-0 transition-colors shadow-2xs ${
                    isSelected
                      ? 'bg-[#007AFF] text-white shadow-sm'
                      : poi.category === 'HOSPITAL'
                      ? 'bg-red-50 text-red-600'
                      : poi.category === 'SCHOOL'
                      ? 'bg-amber-50 text-amber-600'
                      : poi.category === 'MARKET'
                      ? 'bg-purple-50 text-purple-600'
                      : poi.category === 'MALL'
                      ? 'bg-pink-50 text-pink-600'
                      : poi.category === 'PARK'
                      ? 'bg-emerald-50 text-emerald-600'
                      : poi.category === 'BUS_STATION'
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'bg-slate-50 text-[#007AFF]'
                  }`}>
                    {poi.category === 'HOSPITAL' && <HeartPulse className="w-3.5 h-3.5" />}
                    {poi.category === 'SCHOOL' && <GraduationCap className="w-3.5 h-3.5" />}
                    {poi.category === 'MARKET' && <ShoppingBag className="w-3.5 h-3.5" />}
                    {poi.category === 'MALL' && <Building2 className="w-3.5 h-3.5" />}
                    {poi.category === 'PARK' && <Trees className="w-3.5 h-3.5" />}
                    {poi.category === 'BUS_STATION' && <Bus className="w-3.5 h-3.5" />}
                    {!['HOSPITAL', 'SCHOOL', 'MARKET', 'MALL', 'PARK', 'BUS_STATION'].includes(poi.category) && (
                      <MapPin className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`font-semibold truncate text-xs ${
                      isSelected ? 'text-[#007AFF] font-bold' : 'text-slate-800'
                    }`}>
                      {poi.name}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                      <span>{formatPoiCategory(poi.category)}</span>
                      {isSelected && (
                        <span className="text-[9px] text-[#007AFF] font-bold inline-flex items-center gap-1">
                          • <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-ping" />
                          Đang xem
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`font-bold shrink-0 text-[11px] px-2.5 py-1 rounded-lg transition-all ${
                  isSelected ? 'bg-[#007AFF] text-white shadow-xs' : 'bg-slate-100/90 text-slate-600'
                }`}>
                  {poi.distanceMeters < 1000 ? `${poi.distanceMeters}m` : `${(poi.distanceMeters / 1000).toFixed(1)}km`}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Action Bar (Apple Pill) */}
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-all active:scale-95 shadow-2xs">
          <ArrowLeft className="w-3.5 h-3.5" /> <span>Quay lại sàn BĐS</span>
        </Link>

        <button
          type="button"
          onClick={handleToggleSave}
          className={`inline-flex cursor-pointer items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all active:scale-95 border ${
            isSaved
              ? 'bg-[#FF2D55]/10 text-[#FF2D55] border-[#FF2D55]/30 shadow-2xs'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200 shadow-2xs'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
          <span>{isSaved ? 'Đã lưu tin' : 'Lưu tin'}</span>
        </button>
      </div>

      {/* Main Detail Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-blue-50 text-[#007AFF] text-xs font-bold px-3 py-1 rounded-full uppercase">
              {formatPropertyType(listing.propertyType)}
            </span>
            <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full">
              {formatLegalStatus(listing.legalStatus)}
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight leading-snug">
            {listing.title}
          </h1>
          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-2">
            <MapPin className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
            <span>{listing.address}</span>
          </p>
        </div>

        <div className="flex flex-row md:flex-col items-baseline md:items-end justify-between border-t md:border-t-0 pt-4 md:pt-0 border-slate-100">
          <div className="text-2xl md:text-3xl font-black text-[#007AFF] tracking-tight">
            {priceBillion} Tỷ VNĐ
          </div>
          <div className="text-xs text-slate-400 font-semibold mt-0.5">
            ~{(Number(listing.price) / Number(listing.area) / 1_000_000).toFixed(1)} tr/m²
          </div>
        </div>
      </div>

      {/* Photos Gallery - Interactive Carousel Slider */}
      <div className="space-y-3">
        <div
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') handlePrevImage();
            if (e.key === 'ArrowRight') handleNextImage();
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          className={`relative h-[280px] sm:h-[400px] md:h-[480px] rounded-3xl overflow-hidden shadow-sm border border-slate-200/80 bg-slate-950 group select-none focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50 touch-pan-y ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Slide Track with Real-time Drag Translation */}
          <div
            className={`flex h-full w-full will-change-transform ${
              isDragging
                ? 'transition-none'
                : 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
            }`}
            style={{
              transform: `translateX(calc(-${activeImageIndex * 100}% + ${dragOffset}px))`,
            }}
          >
            {imagesList.map((img: any, idx: number) => {
              const safeUrl = getSafeImageUrl(img.url, 1200);
              return (
                <div key={img.id || idx} className="w-full h-full shrink-0 relative bg-slate-900 flex items-center justify-center select-none">
                  <img
                    src={safeUrl}
                    alt={`${listing.title} - Ảnh ${idx + 1}`}
                    className="w-full h-full object-cover pointer-events-none select-none"
                    draggable={false}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                  />
                </div>
              );
            })}
          </div>

          {/* Navigation Arrows (Apple Frosted Glass Buttons) */}
          {imagesList.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevImage();
                }}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/40 hover:bg-black/70 active:scale-90 text-white backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                type="button"
                aria-label="Ảnh tiếp theo"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextImage();
                }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/40 hover:bg-black/70 active:scale-90 text-white backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </>
          )}

          {/* Counter & Room Tag Badge (Bottom Left) */}
          <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full text-white text-xs font-semibold flex items-center gap-2 border border-white/15 z-10 shadow-md">
            <span>
              {activeImageIndex + 1} / {imagesList.length} ảnh
            </span>
            {imagesList[activeImageIndex]?.roomTag && (
              <>
                <span className="w-1 h-1 rounded-full bg-white/40" />
                <span className="text-blue-300 font-bold">
                  {formatRoomTag(imagesList[activeImageIndex].roomTag)}
                </span>
              </>
            )}
          </div>

          {/* Indicator Dots (Bottom Center - only shown if <= 10 images) */}
          {imagesList.length > 1 && imagesList.length <= 10 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 hidden sm:flex items-center gap-1.5 bg-black/35 backdrop-blur-md px-3 py-1.5 rounded-full z-10 border border-white/10 shadow-sm">
              {imagesList.map((_: any, idx: number) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    activeImageIndex === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                  }`}
                  aria-label={`Chuyển đến ảnh ${idx + 1}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Thumbnails Row */}
        {imagesList.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto p-2 -mx-2 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {imagesList.map((img: any, idx: number) => {
              const safeUrl = getSafeImageUrl(img.url, 200);
              const isActive = activeImageIndex === idx;
              return (
                <button
                  key={img.id || idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative w-20 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                    isActive
                      ? 'border-[#007AFF] ring-2 ring-[#007AFF]/40 scale-[1.02] shadow-md opacity-100'
                      : 'border-transparent opacity-60 hover:opacity-100 hover:scale-[1.01]'
                  }`}
                >
                  <img src={safeUrl} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                  {img.roomTag && (
                    <span className="absolute bottom-0 inset-x-0 bg-black/60 backdrop-blur-2xs text-[9px] text-white font-bold text-center py-0.5 truncate px-1">
                      {formatRoomTag(img.roomTag)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Overview Specs Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center">
            <Maximize2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Diện tích</div>
            <div className="text-sm font-extrabold text-slate-800">{listing.area} m²</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <BedDouble className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Phòng ngủ</div>
            <div className="text-sm font-extrabold text-slate-800">{listing.bedrooms || '—'} PN</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Bath className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Phòng tắm</div>
            <div className="text-sm font-extrabold text-slate-800">{listing.bathrooms || '—'} WC</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400 font-bold uppercase">Hướng nhà</div>
            <div className="text-sm font-extrabold text-slate-800">{formatDirection(listing.direction)}</div>
          </div>
        </div>
      </div>

      {/* Description & Contact Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#007AFF] pl-3">
              Mô tả chi tiết
            </h2>
            <div className="text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs">
              {listing.description || 'Chưa có thông tin mô tả chi tiết cho bất động sản này.'}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#007AFF] pl-3">
              Đặc điểm bất động sản
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-400 block text-[11px]">Loại hình</span>
                <span className="font-bold text-slate-800 mt-0.5 block">{formatPropertyType(listing.propertyType)}</span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-400 block text-[11px]">Pháp lý</span>
                <span className="font-bold text-slate-800 mt-0.5 block">{formatLegalStatus(listing.legalStatus)}</span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="text-slate-400 block text-[11px]">Mức giá</span>
                <span className="font-bold text-slate-800 mt-0.5 block">{priceBillion} Tỷ VNĐ</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Sticky Sidebar */}
        <div className="space-y-4 lg:sticky lg:top-24">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-md space-y-5">
            {/* Header: Verified & ID */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-600 border border-emerald-100/80">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tin xác thực 100%</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                ID: #{listing.id?.slice(0, 8).toUpperCase()}
              </span>
            </div>

            {/* Price Highlight in Card */}
            <div>
              <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">Mức giá niêm yết</span>
              <div className="text-2xl font-black text-[#007AFF] tracking-tight mt-0.5">
                {priceBillion} Tỷ VNĐ
              </div>
              <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                ≈ {(Number(listing.price) / Number(listing.area || 1) / 1e6).toFixed(1)} triệu/m²
              </div>
            </div>

            {/* Agent / Consultant Info */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-lg text-white shadow-xs shrink-0">
                {listing.contactName ? listing.contactName.charAt(0).toUpperCase() : 'G'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-800 truncate">
                  {listing.contactName || 'Chuyên viên tư vấn Geo-Estate'}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  Tư vấn khu vực & Dẫn xem nhà
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-bold mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Sẵn sàng hỗ trợ 24/7</span>
                </div>
              </div>
            </div>

            {/* Action Buttons: Always actionable and never empty */}
            <div className="space-y-2 pt-1">
              <a
                href={listing.contactPhone ? `tel:${listing.contactPhone}` : 'tel:19008888'}
                className="flex items-center justify-center gap-2 w-full py-3 bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] text-white rounded-2xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 active:scale-98"
              >
                <Phone className="w-4 h-4" />
                <span>{listing.contactPhone ? `Gọi ngay: ${listing.contactPhone}` : 'Hotline tư vấn: 1900 8888'}</span>
              </a>

              {listing.contactEmail && (
                <a
                  href={`mailto:${listing.contactEmail}`}
                  className="flex items-center justify-center gap-2 w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-semibold transition-all"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  <span>Gửi thư liên hệ</span>
                </a>
              )}
            </div>

            {/* Trust Checklist */}
            <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF]" />
                <span>Dẫn xem nhà & khảo sát thực địa miễn phí</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF]" />
                <span>Hỗ trợ tra cứu quy hoạch & pháp lý chuẩn</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Map & Nearby POIs Section (User Story 4.2 & 4.3) */}
      <div className="bg-white p-4 sm:p-6 md:p-8 rounded-3xl border border-slate-200/80 space-y-4 sm:space-y-6 shadow-sm">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center shrink-0 shadow-2xs">
                <MapPin className="w-4 h-4" />
              </div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Vị trí & Tiện ích lân cận
              </h2>
              <span className="text-[11px] font-extrabold text-[#007AFF] bg-blue-50/90 border border-blue-100 px-2.5 py-0.5 rounded-full">
                {nearbyPois.length} địa điểm
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1.5 truncate">
              <span className="text-slate-400 shrink-0">Tọa độ thực tế:</span>
              <span className="font-semibold text-slate-700 truncate">{listing.address}</span>
            </p>
          </div>

          {/* iOS Segmented Radius Selector */}
          <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-full border border-slate-200/70 shadow-2xs shrink-0 self-start sm:self-auto">
            <span className="text-[11px] font-semibold text-slate-400 pl-2.5 pr-1 shrink-0">Bán kính:</span>
            {[1000, 2000, 3000, 5000].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRadiusChange(r)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 ${
                  radius === r
                    ? 'bg-white text-[#007AFF] shadow-xs font-extrabold scale-[1.02]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r / 1000} km
              </button>
            ))}
          </div>
        </div>

        {/* POI Category Filter Pills */}
        <div className="space-y-1.5">
          <div className="hidden sm:flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Lọc theo nhóm tiện ích:
            </span>
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedPoiId(null);
                }}
                className="text-[11px] text-[#007AFF] hover:underline font-bold"
              >
                Đặt lại: Xem tất cả ({nearbyPois.length})
              </button>
            )}
          </div>
          {renderCategoryFilterBar(false)}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 2 Cols: Interactive Map with Pin at exact listing location */}
          <div className="lg:col-span-2 h-[380px] sm:h-[420px] lg:h-[450px] rounded-2xl overflow-hidden border border-slate-200/90 relative shadow-sm">
            {listing.latitude && listing.longitude ? (
              <ListingMapComponent
                center={centerCoordinates}
                listing={listing}
                pois={filteredPois}
                radius={radius}
                selectedPoiId={selectedPoiId}
                onSelectPoi={setSelectedPoiId}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                Chưa có dữ liệu tọa độ cho căn nhà này.
              </div>
            )}

            {/* Mobile Tap-To-Interact Overlay (Apple HIG):
                Prevents map scroll trap while browsing listing details.
                Tapping opens the interactive Fullscreen Map Sheet. */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsMobileMapSheetOpen(true)}
              className="lg:hidden absolute inset-0 z-10 flex items-center justify-center bg-slate-900/10 hover:bg-slate-900/15 active:bg-slate-900/20 transition-all cursor-pointer select-none"
              aria-label="Mở bản đồ tương tác"
            >
              <div className="flex items-center gap-2 bg-slate-900/50 hover:bg-slate-900/65 active:scale-95 text-white/95 backdrop-blur-md px-4 py-2 rounded-full shadow-lg border border-white/20 transition-all text-xs font-semibold">
                <Compass className="w-3.5 h-3.5 text-[#007AFF]" />
                <span>Chạm để tương tác bản đồ</span>
              </div>
            </div>

            {/* Mobile Only: Floating Pill Button to open POI List Drawer */}
            <div className="lg:hidden absolute bottom-4 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap">
              <button
                type="button"
                onClick={() => {
                  setIsPoiDrawerOpen(true);
                }}
                className="flex items-center gap-2 bg-slate-900/95 hover:bg-slate-900 active:scale-95 text-white backdrop-blur-xl px-5 py-2.5 rounded-full shadow-2xl border border-white/20 transition-all text-xs font-bold group"
              >
                <Compass className="w-4 h-4 text-[#007AFF] group-hover:rotate-45 transition-transform" />
                <span>Xem tiện ích ({filteredPois.length})</span>
                <span className="text-[10px] text-blue-200 bg-blue-500/25 px-2 py-0.5 rounded-full font-extrabold border border-blue-400/30">
                  {radius / 1000}km
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Only 1 Col: Nearby POIs List */}
          <div className="hidden lg:flex flex-col h-[450px] overflow-hidden border border-slate-200/90 rounded-2xl p-3.5 bg-slate-50/50 shadow-xs">
            {renderPoiList(false)}
          </div>
        </div>
      </div>

      {/* Similar Listings Recommendation */}
      {similar.length > 0 && (
        <div className="pt-8 border-t border-slate-200 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#007AFF]" />
            <h2 className="text-lg font-bold text-slate-900">Bất động sản tương tự dành cho bạn</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {similar.map((item) => (
              <Link
                key={item.id}
                href={`/listings/${item.id}`}
                onClick={() => trackInteraction(item.id, 'CLICK')}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-95"
              >
                <div>
                  <div className="relative mb-2.5 h-36 w-full overflow-hidden rounded-xl bg-slate-100">
                    <img
                      src={item.thumbnail_url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=600'}
                      alt={item.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    {item.recommendation_reason && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-slate-900/80 px-2 py-0.5 text-[9px] font-semibold text-white backdrop-blur-md">
                        {item.recommendation_reason}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-extrabold text-[#007AFF]">
                    {(item.price / 1e9).toFixed(2)} Tỷ VNĐ
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs font-semibold text-slate-800">
                    {item.title}
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                  <span>{item.area}m² • {item.bedrooms}PN</span>
                  <span className="font-bold text-[#007AFF]">
                    {item.similarity_score ? `${(item.similarity_score * 100).toFixed(0)}% tương đồng` : 'Gợi ý'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>

    {/* Mobile Map Fullscreen Sheet Modal (Universal BottomSheetModal) */}
    <BottomSheetModal
      isOpen={isMobileMapSheetOpen}
      onClose={() => setIsMobileMapSheetOpen(false)}
      initialSnap="full"
      allowSnapToggle={true}
      desktopMode="sheet"
      zIndex={100}
      title={
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-black text-slate-800">
            Bản đồ khu vực & tiện ích
          </span>
          <span className="text-[10px] text-[#007AFF] bg-blue-50 px-2.5 py-0.5 rounded-full font-bold border border-blue-100">
            {radius / 1000}km
          </span>
        </div>
      }
      headerSubContent={
        <div className="w-full space-y-2 pt-0.5">
          {/* iOS Segmented Radius Selector */}
          <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-full border border-slate-200/70 shadow-2xs self-start overflow-x-auto">
            <span className="text-[11px] font-semibold text-slate-400 pl-2 pr-1 shrink-0">
              Bán kính:
            </span>
            {[1000, 2000, 3000, 5000].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  radius === r
                    ? 'bg-[#007AFF] text-white shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r / 1000} km
              </button>
            ))}
          </div>
          {renderCategoryFilterBar(true)}
        </div>
      }
    >
      <div className="relative w-full h-full min-h-0 flex-1">
        {listing?.latitude && listing?.longitude ? (
          <ListingMapComponent
            center={centerCoordinates}
            listing={listing}
            pois={filteredPois}
            radius={radius}
            selectedPoiId={selectedPoiId}
            onSelectPoi={setSelectedPoiId}
            invalidateTrigger={isMobileMapSheetOpen}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
            Chưa có dữ liệu tọa độ cho căn nhà này.
          </div>
        )}

        {/* Mobile Floating Action Pill inside Fullscreen Map: Open POI Drawer */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setIsPoiDrawerOpen(true)}
            className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-900 active:scale-95 text-white backdrop-blur-xl px-4 py-2 rounded-full shadow-2xl border border-white/20 transition-all text-xs font-bold"
          >
            <Compass className="w-4 h-4 text-[#007AFF]" />
            <span>Xem danh sách tiện ích ({filteredPois.length})</span>
          </button>
        </div>
      </div>
    </BottomSheetModal>

    {/* Mobile Bottom Drawer Modal for Nearby POIs (Universal BottomSheetModal) */}
    <BottomSheetModal
      isOpen={isPoiDrawerOpen}
      onClose={() => setIsPoiDrawerOpen(false)}
      initialSnap="partial"
      allowSnapToggle={true}
      desktopMode="sheet"
      zIndex={120}
      title={
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-black text-slate-800">
            Tiện ích lân cận ({filteredPois.length}{selectedCategory !== 'ALL' ? `/${nearbyPois.length}` : ''})
          </span>
          <span className="text-[10px] text-[#007AFF] bg-blue-50 px-2.5 py-0.5 rounded-full font-bold border border-blue-100">
            {radius / 1000}km
          </span>
        </div>
      }
      headerSubContent={
        <div className="w-full pb-1">
          {renderCategoryFilterBar(false)}
        </div>
      }
    >
      <div className="px-4 pb-4 flex-1 flex flex-col min-h-0 overflow-hidden overscroll-contain">
        {renderPoiList(true)}
      </div>
    </BottomSheetModal>
  </>
  );
}
