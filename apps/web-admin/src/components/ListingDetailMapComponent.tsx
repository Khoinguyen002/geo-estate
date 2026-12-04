'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  getPoiConfig,
  createApplePoiMarkerHtml,
  svgMapPin,
} from '@/lib/map-icons';
import {
  MapPin, ExternalLink, RefreshCw, Compass, Building2,
  School, ShoppingBag, Trees, Bus, Cross, Navigation
} from 'lucide-react';

interface Poi {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distanceMeters: number;
}

interface ListingDetailMapComponentProps {
  latitude: number;
  longitude: number;
  title: string;
  price: number;
  area: number;
  address: string;
  listingId?: string;
  token?: string | null;
}
import { API_URL } from '../config';

export default function ListingDetailMapComponent({
  latitude,
  longitude,
  title,
  price,
  area,
  address,
  listingId,
  token,
}: ListingDetailMapComponentProps) {
  const mapRef = useRef<L.Map | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);

  const [radius, setRadius] = useState<number>(2000);
  const prevRadiusRef = useRef<number>(radius);
  const [pois, setPois] = useState<Poi[]>([]);
  const [loadingPois, setLoadingPois] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const lat = Number(latitude) || 10.7769;
  const lon = Number(longitude) || 106.7009;

  // Fetch nearby POIs
  useEffect(() => {
    if (!listingId) return;

    let isMounted = true;
    const fetchPois = async () => {
      setLoadingPois(true);
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_URL}/api/listings/${listingId}?radius=${radius}`, { headers });
        const data = await res.json();
        if (isMounted && data && Array.isArray(data.nearbyPois)) {
          setPois(data.nearbyPois);
        }
      } catch (err) {
        console.error('Error fetching POIs in map view:', err);
      } finally {
        if (isMounted) setLoadingPois(false);
      }
    };

    fetchPois();
    return () => {
      isMounted = false;
    };
  }, [listingId, radius, token]);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    const map = L.map(mapContainerRef.current, {
      center: [lat, lon],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const markersGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = markersGroup;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update center, circle and markers whenever lat/lon, radius, or pois change
  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;

    const map = mapRef.current;
    const markersGroup = markersLayerRef.current;
    markersGroup.clearLayers();

    // Update or create Radius Circle
    if (circleRef.current) {
      circleRef.current.remove();
    }
    const circle = L.circle([lat, lon], {
      radius: radius,
      color: '#007AFF',
      fillColor: '#007AFF',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '4, 6',
    }).addTo(markersGroup);
    circleRef.current = circle;

    if (prevRadiusRef.current !== radius) {
      prevRadiusRef.current = radius;
      const pad = (typeof window !== 'undefined' && window.innerWidth < 640) ? 20 : 35;
      const bounds = L.latLng(lat, lon).toBounds(radius * 2);
      map.flyToBounds(bounds, { padding: [pad, pad], maxZoom: 16, duration: 0.6 });
    } else {
      map.setView([lat, lon], map.getZoom() || 15);
    }

    // Listing Marker (Accurate anchor, no drift)
    const priceStr = price ? `${(Number(price) / 1e9).toFixed(2)} Tỷ` : '';
    const listingIcon = L.divIcon({
      className: 'custom-listing-pin',
      html: `
        <div class="pin-inner" style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:150px;height:42px;user-select:none;">
          <div style="background:#007AFF;color:white;padding:4px 10px;border-radius:18px;font-size:11px;font-weight:800;box-shadow:0 3px 12px rgba(0,122,255,0.4);border:2px solid white;white-space:nowrap;display:flex;align-items:center;gap:5px;line-height:1.2;">
            ${svgMapPin(12, '#ffffff')}
            <span>${priceStr || 'Vị trí BĐS'}</span>
          </div>
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #007AFF;margin-top:-1px;"></div>
          <div style="width:4px;height:4px;background:#007AFF;border-radius:50%;margin-top:-2px;box-shadow:0 1px 2px rgba(0,0,0,0.5);"></div>
        </div>
      `,
      iconSize: [150, 42],
      iconAnchor: [75, 42],
      popupAnchor: [0, -44],
    });

    const popupContent = `
      <div style="font-family:system-ui,sans-serif;width:220px;padding:4px;">
        <div style="font-weight:bold;font-size:12px;color:#0f172a;margin-bottom:3px;line-height:1.3;">${title}</div>
        <div style="color:#007AFF;font-weight:800;font-size:13px;margin-bottom:2px;">${priceStr} VNĐ</div>
        <div style="font-size:11px;color:#64748b;margin-bottom:4px;">${area} m² • ${address}</div>
        <div style="font-size:10px;color:#007AFF;font-weight:700;">Tọa độ: ${lat.toFixed(6)}, ${lon.toFixed(6)}</div>
      </div>
    `;

    L.marker([lat, lon], { icon: listingIcon, zIndexOffset: 1000 })
      .bindPopup(popupContent)
      .addTo(markersGroup);

    // Filter POIs
    const filteredPois = selectedCategory === 'ALL'
      ? pois
      : pois.filter((p) => p.category === selectedCategory);

    // Render POI markers
    filteredPois.forEach((poi) => {
      if (!poi.latitude || !poi.longitude) return;

      const conf = getPoiConfig(poi.category);

      const poiIcon = L.divIcon({
        className: 'custom-poi-pin',
        html: createApplePoiMarkerHtml(poi.category, 26),
        iconSize: [26, 31],
        iconAnchor: [13, 31],
        popupAnchor: [0, -32],
      });

      const distStr = poi.distanceMeters < 1000 ? `${poi.distanceMeters}m` : `${(poi.distanceMeters / 1000).toFixed(1)}km`;

      L.marker([Number(poi.latitude), Number(poi.longitude)], { icon: poiIcon })
        .bindPopup(`
          <div style="font-family:system-ui,sans-serif;font-size:12px;padding:4px 2px;">
            <div style="font-weight:bold;color:#1e293b;margin-bottom:3px;">${poi.name}</div>
            <div style="color:${conf.color};font-weight:700;font-size:11px;display:inline-flex;align-items:center;gap:4px;">
              <span style="display:inline-flex;align-items:center;">${conf.iconSvg(11, conf.color)}</span>
              <span>${conf.name} • Cách ${distStr}</span>
            </div>
          </div>
        `)
        .addTo(markersGroup);
    });
  }, [lat, lon, title, price, area, address, radius, pois, selectedCategory]);

  const poiCategories = [
    { key: 'ALL', label: 'Tất cả tiện ích', count: pois.length },
    { key: 'SCHOOL', label: 'Trường học', count: pois.filter((p) => p.category === 'SCHOOL').length },
    { key: 'HOSPITAL', label: 'Y tế / Bệnh viện', count: pois.filter((p) => p.category === 'HOSPITAL').length },
    { key: 'MARKET', label: 'Chợ / Siêu thị', count: pois.filter((p) => p.category === 'MARKET' || p.category === 'MALL').length },
    { key: 'PARK', label: 'Công viên', count: pois.filter((p) => p.category === 'PARK').length },
    { key: 'BUS_STATION', label: 'Bến xe', count: pois.filter((p) => p.category === 'BUS_STATION').length },
  ];

  return (
    <div className="space-y-3 bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-2xs">
      {/* Header with Coordinates & External Links */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#007AFF] flex items-center justify-center font-bold shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
              Vị trí không gian & Tiện ích lân cận
            </h4>
            <p className="text-[11px] text-slate-500 font-mono">
              Vĩ độ: <span className="font-bold text-slate-700">{lat.toFixed(6)}</span> • Kinh độ: <span className="font-bold text-slate-700">{lon.toFixed(6)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          {/* Radius selector */}
          <div className="flex items-center bg-slate-100 rounded-full p-0.5 text-[11px] font-bold text-slate-600">
            {[1000, 2000, 3000, 5000].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  radius === r
                    ? 'bg-white text-[#007AFF] shadow-2xs font-extrabold'
                    : 'hover:text-slate-900'
                }`}
              >
                {r < 1000 ? `${r}m` : `${r / 1000}km`}
              </button>
            ))}
          </div>

          {/* Google Maps link */}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-[#007AFF] bg-slate-50 hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-full transition-colors shrink-0"
            title="Mở trên Google Maps"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Map Container */}
      <div className="h-[260px] sm:h-[320px] w-full rounded-2xl overflow-hidden border border-slate-200 relative shadow-inner">
        <div ref={mapContainerRef} className="w-full h-full" />

        {loadingPois && (
          <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-xs border border-slate-200 text-slate-700 text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5 z-[1000]">
            <RefreshCw className="w-3 h-3 animate-spin text-[#007AFF]" />
            <span>Đang quét POI...</span>
          </div>
        )}
      </div>

      {/* POI Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {poiCategories.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setSelectedCategory(cat.key)}
            className={`text-[10px] font-bold px-3 py-1 rounded-full border transition-all cursor-pointer ${
              selectedCategory === cat.key
                ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-2xs'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {cat.label} ({cat.count})
          </button>
        ))}
      </div>
    </div>
  );
}
