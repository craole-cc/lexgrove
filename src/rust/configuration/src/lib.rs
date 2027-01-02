//! Shared application defaults generated from the repository's layered configuration
//! (a `configuration/` entry file (stem `main`, `_`, `mod`, `index`, or `default`; extension `toml`, `jsonc`, `json`,
//! or `yaml`) and its sources).
//!
//! Defaults are embedded at build time; environment variables are read at runtime.

macros::export_tree! {
  root = "src/lib.rs",
  prefix = "configuration",
  merge = true,
  overrides { values(prefix = "") }
}

/// Defaults generated from the repository configuration at build time.
pub mod __generated {
  include!(concat!(env!("OUT_DIR"), "/configuration.rs"));
}

pub mod values;

#[cfg(test)]
mod repository;

pub use {
  __generated::prelude::*,
  values::prelude::*,
};

/// Common configuration exports for other workspace crates.
pub mod prelude {
  pub use crate::{
    __generated::prelude::*,
    values::prelude::*,
  };
}

#[cfg(test)]
mod tests {
  #[test]
  fn environment_key_uses_configured_prefix() {
    assert_eq!(super::env_key("EXAMPLE"), format!("{}_EXAMPLE", super::ENV_PREFIX));
    assert_eq!(super::prelude::env_key("EXAMPLE"), super::values::env_key("EXAMPLE"));
    let _: fn(&str) -> Result<String, std::env::VarError> = super::prelude::env;
    let _: fn(&str) -> Option<std::ffi::OsString> = super::prelude::env_os;
    let _: fn(&str) -> Result<String, std::env::VarError> = super::prelude::external;
    let _: fn(&str) -> Option<std::ffi::OsString> = super::prelude::external_os;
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
