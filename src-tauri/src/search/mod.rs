//! Workspace search: a cached file index, fuzzy file names and full-text content search.

pub mod content;
pub mod fuzzy;
pub mod index;

pub use index::SearchIndex;
