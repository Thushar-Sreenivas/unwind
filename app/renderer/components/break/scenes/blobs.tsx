import { Theme } from "../../../lib/themes";

interface BlobsProps {
  theme: Theme;
  seed: number;
}

const BLOBS = [
  {
    size: "80vmax",
    pos: { left: "-15vmax", top: "-20vmax" },
    at: "40% 40%",
    opacity: 0.7,
    blur: 60,
    anim: "unwind-drift-a 26s ease-in-out infinite",
  },
  {
    size: "70vmax",
    pos: { right: "-10vmax", bottom: "-25vmax" },
    at: "60% 60%",
    opacity: 0.75,
    blur: 60,
    anim: "unwind-drift-b 32s ease-in-out infinite",
  },
  {
    size: "55vmax",
    pos: { left: "30%", top: "35%" },
    at: "50% 50%",
    opacity: 0.5,
    blur: 80,
    anim: "unwind-drift-c 38s ease-in-out infinite",
  },
  {
    size: "45vmax",
    pos: { right: "15%", top: "-10vmax" },
    at: "50% 50%",
    opacity: 0.4,
    blur: 90,
    anim: "unwind-drift-d 30s ease-in-out infinite",
  },
  {
    size: "50vmax",
    pos: { left: "-8vmax", bottom: "-12vmax" },
    at: "45% 55%",
    opacity: 0.45,
    blur: 85,
    anim: "unwind-drift-c 44s ease-in-out infinite reverse",
  },
] as const;

export default function Blobs({ theme, seed }: BlobsProps) {
  const hueShift = (seed % 5) * 6 - 12; // -12..12deg variety per break

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: theme.ink,
        filter: `hue-rotate(${hueShift}deg)`,
      }}
    >
      {BLOBS.map((blob, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: blob.size,
            height: blob.size,
            ...blob.pos,
            background: `radial-gradient(circle at ${blob.at}, ${
              theme.stops[i % 4]
            }, transparent 65%)`,
            opacity: blob.opacity,
            filter: `blur(${blob.blur}px)`,
            animation: blob.anim,
            willChange: "transform",
          }}
        />
      ))}
    </div>
  );
}
