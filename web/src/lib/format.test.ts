import { describe, expect, it } from "vite-plus/test";
import { formatCount, formatDay, formatDuration } from "./format";

describe("formatDuration", () => {
  it("prints seconds under a minute", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(59)).toBe("59s");
  });

  it("prints minutes under an hour", () => {
    expect(formatDuration(60)).toBe("1m");
    expect(formatDuration(3599)).toBe("59m");
  });

  it("prints hours and minutes", () => {
    expect(formatDuration(3600)).toBe("1h 0m");
    expect(formatDuration(3660)).toBe("1h 1m");
    expect(formatDuration(86400 + 180)).toBe("24h 3m");
  });
});

describe("formatCount", () => {
  it("formats with grouping separators", () => {
    expect(formatCount(1000).replace(/\D/g, "")).toBe("1000");
    expect(formatCount(1000)).not.toBe("1000");
  });
});

describe("formatDay", () => {
  it("returns the input when the day is invalid", () => {
    expect(formatDay("not-a-day")).toBe("not-a-day");
  });

  it("formats a valid ISO day", () => {
    const out = formatDay("2024-03-05");
    expect(out).not.toBe("2024-03-05");
    expect(out).toMatch(/5/);
  });
});
