'use client';

import React, { useState, useEffect, Suspense, useCallback, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MapPin, Navigation, Crosshair, ChevronRight, ChevronLeft, Info, ChevronDown, ChevronUp, Search, X, Loader2, Sparkles, Building, Landmark, School, ShoppingBag, Trees, Bus, Hospital, Home, Compass, Layers, HeartPulse, GraduationCap, Building2 } from 'lucide-react';
import { fetchNearbyRadius, fetchListingsInBounds, fetchPois, hybridSearch, fetchListingDetail } from '../../lib/api';
import PropertyAmenitiesModal from '../../components/PropertyAmenitiesModal';
import BottomSheetModal from '../../components/BottomSheetModal';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

const MapComponent = dynamic(() => import('../../components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 gap-2 min-h-[520px]">
      <div className="w-6 h-6 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
      <span className="text-xs">Đang tải bản đồ tương tác...</span>
    </div>
  ),
});

// Haversine distance calculator in meters
function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

// Initial Citywide Bounding Box (Greater Ho Chi Minh City Area)
const INITIAL_CITY_BOUNDS = { minLat: 10.2, minLon: 106.2, maxLat: 11.3, maxLon: 107.2 };

// Check if a circular radius is fully contained within a loaded bounding box
function isCircleInsideBounds(
  centerLat: number,
  centerLon: number,
  radiusMeters: number,
  bounds: { minLat: number; minLon: number; maxLat: number; maxLon: number }
): boolean {
  const deltaLat = radiusMeters / 111320;
  const deltaLon = radiusMeters / (111320 * Math.cos((centerLat * Math.PI) / 180));

  const circleMinLat = centerLat - deltaLat;
  const circleMaxLat = centerLat + deltaLat;
  const circleMinLon = centerLon - deltaLon;
  const circleMaxLon = centerLon + deltaLon;

  return (
    circleMinLat >= bounds.minLat &&
    circleMaxLat <= bounds.maxLat &&
    circleMinLon >= bounds.minLon &&
    circleMaxLon <= bounds.maxLon
  );
}

function MapContent() {
  const searchParams = useSearchParams();
  const urlLat = searchParams.get('lat') ? Number(searchParams.get('lat')) : null;
  const urlLon = searchParams.get('lon') ? Number(searchParams.get('lon')) : null;
  const urlFocus = searchParams.get('focus');

  // Map & Spatial States
  const [center, setCenter] = useState<[number, number]>(urlLat && urlLon ? [urlLat, urlLon] : [10.7769, 106.7009]); // Default: Saigon Center
  const [radius, setRadius] = useState<number>(3000); // 3000m
  const [viewportListings, setViewportListings] = useState<any[]>([]);
  const [nearbyListings, setNearbyListings] = useState<any[]>([]);
  const [pois, setPois] = useState<any[]>([]);
  const [loadingMap, setLoadingMap] = useState(false);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [isListDrawerOpen, setIsListDrawerOpen] = useState(false);
  const [isMobileMapSheetOpen, setIsMobileMapSheetOpen] = useState(false);
  const [focusedListingId, setFocusedListingId] = useState<string | null>(urlFocus || null);
  const [focusedPoiCoords, setFocusedPoiCoords] = useState<[number, number] | null>(null);
  const [selectedListingForAmenities, setSelectedListingForAmenities] = useState<any | null>(null);
  const legendContainerRef = useRef<HTMLDivElement>(null);

  // Lock body scroll safely with stack-aware hook
  useBodyScrollLock(isListDrawerOpen || isMobileMapSheetOpen || Boolean(selectedListingForAmenities));

  // Click outside to close legend popover automatically
  useEffect(() => {
    if (!showLegend) return;
    function handleClickOutside(event: MouseEvent) {
      if (legendContainerRef.current && !legendContainerRef.current.contains(event.target as Node)) {
        setShowLegend(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showLegend]);

  // Sidebar Tab & Filter States
  const [activeTab, setActiveTab] = useState<'listings' | 'pois'>('listings');
  const [poiCategoryFilter, setPoiCategoryFilter] = useState<string>('ALL');
  const poiSliderRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const hasDraggedRef = useRef(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!poiSliderRef.current) return;
    isDraggingRef.current = true;
    hasDraggedRef.current = false;
    startXRef.current = e.pageX - poiSliderRef.current.offsetLeft;
    scrollLeftRef.current = poiSliderRef.current.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !poiSliderRef.current) return;
    e.preventDefault();
    const x = e.pageX - poiSliderRef.current.offsetLeft;
    const walk = (x - startXRef.current) * 1.4;
    if (Math.abs(walk) > 4) {
      hasDraggedRef.current = true;
    }
    poiSliderRef.current.scrollLeft = scrollLeftRef.current - walk;
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
  };

  const handleScrollSlider = (direction: 'left' | 'right') => {
    if (poiSliderRef.current) {
      poiSliderRef.current.scrollBy({
        left: direction === 'left' ? -140 : 140,
        behavior: 'smooth',
      });
    }
  };

  // Autocomplete Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Load POIs and full citywide listings once on mount
  useEffect(() => {
    loadInitialListings();
    loadPois();
  }, []);

  const loadInitialListings = async () => {
    setLoadingMap(true);
    try {
      // Load citywide listings immediately (up to 1000) for instant, 1-phase smooth clustering
      const res = await fetchListingsInBounds(10.2, 106.2, 11.3, 107.2, 1000);
      if (res && Array.isArray(res.listings)) {
        setViewportListings((prev) => {
          if (urlFocus) {
            const focusedItem = prev.find((p) => p.id === urlFocus);
            if (focusedItem && !res.listings.some((r: any) => r.id === urlFocus)) {
              return [focusedItem, ...res.listings];
            }
          }
          return res.listings;
        });
      }
    } catch (err) {
      console.error('Load initial listings error:', err);
    } finally {
      setLoadingMap(false);
    }
  };

  // Update center & focus if URL params change, and preload focus listing details
  useEffect(() => {
    if (urlLat && urlLon) {
      setCenter([urlLat, urlLon]);
    }
    if (urlFocus) {
      setFocusedListingId(urlFocus);
      fetchListingDetail(urlFocus)
        .then((res) => {
          if (res && res.listing) {
            const l = res.listing;
            if (l.latitude && l.longitude) {
              setCenter([Number(l.latitude), Number(l.longitude)]);
            }
            if (!l.thumbnailUrl && l.images && l.images.length > 0) {
              const thumb = l.images.find((img: any) => img.isThumbnail) || l.images[0];
              l.thumbnailUrl = thumb.url;
            }
            setViewportListings((prev) => {
              if (prev.some((p) => p.id === l.id)) {
                return prev.map((p) => (p.id === l.id ? { ...p, ...l } : p));
              }
              return [l, ...prev];
            });
          }
        })
        .catch((err) => console.error('Fetch focus listing detail error:', err));
    }
  }, [urlLat, urlLon, urlFocus]);

  // Click outside to close Autocomplete dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Autocomplete search trigger is now manual via handleSearchSubmit (no debounce)

  const loadPois = async () => {
    try {
      const res = await fetchPois();
      if (res && res.pois) {
        setPois(res.pois);
      }
    } catch (err) {
      console.error('Load POIs error:', err);
    }
  };

  // 1. Fetch Listings inside Viewport Bounds (Accumulative Cache - Seamless, Zero 2-Phase Jumps)
  const prevBoundsRef = useRef<{ minLat: number; minLon: number; maxLat: number; maxLon: number } | null>(null);
  const loadedBoundsRef = useRef<{ minLat: number; minLon: number; maxLat: number; maxLon: number }>(INITIAL_CITY_BOUNDS);

  const handleBoundsChange = useCallback(async (b: { minLat: number; minLon: number; maxLat: number; maxLon: number; centerLat: number; centerLon: number }) => {
    const prev = prevBoundsRef.current;
    if (
      prev &&
      Math.abs(prev.minLat - b.minLat) < 0.001 &&
      Math.abs(prev.maxLat - b.maxLat) < 0.001 &&
      Math.abs(prev.minLon - b.minLon) < 0.001 &&
      Math.abs(prev.maxLon - b.maxLon) < 0.001
    ) {
      return;
    }
    prevBoundsRef.current = b;

    try {
      const res = await fetchListingsInBounds(b.minLat, b.minLon, b.maxLat, b.maxLon, 1000);
      if (res && Array.isArray(res.listings)) {
        // Expand loaded bounds tracking
        loadedBoundsRef.current = {
          minLat: Math.min(loadedBoundsRef.current.minLat, b.minLat),
          minLon: Math.min(loadedBoundsRef.current.minLon, b.minLon),
          maxLat: Math.max(loadedBoundsRef.current.maxLat, b.maxLat),
          maxLon: Math.max(loadedBoundsRef.current.maxLon, b.maxLon),
        };

        setViewportListings((prev) => {
          let hasNew = false;
          const map = new Map<string, any>();
          prev.forEach((item) => map.set(item.id, item));
          res.listings.forEach((item: any) => {
            if (!map.has(item.id)) {
              hasNew = true;
              map.set(item.id, item);
            }
          });
          // If no new listings detected, keep identical array reference -> ZERO Phase 2 re-render!
          if (!hasNew && prev.length === map.size) return prev;
          return Array.from(map.values());
        });
      }
    } catch (err) {
      console.error('Fetch bounds error:', err);
    }
  }, []);

  // 2. Compute Nearby Listings from Cache if within Loaded Bounds, or Fetch from API if Outside
  const loadNearbyListings = useCallback(async () => {
    const isContained = isCircleInsideBounds(center[0], center[1], radius, loadedBoundsRef.current);

    // If radius circle is completely inside loaded city bounds and listings are available in memory:
    // Filter 100% on client-side (0ms latency, zero API network calls)!
    if (isContained && viewportListings.length > 0) {
      setLoadingNearby(false);
      const localListings = viewportListings
        .filter((l) => l.latitude && l.longitude)
        .map((l) => ({
          ...l,
          distanceMeters: calculateDistanceMeters(center[0], center[1], Number(l.latitude), Number(l.longitude)),
        }))
        .filter((l) => l.distanceMeters <= radius)
        .sort((a, b) => a.distanceMeters - b.distanceMeters);

      setNearbyListings(localListings);
      return;
    }

    // If initial loading of city bounds is still running and we are inside, wait for it
    if (loadingMap && isContained) {
      return;
    }

    // Only if circle extends outside loaded bounds (or cache empty): Call backend PostGIS API
    setLoadingNearby(true);
    try {
      const res = await fetchNearbyRadius(center[0], center[1], radius);
      if (res && Array.isArray(res.listings)) {
        setNearbyListings(res.listings);

        // Merge newly fetched listings into viewportListings cache so they appear on map
        setViewportListings((prev) => {
          let hasNew = false;
          const map = new Map<string, any>();
          prev.forEach((item) => map.set(item.id, item));
          res.listings.forEach((item: any) => {
            if (!map.has(item.id)) {
              hasNew = true;
              map.set(item.id, item);
            }
          });
          if (!hasNew && prev.length === map.size) return prev;
          return Array.from(map.values());
        });

        // Expand loadedBoundsRef to include the newly loaded circle area
        const deltaLat = radius / 111320;
        const deltaLon = radius / (111320 * Math.cos((center[0] * Math.PI) / 180));
        loadedBoundsRef.current = {
          minLat: Math.min(loadedBoundsRef.current.minLat, center[0] - deltaLat),
          minLon: Math.min(loadedBoundsRef.current.minLon, center[1] - deltaLon),
          maxLat: Math.max(loadedBoundsRef.current.maxLat, center[0] + deltaLat),
          maxLon: Math.max(loadedBoundsRef.current.maxLon, center[1] + deltaLon),
        };
      }
    } catch (err) {
      console.error('Fetch nearby radius error:', err);
    } finally {
      setLoadingNearby(false);
    }
  }, [center, radius, viewportListings, loadingMap]);

  useEffect(() => {
    loadNearbyListings();
  }, [loadNearbyListings]);

  // 3. Compute Nearby POIs filtered by radius and category
  const nearbyPois = useMemo(() => {
    if (!Array.isArray(pois)) return [];
    const list = pois
      .filter((p) => p.latitude && p.longitude)
      .map((poi) => {
        const dist = calculateDistanceMeters(center[0], center[1], Number(poi.latitude), Number(poi.longitude));
        return { ...poi, distanceMeters: dist };
      })
      .filter((poi) => poi.distanceMeters <= radius);

    const filtered = poiCategoryFilter === 'ALL'
      ? list
      : list.filter((p) => p.category === poiCategoryFilter);

    return filtered.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [pois, center, radius, poiCategoryFilter]);

  // Clicking on map outside closes active popup / deselects listing without moving the search center pin
  const handleMapClick = (lat: number, lon: number) => {
    // If a popup/listing was focused, clicking outside ONLY closes the popup and clears focus
    if (focusedListingId || focusedPoiCoords) {
      setFocusedListingId(null);
      setFocusedPoiCoords(null);
      return;
    }
    // If no listing was focused, reposition search center
    setCenter([lat, lon]);
  };

  // Handle selecting a property from autocomplete or sidebar
  const handleSelectSuggestion = (item: any) => {
    if (item.latitude && item.longitude) {
      setFocusedListingId(item.id);
      setFocusedPoiCoords(null);
      setSearchQuery(item.title);
      setIsDropdownOpen(false);
      setViewportListings((prev) => {
        if (prev.some((p) => p.id === item.id)) return prev;
        return [...prev, item];
      });
    }
  };

  // Handle selecting a POI from the POIs tab
  const handleSelectPoi = (poi: any) => {
    if (poi.latitude && poi.longitude) {
      setFocusedPoiCoords([Number(poi.latitude), Number(poi.longitude)]);
      setFocusedListingId(null);
    }
  };

  // Handle Search Submit (Triggered manually on Button click or Enter, opens dropdown list)
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = searchQuery.trim();
    if (!query || isSearching) return;

    setIsSearching(true);
    setIsDropdownOpen(false);
    try {
      const res = await hybridSearch(query, center[0], center[1]);
      if (res && Array.isArray(res.results)) {
        setSuggestions(res.results);
        setIsDropdownOpen(true);
      } else {
        setSuggestions([]);
        setIsDropdownOpen(true);
      }
    } catch (err) {
      console.error('Search error:', err);
      setSuggestions([]);
      setIsDropdownOpen(true);
    } finally {
      setIsSearching(false);
    }
  };

  // GPS Current Location
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Trình duyệt của bạn không hỗ trợ định vị GPS.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCenter([position.coords.latitude, position.coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocating(false);
        alert('Không thể lấy vị trí hiện tại. Vui lòng cho phép quyền truy cập vị trí trên trình duyệt.');
      },
      { timeout: 10000 }
    );
  };

  // Combine viewport and nearby listings so map always has markers for focused items
  const combinedListings = useMemo(() => {
    const map = new Map<string, any>();
    viewportListings.forEach((item) => map.set(item.id, item));
    nearbyListings.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  }, [viewportListings, nearbyListings]);

  // Helper for POI icons and colors (Apple HIG Pastel Cards with Lucide Vectors)
  const getPoiBadge = (category: string) => {
    switch (category) {
      case 'HOSPITAL':
        return {
          Icon: HeartPulse,
          label: 'Bệnh viện',
          iconBox: 'bg-red-50 text-red-600 border-red-200/80 shadow-red-100/50',
          iconColor: 'text-red-600',
          bg: 'bg-red-50/80 text-red-700 border-red-200',
        };
      case 'SCHOOL':
        return {
          Icon: GraduationCap,
          label: 'Trường học',
          iconBox: 'bg-amber-50 text-amber-600 border-amber-200/80 shadow-amber-100/50',
          iconColor: 'text-amber-600',
          bg: 'bg-amber-50/80 text-amber-700 border-amber-200',
        };
      case 'MARKET':
        return {
          Icon: ShoppingBag,
          label: 'Chợ / Siêu thị',
          iconBox: 'bg-purple-50 text-purple-600 border-purple-200/80 shadow-purple-100/50',
          iconColor: 'text-purple-600',
          bg: 'bg-purple-50/80 text-purple-700 border-purple-200',
        };
      case 'MALL':
        return {
          Icon: Building2,
          label: 'TTTM',
          iconBox: 'bg-pink-50 text-pink-600 border-pink-200/80 shadow-pink-100/50',
          iconColor: 'text-pink-600',
          bg: 'bg-pink-50/80 text-pink-700 border-pink-200',
        };
      case 'PARK':
        return {
          Icon: Trees,
          label: 'Công viên',
          iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200/80 shadow-emerald-100/50',
          iconColor: 'text-emerald-600',
          bg: 'bg-emerald-50/80 text-emerald-700 border-emerald-200',
        };
      case 'BUS_STATION':
        return {
          Icon: Bus,
          label: 'Bến xe / Metro',
          iconBox: 'bg-indigo-50 text-indigo-600 border-indigo-200/80 shadow-indigo-100/50',
          iconColor: 'text-indigo-600',
          bg: 'bg-indigo-50/80 text-indigo-700 border-indigo-200',
        };
      default:
        return {
          Icon: MapPin,
          label: 'Tiện ích',
          iconBox: 'bg-blue-50 text-[#007AFF] border-blue-200/80 shadow-blue-100/50',
          iconColor: 'text-[#007AFF]',
          bg: 'bg-blue-50/80 text-blue-700 border-blue-200',
        };
    }
  };

  // Reusable List Content (Shared between Desktop Sidebar and Mobile Bottom Drawer Modal)
  const renderListContent = (isMobileDrawer = false) => (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Segmented Switcher Tabs (Apple HIG Segmented Control - Fixed Height, GPU Composited & Color Transitions to prevent flickering) */}
      <div className="flex items-center bg-slate-200/90 p-1 rounded-full mb-3 shrink-0 h-10 shadow-inner select-none [transform:translateZ(0)] will-change-transform">
        <button
          type="button"
          onClick={() => setActiveTab('listings')}
          className={`flex-1 h-8 px-2.5 rounded-full text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'listings'
              ? 'bg-white text-primary shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Home className="w-3.5 h-3.5 shrink-0" />
          <span>Nhà đất</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            activeTab === 'listings' ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-600'
          }`}>
            {nearbyListings.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pois')}
          className={`flex-1 h-8 px-2.5 rounded-full text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === 'pois'
              ? 'bg-white text-primary shadow-xs font-bold'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>Tiện ích sống</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            activeTab === 'pois' ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-600'
          }`}>
            {nearbyPois.length}
          </span>
        </button>
      </div>



      {/* Tab 1: Danh Sách BĐS */}
      {activeTab === 'listings' && (
        <div className="flex-1 overflow-y-auto overscroll-contain space-y-3 pt-3 pr-1">
          {loadingNearby ? (
            <div className="text-center py-10 text-xs text-slate-400 flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#007AFF]" />
              <span>Đang quét danh sách nhà lân cận...</span>
            </div>
          ) : nearbyListings.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400 leading-relaxed px-4">
              Không tìm thấy căn nhà nào trong phạm vi {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`} quanh điểm này. Hãy thử bấm vị trí khác trên bản đồ hoặc nới rộng bán kính.
            </div>
          ) : (
            nearbyListings.map((item) => {
              const isSelected = focusedListingId === item.id;
              const distStr = item.distanceMeters >= 1000
                ? `Cách ${(item.distanceMeters / 1000).toFixed(1)}km`
                : `Cách ${item.distanceMeters}m`;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    setFocusedListingId(item.id);
                    if (isMobileDrawer) {
                      setIsListDrawerOpen(false);
                    }
                  }}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer group ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-xs ring-2 ring-primary/20'
                      : 'border-slate-200/80 bg-white hover:border-primary/40 hover:bg-slate-50/70 shadow-2xs'
                  }`}
                >
                  <div className="flex gap-3">
                    <img
                      src={item.thumbnailUrl || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=300'}
                      alt={item.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200/80"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-primary font-black text-sm">
                          {(Number(item.price) / 1e9).toFixed(2)} Tỷ VNĐ
                        </span>
                        {isSelected && (
                          <span className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                            Đang chọn
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-slate-800 text-xs truncate group-hover:text-primary transition-colors mt-0.5">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center justify-between mt-1">
                        <span>{item.area} m² • {item.bedrooms} PN</span>
                        <span className="text-primary font-bold bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full text-[10px]">
                          {distStr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedListingId(item.id);
                        if (isMobileDrawer) {
                          setIsListDrawerOpen(false);
                        }
                      }}
                      className="text-[11px] text-slate-500 group-hover:text-primary transition-colors flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-primary" />
                      <span>Xem trên bản đồ</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedListingForAmenities(item);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#007AFF] rounded-full text-[11px] font-bold transition-all active:scale-95 shadow-2xs"
                        title="Xem tiện ích & bản đồ lân cận"
                      >
                        <Compass className="w-3 h-3 text-[#007AFF]" />
                        <span>Tiện ích</span>
                      </button>
                      <Link
                        href={`/listings/${item.id}`}
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 hover:bg-primary/20 text-primary rounded-full text-[11px] font-semibold transition-colors"
                      >
                        <span>Chi tiết</span>
                        <ChevronRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Danh Sách Tiện Ích Sống POI */}
      {activeTab === 'pois' && (
        <div className="flex-1 flex flex-col overflow-hidden pt-2">
          {/* Category Slider Bar with Navigation Arrows */}
          <div className="relative flex items-center mb-2 shrink-0 group/slider">
            {/* Left Scroll Arrow */}
            <button
              type="button"
              onClick={() => handleScrollSlider('left')}
              className="w-6 h-6 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-500 hover:text-[#007AFF] hover:bg-slate-50 hover:border-blue-300 transition-all shrink-0 z-10 mr-1 active:scale-90"
              title="Trượt sang trái"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {/* Slider Track (Hidden native scrollbar + Drag to Scroll) */}
            <div
              ref={poiSliderRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              onMouseLeave={handleMouseUpOrLeave}
              className="flex-1 flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing select-none"
            >
              {[
                { id: 'ALL', label: 'Tất cả', Icon: Layers },
                { id: 'HOSPITAL', label: 'Y tế', Icon: HeartPulse, iconColor: 'text-red-500' },
                { id: 'SCHOOL', label: 'Giáo dục', Icon: GraduationCap, iconColor: 'text-amber-500' },
                { id: 'MARKET', label: 'Chợ / Siêu thị', Icon: ShoppingBag, iconColor: 'text-purple-500' },
                { id: 'MALL', label: 'TTTM', Icon: Building2, iconColor: 'text-pink-500' },
                { id: 'PARK', label: 'Công viên', Icon: Trees, iconColor: 'text-emerald-500' },
                { id: 'BUS_STATION', label: 'Giao thông', Icon: Bus, iconColor: 'text-indigo-500' },
              ].map((cat) => {
                const Icon = cat.Icon;
                const isSelected = poiCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={(e) => {
                      if (hasDraggedRef.current) {
                        e.preventDefault();
                        return;
                      }
                      setPoiCategoryFilter(cat.id);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all shrink-0 active:scale-95 cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#007AFF] text-white shadow-xs font-extrabold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : cat.iconColor || 'text-slate-500'}`} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Right Scroll Arrow */}
            <button
              type="button"
              onClick={() => handleScrollSlider('right')}
              className="w-6 h-6 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center text-slate-500 hover:text-[#007AFF] hover:bg-slate-50 hover:border-blue-300 transition-all shrink-0 z-10 ml-1 active:scale-90"
              title="Trượt sang phải"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* POIs List */}
          <div className="flex-1 overflow-y-auto overscroll-contain space-y-2.5 pt-1 pr-1">
            {nearbyPois.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 leading-relaxed px-4">
                Không tìm thấy tiện ích nào trong phạm vi {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`}. Thử chọn danh mục khác hoặc mở rộng bán kính.
              </div>
            ) : (
              nearbyPois.map((poi, idx) => {
                const badge = getPoiBadge(poi.category);
                const isSelected = focusedPoiCoords && focusedPoiCoords[0] === Number(poi.latitude) && focusedPoiCoords[1] === Number(poi.longitude);
                const distStr = poi.distanceMeters >= 1000
                  ? `Cách ${(poi.distanceMeters / 1000).toFixed(1)}km`
                  : `Cách ${poi.distanceMeters}m`;

                return (
                  <div
                    key={poi.id || `poi-${idx}`}
                    onClick={() => {
                      handleSelectPoi(poi);
                      if (isMobileDrawer) {
                        setIsListDrawerOpen(false);
                      }
                    }}
                    className={`p-2.5 rounded-2xl border transition-all cursor-pointer group flex items-start gap-2.5 ${
                      isSelected
                        ? 'border-[#007AFF] bg-blue-50/70 shadow-sm ring-2 ring-[#007AFF]/20'
                        : 'border-slate-200/80 bg-white hover:border-blue-200 hover:bg-slate-50/70 shadow-2xs'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs border ${badge.iconBox} transition-transform group-hover:scale-105`}>
                      <badge.Icon className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <div className="font-bold text-slate-800 text-xs truncate group-hover:text-[#007AFF] transition-colors">
                          {poi.name}
                        </div>
                        <span className="text-[10px] font-bold text-[#007AFF] bg-blue-50 border border-blue-100/60 px-2 py-0.5 rounded-full shrink-0">
                          {distStr}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold flex items-center gap-1 ${badge.bg}`}>
                          <badge.Icon className="w-3 h-3" />
                          <span>{badge.label}</span>
                        </span>
                        {poi.address && (
                          <span className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{poi.address}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <Crosshair className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#007AFF] shrink-0 self-center transition-colors" />
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header & Controls with Apple Dark Surface Style */}
      <div className="relative z-30 rounded-3xl bg-gradient-to-br from-slate-900 via-[#0d1b2a] to-slate-900 text-white p-6 md:p-8 shadow-xl border border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="shrink-0 max-w-lg">
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Bản Đồ Bất Động Sản Toàn Thành Phố TP.HCM
          </h1>
          <p className="text-slate-300 text-xs mt-1.5 leading-relaxed">
            Xem toàn cảnh quy hoạch, cụm giá & tiện ích sống. Bấm bản đồ để quét bán kính danh sách BĐS lân cận.
          </p>
        </div>

        {/* Action Controls: Expanded to fully utilize the right space */}
        <div className="flex-1 max-w-2xl flex flex-col gap-2.5 xl:items-end">
          {/* Autocomplete Search Box Styled like Homepage */}
          <div ref={searchContainerRef} className="relative w-full">
            <form onSubmit={handleSearchSubmit} className="w-full">
              <div className="flex flex-col sm:flex-row gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl sm:rounded-full border border-white/20 shadow-2xl w-full">
                <div className="flex-1 flex items-center gap-2.5 px-3.5 bg-white rounded-xl sm:rounded-full min-h-[44px]">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    disabled={isSearching}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (isDropdownOpen) setIsDropdownOpen(false);
                    }}
                    onFocus={() => {
                      if (suggestions.length > 0 && !isSearching) setIsDropdownOpen(true);
                    }}
                    placeholder="Tìm dự án, căn hộ 2PN dưới 5 tỷ gần bệnh viện hoặc trường học..."
                    className="w-full py-2 text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent disabled:text-slate-400 disabled:cursor-not-allowed"
                  />
                  {searchQuery && !isSearching && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSuggestions([]);
                        setIsDropdownOpen(false);
                      }}
                      className="text-slate-400 hover:text-slate-600 p-0.5"
                      title="Xóa tìm kiếm"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Action Button: Tìm kiếm AI */}
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="px-6 py-2.5 bg-primary hover:bg-primary-hover active:bg-primary-active text-white font-semibold rounded-full text-xs sm:text-sm transition-all shadow-xs flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                  {isSearching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang tìm...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-white" />
                      <span>Tìm kiếm AI</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Suggestions Dropdown List */}
            {isDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-2 w-full bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden divide-y divide-slate-100 max-h-96 overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-150">
                <div className="px-3.5 py-2.5 bg-slate-50 text-[11px] font-bold text-slate-500 flex items-center justify-between">
                  <span>Kết quả AI nhận diện ({suggestions.length})</span>
                </div>

                {suggestions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    Không tìm thấy BĐS nào khớp với &quot;{searchQuery}&quot;.
                  </div>
                ) : (
                  suggestions.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleSelectSuggestion(item)}
                      className="p-3 hover:bg-primary/5 transition-colors cursor-pointer flex gap-3 items-center group text-slate-900"
                    >
                      <img
                        src={item.thumbnail_url || item.thumbnailUrl || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=200'}
                        alt={item.title}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-800 text-xs truncate group-hover:text-primary transition-colors">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-primary font-extrabold text-xs">
                            {(Number(item.price) / 1e9).toFixed(2)} Tỷ
                          </span>
                          {item.area && (
                            <span className="text-[11px] text-slate-400">• {item.area} m²</span>
                          )}
                          {item.bedrooms && (
                            <span className="text-[11px] text-slate-400">• {item.bedrooms} PN</span>
                          )}
                        </div>
                        {item.address && (
                          <div className="text-[10px] text-slate-400 truncate mt-0.5 flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item.address}</span>
                          </div>
                        )}
                      </div>
                      <Crosshair className="w-4 h-4 text-slate-300 group-hover:text-primary shrink-0 transition-colors" />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Bottom Row: Radius Selector & GPS Current Location Button */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full">
            {/* iOS Segmented Radius Selector */}
            <div className="flex items-center gap-1 bg-black/25 backdrop-blur-md p-1 rounded-full border border-white/20 shrink-0 max-w-full overflow-x-auto scrollbar-none">
              <span className="text-[11px] font-semibold text-blue-200 ml-2.5 mr-1 shrink-0">Bán kính quét:</span>
              {[1000, 2000, 3000, 5000, 10000].map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={radius === r}
                  onClick={() => setRadius(r)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all shrink-0 ${
                    radius === r
                      ? 'bg-white text-primary shadow-xs font-bold scale-[1.02]'
                      : 'text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {r >= 1000 ? `${r / 1000}km` : `${r}m`}
                </button>
              ))}
            </div>

            {/* GPS Current Location Button (Apple Tinted Button) */}
            <button
              onClick={handleGetCurrentLocation}
              disabled={locating}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/20 backdrop-blur-md rounded-full text-xs font-semibold transition-all shadow-xs active:scale-95 shrink-0"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 text-blue-300 animate-spin" />
              ) : (
                <Navigation className="w-3.5 h-3.5 text-blue-300" />
              )}
              <span>{locating ? 'Đang định vị...' : 'Vị trí hiện tại'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Map Area + Listing/POI Sidebar (Adaptive Apple HIG Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:h-[680px]">
        {/* Right 1 Col: Nearby List (Desktop Sidebar) - Rendered first in DOM for locator stability */}
        <div className="order-2 lg:order-2 bg-white rounded-2xl border border-slate-200/80 p-4 hidden lg:flex flex-col lg:h-full overflow-hidden shadow-sm">
          {renderListContent()}
        </div>

        {/* Left 2 Cols: Interactive Map */}
        <div className="order-1 lg:order-1 lg:col-span-2 rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm relative h-[560px] sm:h-[620px] lg:h-full block">
          <div className="w-full h-full pointer-events-none lg:pointer-events-auto">
            <MapComponent
              center={center}
              radius={radius}
              listings={combinedListings}
              pois={pois}
              onMapClick={handleMapClick}
              onBoundsChange={handleBoundsChange}
              focusedListingId={focusedListingId}
              focusedPoiCoords={focusedPoiCoords}
              onClearFocus={() => {
                setFocusedListingId(null);
                setFocusedPoiCoords(null);
              }}
              invalidateTrigger={isListDrawerOpen || isMobileMapSheetOpen}
            />
          </div>

          {/* Mobile Tap-To-Interact Overlay (Apple HIG):
              Allows effortless page scrolling on touch devices without map scroll trap.
              Tapping opens the interactive partial-height Map Sheet. */}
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

          {/* Map Loading indicator badge: Centered at top */}
          <div
            className={`absolute top-3.5 left-1/2 -translate-x-1/2 z-20 transition-all duration-300 ease-out flex items-center gap-2 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-blue-100 shadow-lg text-xs font-semibold text-slate-700 whitespace-nowrap ${
              loadingMap
                ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                : 'opacity-0 -translate-y-2 scale-95 pointer-events-none'
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#007AFF] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#007AFF]"></span>
            </span>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007AFF]" />
            <span className="tracking-tight text-slate-800">Đang quét BĐS khu vực...</span>
          </div>

          {/* Map Legend (Chú thích): Top-Right corner with downward expanding popover */}
          <div ref={legendContainerRef} className="absolute top-3.5 right-3.5 z-20">
            <button
              type="button"
              onClick={() => setShowLegend((prev) => !prev)}
              aria-label="Chú thích bản đồ"
              className={`flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border text-xs font-bold transition-all active:scale-95 shadow-md ${
                showLegend
                  ? 'border-[#007AFF] text-[#007AFF] ring-2 ring-[#007AFF]/20'
                  : 'border-slate-200 text-slate-700 hover:text-[#007AFF]'
              }`}
            >
              <Info className="w-4 h-4 text-[#007AFF] shrink-0" />
              <span className="text-xs font-bold">Chú thích</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${showLegend ? 'rotate-180' : ''}`} />
            </button>

            {showLegend && (
              <div className="absolute top-full mt-2.5 right-0 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xl text-xs space-y-4 min-w-[320px] sm:min-w-[340px] z-30 animate-in fade-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 font-bold text-slate-800">
                  <span className="flex items-center gap-2 text-sm text-[#007AFF] font-black">
                    <Info className="w-4 h-4 text-[#007AFF]" />
                    <span>Chú thích bản đồ</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowLegend(false)}
                    className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                    title="Đóng chú thích"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Nhóm Ký hiệu chính */}
                <div className="space-y-3 pb-3.5 border-b border-slate-100">
                  <div className="flex items-center justify-between text-slate-700">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 bg-[#007AFF] text-white rounded-full flex items-center justify-center shadow-xs border-2 border-white shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-white" />
                      </span>
                      <span className="font-bold text-[13px] text-slate-800">Tâm quét bán kính</span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">Vị trí khảo sát</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 bg-[#0A2540] text-white text-[11px] font-black rounded-full flex items-center justify-center shadow-xs border-2 border-white shrink-0">12</span>
                      <span className="font-bold text-[13px] text-slate-800">Căn nhà rao bán</span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">Số lượng căn</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-700">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 bg-gradient-to-br from-[#5856D6] to-[#4338CA] text-white text-[11px] font-black rounded-lg flex items-center justify-center shadow-xs border-2 border-white shrink-0">8</span>
                      <span className="font-bold text-[13px] text-slate-800">Tiện ích sống</span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">Số lượng tiện ích</span>
                  </div>
                </div>

                {/* Danh mục tiện ích */}
                <div>
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Tiện ích khu vực</div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <HeartPulse className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Bệnh viện</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <GraduationCap className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Trường học</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <ShoppingBag className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Chợ / TTTM</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <Building2 className="w-4 h-4 text-pink-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Siêu thị & Mall</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <Trees className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Công viên</span>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 px-2.5 py-2 rounded-xl transition-colors">
                      <Bus className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="font-semibold text-slate-800 text-xs">Bến xe / Metro</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Guide: Bottom-Left */}
          <div className="hidden lg:flex items-center gap-2 absolute bottom-4 left-4 z-20 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 text-xs shadow-md">
            <span className="w-2.5 h-2.5 bg-[#ef4444] rounded-full inline-block border border-white shadow-2xs shrink-0 animate-pulse" />
            <span className="text-[11px] text-slate-600">
              Bấm bản đồ để đổi <span className="font-bold text-slate-800">vị trí khảo sát</span>
            </span>
          </div>

          {/* Mobile Floating Action Pill: Bottom-Left to open List Drawer */}
          <div className="lg:hidden absolute bottom-4 left-4 z-20">
            <button
              type="button"
              onClick={() => {
                setIsListDrawerOpen(true);
              }}
              className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-900 active:scale-95 text-white backdrop-blur-xl px-4 py-2.5 rounded-full shadow-2xl border border-white/20 transition-all text-xs font-bold group"
            >
              <Building2 className="w-4 h-4 text-[#007AFF] group-hover:scale-110 transition-transform" />
              <span>Xem danh sách ({nearbyListings.length})</span>
              <span className="text-[10px] text-[#007AFF] bg-blue-500/20 px-2 py-0.5 rounded-full font-bold">
                {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    {/* Mobile Fullscreen Map Modal (Universal BottomSheetModal with initialSnap="full") */}
    <BottomSheetModal
      isOpen={isMobileMapSheetOpen}
      onClose={() => setIsMobileMapSheetOpen(false)}
      initialSnap="full"
      allowSnapToggle={true}
      desktopMode="sheet"
      zIndex={100}
      title={
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black text-slate-900 truncate">Bản đồ khảo sát BĐS</span>
          <span className="text-[10px] font-extrabold text-[#007AFF] bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full shrink-0">
            {nearbyListings.length} căn
          </span>
        </div>
      }
      headerSubContent={
        <div className="pt-1 flex items-center justify-between gap-2 select-none">
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-full border border-slate-200 shadow-2xs overflow-x-auto scrollbar-none">
            <span className="text-[10px] font-bold text-slate-400 pl-2 pr-0.5 shrink-0">Bán kính:</span>
            {[1000, 2000, 3000, 5000, 10000].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all shrink-0 ${
                  radius === r
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r >= 1000 ? `${r / 1000}km` : `${r}m`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={locating}
            className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-[10px] font-bold shadow-2xs shrink-0 active:scale-95"
          >
            {locating ? <Loader2 className="w-3 h-3 text-[#007AFF] animate-spin" /> : <Navigation className="w-3 h-3 text-[#007AFF]" />}
            <span>GPS</span>
          </button>
        </div>
      }
    >
      <div className="flex-1 relative w-full h-full overflow-hidden">
        <MapComponent
          center={center}
          radius={radius}
          listings={combinedListings}
          pois={pois}
          onMapClick={handleMapClick}
          onBoundsChange={handleBoundsChange}
          focusedListingId={focusedListingId}
          focusedPoiCoords={focusedPoiCoords}
          onClearFocus={() => {
            setFocusedListingId(null);
            setFocusedPoiCoords(null);
          }}
          invalidateTrigger={isListDrawerOpen || isMobileMapSheetOpen}
        />

        {/* Bottom floating button: Open List Drawer with Safe-Area Bottom */}
        <div className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[400] whitespace-nowrap">
          <button
            type="button"
            onClick={() => setIsListDrawerOpen(true)}
            className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-900 active:scale-95 text-white backdrop-blur-xl px-4 py-2 rounded-full shadow-2xl border border-white/20 transition-all text-xs font-bold"
          >
            <Building2 className="w-4 h-4 text-[#007AFF]" />
            <span>Xem danh sách BĐS ({nearbyListings.length})</span>
            <span className="text-[10px] text-blue-200 bg-blue-500/25 px-2 py-0.5 rounded-full font-extrabold border border-blue-400/30">
              {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`}
            </span>
          </button>
        </div>
      </div>
    </BottomSheetModal>

    {/* Mobile Bottom Drawer Modal (Universal BottomSheetModal with initialSnap="partial") */}
    <BottomSheetModal
      isOpen={isListDrawerOpen}
      onClose={() => setIsListDrawerOpen(false)}
      initialSnap="partial"
      allowSnapToggle={true}
      desktopMode="sheet"
      zIndex={120}
      title={
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-black text-slate-800">
            {activeTab === 'listings' ? `BĐS lân cận (${nearbyListings.length})` : `Tiện ích (${nearbyPois.length})`}
          </span>
          <span className="text-[10px] text-[#007AFF] bg-blue-50 px-2.5 py-0.5 rounded-full font-bold border border-blue-100">
            {radius >= 1000 ? `${radius / 1000}km` : `${radius}m`}
          </span>
        </div>
      }
    >
      <div className="px-3 pb-3 flex-1 flex flex-col min-h-0 overflow-hidden overscroll-contain [transform:translateZ(0)]">
        {renderListContent(true)}
      </div>
    </BottomSheetModal>

    {/* Quick Amenity & Map Modal - Overlaps smoothly on top of Map & Drawer at z-[200] */}
    <PropertyAmenitiesModal
      listing={selectedListingForAmenities}
      isOpen={Boolean(selectedListingForAmenities)}
      onClose={() => setSelectedListingForAmenities(null)}
      defaultRadius={3000}
    />
  </>
);
}

export default function MapPage() {
  return (
    <Suspense fallback={
      <div className="w-full min-h-[500px] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#007AFF] border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <MapContent />
    </Suspense>
  );
}
