import { BackgroundStyle } from "../../../types/settings";

interface SceneProps {
  style: BackgroundStyle;
  seed: number;
}

// Ambient background layer for the break takeover and settings previews.
export default function Scene({ style, seed }: SceneProps) {
  if (style === BackgroundStyle.Solid) {
    return (
      <div
        className="absolute inset-0"
        style={{ background: "var(--unwind-ink)" }}
      />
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

  const hueShift = (seed % 5) * 8 - 16; // -16..16deg variety per break

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: "var(--unwind-ink)",
        filter: `hue-rotate(${hueShift}deg)`,
      }}
    >
      <div
        className="absolute rounded-full"
        style={{
          width: "80vmax",
          height: "80vmax",
          left: "-15vmax",
          top: "-20vmax",
          background:
            "radial-gradient(circle at 40% 40%, var(--unwind-amber), transparent 65%)",
          opacity: 0.75,
          filter: "blur(60px)",
          animation: "unwind-drift-a 24s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: "70vmax",
          height: "70vmax",
          right: "-10vmax",
          bottom: "-25vmax",
          background:
            "radial-gradient(circle at 60% 60%, var(--unwind-violet), transparent 65%)",
          opacity: 0.8,
          filter: "blur(60px)",
          animation: "unwind-drift-b 30s ease-in-out infinite",
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: "55vmax",
          height: "55vmax",
          left: "30%",
          top: "35%",
          background:
            "radial-gradient(circle, var(--unwind-rose), transparent 60%)",
          opacity: 0.5,
          filter: "blur(80px)",
          animation: "unwind-drift-a 36s ease-in-out infinite reverse",
        }}
      />
    </div>
  );
}
