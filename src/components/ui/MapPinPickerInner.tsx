"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { IconExternalLink, IconLocate, IconMapPin, IconSearch } from "./Icons";
import { Button } from "./Button";

export interface MapLocationValue {
  lat: number;
  lng: number;
  formattedAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

interface SearchHit {
  displayName: string;
  lat: number;
  lng: number;
  city: string;
  state: string;
  pincode: string;
}

function createPinIcon() {
  return L.divIcon({
    className: "ams-leaflet-pin",
    iconSize: [34, 44],
    iconAnchor: [17, 42],
    html: `
      <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 6px 10px rgba(22,21,19,0.32));">
        <path d="M17 1C8.163 1 1 8.163 1 17C1 28.5 17 43 17 43C17 43 33 28.5 33 17C33 8.163 25.837 1 17 1Z" fill="#D94E1F" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="17" cy="17" r="5.5" fill="#FFFFFF"/>
      </svg>
    `,
  });
}

export default function MapPinPickerInner({
  lat,
  lng,
  formattedAddress = "",
  onChange,
  readOnly = false,
  heightClass = "h-[300px]",
  title = "Pin exact delivery location",
}: {
  lat: number;
  lng: number;
  formattedAddress?: string;
  onChange?: (loc: MapLocationValue) => void;
  readOnly?: boolean;
  heightClass?: string;
  title?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [pickedAddress, setPickedAddress] = useState<string | null>(null);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);

  const displayAddress = pickedAddress ?? formattedAddress;
  const coords = pickedCoords ?? { lat, lng };

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], mapRef.current.getZoom());
    }
  }, [lat, lng]);

  const reverseLookup = async (nextLat: number, nextLng: number) => {
    setPickedCoords({ lat: nextLat, lng: nextLng });
    if (onChange) {
      onChange({ lat: nextLat, lng: nextLng, formattedAddress: displayAddress });
    }
    try {
      const res = await fetch(
        `/api/geo/reverse?lat=${encodeURIComponent(nextLat)}&lng=${encodeURIComponent(nextLng)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        displayName?: string;
        city?: string;
        state?: string;
        pincode?: string;
      };
      if (data.displayName) {
        setPickedAddress(data.displayName);
      }
      if (onChange) {
        onChange({
          lat: nextLat,
          lng: nextLng,
          formattedAddress: data.displayName || "",
          city: data.city || "",
          state: data.state || "",
          pincode: data.pincode || "",
        });
      }
    } catch {
      // Keep coordinate update even if reverse geocode fails
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 15,
      scrollWheelZoom: !readOnly,
      dragging: true,
    });

    L.tileLayer("/api/maps/tiles/{z}/{x}/{y}?r={r}", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      icon: createPinIcon(),
      draggable: !readOnly,
    }).addTo(map);

    if (!readOnly) {
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        void reverseLookup(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on("click", (e: L.LeafletMouseEvent) => {
        const nextLat = Number(e.latlng.lat.toFixed(6));
        const nextLng = Number(e.latlng.lng.toFixed(6));
        marker.setLatLng([nextLat, nextLng]);
        void reverseLookup(nextLat, nextLng);
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (query.trim().length < 3) return;
    setSearching(true);
    try {
      const res = await fetch(
        `/api/geo/search?q=${encodeURIComponent(query.trim())}`
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: SearchHit[] };
        setHits(data.results || []);
      }
    } finally {
      setSearching(false);
    }
  };

  const selectHit = (hit: SearchHit) => {
    setHits([]);
    setPickedAddress(hit.displayName);
    setPickedCoords({ lat: hit.lat, lng: hit.lng });
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([hit.lat, hit.lng]);
      mapRef.current.setView([hit.lat, hit.lng], 16);
    }
    if (onChange) {
      onChange({
        lat: hit.lat,
        lng: hit.lng,
        formattedAddress: hit.displayName,
        city: hit.city,
        state: hit.state,
        pincode: hit.pincode,
      });
    }
  };

  const useCurrentGps = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        if (mapRef.current && markerRef.current) {
          markerRef.current.setLatLng([nextLat, nextLng]);
          mapRef.current.setView([nextLat, nextLng], 17);
        }
        void reverseLookup(nextLat, nextLng);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <div className="p-4 border-b border-[var(--border)] bg-[var(--bg)] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <IconMapPin size={17} className="text-[var(--accent)] shrink-0" />
            <span>{title}</span>
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            <span>Open in Maps</span>
            <IconExternalLink size={13} />
          </a>
        </div>

        {!readOnly && (
          <div className="flex flex-col sm:flex-row gap-2 relative">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSearch();
                    }
                  }}
                  placeholder="Search street, apartment, or area…"
                  aria-label="Search map address"
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] text-base text-[var(--ink)]"
                />
                <IconSearch
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleSearch()}
                loading={searching}
                className="min-h-[42px]"
              >
                Find
              </Button>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={useCurrentGps}
              loading={locating}
              className="min-h-[42px]"
            >
              <IconLocate size={16} />
              <span>Use GPS</span>
            </Button>

            {hits.length > 0 && (
              <div className="absolute left-0 right-0 top-[46px] z-30 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-lg)] divide-y divide-[var(--border)] max-h-56 overflow-y-auto">
                {hits.map((hit, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectHit(hit)}
                    className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-[var(--surface-subtle)] cursor-pointer transition-colors duration-150"
                  >
                    <div className="font-medium text-[var(--ink)] line-clamp-2">
                      {hit.displayName}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div ref={containerRef} className={`w-full ${heightClass}`} />

      <div className="px-4 py-3 bg-[var(--bg)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[var(--ink-muted)] line-clamp-2 min-w-0">
          {displayAddress ||
            (readOnly
              ? "Pinned coordinates recorded with order."
              : "Click anywhere on the map or drag the vermilion pin to your doorstep.")}
        </span>
        <span className="font-mono text-[var(--ink)] tabular-nums shrink-0">
          {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
}
