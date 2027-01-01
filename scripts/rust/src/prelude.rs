pub mod __internal {
  pub mod prelude {
    pub use {
      crate::prelude::*,
      clap::{
        Args,
        Parser,
        Subcommand,
      },
      miette::Diagnostic,
      std::{
        env,
        io::{
          Error as IOError,
          ErrorKind as IOErrorKind,
          stderr,
        },
        path::PathBuf,
        process::{
          Command,
          Stdio,
        },
        result::Result as StdResult,
        str::FromStr,
      },
      thiserror::Error as ThisError,
    };
  }
}

pub mod __external {
  pub use crate::{
    commands::prelude::*,
    error::{
      Error,
      Report,
      Result,
    },
    utils::prelude::*,
  };
}

pub use __external as prelude;
