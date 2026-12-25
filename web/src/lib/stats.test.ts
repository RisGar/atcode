import { describe, expect, it } from "vite-plus/test";
import { aggregate } from "./stats";

describe("aggregate", () => {
  it("returns an empty list for no entries", () => {
    expect(aggregate([])).toEqual([]);
  });

  it("sums seconds and heartbeats per name", () => {
    const out = aggregate([
      { name: "rust", seconds: 10, heartbeats: 1 },
      { name: "ts", seconds: 5, heartbeats: 2 },
      { name: "rust", seconds: 20, heartbeats: 3 },
    ]);
    expect(out).toEqual([
      { name: "rust", seconds: 30, heartbeats: 4 },
      { name: "ts", seconds: 5, heartbeats: 2 },
    ]);
  });

  it("sorts by descending seconds", () => {
    const out = aggregate([
      { name: "a", seconds: 1, heartbeats: 0 },
      { name: "b", seconds: 9, heartbeats: 0 },
      { name: "c", seconds: 5, heartbeats: 0 },
    ]);
    expect(out.map((s) => s.name)).toEqual(["b", "c", "a"]);
  });

  it("treats names case-sensitively", () => {
    const out = aggregate([
      { name: "Go", seconds: 1, heartbeats: 0 },
      { name: "go", seconds: 2, heartbeats: 0 },
    ]);
    expect(out).toHaveLength(2);
  });
});
