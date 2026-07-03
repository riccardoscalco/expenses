# Family Expenses App Specification

## Status

This is the current product specification for the local-first family expenses app.
Feature-specific historical specs have been consolidated here and in the related
technical specs in this directory.

## Goal

The application lets users record, review, organize, and protect family expense
data from a browser or installed PWA without a backend.

The app is local-first. All user data is stored in the browser's IndexedDB
database, and users are responsible for downloading backup files when they want
portable copies of their data.

## Technology Stack

- Vite
- React
- TypeScript
- Tailwind CSS v4
- Local reusable UI components in `src/components/ui`
- Dexie over IndexedDB
- i18next and react-i18next
- lucide-react icons

The project does not currently use shadcn/ui. Shared UI primitives are owned in
the repository.

## Routes

The application shell owns these routes:

- `/` redirects to `/expenses`.
- `/expenses` shows the selected month's expenses. Without a query string, it
  shows the current month.
- `/expenses?month=YYYY-MM` shows a specific month.
- `/expenses/new` creates a manual expense.
- `/expenses/new?fromMonth=YYYY-MM` creates a manual expense and can return the
  user to the originating month. When `fromMonth` is a future month, the page
  creates a planned expense for that month instead.
- `/expenses/:expenseId/edit` edits or deletes an existing expense.
- `/expenses/:expenseId/edit?fromMonth=YYYY-MM` preserves the originating month
  for return navigation.
- `/planned-expenses/:plannedExpenseId/edit` edits or deletes an existing
  planned expense.
- `/planned-expenses/:plannedExpenseId/edit?fromMonth=YYYY-MM` preserves the
  originating month for return navigation.
- `/settings` shows app settings and links to management pages.
- `/settings/categories` manages expense categories.
- `/settings/recurring-expenses` manages recurring expense templates.
- unknown routes render the in-app not-found page.

Routes are not localized.

## Expense Review

The expenses page is the primary screen. It must show:

- the selected month label;
- previous and next month navigation;
- a settings action;
- an add-expense action;
- the month total;
- the monthly budget comparison when a budget is configured;
- planned expenses when relevant;
- due recurring expenses when relevant;
- grouped actual expenses;
- a backup reminder section.

The `month` query parameter must use `YYYY-MM`. Invalid or absent values fall
back to the current month.

Actual expenses are grouped by category. Each category group shows:

- category label;
- category subtotal;
- collapse or expand control;
- expense rows when expanded.

Expense rows show:

- human-readable day labels;
- a recurring-expense badge next to the day label for expenses generated from
  recurring templates;
- note when present;
- amount;
- edit action.

The month total always represents all visible actual expenses for the selected
month, regardless of collapsed group state.

When a positive monthly budget is configured, the month-total section also shows
a comparison between the selected month's actual expense total and the global
monthly budget. The chart must not change the month-total calculation. Recurring
expense templates do not count toward actual spending unless they have been
converted into actual expense records.

When no budget is configured, or when the budget cannot be loaded, the chart is
not shown and the expenses page continues to render the normal month-total
section.

The selected month controls the primary creation action:

- past and current months use `Add expense`;
- future months use `Plan expense`.

Empty, loading, and recoverable error states must render inside the normal app
UI.

## Manual Expense Creation

The new-expense page lets users create actual expenses with:

- amount;
- category;
- date;
- optional note.

The form must validate required and malformed fields before saving. If no active
categories exist, the page must direct users to manage categories instead of
saving an invalid expense.

Manual expense dates must not be later than the last day of the current calendar
month. The date field should expose that same upper bound through the native
browser date input when possible, so users cannot browse or select dates in
later months from the picker. Application validation must still enforce the
limit before saving because browser controls can be bypassed. Dates later in the
current month are allowed so users can account for imminent expenses in the
current monthly budget. Dates in later months must be handled through planned
expenses instead. The validation message for later-month manual expense dates
must explain that the date must be within the current month, rather than using a
generic invalid-date message.

When a save succeeds:

- the app shows success feedback with the result-oriented text `Expense added`;
- the form resets and remains ready for another expense;
- the user is not automatically redirected to the expenses list;
- `createdAt` is set;
- `updatedAt` is not set for a newly created manual expense.

The submit button must prevent duplicate submissions while persistence is in
progress.

## Planned Expenses

Planned expenses are one-off records attached to a specific month. They are
stored separately from actual expenses and recurring templates, and they do not
affect monthly totals until explicitly converted into actual expenses.

A future month is any selected month after the current calendar month. For
future months:

- the primary creation action is `Plan expense`;
- the creation form asks for amount, category, and optional note, but not date;
- the planned month is the originating selected month;
- planned expenses for the selected month appear in a separate `Planned
  expenses` section;
- planned expenses can be edited or deleted;
- planned expenses cannot be converted into actual expenses;
- planned and recurring items do not contribute to the month total.

For the current month:

- the primary creation action remains `Add expense`;
- planned expenses for the current month appear in the `Planned expenses`
  section;
- each planned expense can be edited, deleted, or converted into an actual
  expense;
- planned and recurring items do not contribute to the month total before
  conversion.

For past months:

- the page shows only actual expenses already recorded for the selected month;
- unconverted planned expenses from past months are not shown;
- users can still create a normal actual expense and choose a past date.

The `Planned expenses` section is shown only when the selected month is current
or future and at least one planned expense exists for that month. Each row shows
the category label, amount, note when present, and an edit action. Current-month
rows also show an `Add expense` action.

The planned-expense form validates the same amount and category rules as manual
expenses. If no active categories exist, the page must direct users to manage
categories instead of saving an invalid planned expense. New planned expenses can
only use active categories; archived categories remain resolvable for existing
planned expenses.

Editing a planned expense allows changing amount, category, and note. Users
cannot edit the planned month or an actual expense date from the planned-expense
form. The edit view includes a delete action that permanently removes only the
planned item.

Converting a planned expense to an actual expense is available only in the
planned month while that month is current. Conversion creates one actual expense
using the planned amount, category, note, today's local date, a generated id, and
the current timestamp as `createdAt`. It must not set `updatedAt`. After
successful conversion, the planned expense is removed and must not reappear
after refresh. Deleting the generated actual expense later does not restore the
planned expense.

The app does not include recurring planned expenses, date-specific planned
expenses, partial conversion, automatic conversion, reminders, planned-expense
subtotals, a missed-planned-expenses inbox, or late conversion for past planned
expenses.

## Expense Editing and Deletion

The edit page loads the existing expense by id and allows users to change:

- amount;
- category;
- date;
- note.

Edited manual expense dates must follow the same upper bound as new manual
expenses: the saved date cannot be later than the last day of the current
calendar month. This prevents users from moving an existing actual expense into
a month that should use the planned-expense flow.

Saving an edit must preserve:

- `id`;
- `createdAt`;
- recurring metadata, when the expense was generated from a recurring template.

Saving an edit must set `updatedAt` to the edit timestamp.

Deleting an expense is available from the edit page, not as a prominent action
on every list row. Deletion permanently removes the expense and returns the user
to the relevant expenses month.

The edit page must handle loading, not-found, validation, save-error, and
delete-error states.

## Categories

Categories are managed locally from `/settings/categories`.

Users can:

- add a category;
- rename a category;
- archive a category;
- restore an archived category.

Categories are not hard-deleted. Archiving removes the category from future
manual expense creation, while preserving historical expense relationships.

At least one active category must remain. Active category labels must be unique.
Restoring an archived category must fail if it would duplicate an active label.

Default categories are seeded on first use and are localized through i18n:

- groceries;
- home;
- transport;
- health;
- school;
- leisure;
- other.

Expenses reference categories by stable id. Renaming or archiving a category must
not rewrite existing expenses.

## Recurring Expenses

Recurring expenses are templates stored separately from actual expenses. They do
not affect monthly totals until explicitly added as actual expenses.

Users manage recurring templates from `/settings/recurring-expenses`.

Each template supports:

- amount;
- category;
- note;
- monthly recurrence;
- yearly recurrence with selected month.

On the expenses page:

- due recurring templates are shown for the selected current or future month;
- current-month due templates can be added as actual expenses;
- future-month due templates are informational only;
- past months do not show due recurring templates;
- a template already converted for the selected month is hidden from the due
  list.

Generated actual expenses include recurring metadata and must still be editable
or deletable as normal actual expenses.

## Settings

The settings page provides:

- optional monthly budget configuration;
- language selection;
- theme selection;
- link to recurring expense management;
- link to category management;
- backup download;
- backup restore.

The monthly budget applies globally to every month. It is optional; an empty
field means no budget is configured. A configured value must be a positive
currency amount, accepts comma or dot decimal separators, allows at most two
decimal places, and is stored as integer cents. Invalid values must not be
persisted. Clearing the field removes the stored budget. Save and validation
errors must be visible.

Language and theme changes must apply immediately and persist in IndexedDB.
Recoverable save errors must be visible.

## Backup Reminder

The expenses page includes a compact backup reminder section after the main
expense content.

It explains that data is saved only in this browser and exposes a download
backup action. It also shows the last successful backup download timestamp when
available.

The settings page remains the full backup and restore location.

## Backup and Restore

Backup download creates a gzip-compressed JSON file containing all application
stores. Restore replaces the local data with a valid backup after user
confirmation.

The detailed storage and backup contract is defined in
`data-storage-spec.md`.

## Internationalization

The UI supports:

- English (`en`);
- Italian (`it`).

English is the fallback language. The first language is chosen from the browser
language when no stored setting exists:

- languages starting with `it` select Italian;
- all other languages select English.

All user-facing strings should pass through i18n, including validation,
feedback, accessible labels, categories, dates, currency-adjacent formatting, and
settings.

## Not Found Experience

Unknown routes render a friendly in-app page inside the application shell.

The page shows:

- page-not-found title;
- short explanation;
- action back to `/expenses`.

It must not expose React Router's default technical error screen.
