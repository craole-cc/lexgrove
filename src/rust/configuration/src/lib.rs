//! Shared application defaults generated from the repository's `config.toml`.
//!
//! Defaults are embedded at build time; environment variables are read at runtime.

/// Defaults generated from the repository configuration at build time.
pub mod __generated {
  include!(concat!(env!("OUT_DIR"), "/configuration.rs"));
}

mod values;

#[cfg(test)]
mod repository;

pub use {
  __generated::prelude::*,
  values::{
    env,
    env_key,
    env_os,
    external,
    external_os,
  },
};

/// Common configuration exports for other workspace crates.
pub mod prelude {
  pub use crate::{
    __generated::prelude::*,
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
    assert_eq!(super::__generated::prelude::APP_NAME, super::prelude::APP_NAME);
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
