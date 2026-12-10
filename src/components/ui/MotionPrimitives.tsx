"use client";

import React from "react";
import { usePathname } from "next/navigation";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

/**
 * Thin page-scroll indicator anchored under the sticky storefront header.
 */
export function ScrollProgressBar({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    mass: 0.25,
  });

  if (reduce) return null;

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none h-[2px] w-full origin-left bg-[var(--accent)] ${className}`}
      style={{ scaleX }}
    />
  );
}

/**
 * Scroll-triggered compositor-only entrance for content bands.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
  y = 14,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: reduce ? 0.16 : 0.42, delay: reduce ? 0 : delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Card wave item with tapering delay capped after the first 6 visible cards.
 */
export function StaggerItem({
  children,
  index = 0,
  className = "",
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const clamped = Math.min(index, 5);
  const delay = reduce ? 0 : clamped * 0.045 * (1 - clamped * 0.05);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: reduce ? 0.14 : 0.36, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Non-blocking client route arrival transition inside StorefrontShell.
 * Renders at opacity 1 on SSR/first mount so initial paint is never hidden.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [animateNav, setAnimateNav] = React.useState(false);

  React.useEffect(() => {
    const id = window.requestAnimationFrame(() => setAnimateNav(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  return (
    <motion.div
      key={pathname}
      initial={animateNav && !reduce ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.12 : 0.22, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
