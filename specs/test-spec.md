# Test Specification

## Status

This is the current automated testing specification for the app. It describes
the intended coverage shape, not a historical backlog of every feature spec.

## Goal

The test suite must give confidence in local-first expense behavior, persistence
contracts, route-level UI behavior, i18n, and recoverable error states.

The suite intentionally does not target pixel-perfect visual styling, service
worker installation, or full end-to-end browser coverage.

## Test Command

The standard test command is:

```sh
npm test
```

The suite uses Vitest, Testing Library, jsdom, and fake-indexeddb where IndexedDB
behavior is required.

## Utility Unit Tests

Pure utility tests should avoid routing, DOM rendering, and IndexedDB.

Covered modules:

- `src/lib/money.ts`
- `src/lib/date.ts`
- `src/lib/categories.ts`
- `src/i18n.ts`

Expected coverage:

- amount parsing accepts positive and negative integer, dot decimal, comma
  decimal, whitespace, and one decimal digit inputs;
- amount parsing rejects empty, zero, non-numeric, and overly precise inputs;
- money formatting returns currency-like values for zero and non-zero amounts;
- month keys accept only valid `YYYY-MM` values;
- ISO dates reject malformed and impossible dates;
- month range and month shifting behavior are stable;
- current-month date-limit helpers return the last local date of the current
  calendar month, including leap-year February;
- localized month and day labels render for supported languages;
- category helpers return localized default labels, user labels, unknown labels,
  active categories, and duplicate-label detection;
- browser language normalization maps Italian browser languages to `it` and all
  other languages to `en`.

## Persistence Tests

`src/lib/db.test.ts` must cover Dexie-backed behavior using fake IndexedDB.

Required coverage:

- database initialization;
- default category seeding;
- category add, rename, archive, restore, duplicate prevention, and last-active
  protection;
- category group collapsed-state persistence;
- manual expense create, list-by-month, get, update, and delete;
- optional `Expense.updatedAt` contract;
- recurring expense create, list ordering, update, delete, and conversion to
  actual expense;
- one actual expense per recurring template per selected month;
- planned expense create, list-by-month, get, update, delete, backup/restore,
  and conversion to actual expense;
- planned expense conversion only for the current planned month, with removal of
  the planned record after conversion;
- language, theme, monthly-budget, and last-backup settings;
- backup file creation, validation, and restore;
- restore rollback when inserting restored data fails.

Backup validation tests must reject malformed top-level files, invalid records,
duplicate ids, missing category references, unsupported settings, unsupported
theme values, unsupported language values, invalid timestamps, and category
invariants that would leave no active category. They must also reject invalid
monthly budget setting values.

## Page Tests

Page tests should render route-level behavior with Testing Library and mocked
data access where that keeps the test focused.

Covered pages:

- `ExpensesListPage`
- `NewExpensePage`
- `EditExpensePage`
- `EditPlannedExpensePage`
- `SettingsPage`
- `CategoriesSettingsPage`
- `RecurringExpensesSettingsPage`
- `NotFoundPage`

Required coverage:

- expenses page loading, error, empty, and populated states;
- month navigation and invalid month fallback;
- grouped expenses by category with subtotals and month total;
- monthly budget comparison hidden when no budget is configured or the budget
  cannot be loaded;
- monthly budget comparison width calculations for actual spending below, equal
  to, and above budget;
- monthly budget comparison accessible text;
- expense order inside category groups;
- collapse, expand, and persisted group state;
- human-readable expense day labels;
- recurring-generated expense badge next to the date label;
- planned expenses for current and future months;
- planned expenses hidden for past months;
- adding a current-month planned expense as an actual expense;
- no add action for future-month planned expenses;
- primary action label changing to planning for future months;
- due recurring expenses for current and future months;
- adding a current-month recurring expense as an actual expense;
- recurring add failure;
- backup reminder download success and failure;
- new expense validation, successful save feedback, form reset, and no
  automatic redirect after save;
- new expense date input exposing the last day of the current calendar month as
  its maximum selectable date;
- new expense validation allowing future dates within the current calendar month
  and rejecting dates in later months;
- future-month planned expense creation without a date field, successful save
  feedback, form reset, and no actual expense creation;
- no-active-category handling on the new expense page;
- edit expense load, not-found, validation, update, delete, and navigation;
- edit expense validation enforcing the same current-calendar-month date limit
  used by new manual expenses;
- edit planned expense load, not-found, validation, update, delete,
  hidden-current-category handling, and navigation;
- settings language, theme, and monthly budget persistence behavior;
- settings monthly budget clearing, validation, and save-error behavior;
- settings backup download, restore file validation, confirmation dialog,
  successful restore, and restore failure;
- category management add, rename, archive, restore, and error handling;
- recurring expense management create, edit, delete, validation, and error
  handling;
- unknown route recovery through the not-found page.

## i18n Expectations

Tests should assert both English and Italian for representative flows, especially
where text is user-facing and generated from data:

- default category labels;
- validation messages;
- month and day labels;
- settings labels;
- not-found copy.

## UI Testing Boundaries

Tests may assert semantic structure, roles, labels, enabled or disabled state,
and visible copy.

Tests should avoid asserting Tailwind class strings unless the class is part of a
critical behavioral contract that cannot be observed semantically.
