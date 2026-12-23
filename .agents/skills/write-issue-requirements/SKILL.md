---
name: write-issue-requirements
description: >
  Write the description and Acceptance criteria of a Site Kit issue — a feature request or a bug
  report — from a design doc, from a bug report, or from requirements given in the message. Use
  when the user asks to create, draft or write a GitHub issue or ticket, to file a bug, to break
  an epic's design doc into issues, or to write/add acceptance criteria for an existing issue
  (e.g. "create an issue for the read_article event from this design doc", "write a bug report
  for the audience tile showing no data", "write the remaining issues from design-doc.md", "add
  acceptance criteria to #12345") in the google/site-kit-wp repo.
argument-hint: "[design-doc-path, issue-number, bug report, or requirements]"
allowed-tools: Bash, Read, Grep, Glob, Edit, Write
---

# Write an issue's requirements

Write the **description** and the **Acceptance criteria** for **$ARGUMENTS** — a design doc path,
a bug report, requirements stated in the user's message, or an existing issue that needs
criteria. This works for a feature request and for a bug report.

Which sections make up the description depends on the type of issue: a **Feature Description**
for a feature request, a **Bug Description** and **Steps to reproduce** for a bug report. Step 1
settles which type you are writing.

These are the *authoring* sections. The Implementation Brief and Test Coverage are written later,
from the criteria you produce here, by the `write-implementation-brief` skill. Write the criteria
so that skill has a contract it can execute against without re-reading the design doc.

---

## Step 1 — Establish the issue type, the source and the mode

### The type

There are two issue templates, and they have different description sections:

- **Feature request** — `.github/ISSUE_TEMPLATE/feature_request.md`. You write the **Feature
  Description** and the **Acceptance criteria**.
- **Bug report** — `.github/ISSUE_TEMPLATE/bug_report.md`. You write the **Bug Description**, the
  **Steps to reproduce** and the **Acceptance criteria**.

Take the type from what the user asked for. A design doc, a new event, a new component, a new
setting, "add", "support" — feature request. A wrong value, a value that is never sent, a console
error, a state the plugin renders when it should not, something that used to work and no longer
does, "broken", "fix" — bug report.

**Ask the user which type they want whenever it is not clear from their message**, and wait for
the answer before you write anything. One question costs less than writing the issue against the
wrong template. When you ask, say which way you read the request and why, so the user can correct
the reading in one word.

A request to change behavior that works the way it was designed to work is a feature request, not
a bug, even when the user calls it a fix. Point that out when you ask.

When the source is an existing issue, its type is already decided: read the issue and match it.
Do not convert one type into the other.

**When the type is a bug report, read `.agents/skills/write-issue-requirements/bug-report.md`
before Step 2.** It adds the bug-only guidance to Steps 2 to 7.

### The source and the mode

Source material arrives one of three ways, and only the user can tell you which:

- **A design doc** — a path in the repo, or a hosted doc.
- **Requirements written directly in the user's message.**
- **An existing issue** — a GitHub issue number (`gh issue view <number> --json title,body`) or a
  path to a local issue file, when only the criteria are wanted.

There are two modes, and they decide what you are allowed to touch:

- **New issue** — write the description sections for the type and the Acceptance criteria.
- **Existing issue whose description is already written** — write **only** the Acceptance
  criteria. Read the description to write against it and leave it byte-for-byte alone, unless
  the user explicitly asks you to change it. This covers a Feature Description on a feature
  request and a Bug Description with its Steps to reproduce on a bug report alike.

**Stop and ask the user** if no source material was given, if the requirements are ambiguous or
contradict each other, or if the design doc covers an epic and the user has not said which issue
to write. Never invent a path to a design doc, and never go looking for a local issue file — it
has no fixed home, so the user must give you the path.

If the design doc has a **work-estimate table of proposed issues**, that table *is* the
breakdown: one issue per row, with its title and its point estimate. Do not re-slice it.

## Step 2 — Read the source material end to end

- **The whole design doc**, not only the section for this issue. The reasoning behind one
  issue's decisions is routinely somewhere else — Alternatives considered, Quality attributes,
  Technical debt, Dependencies.
- **Any sibling spec the design doc names as authoritative** (a locked event spec, a data
  contract, a PRD). Where that spec and the design doc disagree on *what* is built, the spec
  wins; where the design doc and the code disagree on *how*, the code wins (Step 3).
- **Sibling issues already written for the same epic.** They set the level of detail and show
  where this issue's scope stops and the next one begins.

## Step 3 — Verify everything against the code

Do not write criteria from the design doc alone. Open the files the issue will touch and
confirm, by reading them:

- Every class, method, constant, hook, filter, option, script handle and path you name exists
  and is spelled exactly right.
- The base class, registry or filter the issue extends has the shape the design doc claims.
- Who **consumes** the data the issue changes — a new key in a shared array, a new entry in a
  registry, a new item in a walk. That is what tells you which "must stay unchanged" criteria
  are real rather than imagined.
- That behavior the design doc treats as already existing actually exists.

Where the code contradicts the design doc, the code wins: write the criteria against reality and
report the discrepancy (Step 7).

## Step 4 — Lay out the issue

Open the template for the type you settled in Step 1 and copy it. The file *is* the layout — do
not reproduce it from memory, and do not reorder or rename its sections:

- **Feature request** — `.github/ISSUE_TEMPLATE/feature_request.md`
- **Bug report** — `.github/ISSUE_TEMPLATE/bug_report.md`

Make two changes to the copy, and no others:

- **Drop the YAML frontmatter** — the `name:` and `about:` lines between the two `---` markers.
  They belong to GitHub's template picker, not to the issue.
- **Put the title in its place**, as a single `# ` heading at the top of the file.

Everything else stays exactly as the template has it: the headings in the template's order, the
`---------------` rule, the moderator notice byte-for-byte, and the placeholder comment in every
section you are not writing. The two templates word their placeholders differently — the feature
request's brief says "implement the feature" where the bug report's says "resolve the issue" — so
copy them from the file rather than carrying them over from the other type. Replace a placeholder
with your own content only in the sections the type gives you (Step 1).

**Title** — for a feature request, name the deliverable, not the activity. Lead with the feature
or surface the user sees, then the scope in a short clause: `Visitor Groups tiles — no-data and
partial-data states`. For a bug report, name the symptom and where it happens: `Visitor Groups
tile shows "Gathering data" for a group that has visitors`. Lead with a symbol or event only when
the issue has no surface the user sees, such as a new datastore selector or a tracking event:
`` `contact_link_click` event — sent for email, phone, SMS, and messaging-app links ``.

Nothing sits between the title and the first description heading — no epic name, no point
estimate, no dependency line. Where the issue depends on another, that dependency is a clause
inside the description, by real GitHub issue number.

## Referencing another issue — always ask for the number

Every reference to another issue is a real GitHub number that the user gave you. Before you write,
read `.agents/skills/write-issue-requirements/issue-references.md` and follow it.

## Step 5 — Write the description

The description is where the rationale for the issue is primarily written. It answers "why does this issue
exist, and what problem does it solve" for someone who will never read the design doc or the
support thread. Write the sections that belong to the type you settled in Step 1.

### A feature request: the Feature Description

- **Open with what the issue adds, in one bold sentence** — for the user, or for engineers when
  nobody using the plugin will see the change: "**In Visitor Groups, a group's tile shows a
  no-data message when the group has no visitors, and a partial-data badge when the group started
  collecting data during the selected date range.**"
- **Then the gap.** What happens today, and where it falls short. Name the surface that falls
  short, and the component, class or API only when nobody using the plugin will see the change.
- **Outline the work involved for engineers**, in a sentence or two: which surfaces or parts the
  issue adds, and where its scope stops and a sibling issue's begins. Use bold run-in headings
  only when the work has parts of different kinds (server + frontend, markup + asset), and even
  then do not describe what each part contains: the sections of a component, its labels, its
  states and its options are listed in the criteria.
- **Carry over the decisions the issue depends on**, and why — the constraint that an acceptance
  criterion compresses into a single line. "Why the value is stored per-user rather than
  per-site" lives here.
- **Prose paragraphs.** No bullets of criteria, no implementation instructions, no file trees.

### A bug report: the Bug Description and Steps to reproduce

Write both as `.agents/skills/write-issue-requirements/bug-report.md` says, in its Step 5
sections.

### Write in plain, simple words

This matters more than anything else in these sections. Before you write, read
`docs/context/writing.md` and follow it. The same rules apply to the acceptance criteria (Step 6)
and to your reply to the user (Step 7).

Do **not** include, in either type of description:

- **Rationale for the shape of the code.** The description says why the feature *behaves* the way
  it does, for someone who will use it or verify it. Why one listener serves two events, why a
  check sits in one place rather than two, what the code would have looked like otherwise — that
  is the Implementation Brief's material, and only where the implementer needs it. "This is a
  second consumer of one resolution — not a second `closest()` call" and "the short-circuit exists
  for that privacy reason, not for tidiness" leave the reader with nothing they can act on. Write
  the behavior and its reason in ordinary words instead: "when a link is already a contact link it
  sends `contact_link_click` and nothing else, so the phone number in its address is never sent to
  GA".
- **Background the issue does not need.** Explain how something works only when the issue cannot
  be described without it, and then in a sentence or two, not a paragraph.
- **The criteria, restated.** The description says what is wrong or missing and why; the exact
  outcomes, and the scope edge, are the criteria's (Step 6). A sentence that a criterion already
  says is a sentence to cut, unless it gives the reason the criterion leaves out.
- **Links or paths to local design docs and specs.** They don't resolve for someone reading the
  issue on GitHub. Restate the constraint in a clause instead. External links — Figma, a hosted
  doc, public vendor documentation — are fine.
- **References to sibling issues by their position in the design doc** — "issue 5", "the next
  issue", "issue 3 of this epic". The design doc's numbering is not GitHub's, and will be wrong
  the moment the issues are filed. Cite the sibling by the real GitHub number you asked the user
  for, or name its deliverable when there is no number to be had.

## Step 6 — Write the Acceptance criteria

The criteria are the contract: the Implementation Brief is written against them and the PR is
graded on them. Write them for the person who **verifies** the finished work — the QA engineer
who will click through the site, and the reviewer checking that nothing is missing. That person
does not need to know how the code works, so each criterion states something they can observe by
using the feature: what the user does, what the plugin then does, and what the result contains.

**Keep the mechanism out.** Which class holds the logic, that one delegated listener serves every
click, that a lookup table drives the matching, which browser API parses the URL — that is the
Implementation Brief's job, and none of it can be checked by using the feature. "Matching uses
the parsed `URL.hostname` against an allowlist" tells a tester nothing; "clicking a link to
`https://notwa.me/1555` sends no event" tells them exactly what to try and what to expect. When
the criteria drop a rule the implementer still needs, put it in the brief.

On a bug report, the criteria are the corrected behavior, as
`.agents/skills/write-issue-requirements/bug-report.md` Step 6 says.

### Shape

- A flat list of `*` bullets.
- **One outcome per bullet.** Nest a second level when a single outcome has an enumerable set of
  cases — the conditions under which a hook must not fire, the values a param may take, the
  forms excluded from a match rule.
- A **table** when a criterion enumerates a lookup that prose would obscure (each widget slug
  and the module that owns it). Inline it; never link out to it.

### Content

Each bullet states an outcome:

- **Lead with the precondition** when the behavior is conditional — "When the module is
  connected and the user has view access (#12345), …".
- **Name the real thing** — the parts of it that appear in the outcome: the event name and its
  params, the config key, the inline-data global, the user-facing string, the page it renders on.
  Name a class, hook or filter when the outcome itself is server behavior someone verifies on the
  server; do not name the internals that merely produce a visible result. Names the issue invents
  are spelled out in full words — `character_count`, never `char_cnt`.
- **Write user-facing strings with the terms in `docs/context/terminology.md`**, even when the
  design capitalizes a term differently. Say so on the issue when you change a design's
  capitalization.
- **Give the input that produces the outcome**, in the form a tester can paste or click: the
  exact `href`, URL, setting value or sequence of clicks. `https://wa.me/15551234567` is
  verifiable; "a WhatsApp link with a recipient" is not.
- **State the whole outcome, not half of it.** "`https://notwa.me/1555` must not classify" leaves
  out *as what*; "clicking it sends no event" is complete. A criterion the reader has to
  interpret cannot be graded.
- **List every case you refer to as a group.** "Share links are excluded" is not checkable until
  the criterion writes out the share links it means. Give the members inline, or in a table the
  criterion carries.
- **Give the values**: `viewContext: 'mainDashboard'`, `dateRange: 'last-28-days'`, `limit: 3`,
  a 300-second cache TTL.
- **State cardinality** when it matters: "at most once per request", "exactly once per page
  view", "exactly one of the four states".
- **Say what must stay unchanged** when the change touches shared code, naming the consumers
  that would otherwise regress.

### Keep them compact

A criterion states the outcome of implementing the brief, and nothing else. Cut:

- **Rationale.** No "because", "since", "so that", "— the same reasoning as X". If a bullet
  explains itself, the explanation belongs in the Feature Description.
- **Technique and mechanism.** *How* the plugin matches, parses, stores or listens is the brief's
  job. "The value falls back to the site default when the user setting is unset" is an outcome;
  "read with `array_key_exists()` rather than `isset()`", "a single delegated listener on
  `document`", "driven by one lookup table keyed by scheme and host" are mechanism — keep the
  outcome and its counter-example ("an explicit `null` is preserved"), drop the rest.
- **Negative parentheticals.** No "(not an `id`)", "(not the raw response)", "rather than
  assumed to be the first entry". State what it *is*.
- **Restatements.** Name the thing once, in the bullet that defines when it happens. Never add
  a separate "the selector is named `X`" bullet, and never re-justify the name.
- **Criteria that another criterion already implies.** A bullet that lists the three options
  shown already says a fourth is not shown; a separate "X is not offered" bullet adds nothing.
  The same goes for a closing "only as described above". Merge two bullets that describe one
  flow — "choosing changes nothing until Apply" and "Apply applies it" are one outcome.
- **Behavior a prerequisite issue already delivers.** When this issue builds on another, its
  criteria cover what this issue adds. Do not restate behavior the earlier issue made true and
  this issue's change cannot break — that a dialog discards edits on Cancel, or that the old
  control still renders while the feature flag is off. "Say what must stay unchanged" is for
  shared code this issue touches, not for the work it builds on.
- **Preconditions that are always true.** Do not lead with "When the feature flag is on" when
  the surface the criterion describes exists only while the flag is on.
- **Work that isn't being done.** No "no new setting is registered", "no Storybook story is
  added", "no migration needed". Silence already says it.
- **"Out of scope" and "Known limitations" lists.** The list form names work instead of behavior,
  and nobody can grade it. A boundary that matters is a criterion like any other: write it as the
  outcome at the edge. "The button renders on the single product template, and the cart and
  checkout pages render nothing" is assertable; "Out of scope: cart and checkout" is not.

The criteria are the contract, so **the scope boundary lives here**, in that form — not as a
clause in the description, which no PR is graded against. Keep the negatives that **are** outcomes
and that a test can assert: "the notification is not rendered when …", "an unconnected module
contributes nothing", "the legacy option is not written", "the payload carries the slug and
nothing else", "nothing is enqueued when the feature flag is off". A boundary with no observable
edge — nothing a tester could do that would show the difference — is not one the issue needs.

### Cut before you finish

Before you report, and without being asked, read the description and the criteria side by side.
Cut each description sentence that a criterion already says, unless it gives a reason the
criterion leaves out, and each criterion that "Keep them compact" rules out. Stop when a further
cut would lose an outcome or a reason.

## Step 7 — Report what did not go in the issue

Everything you decided, cut or discovered belongs in your reply to the user — not in the issue:

- **The type you wrote**, when the user did not name it and you asked — one line saying which
  template you used, so a wrong answer costs one reply rather than a review cycle.
- **Decisions you had to make** because the design doc was silent, flagged as decisions so the
  user can overrule them.
- **Discrepancies** between the design doc and the code, with the `file:line` you checked.
- **Anything you added** beyond the design doc's scope for this issue, so the user can drop it.
- **On a bug report**, what `.agents/skills/write-issue-requirements/bug-report.md` Step 7 lists.
- **Cross-references** — every issue number you were given and what you cited it for, any
  reference you dropped because no number was available, and any locally-written issue that still
  has to be filed before this issue's text is final.

---

## Guardrails

- **Produce a file, don't publish.** Write the issue as a markdown file and let the user place it.
  Never run `gh issue create` or `gh issue edit`, and never post a comment, unless the user asks.
- **No local paths** anywhere in the sections you write. A reader on GitHub cannot open them.
- **One issue per unit of work.** If the source material describes more, write them as separate
  files rather than merging them.
