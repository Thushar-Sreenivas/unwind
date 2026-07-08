// whatamesh ships its own types (see node_modules/whatamesh/lib/index.d.ts)
// for the documented API: constructor, initGradient, pause, play,
// toggleColor, showGradientLegend, hideGradientLegend. It also implements a
// `disconnect()` method at runtime (removes its window listeners and
// IntersectionObserver) that isn't declared in its shipped types. This
// augments the existing `Gradient` class type with that method so we can
// call it safely on unmount.
declare module "whatamesh" {
  interface Gradient {
    disconnect(): void;
  }
}

// Presence of an import/export makes this file a module rather than a
// global script, so the `declare module` above module-augments (merges
// with) whatamesh's real shipped types instead of replacing them outright.
export {};
