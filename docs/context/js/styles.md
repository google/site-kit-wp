# Styles (Tailwind CSS)

Site Kit's styles are written for [Tailwind CSS v4](https://tailwindcss.com/docs), in plain CSS
files under `assets/css/`. There is no Sass. Tailwind provides the design tokens (its theme),
the breakpoints (its variants), and utility classes for markup.

## Where styles live

```
assets/css/
├── admin.css, adminbar.css,           // Entry points, one per stylesheet the plugin
│   wpdashboard.css,                   // enqueues. Each imports tailwind.css first, then
│   authorize-application.css          // its parts, in cascade order.
├── tailwind.css                       // Tailwind setup: imports the three files below.
├── tailwind/
│   ├── theme.css                      // Design tokens (@theme).
│   ├── variants.css                   // Max-width and range breakpoints (@custom-variant).
│   └── utilities.css                  // Site Kit utilities (@utility).
├── base/defaults.css                  // Base styles inside .googlesitekit-plugin.
├── components/<area>/googlesitekit-*.css
├── widgets/*.css
└── vendor/
    ├── material/*.css                 // Compiled Material Design Components CSS. Don't edit.
    └── mdc-*.css                      // Site Kit's overrides of those components.
```

Block editor styles live next to their blocks (`assets/blocks/**/editor-styles.css`) and
Storybook-only styles in `storybook/assets/css/`. All of them import `assets/css/tailwind.css`.

A new stylesheet for a component goes in `assets/css/components/<area>/`, imported from the
entry point that needs it, next to its neighbors.

## The build

`assets/postcss.config.js` processes every CSS file, for the plugin (webpack) and Storybook alike:

1. `postcss-import` inlines Site Kit's `@import`s, and `postcss-nested` flattens nesting the
   way Sass did (`.a { .b & {} }` becomes `.b .a`), without the `:is()` that native CSS nesting
   would add, which would change specificity.
2. Tailwind (`@tailwindcss/postcss`) resolves the theme, `@apply`, `@variant`, `@utility` and
   generates utilities; nesting left by `@apply` is flattened again.
3. `postcss-preset-env` and `autoprefixer` add browser support, as before; `cssnano` minifies in
   production.

Tailwind is loaded **without Preflight**, its CSS reset: Site Kit runs inside WordPress, which
styles the base elements, and a reset would change every admin screen.

## Design tokens

`assets/css/tailwind/theme.css` defines every token: colors, fonts, the type scale, font weights,
letter spacing, radii, breakpoints, z-indexes and spacing. Tailwind's own defaults for those
namespaces are removed, so only Site Kit's tokens exist.

Everything is prefixed `sk`: CSS variables are `--sk-…` and utilities `sk:…`, so they can't
collide with WordPress or other plugins.

In CSS, reference a token with `--theme()`. It compiles to the variable, and the build fails if
the token doesn't exist:

```css
.googlesitekit-badge {
	background-color: --theme(--color-surfaces-surface-1);
	border-radius: --theme(--radius-xs);
	font-size: --theme(--text-body-sm);
}
```

| Kind | Token | Utility |
|---|---|---|
| Color | `--color-content-primary` | `sk:text-content-primary`, `sk:bg-…`, `sk:border-…` |
| Font family | `--font-primary`, `--font-secondary` | `sk:font-primary` |
| Font size (with line height) | `--text-body-md` | `sk:text-body-md` |
| Line height | `--leading-body-md` | `sk:leading-body-md` |
| Letter spacing | `--tracking-s` | `sk:tracking-s` |
| Font weight | `--font-weight-medium` | `sk:font-medium` |
| Radius | `--radius-sm` | `sk:rounded-sm` |
| Spacing | `--spacing` is `4px` | `sk:p-4` is 16px, `sk:mt-1.5` is 6px |

Use the semantic color tokens (`--color-surfaces-*`, `--color-content-*`, `--color-utility-*`,
`--color-interactive-*`) for new code.

## Breakpoints

Min-width breakpoints are theme tokens (`--breakpoint-tablet` is 600px, `--breakpoint-desktop`
960px, `--breakpoint-xlarge` 1280px, and so on). Each is a variant: `sk:tablet:flex` in markup,
`@variant tablet { … }` in CSS.

`assets/css/tailwind/variants.css` adds the max-width and range queries Site Kit uses:
`mobile-only` (up to 599px), `xsmall-only` (up to 449px), `non-desktop` (up to 960px), and the
Material layout grid ranges `mdc-phone`, `mdc-tablet` and `mdc-desktop`. Use these instead of
Tailwind's generated `max-*` variants, which exclude the breakpoint itself.

```css
.googlesitekit-page-header__details {
	justify-content: space-between;

	@variant tablet {
		justify-content: flex-end;
	}
}
```

For any other query, write `@media` with theme values:
`@media (min-width: --theme(--breakpoint-tablet)) and (max-width: --theme(--breakpoint-desktop))`.

## Utilities in markup

Tailwind utilities can be used in JSX with the `sk:` prefix:

```jsx
<p className="googlesitekit-setup-module__step-description sk:mb-0!">
```

They are generated only for classes found in `assets/js` (`@source` in the entry points), and
scoped to `.googlesitekit-plugin`, so they apply only inside Site Kit's markup and win over
component styles of the same specificity. Add `!` for `!important`.

Site Kit's own utilities, in `assets/css/tailwind/utilities.css`, replace the former Sass mixins
and work both in markup and with `@apply` in CSS: `sk:screen-reader-only`, `sk:typography-body-medium`
(the full type scale), `sk:mdc-button-ink-<color>`, `sk:mdc-button-filled-<color>`, and others.

## Consistency rules

Site Kit follows Material Design 3 (M3). Use these instead of one-off values.

### Shape

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 4px | Badges, labels, inline code |
| `--radius-sm` | 8px | Surfaces nested in a card, panel or dialog; inline notices; tooltips and popovers; text fields |
| `--radius-lg` | 16px | Cards, widgets, notices, banners, menus |
| `--radius-xl` | 24px | Dialogs, page-level containers |
| `--radius-full` | pill | Buttons, chips, search fields, progress tracks |
| `--radius-circle` | 50% | Icon buttons, avatars, dots, step markers |

A surface nested in another is at least one step smaller than its container.

### Buttons

Every `.mdc-button` is a pill and sets its own type (`--text-label-md`, `--leading-label-md`,
weight 500, normal tracking), so a button is the same height whether it renders a `<button>` or
an `<a>`, wherever it is. Disabled buttons use `--color-interactive-on-disable-container`
(label) and `--color-interactive-disable-container` (filled container).

### Links

The Link component (`.googlesitekit-cta-link`) is `--color-link` with an underline on hover,
whether it renders an `<a>` or a `<button>`. On dark or tinted surfaces use `inverse`: it takes
the surface's text color and is always underlined. Disabled links use
`--color-interactive-on-disable-container`; danger links `--color-utility-error`.

### Focus

Interactive elements show the M3 focus ring on `:focus-visible`: a 3px outline 2px outside the
element (`--focus-ring-width`, `--focus-ring-offset`) in `--color-interactive-focus`, or
`--color-interactive-inverse-focus` on dark surfaces. The `sk:focus-ring` and
`sk:focus-ring-inverse` utilities apply it.

### Elevation

`--shadow-elevation-1` to `-3` are M3's levels: menus and popovers use level 2; dialogs, the
date range picker and floating cards level 3; cards and buttons have no shadow.

### Color

Use the semantic tokens for a role, not a palette step or a legacy name: `--color-surfaces-on-surface`
(text), `--color-surfaces-on-surface-variant` (secondary text and icons), `--color-utility-divider`
(dividers), `--color-utility-outline` (borders), `--color-utility-error`/`-warning`/`-success`,
`--color-content-primary` (brand and primary actions). Material Design Components read
`--mdc-theme-*` properties, which `base/defaults.css` sets from these tokens.

## Writing CSS

- Plain CSS, nested where it helps. Write full class names: `&__element` and `&--modifier`
  aren't valid CSS (stylelint rejects them).
- Values from the theme with `--theme()`; literals only for one-offs.
- `@apply` for Site Kit utilities (mixins). Keep ordinary declarations as declarations.
- A rule whose selector is a list (`&:active, &:focus`) and contains nothing but `@apply` gets
  its selectors wrapped in `:is()` by Tailwind; write the declarations out instead.
- Run `npm run lint:css`.
