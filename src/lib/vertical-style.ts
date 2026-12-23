// One colour and one icon per vertical, used the same way on cards, sidebar and charts.
import {
  Building2,
  ClipboardList,
  Cpu,
  FlaskConical,
  GraduationCap,
  Handshake,
  Landmark,
  Lightbulb,
  Megaphone,
  type LucideIcon,
} from "lucide-react";
import type { Vertical } from "./types";

// 10 colours without yellow or pink, in one soft, cool family with coral and brick as accents.
// Every chart using them also names each part, so colour is never the only way to tell them apart.
export const VERTICAL_COLORS = [
  "#5b9be0", // sky
  "#e8795a", // coral
  "#4a63c8", // indigo
  "#2fa884", // sea green
  "#8a72dc", // lavender
  "#2e6b4f", // forest
  "#138a9e", // teal
  "#c2473d", // brick
  "#1f4e8c", // NIUM blue
  "#64748b", // slate
];

const ICONS: [RegExp, LucideIcon][] = [
  [/research|r\s*&\s*d/i, FlaskConical],
  [/informatic|digital|it\b|technolog/i, Cpu],
  [/transaction|advis/i, Handshake],
  [/training|capacity/i, GraduationCap],
  [/project management|pmu/i, ClipboardList],
  [/communication|outreach/i, Megaphone],
  [/innovation|incubat|uiic/i, Lightbulb],
  [/heritage|conservation/i, Landmark],
];

/** Colour follows the vertical's position in the alphabetical list, so it stays stable across pages. */
export function verticalStyle(v: Pick<Vertical, "id" | "name">, all: Pick<Vertical, "id" | "name">[]) {
  const sorted = [...all].sort((a, b) => a.name.localeCompare(b.name));
  const i = Math.max(0, sorted.findIndex((x) => x.id === v.id));
  return {
    color: VERTICAL_COLORS[i % VERTICAL_COLORS.length]!,
    Icon: ICONS.find(([re]) => re.test(v.name))?.[1] ?? Building2,
  };
}
