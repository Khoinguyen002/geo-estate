'use client';

import React, { useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  POI_CONFIG,
  getPoiConfig,
  createApplePoiMarkerHtml,
  createApplePoiClusterHtml,
  createAppleCenterMarkerHtml,
  svgApartment,
  svgHouse,
  svgArea,
  svgBed,
  svgMapPin,
  svgSearch,
  svgLandmark,
} from '@/lib/map-icons';

interface MapProps {
  center: [number, number];
  radius: number;
  listings: any[];
  pois: any[];
  onMapClick?: (lat: number, lon: number) => void;
  onBoundsChange?: (bounds: { minLat: number; minLon: number; maxLat: number; maxLon: number; centerLat: number; centerLon: number }) => void;
  focusedListingId?: string | null;
  focusedPoiCoords?: [number, number] | null;
  onClearFocus?: () => void;
  invalidateTrigger?: any;
}

interface ClusterItem {
  id: string;
  lat: number;
  lon: number;
  items: any[];
  isCluster: boolean;
}

export default function MapComponent({
  center,
  radius,
  listings,
  pois,
  onMapClick,
  onBoundsChange,
  focusedListingId,
  focusedPoiCoords,
  onClearFocus,
  invalidateTrigger,
}: MapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const listingsLayerRef = useRef<L.LayerGroup | null>(null);
  const poisLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Record<string, L.Marker>>({});
  const markerCoordsRef = useRef<Record<string, [number, number]>>({});
  const poiMarkersRef = useRef<Record<string, L.Marker>>({});
  const activePopupInfoRef = useRef<{ type: 'listing' | 'poi'; id?: string; key?: string; coords?: [number, number] } | null>(null);
  const isRerenderingRef = useRef<boolean>(false);
  const moveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isFlyingRef = useRef<boolean>(false);
  const prevCenterPropRef = useRef<[number, number]>(center);
  const prevRadiusPropRef = useRef<number>(radius);
  const prevFocusedIdRef = useRef<string | null>(null);
  const lastOpenedFocusListingIdRef = useRef<string | null>(null);
  const prevPoiCoordsRef = useRef<[number, number] | null>(null);

  // Keep latest references for async Leaflet callbacks
  const listingsRef = useRef(listings);
  listingsRef.current = listings;
  const poisRef = useRef(pois);
  poisRef.current = pois;
  const focusedListingIdRef = useRef(focusedListingId);
  focusedListingIdRef.current = focusedListingId;
  const onBoundsChangeRef = useRef(onBoundsChange);
  onBoundsChangeRef.current = onBoundsChange;
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const onClearFocusRef = useRef(onClearFocus);
  onClearFocusRef.current = onClearFocus;

  // ─── Smart Pixel Clustering + High-Zoom Spiderfy ─────────────────────────────
  const clusterListings = useCallback((list: any[], map: L.Map): ClusterItem[] => {
    const zoom = map.getZoom();
    // Deterministic sorting guarantees completely stable cluster grouping & positions
    const sortedList = [...list].sort((a, b) => (a.id || '').localeCompare(b.id || ''));

    // At zoom >= 15: Disperse overlapping / co-located listings in a spiderfy rosette
    if (zoom >= 15) {
      const locationGroups: Array<{ lat: number; lon: number; items: any[] }> = [];

      for (const item of sortedList) {
        if (!item.latitude || !item.longitude) continue;
        const iLat = Number(item.latitude);
        const iLon = Number(item.longitude);

        let group = locationGroups.find((g) => {
          return Math.abs(g.lat - iLat) < 0.00015 && Math.abs(g.lon - iLon) < 0.00015;
        });

        if (group) {
          group.items.push(item);
        } else {
          locationGroups.push({ lat: iLat, lon: iLon, items: [item] });
        }
      }

      const result: ClusterItem[] = [];

      locationGroups.forEach((group) => {
        const count = group.items.length;
        if (count === 1) {
          result.push({
            id: group.items[0].id,
            lat: group.lat,
            lon: group.lon,
            items: group.items,
            isCluster: false,
          });
        } else {
          // Spiderfy: Offset multiple pins in a neat circle around center point
          const spiderRadius = 0.00022 + Math.min(count, 12) * 0.00002;
          const cosLat = Math.cos((group.lat * Math.PI) / 180);

          group.items.forEach((item, idx) => {
            const angle = (2 * Math.PI * idx) / count;
            const offsetLat = group.lat + spiderRadius * Math.sin(angle);
            const offsetLon = group.lon + (spiderRadius * Math.cos(angle)) / (cosLat || 1);

            result.push({
              id: item.id,
              lat: offsetLat,
              lon: offsetLon,
              items: [item],
              isCluster: false,
            });
          });
        }
      });

      return result;
    }

    // At zoom < 15: Standard Pixel-Distance Clustering
    const clusterRadiusPx = 55;
    const clusters: ClusterItem[] = [];
    const visited = new Set<string>();

    for (let i = 0; i < sortedList.length; i++) {
      const itemA = sortedList[i];
      if (!itemA.latitude || !itemA.longitude || visited.has(itemA.id)) continue;
      const ptA = map.latLngToLayerPoint([Number(itemA.latitude), Number(itemA.longitude)]);
      const currentCluster = [itemA];
      visited.add(itemA.id);

      for (let j = i + 1; j < sortedList.length; j++) {
        const itemB = sortedList[j];
        if (!itemB.latitude || !itemB.longitude || visited.has(itemB.id)) continue;
        const ptB = map.latLngToLayerPoint([Number(itemB.latitude), Number(itemB.longitude)]);
        if (Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y) < clusterRadiusPx) {
          currentCluster.push(itemB);
          visited.add(itemB.id);
        }
      }

      if (currentCluster.length > 1) {
        const avgLat = currentCluster.reduce((s, it) => s + Number(it.latitude), 0) / currentCluster.length;
        const avgLon = currentCluster.reduce((s, it) => s + Number(it.longitude), 0) / currentCluster.length;
        clusters.push({ id: `cluster-${itemA.id}`, lat: avgLat, lon: avgLon, items: currentCluster, isCluster: true });
      } else {
        clusters.push({ id: itemA.id, lat: Number(itemA.latitude), lon: Number(itemA.longitude), items: [itemA], isCluster: false });
      }
    }
    return clusters;
  }, []);

  // ─── Render Listing Markers (Clustered) ──────────────────────────────────────
  const renderListings = useCallback(() => {
    if (!mapRef.current || !listingsLayerRef.current) return;
    const map = mapRef.current;
    const listingsLayer = listingsLayerRef.current;
    const currentListings = listingsRef.current;
    const currentFocusedId = focusedListingIdRef.current;

    isRerenderingRef.current = true;

    // Retain the active listing marker to eliminate popup flicker completely!
    const activeListingId = activePopupInfoRef.current?.type === 'listing' ? activePopupInfoRef.current.id : null;
    const existingActiveMarker = activeListingId ? markerMapRef.current[activeListingId] : null;

    const oldLayers = listingsLayer.getLayers();
    oldLayers.forEach((layer) => {
      if (layer !== existingActiveMarker) {
        listingsLayer.removeLayer(layer);
      }
    });

    const newMarkerMap: Record<string, L.Marker> = {};
    const newMarkerCoords: Record<string, [number, number]> = {};

    if (activeListingId && existingActiveMarker) {
      newMarkerMap[activeListingId] = existingActiveMarker;
      if (markerCoordsRef.current[activeListingId]) {
        newMarkerCoords[activeListingId] = markerCoordsRef.current[activeListingId];
      }
    }

    const clusters = clusterListings(currentListings, map);

    clusters.forEach((cluster) => {
      if (cluster.isCluster) {
        const count = cluster.items.length;
        const bubbleSize = count >= 30 ? 44 : count >= 10 ? 38 : 34;

        const clusterIcon = L.divIcon({
          className: 'custom-cluster-badge',
          html: `<div class="cluster-inner" style="background:#0A2540;color:white;width:${bubbleSize}px;height:${bubbleSize}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:${count >= 100 ? '11px' : '13px'};font-weight:900;border:2.5px solid white;box-shadow:0 4px 12px rgba(10,37,64,0.45);cursor:pointer;user-select:none;"><span>${count}</span></div>`,
          iconSize: [bubbleSize, bubbleSize],
          iconAnchor: [bubbleSize / 2, bubbleSize / 2],
        });

        const clusterMarker = L.marker([cluster.lat, cluster.lon], { icon: clusterIcon }).addTo(listingsLayer);
        clusterMarker.on('click', () => {
          map.setView([cluster.lat, cluster.lon], Math.min(map.getZoom() + 2, 17), { animate: true });
        });
      } else {
        const item = cluster.items[0];

        // If this listing is already open and preserved, keep it without recreating or re-opening popup
        if (item.id === activeListingId && existingActiveMarker) {
          existingActiveMarker.setLatLng([cluster.lat, cluster.lon]);
          newMarkerMap[item.id] = existingActiveMarker;
          newMarkerCoords[item.id] = [cluster.lat, cluster.lon];
          return;
        }

        const isFocused = currentFocusedId === item.id;
        const priceStr = (Number(item.price) / 1e9).toFixed(1) + ' Tỷ';

        const bgColor = isFocused ? '#007AFF' : '#0A2540';
        const ringBorder = isFocused ? '2.5px solid #fef08a' : '1.5px solid rgba(255,255,255,0.95)';
        const shadowStyle = isFocused ? '0 8px 18px rgba(0,122,255,0.5)' : '0 3px 10px rgba(15,23,42,0.35)';
        const zIndex = isFocused ? 1000 : 10;

        const markerIcon = L.divIcon({
          className: 'custom-listing-pin',
          html: `
            <div class="pin-inner" style="cursor:pointer;${isFocused ? 'transform:translateY(-5px) scale(1.15);' : ''}">
              <div style="background:${bgColor};color:white;padding:3.5px 8px;border-radius:14px;font-size:11px;font-weight:800;box-shadow:${shadowStyle};border:${ringBorder};white-space:nowrap;display:inline-flex;align-items:center;">
                <span>${priceStr}</span>
              </div>
              <div style="width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid ${bgColor};margin-top:-1px;margin-left:auto;margin-right:auto;"></div>
            </div>
          `,
          iconSize: [64, 28],
          iconAnchor: [32, 28],
        });

        const popupContent = `
          <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;width:225px;background:#ffffff;">
            <!-- Rounded Image Thumbnail with Category Tag -->
            <div style="position:relative;width:100%;height:115px;border-radius:12px;overflow:hidden;background:#f1f5f9;margin-bottom:8px;">
              <img src="${item.thumbnailUrl || item.thumbnail_url || item.images?.[0]?.url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=400'}" style="width:100%;height:100%;object-fit:cover;" />
              <span style="position:absolute;bottom:6px;left:6px;background:rgba(0,0,0,0.65);backdrop-filter:blur(4px);color:#ffffff;font-size:9.5px;font-weight:700;padding:2px 7px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;">
                ${item.propertyType === 'APARTMENT' ? svgApartment(11, '#ffffff') : svgHouse(11, '#ffffff')}
                <span>${item.propertyType === 'APARTMENT' ? 'Căn hộ' : 'Nhà phố'}</span>
              </span>
            </div>

            <!-- Body Details -->
            <div style="padding:0 2px 2px 2px;">
              <div style="font-weight:700;font-size:12px;line-height:1.35;color:#0f172a;margin-bottom:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
                ${item.title}
              </div>
              <div style="color:#007AFF;font-weight:900;font-size:14.5px;line-height:1.2;margin-bottom:5px;">
                ${(Number(item.price) / 1e9).toFixed(2)} Tỷ VNĐ
              </div>
              <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:#64748b;margin-bottom:10px;">
                <span style="background:#f8fafc;border:1px solid #e2e8f0;padding:2px 6px;border-radius:6px;font-weight:600;display:inline-flex;align-items:center;gap:3.5px;">
                  ${svgArea(11, '#64748b')}
                  <span>${item.area} m²</span>
                </span>
                <span style="background:#f8fafc;border:1px solid #e2e8f0;padding:2px 6px;border-radius:6px;font-weight:600;display:inline-flex;align-items:center;gap:3.5px;">
                  ${svgBed(11, '#64748b')}
                  <span>${item.bedrooms} PN</span>
                </span>
              </div>
              <a href="/listings/${item.id}" target="_blank" style="display:flex;align-items:center;justify-content:center;gap:4px;width:100%;padding:7px 12px;background:linear-gradient(135deg, #007AFF 0%, #0055D4 100%);color:#ffffff;border-radius:10px;text-decoration:none;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(0,122,255,0.25);">
                <span>Xem chi tiết căn này</span>
                <span style="font-size:12px;">&rarr;</span>
              </a>
            </div>
          </div>
        `;

        const m = L.marker([cluster.lat, cluster.lon], { icon: markerIcon, zIndexOffset: zIndex })
          .bindPopup(popupContent, {
            offset: [0, -18],
            autoPan: true,
            autoPanPaddingTopLeft: L.point(20, 60),
            autoPanPaddingBottomRight: L.point(20, 20),
          })
          .addTo(listingsLayer);

        m.on('popupopen', () => {
          activePopupInfoRef.current = { type: 'listing', id: item.id };
        });

        newMarkerMap[item.id] = m;
        newMarkerCoords[item.id] = [cluster.lat, cluster.lon];
      }
    });

    markerMapRef.current = newMarkerMap;
    markerCoordsRef.current = newMarkerCoords;
    isRerenderingRef.current = false;

    // Auto-open popup if there is an active focusedListingId and its marker is present
    if (focusedListingIdRef.current && newMarkerMap[focusedListingIdRef.current]) {
      const targetId = focusedListingIdRef.current;
      const targetMarker = newMarkerMap[targetId];
      if (lastOpenedFocusListingIdRef.current !== targetId) {
        lastOpenedFocusListingIdRef.current = targetId;
        targetMarker.setZIndexOffset(1000);
        setTimeout(() => {
          if (mapRef.current && targetMarker) {
            targetMarker.openPopup();
            activePopupInfoRef.current = { type: 'listing', id: targetId };
          }
        }, 120);
      }
    }
  }, [clusterListings]);



  // ─── Smart POI Pixel Clustering ──────────────────────────────────────────────
  const clusterPois = useCallback((rawPois: any[], map: L.Map): ClusterItem[] => {
    if (!rawPois || rawPois.length === 0) return [];

    const validPois = rawPois.filter((p) => p.latitude && p.longitude);
    const sortedPois = [...validPois].sort((a, b) => (a.id || a.name || '').localeCompare(b.id || b.name || ''));

    const zoom = map.getZoom();
    // At zoom >= 15: Show individual detailed POIs
    if (zoom >= 15) {
      return sortedPois.map((p) => ({
        id: String(p.id || `${p.latitude}_${p.longitude}`),
        lat: Number(p.latitude),
        lon: Number(p.longitude),
        items: [p],
        isCluster: false,
      }));
    }

    // At zoom < 15: Group POIs into smart cluster capsules
    const clusterRadiusPx = zoom <= 12 ? 60 : zoom <= 13 ? 48 : 38;
    const clusters: ClusterItem[] = [];
    const visited = new Set<string>();

    for (let i = 0; i < sortedPois.length; i++) {
      const pA = sortedPois[i];
      const idA = String(pA.id || `${pA.latitude}_${pA.longitude}`);
      if (visited.has(idA)) continue;

      const ptA = map.latLngToLayerPoint([Number(pA.latitude), Number(pA.longitude)]);
      const currentGroup = [pA];
      visited.add(idA);

      for (let j = i + 1; j < sortedPois.length; j++) {
        const pB = sortedPois[j];
        const idB = String(pB.id || `${pB.latitude}_${pB.longitude}`);
        if (visited.has(idB)) continue;

        const ptB = map.latLngToLayerPoint([Number(pB.latitude), Number(pB.longitude)]);
        if (Math.hypot(ptA.x - ptB.x, ptA.y - ptB.y) < clusterRadiusPx) {
          currentGroup.push(pB);
          visited.add(idB);
        }
      }

      if (currentGroup.length > 1) {
        const avgLat = currentGroup.reduce((s, it) => s + Number(it.latitude), 0) / currentGroup.length;
        const avgLon = currentGroup.reduce((s, it) => s + Number(it.longitude), 0) / currentGroup.length;
        clusters.push({
          id: `poi-cluster-${idA}`,
          lat: avgLat,
          lon: avgLon,
          items: currentGroup,
          isCluster: true,
        });
      } else {
        clusters.push({
          id: idA,
          lat: Number(pA.latitude),
          lon: Number(pA.longitude),
          items: [pA],
          isCluster: false,
        });
      }
    }
    return clusters;
  }, []);

  // ─── Render POIs (Clustered or Individual) ──────────────────────────────────
  const renderPois = useCallback(() => {
    if (!mapRef.current || !poisLayerRef.current) return;
    const map = mapRef.current;
    const poisLayer = poisLayerRef.current;
    const currentPois = poisRef.current;

    poisLayer.clearLayers();
    poiMarkersRef.current = {};

    if (!Array.isArray(currentPois) || currentPois.length === 0) return;

    const clusters = clusterPois(currentPois, map);

    clusters.forEach((cluster) => {
      if (cluster.isCluster) {
        const count = cluster.items.length;

        // Breakdown categories within this cluster
        const catCounts: Record<string, number> = {};
        for (const it of cluster.items) {
          const cat = it.category || 'OTHER';
          catCounts[cat] = (catCounts[cat] || 0) + 1;
        }

        let dominantCat = 'OTHER';
        let maxCount = 0;
        for (const [cat, cnt] of Object.entries(catCounts)) {
          if (cnt > maxCount) {
            maxCount = cnt;
            dominantCat = cat;
          }
        }

        const dominantConfig = getPoiConfig(dominantCat);

        const breakdownHtml = Object.entries(catCounts)
          .map(([cat, cnt]) => {
            const conf = getPoiConfig(cat);
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:3px 0;font-size:11px;border-bottom:1px dashed #f1f5f9;">
                <span style="display:flex;align-items:center;gap:6px;color:#334155;font-weight:600;">
                  <span style="color:${conf.color};display:inline-flex;align-items:center;">${conf.iconSvg(12, conf.color)}</span>
                  <span>${conf.name}</span>
                </span>
                <span style="font-weight:800;color:${conf.color};background:${conf.color}18;padding:1px 6px;border-radius:8px;font-size:10px;">
                  ${cnt}
                </span>
              </div>
            `;
          })
          .join('');

        const boxSize = count >= 15 ? 40 : count >= 5 ? 36 : 32;

        const clusterIcon = L.divIcon({
          className: 'custom-poi-cluster-badge',
          html: createApplePoiClusterHtml(count, boxSize),
          iconSize: [boxSize, boxSize],
          iconAnchor: [boxSize / 2, boxSize / 2],
        });

        const clusterMarker = L.marker([cluster.lat, cluster.lon], { icon: clusterIcon })
          .bindPopup(`
            <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;width:215px;padding:10px;background:#ffffff;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #f1f5f9;">
                <div style="font-weight:800;font-size:12px;color:#0f172a;display:flex;align-items:center;gap:6px;">
                  <span style="width:20px;height:20px;border-radius:6px;background:${dominantConfig.color}15;color:${dominantConfig.color};display:inline-flex;align-items:center;justify-content:center;">
                    ${dominantConfig.iconSvg(12, dominantConfig.color)}
                  </span>
                  <span>Cụm ${count} tiện ích</span>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:2px;margin-bottom:8px;">
                ${breakdownHtml}
              </div>
              <div style="font-size:10px;color:#0284c7;text-align:center;background:#f0f9ff;padding:5px 8px;border-radius:6px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:4px;">
                ${svgSearch(11, '#0284c7')}
                <span>Bấm cụm hoặc phóng to để xem từng điểm</span>
              </div>
            </div>
          `, {
            offset: [0, -10],
            autoPan: true,
            autoPanPaddingTopLeft: L.point(20, 50),
            autoPanPaddingBottomRight: L.point(20, 20),
          })
          .addTo(poisLayer);

        clusterMarker.on('click', () => {
          map.setView([cluster.lat, cluster.lon], Math.min(map.getZoom() + 2, 17), { animate: true });
        });

        cluster.items.forEach((it) => {
          if (it.id) poiMarkersRef.current[it.id] = clusterMarker;
        });
      } else {
        const poi = cluster.items[0];
        const pLat = cluster.lat;
        const pLon = cluster.lon;
        const key = `${pLat.toFixed(5)}_${pLon.toFixed(5)}`;

        const conf = getPoiConfig(poi.category);

        const poiIcon = L.divIcon({
          className: 'custom-poi-pin',
          html: createApplePoiMarkerHtml(poi.category, 26),
          iconSize: [26, 31],
          iconAnchor: [13, 31],
          popupAnchor: [0, -32],
        });

        const poiMarker = L.marker([pLat, pLon], { icon: poiIcon })
          .bindPopup(`
            <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;width:200px;padding:12px;background:#ffffff;">
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
                <span style="width:24px;height:24px;border-radius:8px;background:${conf.color}15;color:${conf.color};display:flex;align-items:center;justify-content:center;border:1px solid ${conf.color}30;">
                  ${conf.iconSvg(13, conf.color)}
                </span>
                <span style="padding:2.5px 7px;border-radius:6px;background:${conf.color}15;color:${conf.color};font-size:10.5px;font-weight:800;">
                  ${conf.name}
                </span>
              </div>
              <div style="font-weight:800;font-size:12.5px;color:#0f172a;line-height:1.35;margin-bottom:5px;">
                ${poi.name}
              </div>
              ${poi.address ? `
                <div style="font-size:11px;color:#64748b;line-height:1.3;display:flex;align-items:flex-start;gap:4px;">
                  <span style="color:#94a3b8;flex-shrink:0;margin-top:1px;">${svgMapPin(11, '#94a3b8')}</span>
                  <span>${poi.address}</span>
                </div>` : ''}
            </div>
          `, {
            offset: [0, -10],
            autoPan: true,
            autoPanPaddingTopLeft: L.point(20, 50),
            autoPanPaddingBottomRight: L.point(20, 20),
          })
          .addTo(poisLayer);

        poiMarker.on('popupopen', () => {
          activePopupInfoRef.current = { type: 'poi', key, coords: [pLat, pLon] };
        });

        poiMarkersRef.current[key] = poiMarker;
        if (poi.id) poiMarkersRef.current[poi.id] = poiMarker;
      }
    });
  }, [clusterPois]);

  // ─── Initialize Map Once ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    const initialZoom = (focusedListingId || focusedPoiCoords) ? 16 : 13;
    const map = L.map(mapContainerRef.current, { center, zoom: initialZoom, preferCanvas: true });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    listingsLayerRef.current = L.layerGroup().addTo(map);
    poisLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    // Auto-close popup ONLY when user actively drags or zooms the map
    // (Do NOT listen to movestart because Leaflet autoPan triggers movestart to fit popups in viewport)
    map.on('dragstart', () => {
      map.closePopup();
      onClearFocusRef.current?.();
    });

    map.on('zoomstart', () => {
      if (!isFlyingRef.current) {
        map.closePopup();
        onClearFocusRef.current?.();
      }
    });

    map.on('popupclose', () => {
      if (isRerenderingRef.current) return;
      prevFocusedIdRef.current = null;
      prevPoiCoordsRef.current = null;
      activePopupInfoRef.current = null;
    });

    map.on('moveend', () => {
      if (isFlyingRef.current) return;
      if (moveTimeoutRef.current) clearTimeout(moveTimeoutRef.current);
      moveTimeoutRef.current = setTimeout(() => {
        if (!mapRef.current || isFlyingRef.current) return;
        const b = mapRef.current.getBounds();
        const sw = b.getSouthWest();
        const ne = b.getNorthEast();
        const c = mapRef.current.getCenter();
        onBoundsChangeRef.current?.({
          minLat: sw.lat, minLon: sw.lng, maxLat: ne.lat, maxLon: ne.lng,
          centerLat: c.lat, centerLon: c.lng,
        });
      }, 400);
    });

    map.on('zoomend', () => {
      renderListings();
      renderPois();
    });

    mapRef.current = map;

    // Initial render once map and layers are mounted
    renderListings();
    renderPois();

    return () => {
      if (moveTimeoutRef.current) clearTimeout(moveTimeoutRef.current);
      map.remove();
      mapRef.current = null;
      listingsLayerRef.current = null;
      poisLayerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Update Circle & Center Pin when center/radius changes ──────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const prevCenter = prevCenterPropRef.current;
    const isCenterChanged = Math.abs(prevCenter[0] - center[0]) > 0.0001 || Math.abs(prevCenter[1] - center[1]) > 0.0001;
    const isRadiusChanged = prevRadiusPropRef.current !== radius;

    circleRef.current?.remove();
    centerMarkerRef.current?.remove();

    const newCircle = L.circle(center, {
      radius, color: '#007AFF', fillColor: '#007AFF',
      fillOpacity: 0.12, weight: 2, dashArray: '6, 6',
    }).addTo(map);
    circleRef.current = newCircle;

    const centerIcon = L.divIcon({
      className: 'custom-center-pin',
      html: createAppleCenterMarkerHtml(),
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    centerMarkerRef.current = L.marker(center, { icon: centerIcon })
      .bindPopup(`
        <div style="font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;font-size:12px;font-weight:700;padding:3px 2px;display:flex;align-items:center;gap:6px;color:#0f172a;white-space:nowrap;">
          <span style="color:#007AFF;display:inline-flex;align-items:center;">${svgMapPin(13, '#007AFF')}</span>
          <span>Tâm quét bán kính (Bấm bản đồ để đổi)</span>
        </div>
      `, { autoPan: false })
      .addTo(map);

    // Khi thay đổi bán kính quét: Tự động thu hẹp hoặc mở rộng (expand) bounds khớp với radius
    if (isRadiusChanged) {
      prevRadiusPropRef.current = radius;
      prevCenterPropRef.current = center;
      isFlyingRef.current = true;
      const bounds = L.latLng(center[0], center[1]).toBounds(radius * 2);
      const pad = (typeof window !== 'undefined' && window.innerWidth < 640) ? 24 : 45;
      map.flyToBounds(bounds, {
        padding: [pad, pad],
        maxZoom: 16,
        duration: 0.65,
      });

      if (moveTimeoutRef.current) clearTimeout(moveTimeoutRef.current);
      setTimeout(() => {
        isFlyingRef.current = false;
        if (mapRef.current) {
          const b = mapRef.current.getBounds();
          const sw = b.getSouthWest();
          const ne = b.getNorthEast();
          const c = mapRef.current.getCenter();
          onBoundsChangeRef.current?.({
            minLat: sw.lat, minLon: sw.lng, maxLat: ne.lat, maxLon: ne.lng,
            centerLat: c.lat, centerLon: c.lng,
          });
        }
      }, 750);
    } else if (isCenterChanged) {
      prevCenterPropRef.current = center;
      isFlyingRef.current = true;
      map.flyTo(center, Math.max(map.getZoom(), 13), { duration: 0.6 });
      setTimeout(() => { isFlyingRef.current = false; }, 700);
    }
  }, [center, radius]);

  // ─── Re-render listings when listings change ────────────────────────────────
  useEffect(() => {
    renderListings();
  }, [listings, renderListings]);

  // ─── Re-render POIs when pois change ────────────────────────────────────────
  useEffect(() => {
    renderPois();
  }, [pois, renderPois]);

  // ─── Focus single listing: FlyTo to pin coords with popup headroom & open popup ─────────────────
  useEffect(() => {
    if (!focusedListingId || !mapRef.current) {
      if (!focusedListingId) {
        lastOpenedFocusListingIdRef.current = null;
        prevFocusedIdRef.current = null;
      }
      return;
    }
    const map = mapRef.current;

    let targetCoords: [number, number] | null = markerCoordsRef.current[focusedListingId] || null;

    if (!targetCoords) {
      const targetItem = listingsRef.current.find((l) => l.id === focusedListingId);
      if (targetItem?.latitude && targetItem?.longitude) {
        targetCoords = [Number(targetItem.latitude), Number(targetItem.longitude)];
      }
    }

    if (!targetCoords && center && (center[0] !== 10.7769 || center[1] !== 106.7009)) {
      targetCoords = center;
    }

    if (targetCoords) {
      isFlyingRef.current = true;
      const targetZoom = 16;

      // Offset camera up by ~95px so the pin sits slightly lower and the popup is 100% visible
      const pt = map.project(targetCoords, targetZoom);
      const shiftedPt = L.point(pt.x, pt.y - 95);
      const cameraCenter = map.unproject(shiftedPt, targetZoom);

      const currentZoom = map.getZoom();
      const currentCenter = map.getCenter();
      const dist = currentCenter.distanceTo(L.latLng(cameraCenter.lat, cameraCenter.lng));
      const shouldFly = currentZoom !== targetZoom || dist > 40;

      if (shouldFly) {
        map.flyTo(cameraCenter, targetZoom, { duration: 0.5 });
      }

      const delay = shouldFly ? 550 : 80;
      setTimeout(() => {
        isFlyingRef.current = false;
        const m = markerMapRef.current[focusedListingId];
        if (m) {
          m.openPopup();
          m.setZIndexOffset(1000);
          activePopupInfoRef.current = { type: 'listing', id: focusedListingId };
          lastOpenedFocusListingIdRef.current = focusedListingId;
        }
      }, delay);
    }
  }, [focusedListingId, listings, center]);

  // ─── Focus single POI: FlyTo POI coords with popup headroom & open popup ─────────────────────────
  useEffect(() => {
    if (!focusedPoiCoords || !mapRef.current) return;
    const prev = prevPoiCoordsRef.current;
    if (prev && prev[0] === focusedPoiCoords[0] && prev[1] === focusedPoiCoords[1]) return;
    prevPoiCoordsRef.current = focusedPoiCoords;

    const map = mapRef.current;
    isFlyingRef.current = true;
    const targetZoom = 16;

    // Offset camera up by ~70px for POI popup visibility
    const pt = map.project(focusedPoiCoords, targetZoom);
    const shiftedPt = L.point(pt.x, pt.y - 70);
    const cameraCenter = map.unproject(shiftedPt, targetZoom);

    map.flyTo(cameraCenter, targetZoom, { duration: 0.5 });

    setTimeout(() => {
      isFlyingRef.current = false;
      const key = `${focusedPoiCoords[0].toFixed(5)}_${focusedPoiCoords[1].toFixed(5)}`;
      const m = poiMarkersRef.current[key];
      if (m) {
        m.openPopup();
        activePopupInfoRef.current = { type: 'poi', key, coords: focusedPoiCoords };
      }
    }, 550);
  }, [focusedPoiCoords]);

  // ─── Auto Invalidate Size on Container Resize or Tab Switch ────────────────
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [invalidateTrigger]);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    let timer: NodeJS.Timeout | null = null;
    const observer = new ResizeObserver(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize({ pan: false });
        }
      }, 350);
    });
    observer.observe(mapContainerRef.current);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return <div ref={mapContainerRef} className="w-full h-full min-h-[500px] sm:min-h-[520px]" />;
}

