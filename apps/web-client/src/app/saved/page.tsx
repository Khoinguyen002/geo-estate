'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bookmark, ArrowLeft, Trash2, MapPin, Maximize2, BedDouble, Bath,
  Compass, HeartPulse, GraduationCap, ShoppingBag, Building2,
  Trees, Bus, ArrowRight, ExternalLink
} from 'lucide-react';
import { useSavedListings } from '@/hooks/useSavedListings';
import { fetchListings, CORE_API_URL } from '@/lib/api';
import { formatPropertyType, formatRoomTag } from '@/lib/formatters';
import PropertyAmenitiesModal from '@/components/PropertyAmenitiesModal';

const renderPoiIcon = (category: string) => {
  switch (category) {
    case 'HOSPITAL':
      return <HeartPulse className="w-3 h-3 text-rose-500 shrink-0" />;
    case 'SCHOOL':
      return <GraduationCap className="w-3 h-3 text-amber-500 shrink-0" />;
    case 'MARKET':
      return <ShoppingBag className="w-3 h-3 text-purple-500 shrink-0" />;
    case 'MALL':
      return <Building2 className="w-3 h-3 text-pink-500 shrink-0" />;
    case 'PARK':
      return <Trees className="w-3 h-3 text-emerald-500 shrink-0" />;
    case 'BUS_STATION':
      return <Bus className="w-3 h-3 text-indigo-500 shrink-0" />;
    default:
      return <MapPin className="w-3 h-3 text-[#007AFF] shrink-0" />;
  }
};

const getPoiBadgeStyle = (category: string) => {
  switch (category) {
    case 'HOSPITAL':
      return 'bg-rose-50/90 text-rose-700 border-rose-200/80 hover:bg-rose-100/80';
    case 'SCHOOL':
      return 'bg-amber-50/90 text-amber-700 border-amber-200/80 hover:bg-amber-100/80';
    case 'MARKET':
      return 'bg-purple-50/90 text-purple-700 border-purple-200/80 hover:bg-purple-100/80';
    case 'MALL':
      return 'bg-pink-50/90 text-pink-700 border-pink-200/80 hover:bg-pink-100/80';
    case 'PARK':
      return 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/80';
    case 'BUS_STATION':
      return 'bg-indigo-50/90 text-indigo-700 border-indigo-200/80 hover:bg-indigo-100/80';
    default:
      return 'bg-blue-50/90 text-[#007AFF] border-blue-200/80 hover:bg-blue-100/80';
  }
};

export default function SavedListingsPage() {
  const router = useRouter();
  const { savedIds, removeSaved, clearAllSaved, isLoaded } = useSavedListings();
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedListingForAmenities, setSelectedListingForAmenities] = useState<any | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;

    if (savedIds.length === 0) {
      setListings([]);
      setLoading(false);
      return;
    }

    let isSubscribed = true;
    const loadSavedListings = async () => {
      setLoading(true);
      try {
        const res = await fetchListings({
          ids: savedIds.join(','),
          limit: 100,
        });

        if (isSubscribed && res?.data && Array.isArray(res.data)) {
          // Sort items by original order in savedIds (most recent at front)
          const sorted = [...res.data].sort((a, b) => {
            const indexA = savedIds.indexOf(a.id);
            const indexB = savedIds.indexOf(b.id);
            return indexB - indexA;
          });
          setListings(sorted);
        }
      } catch (err) {
        console.error('[SavedPage] Error loading saved listings:', err);
      } finally {
        if (isSubscribed) setLoading(false);
      }
    };

    loadSavedListings();

    return () => {
      isSubscribed = false;
    };
  }, [savedIds, isLoaded]);

  const handleUnsave = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    removeSaved(id);
    setListings((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAll = () => {
    clearAllSaved();
    setListings([]);
    setIsConfirmingClear(false);
  };

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 min-h-[75vh]">
        {/* Top Navigation & Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all active:scale-95 shadow-2xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Trang chủ</span>
              </Link>
              <span className="text-slate-300 text-xs">•</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Bộ sưu tập cá nhân
              </span>
            </div>

            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                Tin Đăng Đã Lưu
              </h1>
              {isLoaded && listings.length > 0 && (
                <span className="bg-[#007AFF]/10 text-[#007AFF] border border-[#007AFF]/20 text-xs font-bold px-3 py-1 rounded-full">
                  {listings.length} căn hộ
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Danh sách các bất động sản bạn đã đánh dấu để so sánh vị trí, giá cả và tiện ích.
            </p>
          </div>

          {/* Actions: Clear All Button */}
          {listings.length > 0 && (
            <div className="flex items-center gap-3 self-start sm:self-center">
              {isConfirmingClear ? (
                <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 p-1.5 rounded-2xl animate-in fade-in duration-200">
                  <span className="text-xs font-semibold text-rose-700 px-2">
                    Xác nhận bỏ lưu tất cả?
                  </span>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs active:scale-95"
                  >
                    Đồng ý
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingClear(false)}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-all border border-slate-200"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsConfirmingClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 hover:border-rose-300 hover:bg-rose-50/70 text-slate-600 hover:text-rose-600 text-xs font-bold transition-all active:scale-95 shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa tất cả</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Content Section */}
        {loading ? (
          /* Loading Skeleton Grid (Apple HIG Shimmer) */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200/70 p-4 space-y-4 animate-pulse shadow-xs"
              >
                <div className="h-48 bg-slate-200 rounded-2xl w-full" />
                <div className="space-y-2">
                  <div className="h-5 bg-slate-200 rounded-lg w-1/3" />
                  <div className="h-4 bg-slate-200 rounded-lg w-3/4" />
                  <div className="h-3 bg-slate-200 rounded-lg w-1/2" />
                </div>
                <div className="h-14 bg-slate-100 rounded-xl" />
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          /* Empty State - Apple Clean Aesthetic */
          <div className="py-16 sm:py-24 px-6 max-w-lg mx-auto text-center space-y-5 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
            <div className="w-20 h-20 bg-blue-50 text-[#007AFF] rounded-3xl flex items-center justify-center mx-auto shadow-inner">
              <Bookmark className="w-10 h-10 stroke-[1.75]" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                Chưa có bất động sản nào được lưu
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
                Khi lướt xem các căn hộ hoặc nhà đất trên hệ thống, bấm biểu tượng <strong className="text-slate-700">Lưu tin</strong> để tổng hợp và dễ dàng so sánh vị trí.
              </p>
            </div>

            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#007AFF] hover:bg-[#0071E3] active:scale-95 text-white rounded-full text-xs sm:text-sm font-bold transition-all shadow-md hover:shadow-lg shadow-blue-500/20"
              >
                <span>Khám phá bất động sản ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          /* Listings Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((item) => {
              const priceBillion = (Number(item.price) / 1_000_000_000).toFixed(2);
              const thumb = item.images && item.images.length > 0 && item.images[0].url
                ? (item.images[0].url.startsWith('/uploads/') ? `${CORE_API_URL}${item.images[0].url}` : item.images[0].url)
                : 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800';

              return (
                <div
                  key={item.id}
                  onClick={() => router.push(`/listings/${item.id}`)}
                  className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 hover:border-blue-300 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group cursor-pointer relative"
                >
                  {/* Image & Badges */}
                  <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                    <img
                      src={thumb}
                      alt={item.title}
                      onError={(e) => {
                        e.currentTarget.src = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                    />

                    {/* Top-Left Category Tag */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="bg-slate-900/75 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-xs">
                        {formatPropertyType(item.property_type || item.propertyType)}
                      </span>
                      {item.images && item.images[0]?.roomTag && (
                        <span className="bg-blue-600/85 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                          {formatRoomTag(item.images[0].roomTag)}
                        </span>
                      )}
                    </div>

                    {/* Top-Right Unsave Bookmark Button (Apple Tactile Pill) */}
                    <button
                      type="button"
                      aria-label="Bỏ lưu bất động sản này"
                      title="Bỏ lưu"
                      onClick={(e) => handleUnsave(item.id, e)}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-rose-50 text-rose-600 hover:text-rose-700 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-md transition-all active:scale-90 group/btn"
                    >
                      <Bookmark className="w-4 h-4 fill-rose-500 text-rose-500 group-hover/btn:scale-110 transition-transform" />
                    </button>
                  </div>

                  {/* Content Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      {/* Price & Area Header */}
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-xl font-black text-[#007AFF] tracking-tight">
                          {priceBillion} Tỷ VNĐ
                        </div>
                        <div className="flex items-center gap-1 text-slate-700 font-extrabold text-xs sm:text-sm bg-slate-100/90 px-2.5 py-1 rounded-xl border border-slate-200/60 shadow-2xs shrink-0">
                          <Maximize2 className="w-3.5 h-3.5 text-[#007AFF]" />
                          <span>{item.area} m²</span>
                        </div>
                      </div>

                      {/* Title & Link */}
                      <Link
                        href={`/listings/${item.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-bold text-slate-800 line-clamp-2 mt-1.5 hover:text-[#007AFF] transition-colors text-base leading-snug block"
                      >
                        {item.title}
                      </Link>

                      {/* Address */}
                      <p className="text-slate-500 text-xs flex items-center gap-1.5 mt-2 line-clamp-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{item.address}</span>
                      </p>

                      {/* Nearest POIs Badges */}
                      {item.nearest_pois && item.nearest_pois.length > 0 && (
                        <div className="relative mt-2.5">
                          <div className="flex flex-col gap-1.5 max-h-[80px] overflow-y-auto overscroll-contain pr-1 pb-3 [scrollbar-width:thin] scrollbar-thin scrollbar-thumb-slate-200">
                            {item.nearest_pois.map((poi: any, pIdx: number) => {
                              const distText = poi.distance_meters < 1000
                                ? `${poi.distance_meters}m`
                                : `${(poi.distance_meters / 1000).toFixed(1)}km`;
                              const badgeClass = getPoiBadgeStyle(poi.category);

                              return (
                                <div
                                  key={`poi-${pIdx}`}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl text-[11px] font-semibold border shadow-2xs transition-colors select-none ${badgeClass}`}
                                  title={`Tiện ích lân cận: ${poi.name} (${distText})`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    {renderPoiIcon(poi.category)}
                                    <span className="truncate">{poi.name}</span>
                                  </div>
                                  <span className="font-bold shrink-0 text-[10px] opacity-85 ml-2">
                                    ({distText})
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {/* Bottom White Gradient / Frost Fade Mask */}
                          <div className="pointer-events-none absolute bottom-0 -left-1 -right-1 h-5 bg-gradient-to-t from-white via-white/85 to-transparent" />
                        </div>
                      )}
                    </div>

                    {/* Specs & Quick Amenities Inset */}
                    <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-50/80 rounded-2xl border border-slate-100 text-slate-600 text-xs text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setSelectedListingForAmenities(item);
                        }}
                        className="flex flex-col items-center justify-center p-1 -m-0.5 rounded-xl hover:bg-blue-50/90 hover:border-blue-200/80 border border-transparent transition-all cursor-pointer group/amenity active:scale-95 text-center shadow-2xs hover:shadow-xs"
                        title="Bấm để xem bản đồ & tiện ích lân cận (3km)"
                      >
                        <span className="text-[10px] text-slate-400 font-semibold group-hover/amenity:text-[#007AFF]">Tiện ích (3km)</span>
                        <span className="font-extrabold text-[#007AFF] mt-0.5 flex items-center gap-0.5 text-xs">
                          {item.nearbyPoiCount !== undefined ? item.nearbyPoiCount : 0} địa điểm
                        </span>
                      </button>

                      <div className="flex flex-col items-center justify-center border-x border-slate-200/60">
                        <span className="text-[10px] text-slate-400 font-semibold">Phòng ngủ</span>
                        <span className="font-extrabold text-slate-800 mt-0.5 text-xs flex items-center gap-1">
                          <BedDouble className="w-3 h-3 text-slate-400" />
                          {item.bedrooms || '—'}
                        </span>
                      </div>

                      <div className="flex flex-col items-center justify-center">
                        <span className="text-[10px] text-slate-400 font-semibold">Phòng tắm</span>
                        <span className="font-extrabold text-slate-800 mt-0.5 text-xs flex items-center gap-1">
                          <Bath className="w-3 h-3 text-slate-400" />
                          {item.bathrooms || '—'}
                        </span>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setSelectedListingForAmenities(item);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#007AFF] text-xs font-semibold transition-all active:scale-95"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#007AFF]" />
                        <span>Bản đồ tiện ích</span>
                      </button>

                      <Link
                        href={`/listings/${item.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#007AFF] hover:underline"
                      >
                        <span>Chi tiết</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Amenity & Map Modal */}
      <PropertyAmenitiesModal
        listing={selectedListingForAmenities}
        isOpen={Boolean(selectedListingForAmenities)}
        onClose={() => setSelectedListingForAmenities(null)}
        defaultRadius={3000}
      />
    </>
  );
}
