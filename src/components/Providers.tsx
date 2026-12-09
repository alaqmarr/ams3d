"use client";

import React from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sileo";
import { CartProvider } from "@/lib/cart-context";
import { AnalyticsTracker } from "@/components/storefront/AnalyticsTracker";
import { SmoothScroll } from "@/components/ui/SmoothScroll";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ ease: [0.23, 1, 0.32, 1], duration: 0.36 }}
    >
      <CartProvider>
        <AnalyticsTracker />
        <SmoothScroll />
        {children}
        <Toaster
          position="bottom-right"
          theme="light"
          options={{
            roundness: 12,
          }}
        />
      </CartProvider>
    </MotionConfig>
  );
}
