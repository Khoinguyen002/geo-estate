'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Navigation, MapPin } from 'lucide-react';
import { createAppleLocationPickerPinHtml } from '@/lib/map-icons';

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lon: number) => void;
}

export default function LocationPickerComponent({
  latitude,
  longitude,
  onChange,
}: LocationPickerProps) {
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    const lat = latitude || 10.7769;
    const lon = longitude || 106.7009;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lon],
      zoom: 14,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'custom-picker-pin',
      html: createAppleLocationPickerPinHtml('Vị trí bất động sản'),
      iconSize: [160, 40],
      iconAnchor: [80, 40],
      popupAnchor: [0, -42],
    });

    const marker = L.marker([lat, lon], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      onChange(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    });

    markerRef.current = marker;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update marker position when external lat/lon changes
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (latitude && longitude) {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - latitude) > 0.0001 || Math.abs(cur.lng - longitude) > 0.0001) {
        markerRef.current.setLatLng([latitude, longitude]);
        mapRef.current.panTo([latitude, longitude], { animate: true });
      }
    }
  }, [latitude, longitude]);

  const handleCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lon);
        if (mapRef.current && markerRef.current) {
          markerRef.current.setLatLng([lat, lon]);
          mapRef.current.setView([lat, lon], 16);
        }
        setLocating(false);
      },
      () => {
        setLocating(false);
        alert('Không lấy được vị trí GPS. Vui lòng cho phép quyền truy cập vị trí trên trình duyệt.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#007AFF] shrink-0" />
          <span>Vị trí bản đồ (Kéo ghim hoặc chạm để chọn)</span>
        </label>
        <button
          type="button"
          onClick={handleCurrentLocation}
          disabled={locating}
          className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#007AFF] hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-full transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <Navigation className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
          <span className="whitespace-nowrap">{locating ? 'Đang định vị...' : 'Định vị GPS của tôi'}</span>
        </button>
      </div>

      <div className="h-[240px] sm:h-[280px] w-full rounded-2xl overflow-hidden border border-slate-200 relative shadow-inner">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <span className="font-medium">Tọa độ đã chọn:</span>
        <span className="font-mono font-bold text-slate-700">
          Vĩ độ: {latitude?.toFixed(6) || '--'} • Kinh độ: {longitude?.toFixed(6) || '--'}
        </span>
      </div>
    </div>
  );
}

