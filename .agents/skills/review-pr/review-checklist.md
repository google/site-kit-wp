# Review Checklist — Conventions & Quality

The shared rubric for judging a Site Kit change against project conventions. Used by the
self-review step of the `implement-issue` skill and by the `review-pr` skill. Check only the areas
the change actually touches.

Authoritative convention details live in `docs/context/js/` and `docs/context/php/` — cite
the file + section when flagging a violation.

---

## 1. Requirements adherence

- Every **Acceptance criterion** is met.
- Every **Implementation Brief** checkbox is implemented.
- Every **Test Coverage** item exists as a real, passing test.
- Every context doc the change makes out of date is updated in the same pull request, also where no
  issue names the doc or no issue is linked. Judge the docs by *Context docs the change makes out of
  date* in Step 3 of `.agents/skills/implement-issue/SKILL.md`.
- Edge cases named in the issue are handled. No required behavior is missing.

## 2. Convention adherence

**JavaScript** (see `docs/context/js/`)

- **Import order** — external → WordPress → internal, with comment separators (`component-conventions.md`).
- **Component conventions** — PropTypes, named exports, license file header (`component-conventions.md`).
- **JSDoc** — file header present; utilities/hooks documented with `@since`/`@param`/`@return` (`jsdoc.md`).
- **Regular expressions** — a regular expression that matches a path uses `new RegExp()` with a string, apart from the exceptions the doc lists (`syntax-conventions.md`).
- **State management** — correct `@wordpress/data` selectors/resolvers/actions; no direct store mutation (`state-management.md`).
- **Module architecture** — files placed per module structure (`module-architecture.md`).
- **Hooks** — global hooks in `assets/js/hooks/`; `use` prefix (`hooks.md`).
- **Utils** — shared helpers in `assets/js/util/`, not inlined (`utils.md`).
- **Widgets** — correct context/area registration and component structure (`widgets.md`).
- **Notifications** — correct area, priority, dismissal (`notifications.md`).
- **Data requirements** — positive `require*` checks negated with `asyncRequire( false, … )`; combined inline, not wrapped in new `require*` functions; defined next to the store they read; no side effects (`data-requirements.md`).
- **Feature flags** — defined in `feature-flags.json`; gated via the documented helper (`js/feature-flags.md`).
- **Feature tours** — required fields (slug, version, contexts, gaEventCategory); correct steps (`feature-tours.md`).
- **Event tracking** — correct `trackEvent`/`trackEventOnce` category/label usage (`event-tracking.md`).
- **Storybook** — stories present for new/changed UI components (`storybook.md`).
- **Tests** — co-located; registry-mocking pattern; no real network calls (`tests.md`).

**PHP** (see `docs/context/php/`)

- **Naming** — PascalCase classes, snake_case methods, file names match class names (`naming-conventions.md`).
- **Architecture** — each new class has one role; hook callbacks are named methods, with closures only as adapters of three lines or fewer; no new instance of a legacy pattern from the *Patterns in transition* table, such as a raw `exit` after a redirect or markup echoed from logic (`architecture.md`).
- **Dependency injection** — `Context` injected first; dependencies via constructor. New classes take required arguments; new arguments on existing classes go at the end as optional, and Site Kit code passes every argument. No new `?: new` fallback for `User_Options`, `Authentication`, `Modules`, or `Assets`; no `Plugin::instance()` and no `new Context(` in `includes/` outside `Plugin` (`dependency-injection.md`).
- **Feature flags (PHP)** — a flag is decided once, where the feature is wired (`Plugin::register()` or the module class), never inside a helper or shared class; the decision is passed in; new flags are listed in `feature-flags.json` (`php/feature-flags.md`).
- **Module architecture** — correct interfaces, lifecycle, trait usage (`module-architecture.md`).
- **REST API** — route registered via filter; permission callbacks; schema validation (`rest-api.md`).
- **Settings** — extends the correct base; `get_default()` implemented; sanitization (`settings-management.md`).
- **Storage** — uses `Options`/`User_Options`/`Transients`, not raw WP functions (`storage-patterns.md`).
- **Trait composition** — traits for horizontal reuse, not deep inheritance (`trait-composition.md`).
- **Asset management** — assets registered via the module interface, not hardcoded enqueues (`asset-management.md`).
- **Prompts & dismissals** — correct system used and stored (`prompts-and-dismissals.md`).
- **Server-side events** — a provider adds its actions with `add_action_safely()` and gets the parameters of an event that has a `method` from `get_event_params()`. It gives each event the dedupe key `<event name>:<object type>:<object ID>` (`server-side-events.md`).
- **Tests** — integration tests (not unit mocks); correct test traits/fakes; behavior asserted first; hook assertions pass the callback to `has_action()`/`has_filter()`; no new `force_get_property()`/`force_set_property()`; flags enabled before the class under test is built. In a pull request that moves code, behavior assertions are unchanged and every removed wiring assertion has a new home (`phpunit.md`).

**User-facing copy** (see `docs/context/terminology.md`)

- **Capitalization** — added or edited strings write each listed term in its listed form. Flag a term that is not listed when the change writes it in more than one form (`terminology.md`).
- **Spelling and punctuation** — added or edited strings use American English spelling and the Oxford comma (`terminology.md`).

**Prose for engineers** (see `docs/context/writing.md`)

- **Plain words** — added or edited context docs use short sentences and simple words, explain technical terms, and use no idioms (`writing.md`).

## 3. Code quality

- Structure & readability; targeted changes (no gratuitous refactors).
- Error handling and edge cases.
- **Security** — XSS, capability checks, nonce verification, no direct SQL, input sanitization.
- **Performance** — no needless re-renders, missing memoization, expensive selectors, N+1 queries, or large asset bloat.
- **Documentation** — complex logic and all exports documented.
- Accessibility and backward compatibility where relevant.

## 4. Verification

- Lint passes — for the full suite: `npm run lint:js` / `composer lint`; scoped to the
  changed files: `npm run lint:js:files -- <path...>` / `composer lint -- <path...>`.
- Relevant tests were **actually executed** and pass.
- Build succeeds for non-trivial asset changes (`npm run build:dev`).
- Any change that affects rendering (SCSS, layout, spacing, alignment) is **visually
  verified on the rendered result**, not inferred from lint/build passing or from reading
  the diff. Verify the exact state the issue describes (the element in its real context,
  e.g. badge *next to the title*), not just the component in isolation.
- Responsive / `@media` changes are checked on **both sides** of each breakpoint they
  touch (breakpoint variables such as `$bp-tablet` are defined in
  `assets/sass/config/_variables.scss`). A rule gated below a breakpoint is verified at a width
  below it.
- For UI changes, add/update Storybook stories and the corresponding VRT reference images (run
  `npm run test:visualtest -- --grep "<story label>"` to check just that story, and
  `npm run test:visualapprove -- --grep "<story label>"` to accept the new images; see
  `tests/vrt/README.md`).

---

## Scoring rubric (for tools that gate on a score)

| Score | Meaning |
| --- | --- |
| 0.0–0.5 | An acceptance criterion is unmet, a convention is violated, a critical security/correctness issue exists, or tests are missing/failing/not executed. |
| 0.5–0.84 | Works but below standard — multiple issues, or incomplete tests/docs. |
| 0.85–0.94 | All requirements met, all relevant conventions followed, clean code, tests executed and passing, well documented. **Approval threshold.** |
| 0.95–1.0 | Exceeds standards — exemplary code, exceptional coverage and documentation. |

When reporting violations, for each one state: the principle, the context file + section that
defines it, how the code violates it, the fix required, and the affected files.
