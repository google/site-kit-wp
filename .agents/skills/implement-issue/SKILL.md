---
name: implement-issue
description: >
  Implement a Site Kit GitHub issue end-to-end from its implementation brief. Use when the
  user asks to implement, build, or work on a GitHub issue / feature by number (e.g.
  "implement issue #12345", "build the feature in issue 12345", "follow the implementation
  brief for #12345") in the google/site-kit-wp repo.
argument-hint: "[issue-number]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Edit
  - Write
  - Bash(gh issue view *)
  - Bash(gh pr list *)
  - Bash(gh pr view *)
  - Bash(git status *)
  - Bash(git diff *)
  - Bash(git log *)
  - Bash(git show *)
  - Bash(git blame *)
  - Bash(git grep *)
  - Bash(git switch -c *)
  - Bash(git checkout -b *)
  - Bash(git fetch *)
  - Bash(npm run lint:js:files *)
  - Bash(npm run typecheck)
  - Bash(npx stylelint *)
  - Bash(npm run build:dev *)
  - Bash(npm -w tests/js run test:js *)
  - Bash(npm run storybook *)
  - Bash(npm run test:visualtest *)
  - Bash(npm run test:visualapprove *)
  - Bash(VRT_BUILD=1 npm run test:visualtest *)
  - Bash(VRT_BUILD=1 npm run test:visualapprove *)
  - Bash(VRT=1 npm run build:storybook *)
  - Bash(tests/vrt/bin/vrt test *)
  - Bash(tests/vrt/bin/vrt report *)
  - Bash(tests/vrt/bin/vrt approve *)
  - Bash(tests/vrt/bin/vrt ui *)
  - Bash(./tests/vrt/bin/vrt test *)
  - Bash(./tests/vrt/bin/vrt report *)
  - Bash(./tests/vrt/bin/vrt approve *)
  - Bash(./tests/vrt/bin/vrt ui *)
  - Bash(VRT_* npm run test:visualtest)
  - Bash(VRT_* npm run test:visualtest *)
  - Bash(VRT_* npm run test:visualapprove)
  - Bash(VRT_* npm run test:visualapprove *)
  - Bash(VRT_* tests/vrt/bin/vrt test)
  - Bash(VRT_* tests/vrt/bin/vrt test *)
  - Bash(VRT_* tests/vrt/bin/vrt approve)
  - Bash(VRT_* tests/vrt/bin/vrt approve *)
  - Bash(VRT_* tests/vrt/bin/vrt ui)
  - Bash(VRT_* tests/vrt/bin/vrt ui *)
  - Bash(VRT_* ./tests/vrt/bin/vrt test)
  - Bash(VRT_* ./tests/vrt/bin/vrt test *)
  - Bash(VRT_* ./tests/vrt/bin/vrt approve)
  - Bash(VRT_* ./tests/vrt/bin/vrt approve *)
  - Bash(VRT_* ./tests/vrt/bin/vrt ui)
  - Bash(VRT_* ./tests/vrt/bin/vrt ui *)
  - Bash(node tests/vrt/bin/check-snapshots.js *)
  - Bash(composer lint *)
  - Bash(composer lint-fix *)
  - Bash(composer analyze *)
  - Bash(composer test *)
---

# Implement a GitHub issue

Implement GitHub issue **#$ARGUMENTS**. If no number was given, ask for one.

The convention details live in `docs/context/js/` and `docs/context/php/`. This skill tells you
_what to do and in what order_; those docs tell you _how the code must look_. Read only the
convention docs relevant to the issue (see the map in Step 3).

---

## Step 1 — Fetch and parse the issue

Fetch the issue from `google/site-kit-wp` (e.g. `gh issue view <number> --json title,body,labels`,
or the GitHub MCP issue tools).

Site Kit issues follow `.github/ISSUE_TEMPLATE/feature_request.md`. Extract these sections
verbatim:

- **Feature Description** — the problem / publisher need.
- **Acceptance criteria** — between `## Acceptance criteria` and `## Implementation Brief`.
- **Implementation Brief** — between `## Implementation Brief` and `### Test Coverage` (the
  technical checkboxes; your plan of work).
- **Test Coverage** — between `### Test Coverage` and `## QA Brief`.
- **QA Brief** — between `## QA Brief` and `## Changelog entry`.

Note: the **Changelog entry** section is filled in by the merge reviewer at PR-merge time,
not when the issue is created — expect it to be empty and don't rely on it.

**The acceptance criteria are the contract; the Implementation Brief is one route to satisfying
them.** Read both before you write any code, and where the two disagree the criteria win — the
brief is drafted first and the criteria keep moving through review, so the brief is the half that
goes stale. The brief also leaves user-facing copy and observable behavior to the criteria on
purpose rather than quoting them, so a heading, label or error message you cannot find in the
brief is in the criteria, not missing. Where a criterion and a brief bullet genuinely cannot both
be satisfied, stop and ask.

**Stop and ask the user** if: the issue can't be found, the body is empty, the section
markers are missing, or the Implementation Brief is ambiguous/contradictory. Do not guess
at requirements.

## Read every issue this one references — before writing any code

Site Kit issues lean on their siblings: a brief says `(added in #12950)` for the store it
builds on, `(see #13005)` for the extension point it leaves open, "the create variant is
#13022" for the half that isn't yours. Those references carry requirements that the issue
in front of you does not repeat.

Collect every issue referenced anywhere in the Feature Description, Acceptance criteria,
Implementation Brief and Test Coverage — `#12345`, a full `github.com/google/site-kit-wp/issues/…`
URL, the parent epic, and anything GitHub lists as linked — and read each one with
`gh issue view <number> --json title,body,state,url` **before** you start implementing. From
each, take:

- **What it delivered**, when it is closed — the classes, selectors, hooks and constants your
  brief expects to already be there. Confirm they exist in the branch you are on; a closed
  issue whose PR has not been merged into your base leaves you building on nothing.
- **What it will deliver**, when it is still open — the work that is *not* yours. Stop at that
  boundary rather than implementing it, and don't duplicate a symbol it is going to add.
- **Its acceptance criteria**, where they constrain yours — a shared payload shape, a naming
  scheme, an ordering guarantee. Where a referenced issue and your brief disagree, the code
  wins if it is already written; otherwise ask.

Read the referenced issues themselves, not their references — follow a second hop only when
the first leaves a requirement genuinely unclear.

**Stop and ask the user** if: a referenced issue can't be fetched; your brief depends on work
that a referenced issue has not landed yet; or the issue refers to a sibling **indirectly**
("the next issue", "issue 5", "the issue that adds the store") rather than by number — ask for
the real number instead of guessing which issue is meant.

## Step 2 — Determine scope

Classify the work and identify the affected module:

- **JS-only** / **PHP-only** / **full-stack**.
- Which module? JS lives in `assets/js/`, PHP in `includes/`.

Work on a feature branch off `develop`. Study an existing, similar feature before writing
anything — match its structure and idioms.

## Step 3 — Load the relevant convention docs

Read **only** what the issue touches. Map:

**JavaScript (`docs/context/js/`)**

| If the issue involves… | Read |
| --- | --- |
| React components, PropTypes, imports, file headers | `component-conventions.md` |
| Module file layout / placement | `module-architecture.md` |
| `@wordpress/data` stores, selectors, resolvers, actions | `state-management.md` |
| Custom hooks | `hooks.md` |
| Reusable utilities | `utils.md` |
| Dashboard widgets (context/area/widget) | `widgets.md` |
| Notifications / banners | `notifications.md` |
| `checkRequirements`, `require*` data requirements, `asyncRequire*` | `data-requirements.md` |
| Feature tours | `feature-tours.md` |
| Feature flags | `feature-flags.md` |
| `trackEvent` / `trackEventOnce` | `event-tracking.md` |
| JSDoc on utilities/hooks | `jsdoc.md` |
| A regular expression in any JavaScript or TypeScript file | `syntax-conventions.md` |
| Storybook stories | `storybook.md` |
| Jest tests | `tests.md` |

**PHP (`docs/context/php/`)**

| If the issue involves… | Read |
| --- | --- |
| A module class / lifecycle / interfaces | `module-architecture.md` |
| Class/method/file naming | `naming-conventions.md` |
| Constructor DI | `dependency-injection.md` |
| The `Context` service | `context-pattern.md` |
| Settings / module settings | `settings-management.md` |
| `Options` / `User_Options` / `Transients` | `storage-patterns.md` |
| REST routes | `rest-api.md` |
| Traits / horizontal reuse | `trait-composition.md` |
| Script/stylesheet registration | `asset-management.md` |
| Admin screens / notices / pointers | `admin-features.md` |
| Prompts & dismissals | `prompts-and-dismissals.md` |
| Server-side events, event providers, the Measurement Protocol secret | `server-side-events.md` |
| PHPUnit integration tests | `phpunit.md` |

**User-facing copy (`docs/context/`)**

| If the issue involves… | Read |
| --- | --- |
| Any user-facing string: labels, headings, notices, help text, errors | `terminology.md` |

### Context docs the change makes out of date

Judge each doc the map gives for this change against the changed code once you have made that
change. Read no other doc for this check.

A doc is out of date where the change makes a line of it untrue. That happens with a removed
function, a new signature or an example that no longer runs. It is out of date too where the change
adds an API, an extension point, a rule or a behavior to the doc's system. Those four are what
`.agents/skills/write-context-doc/SKILL.md` puts in a doc. A change that adds a system no doc covers
needs a new doc. A change that leaves each doc true, such as a bug fix inside one widget, needs no
doc work.

Update each out-of-date doc as part of this change, by the rules of `write-context-doc`. Do this
also where the acceptance criteria and the brief name no doc. Write a new doc by Step 6 of that
skill. Edit only what this change makes untrue or adds. Leave a line that was already wrong for a
task of its own. Name it in your report, as Steps 1 and 8 of that skill say.

## Step 4 — Implement

Follow the conventions you loaded in Step 3. In addition:

- **Co-locate tests.** Add `*.test.js` / `*.test.ts` / `*.test.tsx` next to each
  JS or Typescript source file; add `*Test.php` under the mirroring path in
  `tests/phpunit/integration/`.
- **Storybook.** Add a `*.stories.js` or `*.stories.tsx` next to any new UI component (and update VRT
  reference images where relevant — see `tests/vrt/README.md`).
- **Styles.** Put SCSS under `assets/sass/`.
- **Feature flags.** Gate not-yet-shippable work behind a flag in `feature-flags.json`
  (see `docs/context/js/feature-flags.md`).
- Cover every Implementation Brief checkbox and Acceptance criterion. Implement the
  **Test Coverage** items as real tests.
- **Code whose reason you can't see.** Before you change or delete existing code whose reason
  the code doesn't show, read its `git blame` and the pull request that added it.
  `gh pr list --search <commit> --state merged` finds that pull request.

## Step 5 — Self-review

Before verifying, review your own diff against `.agents/skills/review-pr/review-checklist.md`.
Fix every requirements gap and convention violation you find; address critical/high quality
issues. The bar is: all acceptance criteria met, all relevant conventions followed, tests
written and passing.

## Step 6 — Verify

Run, and fix anything that fails:

- **Fix the code, not the check**: add no `eslint-disable`, `phpcs:ignore` or `@phpstan-ignore`,
  no PHPStan baseline entry and no moved threshold, and make no test easier to pass. Where one
  such move is right, say why in your summary (Step 7).
- **Lint** — prefer scoping to the files you touched over the whole codebase:
  - JS: `npm run lint:js:files -- <path/to/file.js>` (auto-fix with
    `npm run lint:js:files -- --fix <path/to/file.js>`).
  - PHP: `composer lint -- <path/to/File.php>` (auto-fix with
    `composer lint-fix -- <path/to/File.php>`).
- **Type check**: `npm run typecheck`.
- **Style lint**: `npx stylelint <path/to/file.scss>`, over each `.scss` file you touched.
- **PHPStan**: `composer analyze -- <path/to/File.php>`, over each PHP file you touched under
  `includes/`.
- **Build** — `npm run build:dev` when JS/asset changes are non-trivial.
- **Tests** — run the **specific** test files you touched, not the whole suite:
  - JS: `npm -w tests/js run test:js -- <path/to/file.test.js>`
  - PHP: `composer test -- --filter <TestClassName>`
  - Callers: where a change can break a file that imports a changed file, such as a new
    signature, add that file's tests too. A data store's callers reach it through the registry
    rather than by an import. Find them by name for each selector, resolver, action and control
    whose behavior changed, with
    `git grep -l -w -e '<name>' -- assets packages storybook tests/js`.
- **Visual check (any change that affects rendering)** — for SCSS, layout, spacing,
  alignment, or responsive rules, **render the change and look at it** before declaring it
  done. Lint and build passing do **not** prove visual correctness, and a change that looks
  like a trivial value tweak in the brief can still be visually wrong. Look at the Storybook
  story at the affected viewport(s). If no Storybook is running, start it in the background
  with `npm run storybook`. Add a story where none shows the state. A hand-made HTML copy of
  the styles shows the copy, not the code that ships. For responsive / `@media` changes,
  check **both sides** of every breakpoint you touch (the breakpoint variables, such as
  `$bp-tablet`, are defined in `assets/sass/config/_variables.scss`). A mobile-only rule is
  invisible at desktop width, so look at the change at a width on each side. Confirm that
  the VRT viewports in `tests/vrt/README.md` cover both sides too. Re-check the exact state
  described in the issue (e.g. the badge *next to the title*, not just the component in
  isolation).
- **VRT** — if you added/changed a Storybook story, check just that story rather than
  the full suite: `npm run test:visualtest -- --grep "<story label>"`, and
  `npm run test:visualapprove -- --grep "<story label>"` to write the new reference
  images (see `tests/vrt/README.md`).

## Step 7 — Wrap up

Summarize what changed: files created/modified/deleted, how acceptance criteria are met,
and verification results.

---

## Guardrails

- **Local only.** Do **not** commit, push, or open a pull request unless the user explicitly
  asks. The deliverable is a working, verified local change on the feature branch.
- **No scope creep.** Implement what the brief specifies; flag anything underspecified rather
  than inventing behavior. A referenced issue is context, never a work item — never implement
  a sibling's brief because your issue mentions it.
- **Out-of-date context docs are part of the change.** Update each one, even where the brief names
  none (Step 3).
- **Commit messages** (only when asked to commit) must satisfy `bin/check-commit-msg.php`:
  start with a capital letter, begin with a present-tense verb, contain more than one word,
  and end with a full stop — e.g. `Track learn more about conversion tracking link.`
