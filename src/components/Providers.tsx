"use client";

import React from "react";
import { Toaster } from "sileo";
import { CartProvider } from "@/lib/cart-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      {children}
      <Toaster
        position="bottom-right"
        theme="light"
        options={{
          roundness: 12,
        }}
      />
    </CartProvider>
  );
}
