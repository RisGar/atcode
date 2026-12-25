import type { AggregateStat } from "./types";

export function aggregate(
  entries: { name: string; seconds: number; heartbeats: number }[],
): AggregateStat[] {
  const totals = new Map<string, { seconds: number; heartbeats: number }>();
  for (const entry of entries) {
    const current = totals.get(entry.name) ?? { seconds: 0, heartbeats: 0 };
    current.seconds += entry.seconds;
    current.heartbeats += entry.heartbeats;
    totals.set(entry.name, current);
  }
  return [...totals.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.seconds - a.seconds);
}
