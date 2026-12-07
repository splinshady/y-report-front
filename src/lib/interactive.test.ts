import { describe, expect, it } from "vitest";
import { controlClassName, filledControlClassName, pressClassName, quietControlClassName } from "./interactive";

describe("interactive", () => {
  it("даёт курсор, касание и фокус без задержки 300 мс", () => {
    expect(controlClassName).toContain("cursor-pointer");
    expect(controlClassName).toContain("touch-manipulation");
    expect(controlClassName).toContain("focus-visible:ring-ring/50");
    expect(pressClassName).toContain("active:scale-[0.98]");
    expect(filledControlClassName).toContain("hover:opacity-90");
    expect(quietControlClassName).toContain("hover:bg-accent");
  });
});
