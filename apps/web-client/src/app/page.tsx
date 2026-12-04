'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Sparkles, Loader2, MapPin, BedDouble, Bath, Maximize2, Tag, ArrowUpDown, ChevronRight, ChevronLeft, X, Compass, HeartHandshake, TrendingUp, HeartPulse, GraduationCap, ShoppingBag, Building2, Trees, Bus, Bookmark } from 'lucide-react';
import { fetchListings, hybridSearch, fetchPersonalizedRecommendations, fetchTrendingRecommendations, trackInteraction, trackSearchInteraction, getGuestSessionId, CORE_API_URL } from '../lib/api';
import { formatPropertyType, formatPoiCategory, formatRoomTag } from '../lib/formatters';
import PropertyAmenitiesModal from '../components/PropertyAmenitiesModal';
import { useSavedListings } from '@/hooks/useSavedListings';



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

export default function HomePage() {
  const router = useRouter();
  const { isSaved, toggleSave, savedIds, savedCount, isLoaded } = useSavedListings();
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchMetadata, setSearchMetadata] = useState<any>(null);
  const [feedScope, setFeedScope] = useState<'FOR_YOU' | 'EXPLORE' | 'SAVED'>('FOR_YOU');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'APARTMENT' | 'HOUSE' | 'VILLA'>('ALL');
  const [selectedListingForAmenities, setSelectedListingForAmenities] = useState<any | null>(null);

  // US-06 Personalized Recommendations Feed
  const [personalizedListings, setPersonalizedListings] = useState<any[]>([]);
  const [personalizedStrategy, setPersonalizedStrategy] = useState<string>('COLD_START');
  const [preferenceSummary, setPreferenceSummary] = useState<any>(null);
  const [personaTitle, setPersonaTitle] = useState<string | null>(null);
  const [personaProfile, setPersonaProfile] = useState<any>(null);
  const [loadingPersonalized, setLoadingPersonalized] = useState<boolean>(true);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const pageSize = 12; // 4 rows of 3 columns
  const listingsHeadingRef = useRef<HTMLDivElement>(null);
  const hasInitializedRef = useRef(false);

  const loadPersonalizedFeed = async (forceRefresh: boolean = false) => {
    setLoadingPersonalized(true);
    try {
      const res = await fetchPersonalizedRecommendations(undefined, 8, forceRefresh);
      if (res && res.recommendations && res.recommendations.length > 0) {
        setPersonalizedListings(res.recommendations);
        setPersonalizedStrategy(res.strategy || 'BEHAVIORAL');
        setPreferenceSummary(res.preference_summary || null);
        setPersonaTitle(res.persona_title || null);
        setPersonaProfile(res.persona_profile || null);
      } else {
        const trendRes = await fetchTrendingRecommendations(8);
        if (trendRes && trendRes.trending) {
          setPersonalizedListings(trendRes.trending);
          setPersonalizedStrategy('TRENDING');
          setPreferenceSummary(null);
          setPersonaTitle(null);
          setPersonaProfile(null);
        }
      }
    } catch (err) {
      console.error('Personalized recommendations error:', err);
    } finally {
      setLoadingPersonalized(false);
    }
  };

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    let initialScope: 'FOR_YOU' | 'EXPLORE' | 'SAVED' = 'FOR_YOU';
    try {
      if (typeof window !== 'undefined') {
        const savedScope = sessionStorage.getItem('geo_last_feed_scope') as any;
        if (savedScope && ['FOR_YOU', 'EXPLORE', 'SAVED'].includes(savedScope)) {
          initialScope = savedScope;
          setFeedScope(savedScope);
        }
      }
    } catch {}

    if (initialScope === 'FOR_YOU') {
      loadPersonalizedFeed();
    } else if (initialScope === 'EXPLORE') {
      loadDefaultListings(1, 'ALL');
    }
  }, []);

  const loadDefaultListings = async (pageToLoad: number = 1, currentCategory: string = categoryFilter) => {
    setLoading(true);
    try {
      const params: any = { status: 'PUBLISHED', page: pageToLoad, limit: pageSize };
      if (currentCategory !== 'ALL') {
        params.propertyType = currentCategory;
      }
      const res = await fetchListings(params);
      if (res && res.data) {
        setSearchResults(null);
        setListings(res.data);
        const pag = res.pagination || {};
        setCurrentPage(pag.page || pageToLoad);
        setTotalPages(pag.totalPages || 1);
        setTotalItems(pag.total != null ? pag.total : res.data.length);
      }
    } catch (err) {
      console.error('Load listings error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadSavedListings = async (pageToLoad: number = 1, currentCategory: string = categoryFilter) => {
    setLoading(true);
    try {
      if (savedIds.length === 0) {
        setSearchResults(null);
        setListings([]);
        setCurrentPage(1);
        setTotalPages(1);
        setTotalItems(0);
        return;
      }
      const params: any = {
        ids: savedIds.join(','),
        page: pageToLoad,
        limit: pageSize,
      };
      if (currentCategory !== 'ALL') {
        params.propertyType = currentCategory;
      }
      const res = await fetchListings(params);
      if (res && res.data) {
        setSearchResults(null);
        const sorted = [...res.data].sort((a, b) => {
          const indexA = savedIds.indexOf(a.id);
          const indexB = savedIds.indexOf(b.id);
          return indexB - indexA;
        });
        setListings(sorted);
        const pag = res.pagination || {};
        setCurrentPage(pag.page || pageToLoad);
        setTotalPages(pag.totalPages || 1);
        setTotalItems(pag.total != null ? pag.total : res.data.length);
      }
    } catch (err) {
      console.error('Load saved listings error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch automatically when in SAVED scope and bookmarks change
  useEffect(() => {
    if (feedScope === 'SAVED' && isLoaded) {
      loadSavedListings(1, categoryFilter);
    }
  }, [savedIds, feedScope, isLoaded]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    if (feedScope === 'EXPLORE') {
      if (searchResults !== null) {
        // Đang xem kết quả search: phân trang client-side từ searchResults, giữ trọn bộ lọc và query
      } else {
        loadDefaultListings(newPage, categoryFilter);
      }
    } else if (feedScope === 'SAVED') {
      loadSavedListings(newPage, categoryFilter);
    }
    listingsHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const executeSearch = async (queryText: string, currentCategory: string = categoryFilter) => {
    if (!queryText.trim()) {
      setSearchMetadata(null);
      setSearchResults(null);
      return loadDefaultListings(1, currentCategory);
    }

    // Không chuyển tab sớm, đứng nguyên ở tab hiện tại và bật loading
    setIsSearching(true);
    try {
      const pType = currentCategory !== 'ALL' ? currentCategory : undefined;
      const res = await hybridSearch(queryText, undefined, undefined, pType);
      if (res && res.results) {
        setSearchResults(res.results);
        setListings(res.results);
        setSearchMetadata(res.extracted_filters);
        setCurrentPage(1);
        setTotalItems(res.results.length);
        setTotalPages(Math.max(1, Math.ceil(res.results.length / pageSize)));

        // Track Search Telemetry upon Submit (Explicit Intent)
        trackSearchInteraction(queryText, res.extracted_filters, res.results.length);

        // Sync category tab if AI detected a specific property type from query text
        if (res.extracted_filters?.property_type) {
          setCategoryFilter(res.extracted_filters.property_type);
        }

        // Khi có kết quả search thành công mới chuyển sang tab EXPLORE
        setFeedScope('EXPLORE');
        try {
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('geo_last_feed_scope', 'EXPLORE');
          }
        } catch {}
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsSearching(false);
      setLoading(false);
    }
  };

  const handleNaturalSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await executeSearch(searchQuery, categoryFilter);
  };

  const handleFeedScopeChange = (newScope: 'FOR_YOU' | 'EXPLORE' | 'SAVED') => {
    if (isSearching) return;
    setFeedScope(newScope);
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('geo_last_feed_scope', newScope);
      }
    } catch {}
    setCurrentPage(1);

    if (newScope !== 'EXPLORE') {
      setSearchMetadata(null);
      setSearchResults(null);
    }

    if (newScope === 'FOR_YOU') {
      if (personalizedListings.length === 0 && !loadingPersonalized) {
        loadPersonalizedFeed();
      }
    } else if (newScope === 'EXPLORE') {
      if (searchQuery.trim()) {
        executeSearch(searchQuery, categoryFilter);
      } else {
        loadDefaultListings(1, categoryFilter);
      }
    } else if (newScope === 'SAVED') {
      loadSavedListings(1, categoryFilter);
    }
  };

  const handleCategoryChange = (newCategory: 'ALL' | 'APARTMENT' | 'HOUSE' | 'VILLA') => {
    if (isSearching) return;
    setCategoryFilter(newCategory);
    setCurrentPage(1);

    if (feedScope === 'EXPLORE') {
      if (searchQuery.trim()) {
        executeSearch(searchQuery, newCategory);
      } else {
        loadDefaultListings(1, newCategory);
      }
    } else if (feedScope === 'SAVED') {
      loadSavedListings(1, newCategory);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setSearchMetadata(null);
    setSearchResults(null);
    setCurrentPage(1);
    if (feedScope === 'EXPLORE') {
      loadDefaultListings(1, 'ALL');
    } else if (feedScope === 'SAVED') {
      loadSavedListings(1, 'ALL');
    }
  };

  // Compute displayed items and loading state based on active Feed Scope
  const displayedListings = feedScope === 'FOR_YOU'
    ? (categoryFilter === 'ALL'
        ? personalizedListings
        : personalizedListings.filter((item) => (item.property_type || item.propertyType) === categoryFilter))
    : feedScope === 'EXPLORE' && searchResults !== null
    ? searchResults.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : listings;

  const isScopeLoading = feedScope === 'FOR_YOU' 
    ? loadingPersonalized 
    : (searchResults !== null ? false : loading);

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Hero Section with Natural Language Search */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-[#0d1b38] to-slate-950 text-white p-5 sm:p-8 md:p-12 shadow-xl border border-blue-900/30">
        <div className="relative z-10 max-w-3xl space-y-4">
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-extrabold tracking-tight leading-tight">
            Tìm tổ ấm lý tưởng <br className="hidden sm:inline" />
            theo cách của bạn
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed">
            Tìm nhà theo vị trí, ngân sách và tiện ích lân cận chỉ với một câu mô tả.
          </p>

          {/* Search Box */}
          <form onSubmit={handleNaturalSearch} className="max-w-3xl mx-auto">
            <div className="flex flex-col sm:flex-row gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl sm:rounded-full border border-white/20 shadow-2xl w-full">
              <div className="flex-1 flex items-center gap-2.5 px-3.5 bg-white rounded-xl sm:rounded-full min-h-[44px]">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  disabled={isSearching}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Mô tả BĐS: 'Căn hộ 2PN view sông dưới 4 tỷ gần trường quốc tế'..."
                  className="w-full py-2 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                {searchQuery && !isSearching && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="text-slate-400 hover:text-slate-600 p-0.5"
                    title="Xóa tìm kiếm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
                className="px-6 py-2.5 bg-primary hover:bg-primary-hover active:bg-primary-active text-white font-semibold rounded-full text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Đang phân tích...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-white shrink-0" />
                    <span>Tìm kiếm AI</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Prompt Suggestions */}
          <div className="flex items-center gap-2 pt-2 text-xs text-slate-300 overflow-x-auto whitespace-nowrap scrollbar-none py-1 w-full -webkit-overflow-scrolling-touch">
            <span className="font-semibold text-blue-400 shrink-0">Gợi ý câu mẫu:</span>
            <button
              type="button"
              disabled={isSearching}
              onClick={() => {
                setSearchQuery('Chung cư 2 phòng ngủ dưới 6 tỷ gần bệnh viện');
                executeSearch('Chung cư 2 phòng ngủ dưới 6 tỷ gần bệnh viện', categoryFilter);
              }}
              className="hover:underline bg-white/10 px-2.5 py-1 rounded-lg shrink-0 transition-colors hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              &quot;Chung cư 2 phòng ngủ dưới 6 tỷ gần bệnh viện&quot;
            </button>
            <button
              type="button"
              disabled={isSearching}
              onClick={() => {
                setSearchQuery('Nhà phố gần ĐH Bách Khoa hoặc Chợ Bến Thành');
                executeSearch('Nhà phố gần ĐH Bách Khoa hoặc Chợ Bến Thành', categoryFilter);
              }}
              className="hover:underline bg-white/10 px-2.5 py-1 rounded-lg shrink-0 transition-colors hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              &quot;Nhà phố gần ĐH Bách Khoa hoặc Chợ Bến Thành&quot;
            </button>
          </div>
        </div>
      </div>

      {/* 2-Tier Navigation Section (Apple HIG) */}
      <div ref={listingsHeadingRef} className="space-y-3.5 scroll-mt-6">
        {/* Tier 1: Master Scope (Native iOS Segmented Control) */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="inline-flex p-1 bg-slate-200/80 backdrop-blur-md rounded-2xl shadow-inner max-w-full overflow-x-auto scrollbar-none">
            {[
              { label: 'Dành cho bạn', value: 'FOR_YOU', icon: Sparkles },
              { label: 'Khám phá', value: 'EXPLORE', icon: Compass },
              { label: 'Đã lưu', value: 'SAVED', icon: Bookmark, count: savedCount },
            ].map((tab) => {
              const isActive = feedScope === tab.value;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.value}
                  type="button"
                  disabled={isSearching}
                  onClick={() => handleFeedScopeChange(tab.value as any)}
                  className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-colors duration-150 shrink-0 select-none cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                  }`}
                >
                  {Icon && (
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        isActive ? 'text-[#007AFF] fill-[#007AFF]/20' : 'text-slate-500'
                      }`}
                    />
                  )}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && isLoaded && tab.count > 0 && (
                    <span
                      className={`ml-0.5 text-[10px] font-extrabold px-1.5 py-0.2 rounded-full leading-normal ${
                        isActive
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-slate-300/80 text-slate-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {searchMetadata && (
            <div className="text-xs bg-blue-50/90 backdrop-blur-xs text-blue-950 border border-blue-200/80 px-3.5 py-2 rounded-2xl flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                <span>
                  Bộ lọc AI: <b>{searchMetadata.property_type ? formatPropertyType(searchMetadata.property_type) : 'Tất cả'}</b>
                  {searchMetadata.max_price ? ` • Dưới ${(searchMetadata.max_price / 1e9).toFixed(1)} Tỷ` : ''}
                  {searchMetadata.bedrooms ? ` • ${searchMetadata.bedrooms} PN` : ''}
                  {searchMetadata.poi_intent ? ` • Gần ${formatPoiCategory(searchMetadata.poi_intent)}` : ''}
                  {` • (${totalItems} kết quả)`}
                </span>
              </div>
              <button
                type="button"
                disabled={isSearching}
                onClick={handleClearFilters}
                className="ml-2 hover:bg-blue-100/80 p-1 rounded-lg text-[#007AFF] font-bold text-[11px] flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Xóa bộ lọc AI"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Bỏ lọc</span>
              </button>
            </div>
          )}
        </div>

        {/* Tier 2: Category Capsule Pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1 -mx-1 px-1 touch-pan-x">
          {[
            { label: 'Tất cả loại hình', value: 'ALL' },
            { label: 'Căn hộ / Chung cư', value: 'APARTMENT' },
            { label: 'Nhà phố', value: 'HOUSE' },
            { label: 'Biệt thự', value: 'VILLA' },
          ].map((cat) => {
            const isActive = categoryFilter === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                disabled={isSearching}
                onClick={() => handleCategoryChange(cat.value as any)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-150 shrink-0 select-none cursor-pointer active:scale-95 border disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${
                  isActive
                    ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-xs'
                    : 'bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 border-slate-200/80 shadow-2xs'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Tier 3: Props Đề Xuất (Loại BĐS, Vị trí, Khoảng giá, Lifestyle Tags) cho Tab Dành cho bạn */}
        {feedScope === 'FOR_YOU' && preferenceSummary && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {/* Property Types Pill */}
            <div className="inline-flex items-center gap-1.5 bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200/80 text-xs shadow-2xs">
              <Building2 className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
              <span className="text-slate-500 font-medium">Loại BĐS:</span>
              <span className="font-bold text-slate-900">
                {(preferenceSummary.dominant_property_types && preferenceSummary.dominant_property_types.length > 0
                  ? preferenceSummary.dominant_property_types
                  : [preferenceSummary.dominant_property_type]
                )
                  .map((t: string) => formatPropertyType(t))
                  .join(', ')}
              </span>
            </div>

            {/* Target Areas Pill */}
            {preferenceSummary.target_areas && preferenceSummary.target_areas.length > 0 && (
              <div className="inline-flex items-center gap-1.5 bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200/80 text-xs shadow-2xs">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span className="text-slate-500 font-medium">Vị trí:</span>
                <span className="font-bold text-slate-900">
                  {preferenceSummary.target_areas.join(', ')}
                </span>
              </div>
            )}

            {/* Price Range Pill */}
            {preferenceSummary.price_min && preferenceSummary.price_max ? (
              <div className="inline-flex items-center gap-1.5 bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200/80 text-xs shadow-2xs">
                <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-slate-500 font-medium">Khoảng giá:</span>
                <span className="font-bold text-slate-900">
                  {(preferenceSummary.price_min / 1e9).toFixed(1)} - {(preferenceSummary.price_max / 1e9).toFixed(1)} Tỷ VNĐ
                </span>
              </div>
            ) : preferenceSummary.target_price_avg > 0 ? (
              <div className="inline-flex items-center gap-1.5 bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200/80 text-xs shadow-2xs">
                <Tag className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-slate-500 font-medium">Ngân sách:</span>
                <span className="font-bold text-slate-900">
                  ~{(preferenceSummary.target_price_avg / 1e9).toFixed(1)} Tỷ VNĐ
                </span>
              </div>
            ) : null}

            {/* Lifestyle Tags */}
            {personaProfile?.lifestyle_tags && personaProfile.lifestyle_tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {personaProfile.lifestyle_tags.map((tag: string, tIdx: number) => (
                  <span
                    key={`tag-${tIdx}`}
                    className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-[#007AFF] border border-blue-200/60 shadow-2xs"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Listings Grid Container with Search Overlay */}
      <div className="relative min-h-[360px]">
        {/* Apple HIG Frosted Glass Search Overlay */}
        {isSearching && (
          <div className="absolute inset-0 z-30 bg-white/70 backdrop-blur-xs rounded-3xl flex flex-col items-center justify-center p-8 transition-all duration-300">
            <div className="p-4 sm:p-5 bg-white/95 rounded-2xl shadow-xl border border-blue-200/80 flex items-center gap-3.5 backdrop-blur-md max-w-sm">
              <Loader2 className="w-5 h-5 text-[#007AFF] animate-spin shrink-0" />
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">Đang tìm kiếm & đối soát dữ liệu...</p>
                <p className="text-[11px] text-slate-500">Phân tích ngữ nghĩa, tiện ích xung quanh và giá</p>
              </div>
            </div>
          </div>
        )}

        {/* Listings Grid - Apple Inset Grouped Cards */}
        {isScopeLoading ? (
          <div className="text-center py-20 text-slate-400 text-xs font-medium">Đang tải danh sách bất động sản...</div>
        ) : displayedListings.length === 0 ? (
        <div className="text-center py-16 sm:py-20 px-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs max-w-lg mx-auto space-y-3">
          {feedScope === 'SAVED' ? (
            <>
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#007AFF] flex items-center justify-center mx-auto mb-1 shadow-inner">
                <Bookmark className="w-7 h-7" />
              </div>
              <p className="text-slate-900 font-extrabold text-base">Bạn chưa lưu bất động sản nào</p>
              <p className="text-slate-500 text-xs leading-relaxed max-w-sm mx-auto">
                Bấm vào biểu tượng bookmark trên góc ảnh của bất kỳ căn hộ nào để gom vào danh sách theo dõi.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleFeedScopeChange('EXPLORE')}
                  className="px-5 py-2.5 bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] text-white rounded-full text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                >
                  Khám phá toàn sàn BĐS
                </button>
              </div>
            </>
          ) : feedScope === 'FOR_YOU' ? (
            <>
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#007AFF] flex items-center justify-center mx-auto mb-1 shadow-inner">
                <Sparkles className="w-7 h-7" />
              </div>
              <p className="text-slate-900 font-extrabold text-base">
                Chưa có {categoryFilter !== 'ALL' ? formatPropertyType(categoryFilter) : 'bất động sản'} nào trong danh sách gợi ý
              </p>
              <p className="text-slate-500 text-xs leading-relaxed max-w-sm mx-auto">
                Thuật toán AI chưa tìm thấy căn {categoryFilter !== 'ALL' ? formatPropertyType(categoryFilter).toLowerCase() : ''} phù hợp với gu tương tác gần đây của bạn.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFeedScope('EXPLORE');
                    loadDefaultListings(1, categoryFilter);
                  }}
                  className="px-5 py-2.5 bg-[#007AFF] hover:bg-[#0071E3] active:bg-[#0055D4] text-white rounded-full text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                >
                  Khám phá {categoryFilter !== 'ALL' ? formatPropertyType(categoryFilter) : 'toàn sàn'} ngay
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-slate-500 font-medium text-sm">Không tìm thấy bất động sản nào phù hợp với bộ lọc.</p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 px-5 py-2.5 bg-primary hover:bg-primary-hover active:bg-primary-active text-white rounded-full text-xs font-semibold transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedListings.map((item) => {
            const rawThumb = item.thumbnail_url || (item.images && item.images[0]?.url);
            let thumb = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800';
            if (rawThumb && !rawThumb.startsWith('blob:')) {
              thumb = rawThumb.startsWith('/uploads/') ? `${CORE_API_URL}${rawThumb}` : rawThumb;
            }
            const priceBillion = (Number(item.price) / 1_000_000_000).toFixed(2);
            const isRanked = item.ranking_score !== undefined;

            return (
              <div
                key={item.id}
                onClick={() => router.push(`/listings/${item.id}`)}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 hover:border-blue-300 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group cursor-pointer"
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

                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {isRanked && (
                      <div className="bg-amber-500/90 backdrop-blur-md text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1">
                        <ArrowUpDown className="w-3 h-3" />
                        <span>{Math.min(100, Math.max(0, Math.round(item.ranking_score * 100)))}% phù hợp</span>
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label={isSaved(item.id) ? 'Bỏ lưu tin' : 'Lưu tin'}
                      title={isSaved(item.id) ? 'Bỏ lưu' : 'Lưu tin'}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleSave(item.id);
                      }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all active:scale-90 shadow-sm ${
                        isSaved(item.id)
                          ? 'bg-white/95 text-rose-500 border border-white/40'
                          : 'bg-black/35 hover:bg-black/60 text-white border border-white/20'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved(item.id) ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-xl font-black text-[#007AFF] tracking-tight">
                        {priceBillion} Tỷ VNĐ
                      </div>
                      <div className="flex items-center gap-1 text-slate-700 font-extrabold text-xs sm:text-sm bg-slate-100/90 px-2.5 py-1 rounded-xl border border-slate-200/60 shadow-2xs shrink-0">
                        <Maximize2 className="w-3.5 h-3.5 text-[#007AFF]" />
                        <span>{item.area} m²</span>
                      </div>
                    </div>
                    <Link
                      href={`/listings/${item.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        trackInteraction(item.id, 'CLICK');
                      }}
                      className="font-bold text-slate-800 line-clamp-2 mt-1.5 hover:text-[#007AFF] transition-colors text-base leading-snug"
                    >
                      {item.title}
                    </Link>
                    <p className="text-slate-500 text-xs flex items-center gap-1.5 mt-2 line-clamp-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{item.address}</span>
                    </p>

                    {/* Nearest POIs Badges - Full Width Apple HIG Rows with Map Icons & Bottom Fade */}
                    {item.nearest_pois && item.nearest_pois.length > 0 && (
                      <div className="relative mt-2.5">
                        <div className={`flex flex-col gap-1.5 max-h-[80px] overflow-y-auto overscroll-contain pr-0.5 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${item.nearest_pois.length > 2 ? 'pb-3' : ''}`}>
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
                                <span className="font-bold shrink-0 text-[10px] opacity-85 ml-2">({distText})</span>
                              </div>
                            );
                          })}
                        </div>
                        {/* Bottom White Gradient / Frost Fade Mask - Only shown when POIs actually overflow (> 2 items) */}
                        {item.nearest_pois.length > 2 && (
                          <div className="pointer-events-none absolute bottom-0 -left-1 -right-1 h-5 bg-gradient-to-t from-white via-white/85 to-transparent" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Specs in Apple Inset Container */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-50/80 rounded-2xl border border-slate-100 text-slate-600 text-xs text-center">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setSelectedListingForAmenities(item);
                        trackInteraction(item.id, 'VIEW');
                      }}
                      className="flex flex-col items-center justify-center p-1 -m-0.5 rounded-xl hover:bg-blue-50/90 hover:border-blue-200/80 border border-transparent transition-all cursor-pointer group/amenity active:scale-95 text-center shadow-2xs hover:shadow-xs"
                      title="Bấm để xem bản đồ & tiện ích lân cận (3km)"
                    >
                      <span className="text-slate-400 group-hover/amenity:text-[#007AFF] text-[10px] font-medium flex items-center gap-0.5 transition-colors">
                        Tiện ích (3km)
                        <span className="w-1.5 h-1.5 rounded-full bg-[#007AFF] inline-block group-hover/amenity:scale-125 transition-transform" />
                      </span>
                      <span className="font-bold text-slate-800 group-hover/amenity:text-[#007AFF] flex items-center gap-1 mt-0.5 transition-colors">
                        <Compass className="w-3 h-3 text-[#007AFF] group-hover/amenity:rotate-45 transition-transform shrink-0" />
                        <span className="underline decoration-dotted decoration-[#007AFF]/40 underline-offset-2">
                          {item.nearbyPoiCount ?? 0}
                        </span>
                      </span>
                    </button>
                    <div className="flex flex-col items-center border-x border-slate-200/60">
                      <span className="text-slate-400 text-[10px] font-medium">Phòng ngủ</span>
                      <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                        <BedDouble className="w-3 h-3 text-[#007AFF]" /> {item.bedrooms} PN
                      </span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="text-slate-400 text-[10px] font-medium">Toilet</span>
                      <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                        <Bath className="w-3 h-3 text-[#007AFF]" /> {item.bathrooms} WC
                      </span>
                    </div>
                  </div>

                  {/* Action Links - iOS Tinted & Gray Style */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      href={item.latitude && item.longitude 
                        ? `/map?lat=${item.latitude}&lon=${item.longitude}&focus=${item.id}` 
                        : '/map'}
                      onClick={(e) => e.stopPropagation()}
                      className="py-2 rounded-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs"
                    >
                      <MapPin className="w-3.5 h-3.5 text-primary" />
                      <span>Xem bản đồ</span>
                    </Link>
                    <Link
                      href={`/listings/${item.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 active:scale-95"
                    >
                      <span>Chi tiết</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Pagination - only shown in EXPLORE or multi-page SAVED */}
      {!isScopeLoading && feedScope !== 'FOR_YOU' && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 pb-12 border-t border-slate-200/80 mt-10">
          <div className="text-xs text-slate-500 font-medium text-center sm:text-left">
            Hiển thị <span className="font-bold text-slate-800">{(currentPage - 1) * pageSize + 1}</span> -{' '}
            <span className="font-bold text-slate-800">{Math.min(currentPage * pageSize, totalItems)}</span> trên{' '}
            <span className="font-bold text-slate-800">{totalItems}</span> bất động sản
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1 || isScopeLoading || isSearching}
              className="px-4 py-2 border border-slate-200 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 shadow-2xs active:scale-95"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Trước</span>
            </button>

            {/* Mobile compact indicator (< 640px) */}
            <div className="sm:hidden px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 rounded-full border border-slate-200/80">
              Trang {currentPage} / {totalPages}
            </div>

            {/* Desktop / Tablet Page Numbers (>= 640px) */}
            <div className="hidden sm:flex items-center gap-1.5">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .map((p) => {
                  const isCur = p === currentPage;
                  return (
                    <button
                      key={`page-${p}`}
                      onClick={() => handlePageChange(p as number)}
                      disabled={isScopeLoading || isSearching}
                      className={`w-9 h-9 rounded-full text-xs font-semibold transition-all ${
                        isCur
                          ? 'bg-primary text-white shadow-xs font-bold'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-100 bg-white'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
            </div>

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages || isScopeLoading || isSearching}
              className="px-4 py-2 border border-slate-200 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 shadow-2xs active:scale-95"
            >
              <span>Sau</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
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
