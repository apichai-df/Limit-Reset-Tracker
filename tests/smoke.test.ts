import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils/cn";

describe("Phase 1 smoke tests", () => {
  it("merges Tailwind classes cleanly", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
