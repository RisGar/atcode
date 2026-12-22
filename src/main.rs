extern crate alloc;

mod cli;
mod database;
mod heartbeat;
mod lexicons;
mod login;
mod sync;

use clap::Parser;
use clap::error::Result;
use cli::Cli;
use std::env;
use std::error::Error;
use std::path::PathBuf;

use crate::cli::Command;

fn xdg_state_dir() -> Result<PathBuf, &'static str> {
    env::var_os("XDG_STATE_HOME")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .or_else(|| env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/state")))
        .map(|base| base.join("atcode"))
        .ok_or("please set $XDG_STATE_HOME or $HOME")
}

/// create runtime only for sync & login to avoid the overhead for the often executed heartbeat
fn runtime() -> std::io::Result<tokio::runtime::Runtime> {
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
}

fn main() -> Result<(), Box<dyn Error>> {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    let state_dir = xdg_state_dir()?;
    std::fs::create_dir_all(&state_dir)?;

    let cli = Cli::parse();

    match &cli.command {
        Command::Beat(args) => heartbeat::heartbeat(state_dir, &args.lang, &args.project)?,
        Command::Sync(args) => {
            runtime()?.block_on(sync::sync(state_dir, args.idle_timeout, args.dry_run))?
        }
        Command::Login(args) => runtime()?.block_on(login::login(state_dir, &args.handle))?,
    };

    Ok(())
}
