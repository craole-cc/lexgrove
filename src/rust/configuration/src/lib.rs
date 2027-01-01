//! Shared application defaults generated from the repository's `config.toml`.
//!
//! Defaults are embedded at build time; environment variables are read at runtime.

include!(concat!(env!("OUT_DIR"), "/configuration.rs"));

#[cfg(test)]
mod repository;

/// Return the configured application-prefixed environment variable name.
#[must_use]
pub fn env_key(key: &str) -> String {
  format!("{ENV_PREFIX}_{key}")
}

/// Read an application-prefixed environment variable.
///
/// # Errors
/// Returns an error when the variable is absent or not valid Unicode.
pub fn env(key: &str) -> Result<String, std::env::VarError> {
  std::env::var(env_key(key))
}

/// Read an application-prefixed environment variable without requiring Unicode.
#[must_use]
pub fn env_os(key: &str) -> Option<std::ffi::OsString> {
  std::env::var_os(env_key(key))
}

/// Read an environment variable belonging to an external or legacy contract.
///
/// # Errors
/// Returns an error when the variable is absent or not valid Unicode.
pub fn external(key: &str) -> Result<String, std::env::VarError> {
  std::env::var(key)
}

/// Read an external environment variable without requiring Unicode.
#[must_use]
pub fn external_os(key: &str) -> Option<std::ffi::OsString> {
  std::env::var_os(key)
}

/// Common configuration exports for other workspace crates.
pub mod prelude {
  pub use crate::{
    AI_LIMIT_PERIOD,
    AI_LIMIT_REQUESTS,
    AI_MODEL,
    AI_PROVIDER,
    AI_TUTOR_ENABLED,
    APP_DESCRIPTION,
    APP_NAME,
    APP_SHORT,
    APP_SLUG,
    BILLING_ENABLED,
    DEFAULT_NEXT_HOST,
    DEFAULT_NEXT_PORT,
    DEFAULT_RUST_HOST,
    DEFAULT_RUST_PORT,
    ENV_PREFIX,
    env,
    env_key,
    env_os,
    external,
    external_os,
  };
}

#[cfg(test)]
mod tests {
  #[test]
  fn environment_key_uses_configured_prefix() {
    assert_eq!(super::env_key("EXAMPLE"), format!("{}_EXAMPLE", super::ENV_PREFIX));
  }

  #[test]
  fn generated_values_match_repository_configuration() {
    let source = include_str!(concat!(env!("OUT_DIR"), "/source-config.toml"));
    let config: toml::Value = toml::from_str(source).expect("valid configuration");
    assert_eq!(super::APP_NAME, config["application"]["name"].as_str().unwrap());
    assert_eq!(
      super::AI_TUTOR_ENABLED,
      config["application"]["features"]["ai-tutor"]["enable"]
        .as_bool()
        .unwrap()
    );
    assert_eq!(
      super::DEFAULT_RUST_PORT.to_string(),
      config["toolchain"]["rust"]["development"]["port"].as_str().unwrap()
    );
  }
}
