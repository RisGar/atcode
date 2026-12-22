# atcode

[![built with nix](https://builtwithnix.org/badge.svg)](https://builtwithnix.org)

coding time tracker that publishes data to an atproto PDS..

## how to setup

install this via nix or cargo.

log into your atproto PDS with `atcode login --handle <alice.bsky.social>` and an app password

## how it works

your editor (e.g. neovim with [atcode.nvim](https://tangled.org/did:plc:b7yw7qygewp5nvakcpb6jygn)) sends heartbeats for every edit action where it announces the lang and project it is currently working in.

atproto collects these heartbeats in its database.

every once in a while your editor (or you via `atcode sync`) can request to sync these heartbeats into daily summaries (UTC), which calculate the time spent on each lang in each project and save them in the db.

atproto then uses [jacquard](https://tangled.org/did:plc:6yayrzsaxqf2s6yw5i4rfycf) to send these daily summaries to your pds.

## todo

- [ ] restrict `auth.json` permissions (0600)
- [ ] prevent overlapping sync runs with a lock file
- [ ] make exit sync reliable (wait or use timer/cron)
- [ ] isolate per-day failures so one bad record cannot block sync
- [ ] prune old heartbeats and summaries
- [ ] add tests (aggregation, day boundaries, dirty days, truncation, serialization)
