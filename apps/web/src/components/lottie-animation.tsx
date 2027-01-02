"use client";

import { motion, useReducedMotion } from "motion/react";

export type LottiePreset = "radar" | "spark" | "briefcase" | "document" | "compass" | "pulse";

export function LottieAnimation({
  preset = "radar",
  size = 48,
  className,
}: {
  preset?: LottiePreset;
  size?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: Math.round(size * 0.28),
        background: "#F5F2ED",
        border: "1px solid #EAE5DF",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
      }}
      aria-hidden="true"
    >
      {preset === "radar" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <motion.circle
            cx="24"
            cy="24"
            r="16"
            stroke="#E85D3F"
            strokeWidth="2"
            strokeOpacity="0.35"
            animate={reduced ? undefined : { scale: [0.85, 1.08, 0.85], opacity: [0.25, 0.65, 0.25] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "24px", originY: "24px" }}
          />
          <circle cx="24" cy="24" r="9" fill="#1C1917" />
          <motion.path
            d="M24 18L28 28L24 25.5L20 28L24 18Z"
            fill="#E85D3F"
            animate={reduced ? undefined : { y: [0, -1.5, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </svg>
      )}

      {preset === "spark" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <motion.rect
            x="10"
            y="12"
            width="24"
            height="26"
            rx="6"
            fill="#1C1917"
            animate={reduced ? undefined : { rotate: [-4, 3, -4] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "22px", originY: "25px" }}
          />
          <rect x="15" y="19" width="12" height="2.6" rx="1.3" fill="#FAF8F5" />
          <rect x="15" y="24" width="8" height="2.6" rx="1.3" fill="#A8A29E" />
          <motion.circle
            cx="34"
            cy="14"
            r="6"
            fill="#E85D3F"
            animate={reduced ? undefined : { scale: [1, 1.16, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "34px", originY: "14px" }}
          />
        </svg>
      )}

      {preset === "briefcase" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <motion.g
            animate={reduced ? undefined : { y: [0, -2, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M18 16V13C18 11.9 18.9 11 20 11H28C29.1 11 30 11.9 30 13V16" stroke="#1C1917" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="9" y="16" width="30" height="21" rx="6" fill="#1C1917" />
            <rect x="20" y="23" width="8" height="5" rx="2" fill="#E85D3F" />
          </motion.g>
        </svg>
      )}

      {preset === "document" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <rect x="12" y="9" width="24" height="30" rx="5" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.4" />
          <rect x="17" y="16" width="14" height="2.4" rx="1.2" fill="#1C1917" />
          <rect x="17" y="22" width="10" height="2.4" rx="1.2" fill="#A8A29E" />
          <motion.rect
            x="9"
            y="14"
            width="30"
            height="3"
            rx="1.5"
            fill="#E85D3F"
            animate={reduced ? undefined : { y: [0, 18, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </svg>
      )}

      {preset === "compass" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <circle cx="24" cy="24" r="15" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.4" />
          <motion.path
            d="M24 13L28 24L24 35L20 24L24 13Z"
            fill="#E85D3F"
            animate={reduced ? undefined : { rotate: [-18, 22, -18] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "24px", originY: "24px" }}
          />
          <circle cx="24" cy="24" r="2.6" fill="#1C1917" />
        </svg>
      )}

      {preset === "pulse" && (
        <svg viewBox="0 0 48 48" width={size * 0.72} height={size * 0.72} fill="none">
          <motion.circle
            cx="24"
            cy="24"
            r="15"
            stroke="#E85D3F"
            strokeWidth="2.2"
            animate={reduced ? undefined : { scale: [0.75, 1.12, 0.75], opacity: [0.7, 0.1, 0.7] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "24px", originY: "24px" }}
          />
          <circle cx="24" cy="24" r="7" fill="#E85D3F" />
          <circle cx="24" cy="24" r="3" fill="#FAF8F5" />
        </svg>
      )}
    </div>
  );
}
