use clap::{Args, Parser, Subcommand};

#[derive(Debug, Parser)]
#[command(
    name = "atcode",
    version,
    about = "Track Neovim coding time on your ATProto PDS"
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Command,
}

#[derive(Debug, Subcommand)]
pub enum Command {
    /// coding heartbeat for local db
    Beat(BeatArgs),
    ///  sync heartbeats to PDS
    Sync(SyncArgs),
    /// store ATProto handle and app password
    Login(LoginArgs),
}

#[derive(Debug, Args)]
pub struct BeatArgs {
    /// language / nvim filetype
    #[arg(long)]
    pub lang: String,

    /// project name
    #[arg(long)]
    pub project: String,

    // whether this was force pushed by a write action
    #[arg(long)]
    pub is_write: bool,
}

#[derive(Debug, Args)]
pub struct SyncArgs {
    /// idle gap threshold before splitting sessions
    #[arg(long, default_value_t = 300)]
    pub idle_timeout: i64,

    /// aggregate locally without pushing to PDS
    #[arg(long)]
    pub dry_run: bool,
}

#[derive(Debug, Args)]
pub struct LoginArgs {
    /// ATProto handle (e.g. alice.bsky.social)
    #[arg(long)]
    pub handle: String,
}
