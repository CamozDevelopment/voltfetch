# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-04-01

### Added

- **`fetch` option** on `createClient` and per-request override—injection for tests, proxies, and custom runtimes.
- **Axios-style ergonomics**: `params` (merged after `query`), `data` (alias for `body`), `paramsSerializer`, **`interceptors`** (`request` / `response` / `error`) merged before `hooks`.
- **`jsonStripUndefined`** to omit `undefined` keys from JSON bodies (plain objects).
- **`buildRequestUrl`**, **`mergeQueryLayers`**, **`stripUndefinedDeep`**, and related URL/query exports for tooling and logging.
- **SECURITY.md**, **CONTRIBUTING.md**, and **GitHub Actions CI**.

### Changed

- `resolveUrl` now accepts a single optional query object with `defaultQuery`, `query`, `params`, and `paramsSerializer`.

## [0.1.0] - 2026-04-01

### Added

- Initial public API: `createClient`, `VoltFetchError`, retries, timeouts, memory cache, dedupe, security options, hooks, ESM build.

[0.2.0]: https://github.com/CamozDevelopment/voltfetch/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/CamozDevelopment/voltfetch/releases/tag/v0.1.0
