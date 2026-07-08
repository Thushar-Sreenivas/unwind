import { describe, expect, it } from "vitest";
import { getTheme, THEMES } from "./themes";

describe("themes", () => {
  it("has exactly four themes with 4 gradient stops and 4 mesh colors", () => {
    const ids = Object.keys(THEMES);
    expect(ids).toEqual([
      "aurora-dusk",
      "warm-sunset",
      "deep-ocean",
      "forest-mist",
    ]);
    for (const theme of Object.values(THEMES)) {
      expect(theme.stops).toHaveLength(4);
      expect(theme.meshColors).toHaveLength(4);
      expect(theme.ink).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("getTheme falls back to aurora-dusk for unknown ids", () => {
    expect(getTheme("nope").id).toBe("aurora-dusk");
    expect(getTheme(undefined).id).toBe("aurora-dusk");
    expect(getTheme("deep-ocean").id).toBe("deep-ocean");
  });
});
