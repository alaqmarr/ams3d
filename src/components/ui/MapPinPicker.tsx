"use client";

import dynamic from "next/dynamic";
import React from "react";
import { Skeleton } from "./Primitives";
import type { MapLocationValue } from "./MapPinPickerInner";

export type { MapLocationValue };

const MapPinPickerInner = dynamic(() => import("./MapPinPickerInner"), {
  ssr: false,
  loading: () => (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <Skeleton className="h-[300px] w-full" />
    </div>
  ),
});

export function MapPinPicker(props: {
  lat: number;
  lng: number;
  formattedAddress?: string;
  onChange?: (loc: MapLocationValue) => void;
  readOnly?: boolean;
  heightClass?: string;
  title?: string;
}) {
  return <MapPinPickerInner {...props} />;
}
