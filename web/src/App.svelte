<script lang="ts">
  import { onMount } from "svelte";
  import {
    Calendar,
    Clock,
    Code,
    Folder,
    LoaderCircle,
    Search,
    Timer,
    TrendingUp,
  } from "@lucide/svelte";

  import { Badge } from "$lib/components/ui/badge/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "$lib/components/ui/card/index.js";
  import { Input } from "$lib/components/ui/input/index.js";

  type AtprotoIdentityStrict = {
    did: `did:${"plc" | "web"}:${string}`;
    handle: `${string}.${string}`;
    pds: `https://${string}`;
    signing_key: `z${string}`;
  };

  type DailySummaryEntry = {
    lang: string;
    project: string;
    durationSeconds: number;
    heartbeatCount: number;
  };

  type DailySummary = {
    $type: "org.rishab.atcode.dailySummary";
    day: string;
    totalDurationSeconds: number;
    entries: DailySummaryEntry[];
    updatedAt: string;
  };

  type AggregateStat = {
    name: string;
    seconds: number;
    heartbeats: number;
  };

  const collection = "org.rishab.atcode.dailySummary";

  let handle = $state("");
  let summaries = $state<DailySummary[]>([]);
  let loading = $state(false);
  let error = $state("");

  function formatDuration(seconds: number) {
    if (seconds < 60) return `${seconds}s`;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  }

  function formatCount(value: number) {
    return new Intl.NumberFormat().format(value);
  }

  function formatDay(day: string) {
    const date = new Date(`${day}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return day;
    return date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  }

  function aggregate(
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

  async function resolveHandle(handle: string) {
    const res = await fetch(
      `https://slingshot.microcosm.blue/xrpc/com.bad-example.identity.resolveMiniDoc?identifier=${handle}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    return (await res.json()) as AtprotoIdentityStrict;
  }

  async function getSummaries(
    did: AtprotoIdentityStrict["did"],
    pds: AtprotoIdentityStrict["pds"],
  ) {
    const allSummaries: DailySummary[] = [];
    let cursor: string | undefined;

    do {
      const url = new URL(`${pds}/xrpc/com.atproto.repo.listRecords`);
      url.searchParams.set("repo", did);
      url.searchParams.set("collection", collection);
      url.searchParams.set("limit", "100");
      if (cursor) url.searchParams.set("cursor", cursor);

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const data = await res.json();

      allSummaries.push(...data.records.map((r: { value: DailySummary }) => r.value));
      cursor = data.cursor;
    } while (cursor);

    return allSummaries;
  }

  async function loadSummaries() {
    const input = handle.trim();
    if (!input) {
      error = "Enter an ATProto handle first.";
      return;
    }

    loading = true;
    error = "";
    try {
      const identity = await resolveHandle(input);
      summaries = await getSummaries(identity.did, identity.pds);

      const url = new URL(window.location.href);
      url.searchParams.set("handle", input);
      window.history.replaceState(null, "", url);
    } catch (e) {
      summaries = [];
      error = e instanceof Error ? e.message : String(e);
    } finally {
      loading = false;
    }
  }

  const totalSeconds = $derived(
    summaries.reduce((total, day) => total + day.totalDurationSeconds, 0),
  );
  const totalHeartbeats = $derived(
    summaries.reduce(
      (total, day) => total + day.entries.reduce((count, entry) => count + entry.heartbeatCount, 0),
      0,
    ),
  );
  const activeDays = $derived(summaries.length);
  const dailyAverage = $derived(activeDays > 0 ? Math.round(totalSeconds / activeDays) : 0);
  const languageStats = $derived(
    aggregate(
      summaries.flatMap((day) =>
        day.entries.map((entry) => ({
          name: entry.lang,
          seconds: entry.durationSeconds,
          heartbeats: entry.heartbeatCount,
        })),
      ),
    ),
  );
  const projectStats = $derived(
    aggregate(
      summaries.flatMap((day) =>
        day.entries.map((entry) => ({
          name: entry.project,
          seconds: entry.durationSeconds,
          heartbeats: entry.heartbeatCount,
        })),
      ),
    ),
  );
  const sortedDays = $derived([...summaries].sort((a, b) => b.day.localeCompare(a.day)));
  const maxDaySeconds = $derived(Math.max(1, ...sortedDays.map((day) => day.totalDurationSeconds)));
  const maxLanguageSeconds = $derived(Math.max(1, ...languageStats.map((stat) => stat.seconds)));
  const maxProjectSeconds = $derived(Math.max(1, ...projectStats.map((stat) => stat.seconds)));

  onMount(() => {
    const queryHandle = new URLSearchParams(window.location.search).get("handle")?.trim();
    if (queryHandle) {
      handle = queryHandle;
      void loadSummaries();
    }
  });

  import { LANGUAGE_COLOURS, LANGUAGE_COLOUR_FALLBACK } from "$lib/language-colors";
  const languageColour = (name: string) =>
    LANGUAGE_COLOURS[name] ?? LANGUAGE_COLOURS[name.toLowerCase()] ?? LANGUAGE_COLOUR_FALLBACK;
</script>

<svelte:head>
  <title>atcode — coding stats</title>
</svelte:head>

<main class="min-h-screen bg-background">
  <div class="mx-auto max-w-6xl space-y-8 px-6 py-10">
    <header class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <Badge variant="secondary">ATProto</Badge>
          <span class="text-muted-foreground font-mono text-xs">{collection}</span>
        </div>
        <h1 class="text-3xl font-semibold tracking-tight">Coding stats</h1>
        <p class="text-muted-foreground text-sm">Daily coding activity published to your PDS.</p>
      </div>

      <form
        class="flex w-full max-w-md gap-2"
        onsubmit={(e) => {
          e.preventDefault();
          void loadSummaries();
        }}
      >
        <div class="relative flex-1">
          <Search
            class="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          />
          <Input
            class="pl-8"
            placeholder="ATProto handle"
            aria-label="ATProto handle"
            bind:value={handle}
          />
        </div>
        <Button type="submit" disabled={loading}>
          {#if loading}
            <LoaderCircle class="animate-spin" />
          {/if}
          {loading ? "Loading" : "Load"}
        </Button>
      </form>
    </header>

    {#if error}
      <Card class="border-destructive/40">
        <CardHeader>
          <CardTitle>Could not load summaries</CardTitle>
          <CardDescription class="text-destructive">{error}</CardDescription>
        </CardHeader>
      </Card>
    {/if}

    {#if loading && summaries.length === 0}
      <Card>
        <CardContent class="flex items-center justify-center gap-2 py-16 text-sm">
          <LoaderCircle class="size-4 animate-spin" />
          Loading coding stats…
        </CardContent>
      </Card>
    {:else if summaries.length === 0}
      <Card>
        <CardContent class="flex flex-col items-center gap-3 py-16 text-center">
          <div class="bg-muted rounded-full p-3">
            <Code class="text-muted-foreground size-6" />
          </div>
          <div class="space-y-1">
            <p class="font-medium">No summaries loaded</p>
            <p class="text-muted-foreground text-sm">Enter your ATProto handle and press Enter.</p>
          </div>
        </CardContent>
      </Card>
    {:else}
      <section class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>Total time</CardDescription>
            <Clock class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatDuration(totalSeconds)}</p>
            <p class="text-muted-foreground mt-1 text-xs">across all days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>Active days</CardDescription>
            <Calendar class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatCount(activeDays)}</p>
            <p class="text-muted-foreground mt-1 text-xs">days with activity</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>Heartbeats</CardDescription>
            <Timer class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatCount(totalHeartbeats)}</p>
            <p class="text-muted-foreground mt-1 text-xs">recorded edits</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>Daily average</CardDescription>
            <TrendingUp class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatDuration(dailyAverage)}</p>
            <p class="text-muted-foreground mt-1 text-xs">per active day</p>
          </CardContent>
        </Card>
      </section>

      <section class="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div class="flex items-center gap-2">
              <Code class="text-muted-foreground size-4" />
              <CardTitle>Languages</CardTitle>
            </div>
            <CardDescription>Time spent per language</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            {#each languageStats as stat}
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="font-medium">{stat.name}</span>
                  <div class="text-muted-foreground flex items-center gap-2">
                    <span>{formatDuration(stat.seconds)}</span>
                    <Badge variant="secondary">{formatCount(stat.heartbeats)}</Badge>
                  </div>
                </div>
                <div class="bg-muted h-2 overflow-hidden rounded-full">
                  <div
                    class="bg-primary h-full rounded-full"
                    style="width: {Math.max(
                      4,
                      (stat.seconds / maxLanguageSeconds) * 100,
                    )}%; background-color: {languageColour(stat.name)}"
                  ></div>
                </div>
              </div>
            {/each}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div class="flex items-center gap-2">
              <Folder class="text-muted-foreground size-4" />
              <CardTitle>Projects</CardTitle>
            </div>
            <CardDescription>Time spent per project</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            {#each projectStats as stat}
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="font-medium">{stat.name}</span>
                  <div class="text-muted-foreground flex items-center gap-2">
                    <span>{formatDuration(stat.seconds)}</span>
                    <Badge variant="secondary">{formatCount(stat.heartbeats)}</Badge>
                  </div>
                </div>
                <div class="bg-muted h-2 overflow-hidden rounded-full">
                  <div
                    class="bg-primary h-full rounded-full"
                    style="width: {Math.max(4, (stat.seconds / maxProjectSeconds) * 100)}%"
                  ></div>
                </div>
              </div>
            {/each}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <div class="flex items-center gap-2">
            <Calendar class="text-muted-foreground size-4" />
            <CardTitle>Daily activity</CardTitle>
          </div>
          <CardDescription>Most recent coding days first</CardDescription>
        </CardHeader>
        <CardContent class="space-y-5">
          {#each sortedDays as day}
            <div class="space-y-2">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div class="space-y-1.5">
                  <div class="flex items-center gap-2">
                    <span class="font-medium">{formatDay(day.day)}</span>
                    <Badge variant="outline">{formatDuration(day.totalDurationSeconds)}</Badge>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    {#each day.entries as entry}
                      <Badge variant="secondary">
                        {entry.lang} · {entry.project} · {formatDuration(entry.durationSeconds)}
                      </Badge>
                    {/each}
                  </div>
                </div>
                <span class="text-muted-foreground text-xs whitespace-nowrap">
                  {formatCount(
                    day.entries.reduce((count, entry) => count + entry.heartbeatCount, 0),
                  )}
                  heartbeats
                </span>
              </div>
              <div class="bg-muted h-2 overflow-hidden rounded-full">
                <div
                  class="bg-primary h-full rounded-full"
                  style="width: {Math.max(4, (day.totalDurationSeconds / maxDaySeconds) * 100)}%"
                ></div>
              </div>
            </div>
          {/each}
        </CardContent>
      </Card>
    {/if}
  </div>
</main>
