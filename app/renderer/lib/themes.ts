export type ThemeId =
  | "aurora-dusk"
  | "warm-sunset"
  | "deep-ocean"
  | "forest-mist";

export interface Theme {
  id: ThemeId;
  name: string;
  /** Base background color behind the blobs/mesh. */
  ink: string;
  /** Radial blob colors, back-to-front. */
  stops: [string, string, string, string];
  /** whatamesh gradient colors. */
  meshColors: [string, string, string, string];
}

export const THEMES: Record<ThemeId, Theme> = {
  "aurora-dusk": {
    id: "aurora-dusk",
    name: "Aurora Dusk",
    ink: "#1c1022",
    stops: ["#7b5ea7", "#d96a8f", "#e08d5a", "#4a2a6a"],
    meshColors: ["#1c1022", "#7b5ea7", "#d96a8f", "#e08d5a"],
  },
  "warm-sunset": {
    id: "warm-sunset",
    name: "Warm Sunset",
    ink: "#221016",
    stops: ["#f2a679", "#e08d5a", "#c2447a", "#6a2a4a"],
    meshColors: ["#221016", "#f2a679", "#c2447a", "#e08d5a"],
  },
  "deep-ocean": {
    id: "deep-ocean",
    name: "Deep Ocean",
    ink: "#0e1626",
    stops: ["#2a6a8a", "#3a4a9a", "#5a8aaa", "#1a2a4a"],
    meshColors: ["#0e1626", "#2a6a8a", "#3a4a9a", "#5a8aaa"],
  },
  "forest-mist": {
    id: "forest-mist",
    name: "Forest Mist",
    ink: "#121a14",
    stops: ["#5a8a6a", "#8aa87a", "#e8e0c8", "#2a4a34"],
    meshColors: ["#121a14", "#5a8a6a", "#8aa87a", "#e8e0c8"],
  },
};

export function getTheme(id: string | undefined): Theme {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES["aurora-dusk"];
}
