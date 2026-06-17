# Family Expenses App Specification

## Goal

The application lets users record and review family expenses from smartphones, tablets, and browsers, using a single codebase and no backend in the initial phase.

The prototype must cover two main flows:

- adding a new expense;
- reviewing the expenses for a month, with the current month as the default view.

## Technology Stack

### Frontend

- Vite
- React
- TypeScript
- Tailwind CSS
- shadcn/ui

React is used to build the application interface. TypeScript must be used to explicitly model the main entities, reducing ambiguity between forms, storage, and views.

Tailwind CSS handles the base styling. shadcn/ui provides modern, accessible, and customizable components, while keeping component code inside the project instead of depending on a closed UI library.

### Persistence

- IndexedDB
- Dexie

Data is stored locally on the device/browser through IndexedDB. Dexie is used as a wrapper to simplify queries, schema versioning, and typed data access.

No backend is planned for the prototype phase. This keeps the initial complexity low and allows the app to work offline.

### PWA

- Web App Manifest
- Service Worker
- Temporary placeholder icons

The app must be installable as a Progressive Web App, with a home screen icon where supported by the browser/operating system.

For the prototype, icons can be placeholders. The priority is verifying that the app can be installed and used from browsers, tablets, and smartphones.

### Routing

The main pages are:

- `/expenses/new`
- `/expenses`

The `/expenses` page uses an optional query string to select the month:

- `/expenses` shows the current month;
- `/expenses?month=2026-06` shows June 2026;
- `/expenses?month=2026-05` shows May 2026.

The `month` parameter format is `YYYY-MM`.

## Initial Data Model

### Expense

```ts
type Expense = {
  id: string;
  amountCents: number;
  categoryId: string;
  date: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};
```

Notes:

- `amountCents` avoids rounding errors with decimal monetary values.
- `date` represents the expense date in ISO `YYYY-MM-DD` format.
- `note` is a free-text note entered by the user.
- `createdAt` and `updatedAt` are ISO timestamps.

### Category

```ts
type Category = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};
```

Categories can start from a predefined set and become editable in a later phase.

## `/expenses/new` Page

### Purpose

This page lets users add a new family expense.

### URL

`/expenses/new`

### Fields

The form contains:

- amount;
- category;
- date;
- note.

### Field Behavior

#### Amount

The amount is required.

It must be entered by the user in a readable format, for example `12,50` or `12.50`, and converted internally to cents.

Minimum validations:

- value is present;
- value is a valid number;
- value is greater than zero.

#### Category

The category is required.

In the prototype, this can be a closed list of predefined categories, for example:

- Groceries
- Home
- Transport
- Health
- School
- Leisure
- Other

#### Date

The date is required.

The default value is the current date.

#### Note

The note is optional.

It is a free-text field that lets the user add context about the expense.

### Saving

On valid submit:

1. a new `Expense` is created;
2. the expense is saved to IndexedDB through Dexie;
3. the user is redirected to the list for the month corresponding to the expense date.

Example:

- expense date `2026-05-20`;
- redirect to `/expenses?month=2026-05`.

### UI States

The page must handle at least:

- initial state;
- validation errors;
- saving in progress;
- saving error.

### Navigation

The page must let users return to the expenses list, ideally preserving the source month when available.

## `/expenses` Page

### Purpose

This page shows the expenses for a selected month.

### URL

`/expenses`

Query parameters:

- `month`, optional, format `YYYY-MM`.

If `month` is not present, the current month is used.

### Examples

- `/expenses`
- `/expenses?month=2026-06`
- `/expenses?month=2026-05`

### Month Selection

The page must show a month navigation control with:

- the month and year currently shown in the view;
- an action to go to the previous month;
- an action to go to the next month.

Visual example:

```text
<  June 2026  >
```

When the month changes, the app updates the query string.

Example:

- from `/expenses?month=2026-06`;
- click previous month;
- new URL `/expenses?month=2026-05`.

### Displayed Data

The page must show:

- total expenses for the month;
- list of expenses for the month;
- empty state when there are no expenses.

Each list row shows at least:

- amount;
- category;
- date;
- note, when present.

### Sorting

In the prototype, expenses can be sorted by descending date, showing the most recent expenses first.

### Data Filtering

The IndexedDB query must select expenses with `date` between:

- the first day of the selected month, inclusive;
- the first day of the next month, exclusive.

Example for June 2026:

- `date >= 2026-06-01`;
- `date < 2026-07-01`.

### Primary Action

The page must have an obvious action to add a new expense.

The action leads to:

`/expenses/new`

In a later phase, the current view month can be passed as a return parameter if useful.

### UI States

The page must handle at least:

- initial loading;
- list with data;
- empty list;
- data read error.

## Evolution Notes

Features intentionally left out of the initial prototype, but to consider during design:

- editing and deleting an expense;
- custom category management;
- JSON or CSV export/import;
- manual backup;
- optional synchronization across devices;
- category reports;
- yearly view;
- monthly budgets.
