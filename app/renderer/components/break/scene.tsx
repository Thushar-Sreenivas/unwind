import { BackgroundStyle } from "../../../types/settings";
import { getTheme } from "../../lib/themes";
import Blobs from "./scenes/blobs";
import Mesh from "./scenes/mesh";

interface SceneProps {
  style: BackgroundStyle;
  seed: number;
  themeId?: string;
}

// Ambient background layer for the break takeover and settings previews.
export default function Scene({ style, seed, themeId }: SceneProps) {
  const theme = getTheme(themeId);

  if (style === BackgroundStyle.Solid) {
    return (
      <div className="absolute inset-0" style={{ background: theme.ink }} />
    );
  }

  if (style === BackgroundStyle.Blur) {
    // Window vibrancy shows the real desktop; we only lay a warm tint on top.
    return (
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28, 16, 34, 0.55)" }}
      />
    );
  }

  if (style === BackgroundStyle.Fluid) {
    return <Mesh theme={theme} />;
  }

  return <Blobs theme={theme} seed={seed} />;
}
