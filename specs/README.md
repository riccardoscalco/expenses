# Specifications

This directory contains the living specifications for the current app state.

Historical feature specs were consolidated to keep the requirements aligned with
the implementation. When behavior changes, update these documents instead of
adding narrow one-off specs that duplicate completed work.

## Current Specs

- `app-spec.md`: product behavior, routes, user flows, and feature boundaries.
- `data-storage-spec.md`: IndexedDB, data models, settings, backup, and restore.
- `ui-system-spec.md`: shared UI conventions, themes, destructive states, and
  internationalization expectations.
- `test-spec.md`: automated test strategy and required coverage.

## Maintenance Rules

- Treat code and tests as the verification source, but keep these specs accurate
  enough to guide future work.
- Mark genuinely planned future behavior as future scope instead of describing it
  as current behavior.
- Do not keep obsolete route names, storage versions, dependencies, or UI
  libraries in specs.
- Prefer updating an existing consolidated spec over creating a new feature spec.
