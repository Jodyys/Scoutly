"use client";

import { Lottie } from "lottie-react";
import { useReducedMotion } from "motion/react";

const NAVY = [0.11, 0.098, 0.09, 1]; // #1C1917 Espresso
const AMBER = [0.91, 0.365, 0.247, 1]; // #E85D3F Warm Coral
const EMERALD = [0.961, 0.62, 0.482, 1]; // #F59E7B Soft Apricot
const WHITE = [0.98, 0.973, 0.961, 1]; // #FAF8F5 Alabaster

/** 1. Job Radar Pulse (Dashboard) */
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
        o: { a: 1, k: [{ t: 0, s: [65], e: [0] }, { t: 59, s: [0] }] },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [45, 45, 100], e: [115, 115, 100] }, { t: 59, s: [115, 115, 100] }] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [84, 84] }, nm: "Ring" },
        { ty: "st", c: { a: 0, k: EMERALD }, o: { a: 0, k: 100 }, w: { a: 0, k: 4 }, nm: "Stroke" },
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
        r: { a: 1, k: [{ t: 0, s: [0], e: [360] }, { t: 60, s: [360] }] },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, -34] }, s: { a: 0, k: [14, 14] }, nm: "Dot" },
        { ty: "fl", c: { a: 0, k: AMBER }, o: { a: 0, k: 100 }, nm: "Fill" },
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
        s: { a: 1, k: [{ t: 0, s: [94, 94, 100], e: [104, 104, 100] }, { t: 30, s: [104, 104, 100], e: [94, 94, 100] }, { t: 60, s: [94, 94, 100] }] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [42, 42] }, r: { a: 0, k: 14 }, nm: "Square" },
        { ty: "fl", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, nm: "NavyFill" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

/** 2. Career Spark (Jobs / Auth) */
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
        r: { a: 1, k: [{ t: 0, s: [-6], e: [6] }, { t: 45, s: [6], e: [-6] }, { t: 90, s: [-6] }] },
        p: { a: 1, k: [{ t: 0, s: [70, 74, 0], e: [70, 62, 0] }, { t: 45, s: [70, 62, 0], e: [70, 74, 0] }, { t: 90, s: [70, 74, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [62, 74] }, r: { a: 0, k: 14 }, nm: "Card" },
        { ty: "fl", c: { a: 0, k: AMBER }, o: { a: 0, k: 100 }, nm: "Fill" },
        { ty: "st", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, w: { a: 0, k: 3 }, nm: "Stroke" },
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
        p: { a: 1, k: [{ t: 0, s: [98, 42, 0], e: [98, 34, 0] }, { t: 45, s: [98, 34, 0], e: [98, 42, 0] }, { t: 90, s: [98, 42, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [24, 24] }, nm: "Badge" },
        { ty: "fl", c: { a: 0, k: EMERALD }, o: { a: 0, k: 100 }, nm: "Fill" },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
  ],
};

/** 3. Briefcase Tracker (Lamaran) */
const briefcaseData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 60,
  w: 120,
  h: 120,
  nm: "ScoutlyBriefcase",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "CaseBody",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 1, k: [{ t: 0, s: [-3], e: [3] }, { t: 30, s: [3], e: [-3] }, { t: 60, s: [-3] }] },
        p: { a: 1, k: [{ t: 0, s: [60, 66, 0], e: [60, 58, 0] }, { t: 30, s: [60, 58, 0], e: [60, 66, 0] }, { t: 60, s: [60, 66, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [68, 48] }, r: { a: 0, k: 12 }, nm: "Body" },
        { ty: "fl", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, nm: "Fill" },
        { ty: "rc", p: { a: 0, k: [0, -28] }, s: { a: 0, k: [28, 12] }, r: { a: 0, k: 5 }, nm: "Handle" },
        { ty: "st", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, w: { a: 0, k: 5 }, nm: "HandleStroke" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "Clasp",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 1, k: [{ t: 0, s: [60, 64, 0], e: [60, 56, 0] }, { t: 30, s: [60, 56, 0], e: [60, 64, 0] }, { t: 60, s: [60, 64, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [16, 12] }, r: { a: 0, k: 4 }, nm: "Lock" },
        { ty: "fl", c: { a: 0, k: AMBER }, o: { a: 0, k: 100 }, nm: "LockFill" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

/** 4. Document Scan (CV & Profile) */
const documentScanData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 60,
  w: 120,
  h: 120,
  nm: "ScoutlyDocScan",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "Page",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [58, 74] }, r: { a: 0, k: 12 }, nm: "Sheet" },
        { ty: "fl", c: { a: 0, k: WHITE }, o: { a: 0, k: 100 }, nm: "WhiteFill" },
        { ty: "st", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, w: { a: 0, k: 4 }, nm: "Border" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "ScanBar",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 1, k: [{ t: 0, s: [60, 34, 0], e: [60, 86, 0] }, { t: 30, s: [60, 86, 0], e: [60, 34, 0] }, { t: 60, s: [60, 34, 0] }] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [68, 7] }, r: { a: 0, k: 4 }, nm: "Bar" },
        { ty: "fl", c: { a: 0, k: EMERALD }, o: { a: 0, k: 100 }, nm: "BarFill" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

/** 5. Compass (Preferensi & Sumber) */
const compassData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 90,
  w: 120,
  h: 120,
  nm: "ScoutlyCompass",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "Ring",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [76, 76] }, nm: "Dial" },
        { ty: "fl", c: { a: 0, k: AMBER }, o: { a: 0, k: 100 }, nm: "DialFill" },
        { ty: "st", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, w: { a: 0, k: 4 }, nm: "DialStroke" },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "Needle",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 1, k: [{ t: 0, s: [-25], e: [45] }, { t: 45, s: [45], e: [-25] }, { t: 90, s: [-25] }] },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [12, 46] }, r: { a: 0, k: 6 }, nm: "Pin" },
        { ty: "fl", c: { a: 0, k: NAVY }, o: { a: 0, k: 100 }, nm: "PinFill" },
      ],
      ip: 0,
      op: 90,
      st: 0,
    },
  ],
};

/** 6. Live Pulse (Logs & Pengaturan) */
const livePulseData = {
  v: "5.7.4",
  fr: 30,
  ip: 0,
  op: 60,
  w: 120,
  h: 120,
  nm: "ScoutlyPulse",
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: "Ripple",
      sr: 1,
      ks: {
        o: { a: 1, k: [{ t: 0, s: [75], e: [0] }, { t: 59, s: [0] }] },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [40, 40, 100], e: [110, 110, 100] }, { t: 59, s: [110, 110, 100] }] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [80, 80] }, nm: "Wave" },
        { ty: "st", c: { a: 0, k: EMERALD }, o: { a: 0, k: 100 }, w: { a: 0, k: 5 }, nm: "WaveStroke" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: "CenterDot",
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 1, k: [{ t: 0, s: [92, 92, 100], e: [108, 108, 100] }, { t: 30, s: [108, 108, 100], e: [92, 92, 100] }, { t: 60, s: [92, 92, 100] }] },
      },
      shapes: [
        { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [34, 34] }, nm: "Core" },
        { ty: "fl", c: { a: 0, k: EMERALD }, o: { a: 0, k: 100 }, nm: "CoreFill" },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

const ANIMATIONS = {
  radar: jobRadarData,
  spark: careerSparkData,
  briefcase: briefcaseData,
  document: documentScanData,
  compass: compassData,
  pulse: livePulseData,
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
