use {
  std::{
    env,
    fmt::Write,
    fs,
    path::{
      Path,
      PathBuf,
    },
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
  let (config, _layer_paths) = resolve_layers(&root);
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
    (
      "DEFAULT_NEXT_HOST",
      &["toolchain", "typescript", "next", "development", "host"],
    ),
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
      &["toolchain", "typescript", "next", "development", "port"],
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
  let snapshot = toml::to_string(&config).expect("serialize merged configuration");
  fs::write(output_dir.join("source-config.toml"), snapshot).expect("write configuration test snapshot");
}

fn lookup<'a>(config: &'a Value, keys: &[&str]) -> &'a Value {
  keys.iter().fold(config, |value, key| {
    value
      .get(*key)
      .unwrap_or_else(|| panic!("missing configuration: {}", keys.join(".")))
  })
}

/// Per-directory entry-point filenames, highest precedence first. The first
/// one present in a folder is that folder's entry: it merges at the folder's
/// key path. Other entry-named files are ordinary stem layers.
const ENTRY_NAMES: [&str; 20] = [
  "main.toml",
  "main.jsonc",
  "main.json",
  "main.yaml",
  "_.toml",
  "_.jsonc",
  "_.json",
  "_.yaml",
  "mod.toml",
  "mod.jsonc",
  "mod.json",
  "mod.yaml",
  "index.toml",
  "index.jsonc",
  "index.json",
  "index.yaml",
  "default.toml",
  "default.jsonc",
  "default.json",
  "default.yaml",
];

fn resolve_layers(root: &Path) -> (Value, Vec<PathBuf>) {
  let config_dir = root.join("configuration");
  let master_path = ENTRY_NAMES
    .iter()
    .map(|name| config_dir.join(name))
    .find(|path| path.is_file())
    .unwrap_or_else(|| {
      panic!(
        "no configuration entry file (main, _, mod, index, default) x (toml, jsonc, json, yaml) in {}",
        config_dir.display()
      )
    });
  let master_dir = master_path.parent().expect("master directory").to_path_buf();
  println!("cargo:rerun-if-changed={}", master_path.display());
  let master = parse_layer_file(&master_path);
  let sources: Vec<String> = master
    .get("config")
    .and_then(|config| config.get("sources"))
    .and_then(Value::as_array)
    .map(|entries| {
      entries
        .iter()
        .filter_map(|entry| entry.as_str().map(ToOwned::to_owned))
        .collect()
    })
    .unwrap_or_default();
  let mut merged = master;
  let mut layer_paths = vec![master_path.clone()];
  for entry in sources.iter().rev() {
    // Templated entries (containing "{") are runtime-only.
    if entry.contains('{') {
      continue;
    }
    let path = master_dir.join(entry);
    if !path.exists() {
      continue;
    }
    if path.is_dir() {
      expand_dir(&master_path, &path, Vec::new(), &mut merged, &mut layer_paths);
    } else {
      println!("cargo:rerun-if-changed={}", path.display());
      layer_paths.push(path.clone());
      merge_value(&mut merged, parse_layer_file(&path));
    }
  }
  (merged, layer_paths)
}

/// Expand one folder into wrapped layers, lowest first. The folder's entry
/// file (first by `ENTRY_NAMES` precedence) merges at the folder's key path;
/// when it declares `sources`, that list (highest first, entries relative to
/// the folder) governs which files merge at the folder's key path and in
/// what order, instead of the alphabetical-all expansion.
fn expand_dir(master_path: &Path, dir: &Path, prefix: Vec<String>, merged: &mut Value, layer_paths: &mut Vec<PathBuf>) {
  let mut entries: Vec<PathBuf> = fs::read_dir(dir)
    .unwrap_or_else(|error| panic!("read configuration directory {}: {error}", dir.display()))
    .map(|entry| entry.expect("read configuration entry").path())
    .collect();
  entries.sort_by(|a, b| a.file_name().cmp(&b.file_name()));
  let entry_path = ENTRY_NAMES
    .iter()
    .map(|name| dir.join(name))
    .find(|path| path.is_file());
  let mut own_sources: Option<Vec<String>> = None;
  if let Some(entry) = entry_path.clone().filter(|path| path.as_path() != master_path) {
    let mut content = parse_layer_file(&entry);
    if let Some(list) = content.get("sources").and_then(Value::as_array) {
      own_sources = Some(
        list
          .iter()
          .filter_map(|item| item.as_str().map(ToOwned::to_owned))
          .collect(),
      );
      if let Value::Table(table) = &mut content {
        table.remove("sources");
      }
    }
    println!("cargo:rerun-if-changed={}", entry.display());
    layer_paths.push(entry);
    merge_value(merged, wrap_parts(&prefix, content));
  }
  if let Some(listed) = own_sources {
    for item in listed.iter().rev() {
      if item.contains('{') {
        continue;
      }
      let Some(rel_parts) = normalize_relative(item) else {
        continue;
      };
      if rel_parts.is_empty() {
        continue;
      }
      let target = rel_parts.iter().fold(dir.to_path_buf(), |acc, part| acc.join(part));
      if !target.exists() {
        continue;
      }
      if target.is_dir() {
        let mut sub_prefix = prefix.clone();
        sub_prefix.extend(rel_parts);
        expand_dir(master_path, &target, sub_prefix, merged, layer_paths);
      } else if supported_layer(&target) && Some(&target) != entry_path.as_ref() && target.as_path() != master_path {
        println!("cargo:rerun-if-changed={}", target.display());
        layer_paths.push(target.clone());
        merge_value(merged, wrap_parts(&prefix, parse_layer_file(&target)));
      }
    }
    return;
  }
  for child in entries {
    if child.is_dir() {
      let mut sub_prefix = prefix.clone();
      sub_prefix.push(
        child
          .file_name()
          .expect("configuration entry name")
          .to_string_lossy()
          .into_owned(),
      );
      expand_dir(master_path, &child, sub_prefix, merged, layer_paths);
    } else if supported_layer(&child) && Some(&child) != entry_path.as_ref() && child.as_path() != master_path {
      println!("cargo:rerun-if-changed={}", child.display());
      layer_paths.push(child.clone());
      let mut parts = prefix.clone();
      parts.push(
        child
          .file_stem()
          .expect("configuration layer stem")
          .to_string_lossy()
          .into_owned(),
      );
      merge_value(merged, wrap_parts(&parts, parse_layer_file(&child)));
    }
  }
}

/// Lexically normalise a relative entry path; `None` if it escapes its folder.
fn normalize_relative(item: &str) -> Option<Vec<String>> {
  let mut parts: Vec<String> = Vec::new();
  for segment in item.split('/') {
    match segment {
      "" | "." => {}
      ".." => {
        parts.pop()?;
      }
      other => parts.push(other.to_string()),
    }
  }
  Some(parts)
}

fn supported_layer(path: &Path) -> bool {
  matches!(
    path.extension().and_then(|extension| extension.to_str()),
    Some("toml" | "jsonc" | "json" | "yaml")
  )
}

/// Wrap a layer value at its key path: `["toolchain", "typescript", "next"]` + value ->
/// `{toolchain = {next = value}}`.
fn wrap_parts(parts: &[String], value: Value) -> Value {
  let mut wrapped = value;
  for part in parts.iter().rev() {
    let mut table = toml::Table::new();
    table.insert(part.clone(), wrapped);
    wrapped = Value::Table(table);
  }
  wrapped
}

fn parse_layer_file(path: &Path) -> Value {
  let source =
    fs::read_to_string(path).unwrap_or_else(|error| panic!("read configuration layer {}: {error}", path.display()));
  match path.extension().and_then(|e| e.to_str()) {
    Some("jsonc") => {
      let cleaned = strip_trailing_commas(&strip_json_comments(&source));
      let json: serde_json::Value = serde_json::from_str(&cleaned)
        .unwrap_or_else(|error| panic!("parse configuration layer {}: {error}", path.display()));
      json_to_toml_value(json)
    }
    Some("json") => {
      let json: serde_json::Value = serde_json::from_str(&source)
        .unwrap_or_else(|error| panic!("parse configuration layer {}: {error}", path.display()));
      json_to_toml_value(json)
    }
    Some("yaml") => {
      let yaml: serde_yaml::Value = serde_yaml::from_str(&source)
        .unwrap_or_else(|error| panic!("parse configuration layer {}: {error}", path.display()));
      yaml_to_toml_value(yaml)
    }
    _ => {
      toml::from_str(&source).unwrap_or_else(|error| panic!("parse configuration layer {}: {error}", path.display()))
    }
  }
}

fn merge_value(base: &mut Value, overlay: Value) {
  match (base, overlay) {
    (Value::Table(base_table), Value::Table(overlay_table)) => {
      for (key, value) in overlay_table {
        match base_table.get_mut(&key) {
          Some(existing) => merge_value(existing, value),
          None => {
            base_table.insert(key, value);
          }
        }
      }
    }
    (base, overlay) => *base = overlay,
  }
}

fn json_to_toml_value(json: serde_json::Value) -> Value {
  match json {
    serde_json::Value::Null => panic!("JSONC configuration layer contains null, which TOML cannot represent"),
    serde_json::Value::Bool(value) => Value::Boolean(value),
    serde_json::Value::Number(value) => value
      .as_i64()
      .map_or_else(|| Value::Float(value.as_f64().expect("JSON number")), Value::Integer),
    serde_json::Value::String(value) => Value::String(value),
    serde_json::Value::Array(values) => Value::Array(values.into_iter().map(json_to_toml_value).collect()),
    serde_json::Value::Object(values) => Value::Table(
      values
        .into_iter()
        .map(|(key, value)| (key, json_to_toml_value(value)))
        .collect(),
    ),
  }
}

fn yaml_to_toml_value(value: serde_yaml::Value) -> Value {
  match value {
    serde_yaml::Value::Null => Value::Table(toml::Table::new()),
    other => yaml_value(other),
  }
}

fn yaml_value(value: serde_yaml::Value) -> Value {
  match value {
    serde_yaml::Value::Null => {
      panic!("YAML configuration layer contains null, which TOML cannot represent")
    }
    serde_yaml::Value::Bool(value) => Value::Boolean(value),
    serde_yaml::Value::Number(value) => value
      .as_i64()
      .map_or_else(|| Value::Float(value.as_f64().expect("YAML number")), Value::Integer),
    serde_yaml::Value::String(value) => Value::String(value),
    serde_yaml::Value::Sequence(values) => Value::Array(values.into_iter().map(yaml_value).collect()),
    serde_yaml::Value::Mapping(values) => Value::Table(
      values
        .into_iter()
        .map(|(key, value)| {
          let serde_yaml::Value::String(key) = key else {
            panic!("YAML configuration keys must be strings")
          };
          (key, yaml_value(value))
        })
        .collect(),
    ),
    serde_yaml::Value::Tagged(tagged) => yaml_value(tagged.value),
  }
}

fn strip_json_comments(source: &str) -> String {
  let mut out = String::with_capacity(source.len());
  let mut chars = source.chars().peekable();
  let mut in_string = false;
  let mut escaped = false;
  while let Some(c) = chars.next() {
    if in_string {
      out.push(c);
      if escaped {
        escaped = false;
      } else if c == '\\' {
        escaped = true;
      } else if c == '"' {
        in_string = false;
      }
      continue;
    }
    match c {
      '"' => {
        in_string = true;
        out.push(c);
      }
      '/' if chars.peek() == Some(&'/') => {
        chars.next();
        for c in chars.by_ref() {
          if c == '\n' {
            out.push('\n');
            break;
          }
        }
      }
      '/' if chars.peek() == Some(&'*') => {
        chars.next();
        let mut prev = '\0';
        for c in chars.by_ref() {
          if prev == '*' && c == '/' {
            break;
          }
          if c == '\n' {
            out.push('\n');
          }
          prev = c;
        }
      }
      _ => out.push(c),
    }
  }
  out
}

fn strip_trailing_commas(source: &str) -> String {
  let chars: Vec<char> = source.chars().collect();
  let mut out = String::with_capacity(source.len());
  let mut in_string = false;
  let mut escaped = false;
  for (index, &c) in chars.iter().enumerate() {
    if in_string {
      out.push(c);
      if escaped {
        escaped = false;
      } else if c == '\\' {
        escaped = true;
      } else if c == '"' {
        in_string = false;
      }
      continue;
    }
    if c == '"' {
      in_string = true;
      out.push(c);
      continue;
    }
    if c == ',' {
      let next = chars[index + 1..].iter().find(|next| !next.is_whitespace());
      if matches!(next, Some(']') | Some('}')) {
        continue;
      }
    }
    out.push(c);
  }
  out
}
