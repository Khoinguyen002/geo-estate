'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  X,
  MapPin,
  Maximize2,
  Compass,
  HeartPulse,
  GraduationCap,
  ShoppingBag,
  Building2,
  Trees,
  Bus,
  Layers,
  ChevronRight,
  ExternalLink,
  Map as MapIcon,
  List
} from 'lucide-react';
import { fetchListingDetail } from '@/lib/api';
import { formatPoiCategory } from '@/lib/formatters';
import BottomSheetModal from './BottomSheetModal';

const ListingMapComponent = dynamic(() => import('./ListingMapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100/80 text-slate-400 gap-2 min-h-[380px] rounded-2xl">
      <div className="w-7 h-7 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-semibold">Đang tải bản đồ tiện ích lân cận...</span>
    </div>
  ),
});

const POI_FILTER_CATEGORIES = [
  { key: 'ALL', label: 'Tất cả', icon: Layers, color: '#007AFF' },
  { key: 'HOSPITAL', label: 'Bệnh viện', icon: HeartPulse, color: '#dc2626' },
  { key: 'SCHOOL', label: 'Trường học', icon: GraduationCap, color: '#f59e0b' },
  { key: 'MARKET', label: 'Chợ / Siêu thị', icon: ShoppingBag, color: '#8b5cf6' },
  { key: 'MALL', label: 'TTTM', icon: Building2, color: '#ec4899' },
  { key: 'PARK', label: 'Công viên', icon: Trees, color: '#10b981' },
  { key: 'BUS_STATION', label: 'Bến xe / Metro', icon: Bus, color: '#6366f1' },
];

const RADIUS_OPTIONS = [1000, 2000, 3000, 5000];

interface PropertyAmenitiesModalProps {
  listing: any | null;
  isOpen: boolean;
  onClose: () => void;
  defaultRadius?: number;
}

export default function PropertyAmenitiesModal({
  listing,
  isOpen,
  onClose,
  defaultRadius = 3000,
}: PropertyAmenitiesModalProps) {
  const [radius, setRadius] = useState<number>(defaultRadius);
  const [pois, setPois] = useState<any[]>([]);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedPoiId, setSelectedPoiId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [mobileTab, setMobileTab] = useState<'map' | 'list'>('map');
  const [modalSnap, setModalSnap] = useState<'partial' | 'full'>('partial');

  // Sync radius with defaultRadius whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setRadius(defaultRadius);
      setSelectedPoiId(null);
      setSelectedCategory('ALL');
      setMobileTab('map');
      setModalSnap('partial');
      setDetailData(null);
    }
  }, [isOpen, defaultRadius, listing?.id]);

  // Close modal on ESC key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Fetch POIs for the current listing and radius
  useEffect(() => {
    if (!isOpen || !listing?.id) return;

    let isMounted = true;
    const loadPois = async () => {
      setLoading(true);
      try {
        const res = await fetchListingDetail(listing.id, radius);
        if (isMounted && res) {
          setDetailData(res);
          if (Array.isArray(res.nearbyPois)) {
            setPois(res.nearbyPois);
          }
        }
      } catch (err) {
        console.error('Failed to load POIs for modal:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadPois();
    return () => {
      isMounted = false;
    };
  }, [isOpen, listing?.id, radius]);

  // Dynamic POI Filtering by Category
  const filteredPois = useMemo(() => {
    if (selectedCategory === 'ALL') return pois;
    return pois.filter((p: any) => p.category === selectedCategory);
  }, [pois, selectedCategory]);

  const getCategoryCount = useCallback(
    (catKey: string) => {
      if (catKey === 'ALL') return pois.length;
      return pois.filter((p: any) => p.category === catKey).length;
    },
    [pois]
  );

  const effectiveLat = Number(listing?.latitude || detailData?.latitude || 0);
  const effectiveLon = Number(listing?.longitude || detailData?.longitude || 0);
  const hasCoordinates = effectiveLat !== 0 && effectiveLon !== 0;
  const centerCoordinates = useMemo<[number, number]>(() => {
    return [effectiveLat, effectiveLon];
  }, [effectiveLat, effectiveLon]);

  const effectiveListing = useMemo(() => {
    if (!listing) return null;
    return {
      ...listing,
      latitude: effectiveLat,
      longitude: effectiveLon,
    };
  }, [listing, effectiveLat, effectiveLon]);

  if (!listing) return null;

  const priceBillion = listing.price ? (Number(listing.price) / 1e9).toFixed(2) : '—';

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      initialSnap="partial"
      allowSnapToggle={true}
      onSnapChange={setModalSnap}
      desktopMode="dialog"
      zIndex={100}
      title={
        <div className="min-w-0 pr-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-[#007AFF] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-100 shadow-2xs">
              Bản đồ khu vực
            </span>
            <span className="text-xs font-extrabold text-slate-800">
              {priceBillion} Tỷ VNĐ
            </span>
            {listing.area && (
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Maximize2 className="w-3 h-3 text-[#007AFF]" />
                {listing.area} m²
              </span>
            )}
          </div>

          <h3 className="text-sm sm:text-base font-black text-slate-900 line-clamp-1 mt-1">
            {listing.title}
          </h3>

          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 line-clamp-1">
            <MapPin className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
            <span>{listing.address}</span>
          </p>
        </div>
      }
      headerSubContent={
        <div className="space-y-2.5 pt-0.5">
          {/* Controls Bar: Radius Selector + Mobile Tab Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* iOS Segmented Radius Selector */}
            <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-full border border-slate-200/70 shadow-2xs self-start">
              <span className="text-[11px] font-semibold text-slate-400 pl-2.5 pr-1 shrink-0">
                Bán kính:
              </span>
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRadius(r);
                    setSelectedPoiId(null);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    radius === r
                      ? 'bg-white text-[#007AFF] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r / 1000} km
                </button>
              ))}
            </div>

            {/* Mobile View Switcher (Map vs List) */}
            <div className="flex sm:hidden items-center gap-1 bg-slate-100 p-1 rounded-full self-start">
              <button
                type="button"
                onClick={() => setMobileTab('map')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                  mobileTab === 'map'
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Bản đồ</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('list')}
                className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                  mobileTab === 'list'
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Địa điểm ({filteredPois.length})</span>
              </button>
            </div>

            {/* Summary Count (Desktop) */}
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <Compass className="w-4 h-4 text-[#007AFF]" />
              <span>
                Tìm thấy{' '}
                <span className="text-[#007AFF] font-black">{filteredPois.length}</span>{' '}
                địa điểm trong bán kính {radius / 1000}km
              </span>
              {loading && (
                <div className="w-3.5 h-3.5 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin ml-1" />
              )}
            </div>
          </div>

          {/* Category Filter Pills (Apple Horizontal Scroll Bar) */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors duration-150 shrink-0 cursor-pointer active:scale-95 border ${
                    isActive
                      ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-xs'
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
        </div>
      }
    >

        {/* Modal Body: Map + POIs List (Desktop Side-by-Side, Mobile Tabbed) */}
        <div className="flex-1 min-h-0 p-0 sm:p-6 md:px-8 md:pb-6 md:pt-4 bg-slate-50/60 overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-0 sm:gap-4 md:gap-6 h-full min-h-0">
            {/* Map Column with GPU layer isolation */}
            <div
              className={`md:col-span-7 lg:col-span-7 h-full min-h-0 relative rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border border-slate-200/90 shadow-none sm:shadow-2xs bg-slate-100 [transform:translateZ(0)] ${
                mobileTab === 'map' ? 'block' : 'hidden md:block'
              }`}
            >
              {hasCoordinates && effectiveListing ? (
                <ListingMapComponent
                  center={centerCoordinates}
                  listing={effectiveListing}
                  pois={filteredPois}
                  radius={radius}
                  selectedPoiId={selectedPoiId}
                  onSelectPoi={(id) => {
                    setSelectedPoiId(id);
                  }}
                  invalidateTrigger={`${isOpen}-${mobileTab}-${modalSnap}-${radius}`}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5 p-4 text-center">
                  <span>Chưa có dữ liệu tọa độ cho căn nhà này.</span>
                  {loading && <span className="text-[11px] text-[#007AFF] font-medium">Đang tải chi tiết...</span>}
                </div>
              )}

              {/* Mobile Floating Pill Button to open List */}
              <div className="md:hidden absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setMobileTab('list')}
                  className="flex items-center gap-1.5 bg-slate-900/95 hover:bg-slate-900 active:scale-95 text-white backdrop-blur-md px-4 py-2 rounded-full shadow-xl border border-white/20 transition-all text-xs font-bold"
                >
                  <List className="w-3.5 h-3.5 text-[#007AFF]" />
                  <span>Xem danh sách ({filteredPois.length})</span>
                </button>
              </div>
            </div>

            {/* POI List Column */}
            <div
              className={`md:col-span-5 lg:col-span-5 h-full min-h-0 flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden ${
                mobileTab === 'list' ? 'block' : 'hidden md:flex'
              }`}
            >
              <div className="p-3.5 border-b border-slate-100 text-xs font-bold text-slate-700 flex items-center justify-between shrink-0 bg-slate-50/60">
                <span>
                  Danh sách địa điểm ({filteredPois.length}
                  {selectedCategory !== 'ALL' && (
                    <span className="text-slate-400 font-normal"> / {pois.length}</span>
                  )}
                  )
                </span>
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-[10px] text-slate-400 font-normal">
                    Bấm để định vị trên map
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileTab('map')}
                    className="md:hidden inline-flex items-center gap-1 text-[11px] font-bold text-[#007AFF] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-full border border-blue-200/80 active:scale-95 transition-all shadow-2xs"
                  >
                    <MapIcon className="w-3 h-3" />
                    <span>Xem bản đồ</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 overscroll-contain">
                {loading && pois.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <div className="w-5 h-5 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
                    <span>Đang tải danh sách địa điểm...</span>
                  </div>
                ) : filteredPois.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2">
                    <p className="text-xs text-slate-400">
                      Không có{' '}
                      {POI_FILTER_CATEGORIES.find((c) => c.key === selectedCategory)?.label?.toLowerCase() ||
                        'địa điểm'}{' '}
                      nào trong phạm vi {radius / 1000}km.
                    </p>
                    {selectedCategory !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('ALL')}
                        className="inline-flex items-center gap-1 text-xs text-[#007AFF] font-bold hover:underline cursor-pointer"
                      >
                        <span>Xem tất cả ({pois.length} địa điểm)</span>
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
                          if (mobileTab === 'list') {
                            setMobileTab('map');
                          }
                        }}
                        className={`flex items-center justify-between p-2.5 rounded-2xl transition-all cursor-pointer text-xs border ${
                          isSelected
                            ? 'bg-blue-50/90 border-[#007AFF] shadow-xs ring-2 ring-[#007AFF]/20'
                            : 'bg-white border-slate-100 hover:bg-slate-50 hover:border-slate-200 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                          <span
                            className={`p-2 rounded-xl shrink-0 transition-colors shadow-2xs ${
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
                            }`}
                          >
                            {poi.category === 'HOSPITAL' && <HeartPulse className="w-3.5 h-3.5" />}
                            {poi.category === 'SCHOOL' && <GraduationCap className="w-3.5 h-3.5" />}
                            {poi.category === 'MARKET' && <ShoppingBag className="w-3.5 h-3.5" />}
                            {poi.category === 'MALL' && <Building2 className="w-3.5 h-3.5" />}
                            {poi.category === 'PARK' && <Trees className="w-3.5 h-3.5" />}
                            {poi.category === 'BUS_STATION' && <Bus className="w-3.5 h-3.5" />}
                            {!['HOSPITAL', 'SCHOOL', 'MARKET', 'MALL', 'PARK', 'BUS_STATION'].includes(
                              poi.category
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold truncate text-xs ${
                                isSelected ? 'text-[#007AFF] font-bold' : 'text-slate-800'
                              }`}
                            >
                              {poi.name}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                              <span>{formatPoiCategory(poi.category)}</span>
                              {isSelected && (
                                <span className="text-[9px] text-[#007AFF] font-bold inline-flex items-center gap-1">
                                  • <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] animate-ping" />
                                  Đang chọn
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`font-bold shrink-0 text-[11px] px-2.5 py-1 rounded-lg transition-all ${
                            isSelected
                              ? 'bg-[#007AFF] text-white shadow-xs'
                              : 'bg-slate-100/90 text-slate-600'
                          }`}
                        >
                          {poi.distanceMeters < 1000
                            ? `${poi.distanceMeters}m`
                            : `${(poi.distanceMeters / 1000).toFixed(1)}km`}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-8 py-3 sm:py-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-50/80 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 shrink-0">
          <div className="text-xs text-slate-500 font-medium w-full sm:w-auto text-left">
            Tọa độ: <span className="font-mono text-slate-700 font-semibold">{hasCoordinates ? `${effectiveLat.toFixed(4)}, ${effectiveLon.toFixed(4)}` : 'Đang cập nhật'}</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Link
              href={`/listings/${listing.id}`}
              className="w-full sm:w-auto justify-center px-5 py-2.5 sm:py-2 rounded-full bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] text-white text-xs font-bold transition-all shadow-xs active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className="whitespace-nowrap">Xem đầy đủ tin đăng</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </div>
    </BottomSheetModal>
  );
}
