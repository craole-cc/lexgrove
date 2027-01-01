//! Access application and external environment variables at runtime.

use {
  crate::ENV_PREFIX,
  macros::export_module,
};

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

export_module!(values);
