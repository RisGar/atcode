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
  import ArrowUpRightIcon from "@lucide/svelte/icons/arrow-up-right";
  import { Input } from "$lib/components/ui/input/index.js";
  import { collection, getSummaries, resolveHandle } from "$lib/atproto";
  import { formatCount, formatDay, formatDuration } from "$lib/format";
  import { languageColour } from "$lib/language";
  import { aggregate } from "$lib/stats";
  import type { DailySummary } from "$lib/types";

  let handle = $state("");
  let summaries = $state<DailySummary[]>([]);
  let loading = $state(false);
  let error = $state("");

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
</script>

<svelte:head>
  <title>atcode – coding stats</title>
</svelte:head>

<main class="min-h-screen bg-background">
  <div class="mx-auto max-w-6xl space-y-8 px-6 py-10">
    <header class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div class="space-y-1">
        <div class="flex items-center gap-2">
          <Badge href="https://atproto.com" variant="secondary">
            ATProto <ArrowUpRightIcon data-icon="inline-end" />
          </Badge>
          <span class="text-muted-foreground text-xs">{collection}</span>
        </div>
        <h1 class="text-3xl font-semibold tracking-tight">Coding stats</h1>
        <p class="text-muted-foreground text-sm">coding activity published to your PDS</p>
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
          <CardTitle>could not load summaries</CardTitle>
          <CardDescription class="text-destructive">{error}</CardDescription>
        </CardHeader>
      </Card>
    {/if}

    {#if loading && summaries.length === 0}
      <Card>
        <CardContent class="flex items-center justify-center gap-2 py-16 text-sm">
          <LoaderCircle class="size-4 animate-spin" />
          loading coding stats…
        </CardContent>
      </Card>
    {:else if summaries.length === 0}
      <Card>
        <CardContent class="flex flex-col items-center gap-3 py-16 text-center">
          <div class="bg-muted rounded-full p-3">
            <Code class="text-muted-foreground size-6" />
          </div>
          <div class="space-y-1">
            <p class="font-medium">no summaries loaded</p>
            <p class="text-muted-foreground text-sm">enter your ATProto handle and press enter</p>
          </div>
        </CardContent>
      </Card>
    {:else}
      <section class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>total time</CardDescription>
            <Clock class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatDuration(totalSeconds)}</p>
            <p class="text-muted-foreground mt-1 text-xs">across all days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>active days</CardDescription>
            <Calendar class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatCount(activeDays)}</p>
            <p class="text-muted-foreground mt-1 text-xs">days with activity</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>heartbeats</CardDescription>
            <Timer class="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <p class="text-2xl font-semibold">{formatCount(totalHeartbeats)}</p>
            <p class="text-muted-foreground mt-1 text-xs">recorded edits</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader class="flex flex-row items-center justify-between">
            <CardDescription>daily average</CardDescription>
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
            <CardDescription>time spent per language</CardDescription>
          </CardHeader>
          <CardContent
            class="max-h-[21.75rem] snap-y snap-mandatory space-y-4 overflow-y-auto pr-1"
          >
            {#each languageStats as stat}
              <div class="flex h-9 snap-start flex-col justify-between">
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
              <CardTitle>projects</CardTitle>
            </div>
            <CardDescription>time spent per project</CardDescription>
          </CardHeader>
          <CardContent
            class="max-h-[21.75rem] snap-y snap-mandatory space-y-4 overflow-y-auto pr-1"
          >
            {#each projectStats as stat}
              <div class="flex h-9 snap-start flex-col justify-between">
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
            <CardTitle>daily activity</CardTitle>
          </div>
          <CardDescription>most recent coding days first</CardDescription>
        </CardHeader>
        <CardContent class="max-h-96 snap-y snap-mandatory space-y-5 overflow-y-auto pr-1">
          {#each sortedDays as day}
            <div class="space-y-2 snap-start">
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

    <footer class="text-muted-foreground text-xs">
      <a
        href="https://tangled.org/did:plc:7skyopptekm4xj35paq3yaso"
        target="_blank"
        rel="noopener noreferrer"
        class="hover:text-foreground inline-flex items-center gap-1.5 underline underline-offset-4 transition-colors"
      >
        <svg class="size-4 shrink-0" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <path
            fill-rule="evenodd"
            clip-rule="evenodd"
            d="M15.0788 2.28032C17.1268 0.00211406 20.6953 -0.671906 23.4196 0.727584C25.4977 1.72302 26.9835 3.8 27.3444 6.0645C29.3219 6.85907 30.9877 8.48006 31.6413 10.5372C32.0782 11.8105 32.0922 13.2131 31.8092 14.5206C31.3035 16.5612 29.8673 18.2986 28.0084 19.2481C28.0129 19.6112 29.2035 22.2301 29.0045 24.2061C28.9609 26.6763 27.3985 29.0172 25.2321 30.1543C23.9679 30.8944 22.4694 30.8808 21.0963 30.8663C20.0561 30.8577 19.2621 30.5546 18.401 30.0274C17.1663 29.3758 16.2235 28.281 15.5495 27.0743C14.4787 28.4068 13.0472 29.2151 11.445 29.6719C10.7627 29.8706 9.56729 30.0724 7.58658 29.3526C4.73221 28.3907 2.65311 25.4114 2.88931 22.376C2.84608 21.1179 3.30358 19.8829 3.95181 18.8213C2.2223 17.8903 0.81231 16.3268 0.272122 14.4102C-0.0560871 13.3608 -0.042258 12.2301 0.0787624 11.1514C0.512215 8.6045 2.41664 6.38944 4.8688 5.59282C5.84756 3.3558 7.98326 1.68746 10.403 1.3477C12.0097 1.1233 13.6731 1.46128 15.0788 2.28032ZM17.779 9.11821C16.3306 10.5997 15.0034 10.5502 13.7213 9.37602C13.4332 9.1121 12.8825 10.9869 10.9528 9.92485C9.84421 10.8565 8.98497 11.7535 8.22329 13.044C7.48328 14.4349 6.70817 15.6702 6.64126 17.1807C6.60915 18.0637 7.29704 18.9888 8.22915 18.917C9.16076 19.0005 9.79525 18.0813 10.5006 17.6993L10.5856 18.6377C10.6828 19.5863 10.8279 20.5568 11.1393 21.459C11.616 23.0157 13.2948 24.0049 14.8834 23.7784C14.9926 23.7698 15.1628 23.7557 15.1725 23.7549C16.9248 23.5592 18.0743 22.0265 18.9665 20.6465C19.3881 20.018 19.7099 19.3145 20.0299 18.6456L20.1833 18.8028C20.5377 19.1984 20.8792 19.7672 21.4538 19.917C22.1452 20.133 22.9561 19.9581 23.3795 19.3282C24.1897 17.8124 23.7908 15.9829 23.319 14.4122C23.0284 13.51 22.6469 12.5839 21.9215 11.9444C22.0761 10.8499 21.4296 9.73796 20.5104 9.16508C19.727 9.79163 18.5348 9.78843 17.779 9.11821ZM16.2057 13.667C16.6784 13.0198 17.8313 13.2694 17.8825 14.0997C17.8486 14.935 17.4658 15.7669 17.5114 16.6329C17.4122 17.3559 17.5832 18.1682 17.2643 18.8291C17.0027 19.1947 16.4701 19.3014 16.0827 19.1065C15.2305 18.5826 15.6402 17.4451 15.6061 16.6192C15.6909 15.6226 15.759 14.575 16.2057 13.667ZM12.443 13.7022C13.1652 13.1972 14.1479 14.0622 13.8063 14.8565C13.4421 15.8602 13.6814 16.9569 13.6891 17.9747C13.5512 18.5751 12.9104 18.8937 12.36 18.6299C11.5577 18.1929 11.812 17.0943 11.6862 16.3301C11.7906 15.4453 11.7044 14.3227 12.443 13.7022Z"
          />
        </svg>
        source
      </a>
    </footer>
  </div>
</main>
