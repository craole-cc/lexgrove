//! Locate the project without depending on the crate's depth or Git availability.

use std::path::Path;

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

pub fn find_root(start: &Path) -> Option<&Path> {
  start.ancestors().find(|dir| {
    ENTRY_NAMES.iter().any(|name| dir.join(".config").join(name).is_file())
      && dir.join("flake.nix").is_file()
      && dir.join("database/schema.sql").is_file()
  })
}

#[cfg(test)]
mod tests {
  use {
    super::find_root,
    std::{
      fs,
      time::SystemTime,
    },
  };

  #[test]
  fn finds_project_markers_above_nested_crates_and_ignores_decoys() {
    let root = std::env::temp_dir().join(format!(
      "lexgrove-root-test-{}-{}",
      std::process::id(),
      SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap()
        .as_nanos()
    ));
    let nested = root.join("arbitrary/depth/crate");
    fs::create_dir_all(root.join("database")).unwrap();
    fs::create_dir_all(root.join(".config")).unwrap();
    fs::create_dir_all(nested.join(".config")).unwrap();
    fs::write(root.join(".config/mod.toml"), "").unwrap();
    fs::write(root.join("flake.nix"), "").unwrap();
    fs::write(nested.join(".config/mod.toml"), "decoy").unwrap();
    assert_eq!(find_root(&nested), None);
    fs::write(root.join("database/schema.sql"), "").unwrap();
    assert_eq!(find_root(&nested), Some(root.as_path()));
    fs::remove_file(root.join(".config/mod.toml")).unwrap();
    fs::write(root.join(".config/_.toml"), "").unwrap();
    assert_eq!(find_root(&nested), Some(root.as_path()));
    fs::remove_file(root.join(".config/_.toml")).unwrap();
    fs::write(root.join(".config/main.toml"), "").unwrap();
    assert_eq!(find_root(&nested), Some(root.as_path()));
    fs::remove_file(root.join(".config/main.toml")).unwrap();
    fs::write(root.join(".config/main.yaml"), "").unwrap();
    assert_eq!(find_root(&nested), Some(root.as_path()));
    fs::remove_dir_all(root).unwrap();
  }
}
