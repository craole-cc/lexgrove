pub mod git;

pub mod __internal {
  pub mod prelude {
    pub use crate::__internal::prelude::*;
  }
}

pub mod prelude {
  pub use super::git;
}
