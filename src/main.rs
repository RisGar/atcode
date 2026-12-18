mod cli;
mod database;
mod duration;
mod heartbeat;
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

fn main() -> Result<(), Box<dyn Error>> {
    let state_dir = xdg_state_dir()?;
    std::fs::create_dir_all(&state_dir)?;

    let cli = Cli::parse();

    match &cli.command {
        Command::Beat(args) => {
            println!("heartbeat");
            heartbeat::heartbeat(state_dir, &args.lang, &args.project, args.is_write)
        }
        Command::Sync(args) => {
            println!("sync");
            sync::sync(state_dir, args.idle_timeout, args.dry_run)
        }
        Command::Login(args) => {
            println!("sync");
            login::login(state_dir, &args.handle)
        }
    }
}
