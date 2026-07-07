const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "native", "sentinel", "main.swift");
const outDir = path.join(__dirname, "..", "resources", "sentinel");
const out = path.join(outDir, "unwind-sentinel");

if (process.platform !== "darwin") {
  console.log("build-sentinel: skipping (not macOS)");
  process.exit(0);
}

// Skip recompiling when the binary is newer than the source.
if (fs.existsSync(out) && fs.statSync(out).mtimeMs > fs.statSync(src).mtimeMs) {
  console.log("build-sentinel: up to date");
  process.exit(0);
}

fs.mkdirSync(outDir, { recursive: true });

try {
  execFileSync("swiftc", ["-O", src, "-o", out], { stdio: "inherit" });
  console.log(`build-sentinel: built ${out}`);
} catch (err) {
  // Quiet-fail posture: the app treats a missing sentinel as never-busy.
  console.warn(
    `build-sentinel: failed, app will run without busy detection (${err.message})`,
  );
  process.exit(0);
}
