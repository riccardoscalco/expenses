# Data Storage and Backup Specification

## Status

This specification describes the current local persistence and backup contract.

## Storage Architecture

The app stores all persistent user data in IndexedDB through Dexie.

- database name: `family-expenses`;
- current schema version: `5`;
- stores: `expenses`, `recurringExpenses`, `plannedExpenses`, `categories`,
  `settings`.

The app has no backend sync. Browser caches, service worker data, runtime UI
state, and external files are outside the persistent data contract.

## Expense Model

```ts
type Expense = {
  id: string;
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
  isRecurringExpense?: boolean;
  recurringExpenseId?: string;
  recurringExpenseMonth?: string;
  createdAt: string;
  updatedAt?: string;
};
```

Rules:

- `id` is a stable generated identifier.
- `amountCents` is a non-zero integer. Positive values represent expenses;
  negative values represent refunds, reversals, or corrections.
- `categoryId` references an existing category.
- `date` is an ISO date string in `YYYY-MM-DD` format.
- `note` is always stored as a string.
- `createdAt` is a required ISO timestamp.
- `updatedAt` is optional and is set only after an existing actual expense is
  edited.
- recurring metadata is present only for actual expenses generated from
  recurring templates.
- generated recurring expenses must include `isRecurringExpense: true`,
  `recurringExpenseId`, and `recurringExpenseMonth`.

Absence of `updatedAt` means the expense has not been edited after creation or
that no update timestamp is known. `updatedAt` must not be stored as an empty
string.

## Recurring Expense Model

```ts
type RecurringExpense = {
  id: string;
  amountCents: number;
  categoryId: string;
  note: string;
  recurrence: "monthly" | "yearly";
  month?: number;
  createdAt: string;
  updatedAt: string;
};
```

Rules:

- `amountCents` is a non-zero integer. Positive values represent planned
  expenses; negative values represent planned refunds, reversals, or
  corrections.
- recurring expenses are templates and do not affect monthly totals directly;
- `month` is required only for yearly recurrence;
- yearly `month` values must be integers from `1` to `12`;
- `categoryId` references an existing category.

Converting a recurring template to an actual expense is allowed once per template
per selected month.

## Planned Expense Model

```ts
type PlannedExpense = {
  id: string;
  amountCents: number;
  categoryId: string;
  plannedMonth: string;
  note: string;
  createdAt: string;
  updatedAt?: string;
};
```

Rules:

- `amountCents` is a non-zero integer. Positive values represent planned
  expenses; negative values represent planned refunds, reversals, or
  corrections.
- `categoryId` references an existing category.
- `plannedMonth` is a month key in `YYYY-MM` format.
- `note` is always stored as a string.
- `createdAt` is a required ISO timestamp.
- `updatedAt` is optional and is set only after an existing planned expense is
  edited.
- planned expenses are one-off records for a specific month and do not affect
  monthly totals before conversion to actual expenses.
- archived categories remain valid references for existing planned expenses,
  but new planned expenses can only use active categories.

Converting a planned expense to an actual expense is allowed only when its
planned month is the current month. Conversion creates an actual expense and
removes the planned expense in one transaction. The generated actual expense
uses today's local date, a generated id, the planned amount, category, and note,
and a fresh `createdAt` timestamp with no `updatedAt`.

## Category Model

```ts
type Category = {
  id: string;
  label: string;
  defaultCategoryId?: DefaultCategoryId;
  isUserRenamed?: boolean;
  isHidden: boolean;
  isExpenseGroupCollapsed?: boolean;
  createdAt: string;
  updatedAt: string;
};
```

Rules:

- categories are never hard-deleted by the app UI;
- hidden categories remain available for historical expenses;
- active category labels must be unique;
- at least one active category must exist;
- `isExpenseGroupCollapsed` stores the category group's collapsed state on the
  expenses page.

Default categories are seeded only when the category store is empty. Seeding must
not overwrite user-edited categories.

## Settings Model

```ts
type AppSetting =
  | { key: "language"; value: "en" | "it" }
  | { key: "lastBackupDownloadedAt"; value: string }
  | { key: "theme"; value: AppTheme }
  | { key: "monthlyBudgetCents"; value: number };
```

Supported themes are:

- `neutral`;
- `blue`;
- `gold`;
- `purple`.

Settings must be validated when loaded from backup. Invalid settings in a backup
make the file invalid.

`monthlyBudgetCents` is optional. When present, it stores the global monthly
budget as positive integer cents. Zero, negative, non-integer, non-finite, and
non-number budget values are invalid.

## Backup File Format

Backup download creates a gzip-compressed minified JSON document.

The uncompressed payload shape is:

```ts
type BackupFile = {
  appId: "family-expenses-app";
  databaseName: "family-expenses";
  schemaVersion: 5;
  exportedAt: string;
  data: {
    expenses: Expense[];
    recurringExpenses: RecurringExpense[];
    plannedExpenses: PlannedExpense[];
    categories: Category[];
    settings: AppSetting[];
  };
};
```

Rules:

- `appId`, `databaseName`, and `schemaVersion` must match the current app.
- only schema version `5` is supported.
- `exportedAt` is an ISO timestamp generated at download time.
- all five current stores must be present in `data`.
- the JSON payload is serialized with `JSON.stringify`.
- the serialized JSON is compressed with gzip.
- the download MIME type is `application/gzip`.
- the filename uses the pattern
  `family-expenses-backup-YYYY-MM-DD.json.gz`.

The restore reader accepts gzip backups and plain JSON backups, but exported app
backups are gzip-compressed.

## Backup Download Behavior

Backup download is available from:

- `/settings`;
- the backup reminder section on `/expenses`.

Before starting the browser download, the app stores the current timestamp as
`lastBackupDownloadedAt`.

If generating the backup fails before download starts:

- the previous last-backup timestamp is restored when it existed;
- otherwise the temporary last-backup timestamp is removed;
- the UI shows a recoverable error.

If the download is successfully started, the timestamp remains saved.

## Restore Behavior

Restore is available from `/settings`.

The flow is:

1. The user chooses a backup file.
2. The app parses and validates the file.
3. The app opens a confirmation dialog.
4. On confirmation, the app replaces all five stores in a single transaction.
5. Language, theme, and the monthly budget input are refreshed from restored
   settings.

Restore must be atomic. If insertion fails after clearing stores, the Dexie
transaction must roll back.

## Backup Validation

Backup validation must reject:

- malformed top-level payloads;
- unsupported app id, database name, or schema version;
- invalid timestamps;
- missing store arrays;
- invalid expense, recurring expense, planned expense, category, or setting
  records;
- duplicate ids inside a store;
- duplicate setting keys;
- expenses, recurring expenses, or planned expenses referencing missing
  categories;
- category sets where every category is hidden;
- active categories with duplicate labels;
- unsupported languages;
- unsupported themes;
- invalid monthly budget settings;
- malformed recurring metadata;
- empty or invalid `updatedAt` values.
