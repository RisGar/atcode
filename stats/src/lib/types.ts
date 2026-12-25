export interface AtprotoIdentity {
  did?: string;
  pds?: string;
}

export interface DailySummaryEntry {
  lang?: string;
  durationSeconds?: number;
}

export interface DailySummary {
  day?: string;
  entries?: DailySummaryEntry[];
}

export interface ListRecordsResponse {
  records?: { value?: DailySummary }[];
  cursor?: string;
}

export interface Stats {
  totalSeconds: number;
  activeDays: number;
  entries: number;
  lastDay: string;
  languages: [string, number][];
}
