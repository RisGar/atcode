use std::{error::Error, path::PathBuf, sync::Arc};

use jacquard::{
    client::{FileAuthStore, credential_session::CredentialSession},
    identity::JacquardResolver,
};

pub async fn login(state_dir: PathBuf, handle: &str) -> Result<(), Box<dyn Error>> {
    let password = rpassword::prompt_password("enter app password: ")?;

    let store = FileAuthStore::try_new(state_dir.join("auth.json"))?;
    let resolver = JacquardResolver::default();

    let session = CredentialSession::new(Arc::new(store), Arc::new(resolver));

    session
        .login(&handle, &password, None, None, None, None)
        .await?;

    log::info!("successfully logged into {}", &handle);

    Ok(())
}
