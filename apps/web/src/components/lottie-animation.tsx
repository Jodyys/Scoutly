"use client";

import { motion, useReducedMotion } from "motion/react";

export type LottiePreset = "radar" | "spark" | "briefcase" | "document" | "compass" | "pulse";

export function LottieAnimation({
  preset = "radar",
  size = 44,
  className,
}: {
  preset?: LottiePreset;
  size?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const boxSize = Math.min(size, 44);
  const iconSize = Math.round(boxSize * 0.62);

  return (
    <div
      className={className}
      style={{
        width: boxSize,
        height: boxSize,
        flexShrink: 0,
        borderRadius: 13,
        background: "#FFFFFF",
        border: "1px solid #EAE5DF",
        boxShadow: "0 2px 8px rgba(28, 25, 23, 0.05)",
        display: "grid",
        placeItems: "center",
        overflow: "hidden",
      }}
      aria-hidden="true"
    >
      {/* Radar / Sources: sweeping radar beam + pulsing coral target */}
      {preset === "radar" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <circle cx="16" cy="16" r="12" stroke="#E7E0D8" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="7" stroke="#E7E0D8" strokeWidth="1.4" />
          <motion.g
            animate={reduced ? undefined : { rotate: 360 }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
            style={{ originX: "16px", originY: "16px" }}
          >
            <path d="M16 16L16 4A12 12 0 0 1 26.4 10Z" fill="#E85D3F" fillOpacity="0.22" />
            <line x1="16" y1="16" x2="16" y2="4.5" stroke="#E85D3F" strokeWidth="1.8" strokeLinecap="round" />
          </motion.g>
          <motion.circle
            cx="21"
            cy="11"
            r="2.2"
            fill="#E85D3F"
            animate={reduced ? undefined : { scale: [0.8, 1.35, 0.8], opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "21px", originY: "11px" }}
          />
          <circle cx="16" cy="16" r="2.5" fill="#1C1917" />
        </svg>
      )}

      {/* Jobs / Spark: sleek animated job search lens + coral 4-point star */}
      {preset === "spark" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <motion.g
            animate={reduced ? undefined : { y: [0, -1.5, 0] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <circle cx="14.5" cy="14.5" r="8.5" stroke="#1C1917" strokeWidth="2.2" />
            <path d="M21 21L27 27" stroke="#1C1917" strokeWidth="2.4" strokeLinecap="round" />
            <motion.path
              d="M14.5 9.5L15.7 13.3L19.5 14.5L15.7 15.7L14.5 19.5L13.3 15.7L9.5 14.5L13.3 13.3Z"
              fill="#E85D3F"
              animate={reduced ? undefined : { scale: [0.85, 1.15, 0.85], rotate: [0, 15, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "14.5px", originY: "14.5px" }}
            />
          </motion.g>
        </svg>
      )}

      {/* Lamaran / Briefcase: crisp briefcase with animated coral check badge */}
      {preset === "briefcase" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <motion.g
            animate={reduced ? undefined : { y: [0, -1.4, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M12 10V8.2C12 7.1 12.9 6.2 14 6.2H18C19.1 6.2 20 7.1 20 8.2V10" stroke="#1C1917" strokeWidth="2" strokeLinecap="round" />
            <rect x="5" y="10" width="22" height="15.5" rx="4.2" stroke="#1C1917" strokeWidth="2" fill="#FAF8F5" />
            <path d="M5 16.5H27" stroke="#1C1917" strokeWidth="1.6" strokeOpacity="0.25" />
            <motion.rect
              x="13.5"
              y="14.5"
              width="5"
              height="4"
              rx="1.4"
              fill="#E85D3F"
              animate={reduced ? undefined : { scale: [1, 1.18, 1] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "16px", originY: "16.5px" }}
            />
          </motion.g>
        </svg>
      )}

      {/* CV & Profile / Document: crisp resume sheet with smooth coral scan laser */}
      {preset === "document" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <rect x="7" y="4.5" width="18" height="23" rx="3.5" stroke="#1C1917" strokeWidth="2" fill="#FAF8F5" />
          <line x1="11" y1="11" x2="21" y2="11" stroke="#1C1917" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="11" y1="15.5" x2="18.5" y2="15.5" stroke="#A8A29E" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="11" y1="20" x2="16.5" y2="20" stroke="#A8A29E" strokeWidth="1.8" strokeLinecap="round" />
          <motion.line
            x1="5"
            y1="9"
            x2="27"
            y2="9"
            stroke="#E85D3F"
            strokeWidth="2.2"
            strokeLinecap="round"
            animate={reduced ? undefined : { y: [0, 14, 0] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </svg>
      )}

      {/* Preferensi / Compass: architectural dial with oscillating coral needle */}
      {preset === "compass" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <circle cx="16" cy="16" r="11.5" stroke="#1C1917" strokeWidth="2" fill="#FAF8F5" />
          <motion.path
            d="M16 8L19 16L16 24L13 16L16 8Z"
            fill="#E85D3F"
            animate={reduced ? undefined : { rotate: [-22, 26, -22] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "16px", originY: "16px" }}
          />
          <circle cx="16" cy="16" r="2" fill="#1C1917" />
        </svg>
      )}

      {/* Logs & Pengaturan / Pulse: crisp live heartbeat wave + coral dot */}
      {preset === "pulse" && (
        <svg viewBox="0 0 32 32" width={iconSize} height={iconSize} fill="none">
          <motion.path
            d="M4 16H9.5L12.5 9L16.5 23L20 13.5L22.5 16H28"
            stroke="#1C1917"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduced ? undefined : { pathLength: 0.25, opacity: 0.5 }}
            animate={reduced ? undefined : { pathLength: [0.25, 1, 1], opacity: [0.6, 1, 0.85] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.circle
            cx="26.5"
            cy="16"
            r="2.5"
            fill="#E85D3F"
            animate={reduced ? undefined : { scale: [0.85, 1.35, 0.85] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "26.5px", originY: "16px" }}
          />
        </svg>
      )}
    </div>
  );
}
