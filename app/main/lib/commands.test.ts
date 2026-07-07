import { describe, expect, it } from "vitest";
import { HookMode } from "../../types/settings";
import { buildHookInvocation } from "./commands";

describe("buildHookInvocation", () => {
  it("returns null for empty command", () => {
    expect(buildHookInvocation(HookMode.Shell, "   ")).toBe(null);
  });

  it("builds shortcuts run invocation", () => {
    expect(buildHookInvocation(HookMode.Shortcut, "Focus Mode")).toEqual({
      file: "/usr/bin/shortcuts",
      args: ["run", "Focus Mode"],
    });
  });

  it("builds shell invocation via user shell", () => {
    expect(buildHookInvocation(HookMode.Shell, "osascript -e 'beep'")).toEqual({
      file: "/bin/zsh",
      args: ["-lc", "osascript -e 'beep'"],
    });
  });
});
