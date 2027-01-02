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

fn resolve_layers(root: &Path) -> (Value, Vec<PathBuf>) {
  let master_path = root.join(".config").join("main.toml");
  let master_dir = master_path.parent().expect("master directory");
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
      let mut files = Vec::new();
      collect_files(&path, &mut files);
      for file in files {
        if file == master_path {
          continue;
        }
        println!("cargo:rerun-if-changed={}", file.display());
        layer_paths.push(file.clone());
        merge_value(&mut merged, wrap_layer(&path, &file));
      }
    } else {
      println!("cargo:rerun-if-changed={}", path.display());
      layer_paths.push(path.clone());
      merge_value(&mut merged, parse_layer_file(&path));
    }
  }
  (merged, layer_paths)
}

fn collect_files(dir: &Path, out: &mut Vec<PathBuf>) {
  let mut entries: Vec<PathBuf> = fs::read_dir(dir)
    .unwrap_or_else(|error| panic!("read configuration directory {}: {error}", dir.display()))
    .map(|entry| entry.expect("read configuration entry").path())
    .collect();
  entries.sort_by(|a, b| a.file_name().cmp(&b.file_name()));
  for entry in entries {
    if entry.is_dir() {
      collect_files(&entry, out);
    } else if matches!(entry.extension().and_then(|e| e.to_str()), Some("toml" | "jsonc")) {
      out.push(entry);
    }
  }
}

/// A folder file's key path is its directory path below the folder plus its
/// file stem: `toolchain/next/commands.toml` -> `toolchain.next.commands`.
fn wrap_layer(folder: &Path, file: &Path) -> Value {
  let relative = file.strip_prefix(folder).expect("layer file inside its folder");
  let mut parts: Vec<String> = Vec::new();
  if let Some(parent) = relative.parent() {
    for component in parent.components() {
      if let std::path::Component::Normal(part) = component {
        parts.push(part.to_string_lossy().into_owned());
      }
    }
  }
  parts.push(
    file
      .file_stem()
      .expect("layer file stem")
      .to_string_lossy()
      .into_owned(),
  );
  let mut value = parse_layer_file(file);
  for part in parts.iter().rev() {
    let mut table = toml::Table::new();
    table.insert(part.clone(), value);
    value = Value::Table(table);
  }
  value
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
