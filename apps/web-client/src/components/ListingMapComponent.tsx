'use client';

import React, { useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import {
  getPoiConfig,
  createApplePoiMarkerHtml,
  svgMapPin,
  svgArea,
} from '@/lib/map-icons';

interface ListingMapProps {
  center: [number, number];
  listing: any;
  pois: any[];
  radius?: number;
  selectedPoiId?: string | null;
  onSelectPoi?: (poiId: string) => void;
  invalidateTrigger?: any;
}

export default function ListingMapComponent({
  center,
  listing,
  pois,
  radius = 3000,
  selectedPoiId,
  onSelectPoi,
  invalidateTrigger,
}: ListingMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const poiMarkersRef = useRef<Record<string, L.Marker>>({});
  const userPannedRef = useRef<boolean>(false);
  const autoCenterTimersRef = useRef<NodeJS.Timeout[]>([]);
  const lastCenterKeyRef = useRef<string>('');
  const lastRadiusRef = useRef<number>(radius);

  const clearAutoCenterTimers = useCallback(() => {
    autoCenterTimersRef.current.forEach((t) => clearTimeout(t));
    autoCenterTimersRef.current = [];
  }, []);

  // Re-center map to the listing and fit the radius circle
  const centerOnListing = useCallback((animate = false) => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const [lat, lon] = center;
    if (!lat || !lon) return;

    map.invalidateSize({ pan: false });

    if (circleRef.current) {
      const circleBounds = circleRef.current.getBounds();
      const pad = typeof window !== 'undefined' && window.innerWidth < 640 ? 20 : 36;
      map.fitBounds(circleBounds, {
        padding: [pad, pad],
        maxZoom: 16,
        animate,
      });
    } else {
      const initialZoom = radius <= 1000 ? 15 : radius <= 2000 ? 14.5 : radius <= 3000 ? 14 : 13;
      if (animate) {
        map.flyTo([lat, lon], initialZoom, { duration: 0.5 });
      } else {
        map.setView([lat, lon], initialZoom, { animate: false });
      }
    }
  }, [center, radius]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    const [lat, lon] = center;
    const initialZoom = radius <= 1000 ? 15 : radius <= 3000 ? 14 : 13;
    const map = L.map(mapContainerRef.current, {
      scrollWheelZoom: true,
      zoomControl: true,
      doubleClickZoom: true,
      touchZoom: true,
      boxZoom: true,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      trackResize: true,
    }).setView([lat, lon], initialZoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      keepBuffer: 12,
      updateWhenIdle: false,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;

    // Detect user pan/zoom so automatic fitBounds doesn't wipe out user view
    map.on('dragstart zoomstart', () => {
      userPannedRef.current = true;
      clearAutoCenterTimers();
      map.closePopup();
    });

    mapRef.current = map;

    return () => {
      clearAutoCenterTimers();
      map.remove();
      mapRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto invalidate size on container resize with dual-phase debounce:
  // Phase 1 (50ms): Quick invalidate so new tile requests start immediately during transition.
  // Phase 2 (320ms): Settled invalidate to ensure precise alignment when sheet reaches final snap.
  useEffect(() => {
    if (!mapContainerRef.current) return;
    let fastTimer: NodeJS.Timeout | null = null;
    let settledTimer: NodeJS.Timeout | null = null;

    const observer = new ResizeObserver(() => {
      if (fastTimer) clearTimeout(fastTimer);
      if (settledTimer) clearTimeout(settledTimer);

      fastTimer = setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize({ pan: false });
        }
      }, 50);

      settledTimer = setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize({ pan: false });
        }
      }, 320);
    });

    observer.observe(mapContainerRef.current);
    return () => {
      if (fastTimer) clearTimeout(fastTimer);
      if (settledTimer) clearTimeout(settledTimer);
      observer.disconnect();
    };
  }, []);

  // Invalidate size immediately when invalidateTrigger toggles (modal opens/snaps)
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.invalidateSize({ pan: false });
    const timer = setTimeout(() => {
      mapRef.current?.invalidateSize({ pan: false });
    }, 320);
    return () => clearTimeout(timer);
  }, [invalidateTrigger]);

  // Update radius circle & markers
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const [lat, lon] = center;
    if (!lat || !lon) return;


    // Update radius circle
    if (circleRef.current) {
      circleRef.current.remove();
    }
    circleRef.current = L.circle([lat, lon], {
      radius: radius,
      color: '#007AFF',
      fillColor: '#007AFF',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '4, 6',
    }).addTo(map);

    // Update markers layer
    if (markersLayerRef.current) {
      markersLayerRef.current.clearLayers();
      poiMarkersRef.current = {};

      // Listing Pin
      const priceStr = (Number(listing.price) / 1e9).toFixed(2) + ' Tỷ';
      const listingIcon = L.divIcon({
        className: 'custom-listing-pin',
        html: `
          <div class="pin-inner" style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;">
            <div style="background:#dc2626;color:white;padding:4px 10px;border-radius:18px;font-size:11px;font-weight:800;box-shadow:0 3px 12px rgba(220,38,38,0.45);border:2px solid white;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;">
              ${svgMapPin(12, '#ffffff')}
              <span>Vị trí căn này</span>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #dc2626;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [120, 34],
        iconAnchor: [60, 34],
      });

      const listingPopup = `
        <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;width:220px;padding:2px 1px;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
            <span style="font-size:10px;font-weight:800;color:#dc2626;background:#dc262615;padding:2.5px 7px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;">
              ${svgMapPin(11, '#dc2626')}
              <span>Căn nhà đang xem</span>
            </span>
          </div>
          <div style="font-weight:800;font-size:12.5px;color:#0f172a;line-height:1.35;margin-bottom:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
            ${listing.title}
          </div>
          <div style="color:#dc2626;font-weight:900;font-size:14px;line-height:1.2;margin-bottom:4px;">
            ${priceStr} VNĐ
          </div>
          <div style="font-size:10.5px;color:#64748b;display:flex;align-items:center;gap:6px;">
            <span style="display:inline-flex;align-items:center;gap:3px;">
              ${svgArea(11, '#64748b')}
              <span>${listing.area}m²</span>
            </span>
            <span>•</span>
            <span style="display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;">${listing.address}</span>
          </div>
        </div>
      `;

      const listingMarker = L.marker([lat, lon], { icon: listingIcon })
        .bindPopup(listingPopup, {
          offset: [0, -14],
          closeButton: false,
          minWidth: 220,
          maxWidth: 240,
          autoPan: true,
          autoPanPadding: L.point(20, 20),
        })
        .addTo(markersLayerRef.current);

      listingMarker.on('click', () => {
        if (onSelectPoi) onSelectPoi('');
      });

      // POIs
      pois.forEach((poi) => {
        if (poi.latitude && poi.longitude) {
          const conf = getPoiConfig(poi.category);

          const poiIcon = L.divIcon({
            className: 'custom-poi-pin',
            html: createApplePoiMarkerHtml(poi.category, 26),
            iconSize: [26, 31],
            iconAnchor: [13, 31],
            popupAnchor: [0, -32],
          });

          const distStr = poi.distanceMeters < 1000 ? `${poi.distanceMeters}m` : `${(poi.distanceMeters / 1000).toFixed(1)}km`;

          const poiPopupHtml = `
            <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;width:220px;padding:2px 1px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <span style="font-size:10px;font-weight:800;color:${conf.color};background:${conf.color}15;padding:2.5px 7px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;">
                  <span style="display:inline-flex;align-items:center;">${conf.iconSvg(11, conf.color)}</span>
                  <span>${conf.name}</span>
                </span>
                <span style="font-size:10.5px;font-weight:800;color:#007AFF;background:#007AFF12;padding:2px 7px;border-radius:6px;">
                  ${distStr}
                </span>
              </div>
              <div style="font-weight:800;font-size:12.5px;color:#0f172a;line-height:1.35;margin-bottom:4px;">
                ${poi.name}
              </div>
              ${poi.address ? `
                <div style="font-size:10.5px;color:#64748b;line-height:1.3;display:flex;align-items:flex-start;gap:4px;margin-bottom:4px;">
                  <span style="color:#94a3b8;flex-shrink:0;margin-top:1px;">${svgMapPin(11, '#94a3b8')}</span>
                  <span style="display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;">${poi.address}</span>
                </div>` : ''}
              <div style="font-size:10.5px;color:#64748b;display:flex;align-items:center;gap:4px;margin-top:4px;padding-top:4px;border-top:1px dashed #f1f5f9;">
                <span>Cách căn nhà:</span>
                <strong style="color:#0f172a;">${distStr}</strong>
              </div>
            </div>
          `;

          const marker = L.marker([Number(poi.latitude), Number(poi.longitude)], { icon: poiIcon })
            .bindPopup(poiPopupHtml, {
              offset: [0, -14],
              closeButton: false,
              minWidth: 220,
              maxWidth: 240,
              autoPan: true,
              autoPanPadding: L.point(20, 20),
            })
            .addTo(markersLayerRef.current!);

          if (poi.id) {
            poiMarkersRef.current[poi.id] = marker;
            marker.on('click', () => {
              if (onSelectPoi) onSelectPoi(poi.id);
            });
          }
        }
      });
    }

    // Auto center on listing ONLY if location or radius has changed
    const centerKey = `${lat.toFixed(6)},${lon.toFixed(6)}`;
    const isNewLocation = lastCenterKeyRef.current !== centerKey;
    const isNewRadius = lastRadiusRef.current !== radius;

    if (isNewLocation || isNewRadius) {
      lastCenterKeyRef.current = centerKey;
      lastRadiusRef.current = radius;
      userPannedRef.current = false;
      clearAutoCenterTimers();

      centerOnListing(false);
      const t1 = setTimeout(() => {
        if (!userPannedRef.current) centerOnListing(false);
      }, 80);
      const t2 = setTimeout(() => {
        if (!userPannedRef.current) centerOnListing(false);
      }, 200);
      const t3 = setTimeout(() => {
        if (!userPannedRef.current) centerOnListing(false);
      }, 450);
      autoCenterTimersRef.current = [t1, t2, t3];
    }

    return () => {
      clearAutoCenterTimers();
    };
  }, [center, listing?.id, pois, radius, centerOnListing, clearAutoCenterTimers]);

  const isFirstPoiEffectRef = useRef(true);

  // Smooth flyTo and open popup when a POI is selected
  useEffect(() => {
    if (!mapRef.current) return;

    if (isFirstPoiEffectRef.current) {
      isFirstPoiEffectRef.current = false;
      if (!selectedPoiId) return;
    }

    if (!selectedPoiId) {
      if (!userPannedRef.current) {
        centerOnListing(true);
      }
      return;
    }

    const marker = poiMarkersRef.current[selectedPoiId];
    if (marker) {
      const latLng = marker.getLatLng();
      mapRef.current.flyTo(latLng, 16, {
        animate: true,
        duration: 0.6,
      });
      marker.openPopup();
    }
  }, [selectedPoiId, centerOnListing]);

  return (
    <div className="relative w-full h-full min-h-[300px] isolate">
      <div ref={mapContainerRef} className="w-full h-full min-h-[300px]" />

      {/* Apple HIG Floating Recenter Pin Button */}
      <div className="absolute top-3.5 right-3.5 z-20">
        <button
          type="button"
          onClick={() => {
            userPannedRef.current = false;
            centerOnListing(true);
            if (onSelectPoi) onSelectPoi('');
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 hover:bg-white active:scale-95 text-slate-700 hover:text-[#007AFF] shadow-md border border-slate-200/80 backdrop-blur-md transition-all text-xs font-bold cursor-pointer group"
          title="Căn giữa về vị trí BĐS"
        >
          <LocateFixed className="w-3.5 h-3.5 text-[#007AFF] group-hover:rotate-45 transition-transform" />
          <span className="hidden sm:inline">Về vị trí BĐS</span>
        </button>
      </div>
    </div>
  );
}
