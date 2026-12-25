export type AtprotoIdentityStrict = {
  did: `did:${"plc" | "web"}:${string}`;
  handle: `${string}.${string}`;
  pds: `https://${string}`;
  signing_key: `z${string}`;
};

export type DailySummaryEntry = {
  lang: string;
  project: string;
  durationSeconds: number;
  heartbeatCount: number;
};

export type DailySummary = {
  $type: "org.rishab.atcode.dailySummary";
  day: string;
  totalDurationSeconds: number;
  entries: DailySummaryEntry[];
  updatedAt: string;
};

export type AggregateStat = {
  name: string;
  seconds: number;
  heartbeats: number;
};
