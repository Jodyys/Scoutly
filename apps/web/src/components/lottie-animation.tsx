"use client";

import { Lottie } from "lottie-react";
import { useReducedMotion } from "motion/react";

/**
 * Bodymovin v5 Lottie JSON: Job Radar Pulse (Navy #24344D, Amber #E8AB36, Emerald #2AA84A)
 */
const jobRadarData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 60,
  w: 120,
  h: 120,
  nm: "ScoutlyJobRadar",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "OuterPulse",
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [65], e: [0] },
            { t: 59, s: [0] },
          ],
        },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [45, 45, 100], e: [115, 115, 100] },
            { t: 59, s: [115, 115, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "el",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [84, 84] },
          nm: "Ring",
        },
        {
          ty: "st",
          c: { a: 0, k: [0.165, 0.659, 0.29, 1] }, // #2AA84A
          o: { a: 0, k: 100 },
          w: { a: 0, k: 4 },
          nm: "Stroke",
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "AmberOrbit",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], e: [360] },
            { t: 60, s: [360] },
          ],
        },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: "el",
          p: { a: 0, k: [0, -34] },
          s: { a: 0, k: [14, 14] },
          nm: "Dot",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.91, 0.671, 0.212, 1] }, // #E8AB36
          o: { a: 0, k: 100 },
          nm: "Fill",
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 3,
      ty: 4,
      nm: "CoreBadge",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [94, 94, 100], e: [104, 104, 100] },
            { t: 30, s: [104, 104, 100], e: [94, 94, 100] },
            { t: 60, s: [94, 94, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: "rc",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [42, 42] },
          r: { a: 0, k: 14 },
          nm: "Square",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.141, 0.204, 0.302, 1] }, // #24344D
          o: { a: 0, k: 100 },
          nm: "NavyFill",
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

/**
 * Bodymovin v5 Lottie JSON: Career Spark (floating geometric rings for Auth / Empty)
 */
const careerSparkData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 90,
  w: 140,
  h: 140,
  nm: "ScoutlyCareerSpark",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "GoldCard",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [-6], e: [6] },
            { t: 45, s: [6], e: [-6] },
            { t: 90, s: [-6] },
          ],
        },
        p: {
          a: 1,
          k: [
            { t: 0, s: [70, 74, 0], e: [70, 62, 0] },
            { t: 45, s: [70, 62, 0], e: [70, 74, 0] },
            { t: 90, s: [70, 74, 0] },
          ],
        },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: "rc",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [62, 74] },
          r: { a: 0, k: 14 },
          nm: "Card",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.91, 0.671, 0.212, 1] }, // #E8AB36
          o: { a: 0, k: 100 },
          nm: "Fill",
        },
        {
          ty: "st",
          c: { a: 0, k: [0.141, 0.204, 0.302, 1] }, // #24344D
          o: { a: 0, k: 100 },
          w: { a: 0, k: 3 },
          nm: "Stroke",
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "EmeraldCheckDot",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: {
          a: 1,
          k: [
            { t: 0, s: [98, 42, 0], e: [98, 34, 0] },
            { t: 45, s: [98, 34, 0], e: [98, 42, 0] },
            { t: 90, s: [98, 42, 0] },
          ],
        },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: "el",
          p: { a: 0, k: [0, 0] },
          s: { a: 0, k: [24, 24] },
          nm: "Badge",
        },
        {
          ty: "fl",
          c: { a: 0, k: [0.165, 0.659, 0.29, 1] }, // #2AA84A
          o: { a: 0, k: 100 },
          nm: "Fill",
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
  ],
};

const ANIMATIONS = {
  radar: jobRadarData,
  spark: careerSparkData,
} as const;

export type LottiePreset = keyof typeof ANIMATIONS;

export function LottieAnimation({
  preset = "radar",
  size = 56,
  className,
}: {
  preset?: LottiePreset;
  size?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className={className}
      style={{ width: size, height: size, flexShrink: 0 }}
      aria-hidden="true"
    >
      <Lottie
        src={ANIMATIONS[preset]}
        loop={!prefersReduced}
        autoplay={!prefersReduced}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
