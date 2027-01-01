use {
  std::{
    env,
    fmt::Write,
    fs,
    path::PathBuf,
  },
  toml::Value,
};

#[path = "src/repository.rs"]
mod repository;

fn main() {
  let manifest_dir = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").expect("manifest directory"));
  let root = repository::find_root(&manifest_dir).unwrap_or_else(|| {
    panic!(
      "could not find the Lexgrove repository root above {}",
      manifest_dir.display()
    )
  });
  let path = root.join("config.toml");
  println!("cargo:rerun-if-changed={}", path.display());
  let source = fs::read_to_string(&path).expect("read repository config.toml");
  let config: Value = toml::from_str(&source).expect("parse repository config.toml");
  let mut output = String::new();
  let mut names = Vec::new();
  for (name, keys) in [
    ("APP_NAME", &["application", "name"][..]),
    ("APP_SHORT", &["application", "short"]),
    ("APP_SLUG", &["application", "slug"]),
    ("APP_DESCRIPTION", &["application", "description"]),
    ("ENV_PREFIX", &["application", "env_prefix"]),
    ("AI_PROVIDER", &["application", "features", "ai-tutor", "provider"]),
    ("AI_MODEL", &["application", "features", "ai-tutor", "model"]),
    (
      "AI_LIMIT_PERIOD",
      &["application", "features", "ai-tutor", "limit", "period"],
    ),
    ("DEFAULT_NEXT_HOST", &["toolchain", "next", "development", "host"]),
    ("DEFAULT_RUST_HOST", &["toolchain", "rust", "development", "host"]),
  ] {
    let value = lookup(&config, keys)
      .as_str()
      .unwrap_or_else(|| panic!("{} must be a string", keys.join(".")));
    writeln!(output, "pub const {name}: &str = {value:?};").expect("write constant");
    names.push(name);
  }
  for (name, keys) in [
    ("BILLING_ENABLED", &["application", "features", "billing"][..]),
    ("AI_TUTOR_ENABLED", &["application", "features", "ai-tutor", "enable"]),
  ] {
    let value = lookup(&config, keys)
      .as_bool()
      .unwrap_or_else(|| panic!("{} must be a boolean", keys.join(".")));
    writeln!(output, "pub const {name}: bool = {value};").expect("write constant");
    names.push(name);
  }
  for (name, keys, kind) in [
    (
      "AI_LIMIT_REQUESTS",
      &["application", "features", "ai-tutor", "limit", "requests"][..],
      "u64",
    ),
    (
      "DEFAULT_NEXT_PORT",
      &["toolchain", "next", "development", "port"],
      "u16",
    ),
    (
      "DEFAULT_RUST_PORT",
      &["toolchain", "rust", "development", "port"],
      "u16",
    ),
  ] {
    let value = lookup(&config, keys);
    let number = value
      .as_integer()
      .and_then(|n| u64::try_from(n).ok())
      .or_else(|| value.as_str().and_then(|s| s.parse().ok()))
      .unwrap_or_else(|| panic!("{} must be a non-negative integer", keys.join(".")));
    if kind == "u16" {
      u16::try_from(number).expect("development port must fit u16");
    }
    writeln!(output, "pub const {name}: {kind} = {number};").expect("write constant");
    names.push(name);
  }
  writeln!(output, "pub mod prelude {{ pub use super::{{{}}}; }}", names.join(", ")).expect("write generated prelude");
  let output_dir = PathBuf::from(env::var_os("OUT_DIR").expect("output directory"));
  fs::write(output_dir.join("configuration.rs"), output).expect("write generated configuration");
  fs::write(output_dir.join("source-config.toml"), source).expect("write configuration test snapshot");
}

fn lookup<'a>(config: &'a Value, keys: &[&str]) -> &'a Value {
  keys.iter().fold(config, |value, key| {
    value
      .get(*key)
      .unwrap_or_else(|| panic!("missing configuration: {}", keys.join(".")))
  })
}
