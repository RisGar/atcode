import type { DailySummary, Stats } from "./types";

export function computeStats(summaries: DailySummary[]): Stats {
  let totalSeconds = 0;
  let entries = 0;
  let lastDay = "";
  const days = new Set<string>();
  const languages = new Map<string, number>();

  for (const summary of summaries) {
    const day = typeof summary.day === "string" ? summary.day : "";
    if (day) {
      days.add(day);
      if (day > lastDay) lastDay = day;
    }

    for (const entry of summary.entries ?? []) {
      const seconds = Math.max(0, Number(entry.durationSeconds) || 0);
      totalSeconds += seconds;
      entries += 1;

      const lang = typeof entry.lang === "string" && entry.lang ? entry.lang : "other";
      languages.set(lang, (languages.get(lang) || 0) + seconds);
    }
  }

  return {
    totalSeconds,
    activeDays: days.size,
    entries,
    lastDay,
    languages: [...languages.entries()].sort((a, b) => b[1] - a[1]),
  };
}
