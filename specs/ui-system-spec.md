# UI System, Theme, and Internationalization Specification

## Status

This specification describes the current UI system conventions. It consolidates
the previous styling, color-token, destructive-state, button, theme, and i18n
specifications.

## UI Principles

The app should remain quiet, functional, and easy to scan.

The interface prioritizes:

- clear hierarchy;
- compact but touch-friendly controls;
- semantic HTML and accessible labels;
- consistent spacing;
- restrained color;
- reusable local UI primitives.

The app should not introduce marketing-style sections, decorative gradients,
illustrative chrome, or unrelated visual flourishes.

## Shared Components

Shared UI primitives live in `src/components/ui`.

Current primitives include:

- `Alert`;
- `Button`, `ButtonChild`, `ButtonLink`;
- `Card`, `CardHeader`, `CardContent`;
- `Label`, `Input`, `Select`, `Textarea`, `FieldError`.

Controls that look like buttons should use the shared button primitives. Links
styled as buttons should use `ButtonChild` or `ButtonLink` so navigation keeps
native link semantics.

Buttons should expose:

- pointer cursor when interactive;
- visible hover state;
- focus ring;
- disabled state;
- touch-friendly dimensions.

Button variants communicate action semantics:

- `primary`: main action;
- `secondary`: available but less prominent action;
- `subtle`: low-emphasis control;
- `ghost`: lightweight navigation or toolbar action;
- `inverse`: action on dark primary surfaces;
- `danger`: destructive action.

## Icons

The app uses lucide-react icons for common actions and controls. Buttons may
include icons when the icon improves scanability.

Icon-only controls must have accessible names.

## Color Tokens

Colors are centralized in `src/styles.css` using Tailwind CSS v4 `@theme` tokens
backed by app CSS variables.

Component markup should use semantic Tailwind classes such as:

- `bg-background`;
- `text-foreground`;
- `bg-surface`;
- `bg-surface-muted`;
- `text-muted-foreground`;
- `border-border`;
- `bg-primary`;
- `text-primary-foreground`;
- `bg-destructive`;
- `text-destructive`.

New UI should avoid concrete palette classes such as `text-zinc-*`,
`bg-zinc-*`, `border-zinc-*`, `text-blue-*`, or `bg-red-*` unless there is a
specific documented reason.

## Themes

The current supported themes are:

- `neutral`;
- `blue`;
- `gold`;
- `purple`.

Themes are applied with `html[data-theme="..."]` and override semantic app
tokens, not component classes.

Theme changes must affect:

- app background;
- surfaces;
- muted surfaces;
- borders;
- input borders;
- main foreground text;
- muted text;
- primary actions;
- hover states;
- focus ring;
- active or selected states that are tied to primary UI meaning.

Components must not branch on theme names. A component should keep using the
same semantic class names regardless of active theme.

## Destructive and Error States

Destructive and error states use independent `destructive` tokens. They must not
change when the user changes the app theme.

Use destructive tokens for:

- validation errors;
- error alerts;
- invalid field borders and rings;
- destructive sections;
- delete or overwrite actions.

Do not use destructive tokens for normal navigation, selection, or decorative
accenting.

## Layout

Pages render inside the application shell and use responsive layouts that work on
mobile and desktop.

Stable controls such as icon buttons, month navigation buttons, and fixed action
buttons should have explicit dimensions so labels, icons, loading spinners, and
hover states do not shift layout.

Text must wrap without overlapping neighboring controls.

The expenses month-total section preserves its border, background, padding, and
rounded corners. When the monthly budget comparison is present, desktop layouts
place the chart to the left of the total block with the total aligned right.
Mobile layouts show the total first and the chart below it.

The budget comparison chart uses two overlaid horizontal bars that start at the
same left edge:

- the budget bar is the lower solid bar;
- the actual-spending bar is the upper dotted bar;
- both bars use rounded corners;
- the longest bar occupies the full available chart width;
- if actual spending is below budget, the budget bar is full width;
- if actual spending equals budget, both bars are full width;
- if actual spending is above budget, the actual bar is full width.

The bar widths are calculated from `M = max(actualCents, budgetCents)`, with
budget width `(budgetCents / M) * 100%` and actual width
`(actualCents / M) * 100%`.

The budget bar should use theme-derived color and the actual bar should use a
theme-derived dark dot color. The chart must not rely on color or pattern alone:
it needs an accessible text alternative with budget amount, actual amount, and
whether spending is under, equal to, or over budget. Decorative bar elements must
not add screen-reader noise.

## Alerts and Feedback

Recoverable errors must be visible and localized.

Successful creation and backup actions should use result-oriented language such
as `Expense added` or `Backup downloaded.`

Loading states should be tied to real asynchronous work, not fixed timers.

## Internationalization

The app supports:

- English (`en`);
- Italian (`it`).

English is the fallback language.

On first use:

- browser languages starting with `it` select Italian;
- all other browser languages select English.

The selected language is persisted in IndexedDB and can be changed from
`/settings`. Changing language must update the UI without a full page reload.

All user-facing strings should be translated through i18n, including:

- navigation;
- page titles;
- button labels;
- form labels;
- validation messages;
- empty states;
- budget comparison labels and accessible text;
- error and success feedback;
- accessible labels;
- default category labels;
- backup and restore copy;
- not-found copy.

Dates should use the current language where user-facing formatting is needed.
