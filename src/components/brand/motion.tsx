"use client";

import { motion, useReducedMotion, useSpring } from "framer-motion";
import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { introDelay } from "./intro";

export function Reveal({
  children,
  delay = 0,
  y = 24,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : "hidden"}
      whileInView="shown"
      viewport={{ once: true, margin: "-80px" }}
      variants={{
        hidden: { opacity: 0, y },
        // Worked out when the element scrolls into view, so only what is on
        // screen during the first-visit intro waits for it to lift.
        shown: () => ({
          opacity: 1,
          y: 0,
          transition: { duration: 0.7, delay: introDelay() + delay, ease: [0.22, 1, 0.36, 1] },
        }),
      }}
    >
      {children}
    </motion.div>
  );
}

/** A card whose border glows gold where the cursor is. */
export function SpotlightCard({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "li";
}) {
  const onMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <Tag onMouseMove={onMove} className={`spotlight card-lift ${className}`}>
      {children}
    </Tag>
  );
}

/**
 * Leans gently toward the cursor on desktop (mouse or trackpad only), then
 * springs back. Touch devices and reduced-motion users get a normal button.
 */
export function Magnetic({
  children,
  strength = 0.22,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const x = useSpring(0, { stiffness: 220, damping: 18, mass: 0.4 });
  const y = useSpring(0, { stiffness: 220, damping: 18, mass: 0.4 });

  const onMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (reduce || event.pointerType !== "mouse" || !ref.current) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    // Cap the pull so wide buttons never drift far from their place.
    x.set(Math.max(-12, Math.min(12, dx * strength)));
    y.set(Math.max(-8, Math.min(8, dy * strength)));
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.span
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={{ x, y }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.span>
  );
}
