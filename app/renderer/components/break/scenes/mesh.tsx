import { useEffect, useRef } from "react";
import { Theme } from "../../../lib/themes";

interface MeshProps {
  theme: Theme;
}

export default function Mesh({ theme }: MeshProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // matchMedia is always available in the Electron renderer, but guard
  // defensively in case this ever runs somewhere without a window.
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // whatamesh reads colors from CSS custom properties on the canvas.
    theme.meshColors.forEach((color, i) => {
      canvas.style.setProperty(`--gradient-color-${i + 1}`, color);
    });

    // Reduced motion: skip the animated WebGL mesh entirely and let the
    // static CSS gradient fallback (rendered below) stand in for it.
    if (reducedMotion) return;

    let gradient: import("whatamesh").Gradient | undefined;
    let disposed = false;

    import("whatamesh").then(({ Gradient }) => {
      if (disposed) return;
      gradient = new Gradient();
      gradient.initGradient("#unwind-mesh-canvas");
    });

    const onVisibility = () => {
      if (!gradient) return;
      if (document.hidden) gradient.pause();
      else gradient.play();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      gradient?.disconnect();
    };
  }, [theme, reducedMotion]);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: reducedMotion
          ? `linear-gradient(135deg, ${theme.meshColors.join(", ")})`
          : theme.ink,
      }}
    >
      <canvas
        id="unwind-mesh-canvas"
        ref={canvasRef}
        className="h-full w-full"
        data-transition-in
        hidden={reducedMotion}
      />
    </div>
  );
}
