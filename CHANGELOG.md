# Changelog

## 2.3.1

- Update the Symitar connector used for validation.

## 2.3.0

- Adopt pipelines-core 2.1.0 and Node 24 types. Use Symitar in connection logs and distinguish logout warnings from task failures.

## 2.2.4

- Update to pipelines-core 2.0.5 and Symitar 1.31.6, with compiled preservation rules and indexed exact-name matching for large synchronization scopes.
- Rebuild the committed Action bundle from the published dependencies. Ordered exclusion semantics, directory scans, and checksum verification remain unchanged.

## 2.2.3

- Use pipelines-core 2.0.4 and Symitar 1.31.5, removing the default 1 MiB validation source budget and 32-include cap.
- Allow five minutes for each native validation/install compiler exchange, include compiler timing in debug traces, and bound temporary-file cleanup per file. Other operation deadlines remain unchanged.
- Rebuild the bundled Action with the published dependencies.

## 2.2.2

- Update the glob override to 14.0.6 to resolve both dependency audit advisories.
- Use Symitar 1.31.4 for hardened Quest startup and configured SFTP channel deadlines; remove the local SDK patch.

- Use pipelines-core 2.0.3 for masked Quest protocol tracing when debug is enabled.
- Report structured Quest failure codes and operation outcomes.


## v2.2.1

- Fix connections to hosts with direct SYM startup menus using Symitar 1.31.2.
- Update vulnerable dependencies and check dependency security in CI.

## v2.2.0

- Use the shared Symitar connector over SSH; accept legacy connection and application-port inputs as no-ops in v2.2.
- Require unattended host trust and both SSH and Symitar credentials; fail without connector fallback or authentication retries.
- Adopt shared checksum comparisons and verified synchronization behavior from core v2.0 / Symitar SDK v1.30.0.
- Preserve existing input names, list parsing, GitHub step outputs, and branch/PR handling. Live integration uses the Symitar connector on trusted branch pushes and manual dispatch, with simulated licensing, fail-fast scenarios, and timing evidence.



## v2.0.0

The validation logic is no longer implemented in this repository. It now comes
from [`@libum-llc/pipelines-core`](https://github.com/libum-llc/poweron-pipelines/tree/main/packages/core),
the host-agnostic package shared with the PowerOn Pipelines Azure DevOps
extension and `synchronize-symitar-action`, and this repo holds only the
GitHub-specific wiring around it. `src/validator.ts` and `src/subscription.ts`
are gone along with their suites.

The major bump is that swap, not the interface. **Almost every v1 workflow
keeps working unchanged** — the two items below are the exceptions.

### Breaking changes

1. **`target-branch` takes a bare branch name.** `origin/main` and
   `refs/heads/main` are rejected with an `InputError` rather than accepted and
   rewritten. Use `target-branch: main`, or omit the input entirely — on
   `pull_request` events it defaults to the base branch automatically.

2. **`debug` is strict.** It is parsed with `@actions/core`'s
   `getBooleanInput`, which accepts only `true`, `True`, `TRUE`, `false`,
   `False` and `FALSE`. v1 compared the raw string to `'true'`, so every other
   spelling silently meant `false`. `debug: yes`, `debug: 1` and `debug: on`
   now fail the step instead of being read as `false`, and `debug: TRUE` flips
   from off to on.

### Also changed

- **`files-validated` / `files-passed` / `files-failed` are not published when
  a run aborts before validation completes** — a bad input, a failed API-key
  check, a connection failure. v1 set them regardless. They *are* still
  published when the step fails because PowerOns were invalid, which is the
  case most workflows read.
- **`symitar-app-port` is required up front when `connection-type` is
  `https`.** It was previously discovered missing only after the API-key check.
  `ssh` runs are unaffected — they never read it.
- **`sym-number` is bounded** to a whole number between 0 and 999. Values like
  `-627`, `627.5` and `1e6` previously reached the Symitar client unchecked.
- **A shallow checkout now fails with an actionable message** naming
  `fetch-depth: 0`, instead of git's unexplained `Command failed`.
- **A tag or release run warns** that it resolved no branch-shaped ref and will
  validate nothing, rather than silently reporting `0/0/0` and exiting green.

### Explicitly unchanged

These were changed during development and reverted before release, because
neither break bought anything:

- **`connection-type` still defaults to `ssh`.** It briefly defaulted to
  `https` to match the Azure DevOps task, which would have broken every v1
  workflow that relied on the default and set no `symitar-app-port`.
- **List inputs still accept commas, newlines and YAML block sequences.**
  `validate-ignore` and `preserve-server-files` are parsed exactly as v1
  parsed them. A comma-only parser would not have errored on a multi-line
  value — it would have produced one entry matching nothing, silently
  un-ignoring and un-preserving files.

### Fixed

- The first 8 characters of the API key were printed on an authentication
  failure. `core.setSecret` does not mask substrings, so real keys reached this
  public repository's logs.
- A `poweron-directory` without a trailing slash concatenated into filenames
  (`REPWRITERSPECS` + `FOO.PO` → `REPWRITERSPECSFOO.PO`).
- `connection-type` was never validated, so a typo such as `htpps` silently ran
  the SSH path.
- Renamed PowerOns escaped validation: `git diff --name-status` reports a
  rename as `R100\tOLD\tNEW`, and the parser took the deleted source path.
- The action could hang after logging success — observed live as a 14-minute
  hang until the job timeout — because nothing forced process teardown once the
  Symitar client left a handle on the event loop.
