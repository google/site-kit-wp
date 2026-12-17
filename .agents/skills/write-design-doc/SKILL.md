---
name: write-design-doc
description: >
  Author or edit a Site Kit design doc under `design-doc/`: the optional staged workflow
  (preparation notes, drafting, work estimates, refinement) and where its outputs live, and
  the house conventions for screenshots, Mermaid diagrams, anchors, structure, tables, work
  estimates, Google Docs export and style. Use when the user asks to prepare for, write,
  draft, refine, or edit a design doc or one of its sections.
argument-hint: "[design doc path or section]"
allowed-tools: Bash, Read, Grep, Glob, Edit, Write
---

# Author or edit a design doc

The conventions below apply throughout a design doc, whichever section you are writing. What
a specific feature requires lives in that feature's introduction and the sources it names, not
in this skill. [reference.md](reference.md), next to this file, holds material needed only for
some tasks: setting up the workspace, fetching the template, examples and feature documents,
self-check commands, Google Docs export, and editing the doc in Google Docs. Read it when the
workspace, template or examples are missing, when finishing a pass, when preparing the doc for
review, or when changing it during review.

## Workspace

Design-doc work is kept out of the Site Kit repository. Everything written for a feature goes in
`design-doc/<feature>/`, where `<feature>` is a kebab-case slug of the feature name (e.g.
`date-picker`). `design-doc/` is ignored by the Site Kit repo and is its own git repository.
The user may give it a remote, which must be a private repository, to back up or share their
design-doc work.

- If `design-doc/` doesn't exist, or isn't a git repository, [set it
  up](reference.md#setting-up-the-workspace) before writing anything.
- Never write design-doc output anywhere else in the Site Kit repo.
- Commit in the workspace repository only when the user asks, but help them keep its history
  (see [Managing the workspace history](#managing-the-workspace-history)). Never add a remote
  to it or push it unless the user asks, and never commit design-doc files to the Site Kit
  repository.

The shared tooling, tracked by Site Kit, lives in `scripts/design-doc/`. All source material
lives in the workspace, versioned with the work: the fetched template and examples, shared by
every feature, in `design-doc/sources/` (so no feature can be named `sources`), and a
feature's own documents (PRD, review docs), [copied](reference.md#fetching-feature-documents)
into `design-doc/<feature>/sources/`.

### Feature layout

Each output has one fixed location in the feature's directory, `design-doc/<feature>/`:

```
introduction.md          # the feature introduction
sources/                 # local copies of the PRD, review docs, etc.
preparation/
  overview.md            # P1
  architecture.md        # P2
  components.md          # P3
  outline.md             # P4
  screenshots/
  diagrams/
design-doc.md            # the design doc
screenshots/
diagrams/
```

Each stage writes to its location, editing the file in place or rewriting it. Earlier versions
are kept in the workspace repository's git history, which the user manages; see
[Managing the workspace history](#managing-the-workspace-history).

### Managing the workspace history

The user decides when to commit; never commit unless asked. Keep the history easy for them to
manage:

- **Before overwriting a file wholesale**, run `git -C design-doc status --short` on it. If it
  has uncommitted changes, stop, tell the user, and offer to commit them first, so a draft is
  never silently lost.
- **Keep `diagrams/` in step with the doc.** The rendered PNGs are tracked, so when a pass
  changed a ```` ```mermaid ```` fence, re-render the changed document with
  `node scripts/design-doc/markdown-mermaid-to-png.ts <doc>.md` (see [Preparing the doc for
  Google Docs](reference.md#preparing-the-doc-for-google-docs)) before suggesting a commit.
  The `-rendered.md` and `-embedded.md` copies are regenerated on each export and ignored by
  the workspace's `.gitignore`.
- **When a stage or edit pass is done**, end the reply with a suggested commit command for the
  files it changed, including `diagrams/`, e.g.
  `git -C design-doc add date-picker && git -C design-doc commit -m "P2: define architecture."`.
  Don't run it unless asked.

## Feature introduction

Each feature has one introduction, `introduction.md`, which is the only feature-specific input
every stage reads. If it is missing, write it first (or ask for what it needs). It contains:

- **Feature** — its name, and a sentence on what it is and which product it belongs to.
- **Resources** — the PRD, Figma file, and any notes or review documents, each with its link
  and, for documents, the path of its [local copy](reference.md#fetching-feature-documents) in
  the feature's `sources/` directory. Stages read the local copy, not the original. Also note
  where extra context lives (e.g. comments on a Google Doc).
- **Template and examples** — `design-doc/sources/design-doc-template.md` (fetched if
  missing; see [Fetching the template](reference.md#fetching-the-template)) and
  `design-doc/sources/examples/` (fetched if missing; see [Fetching the
  examples](reference.md#fetching-the-examples)).
- **Scope** — the phase being designed, what is in scope, and what is deferred to a later
  phase.

## Procedure

1. **Identify the feature** and its `<feature>` slug from the request or an existing
   `design-doc/<feature>/` directory; if neither makes it clear, ask.
2. **Read the context** before writing:
   - the feature introduction (`design-doc/<feature>/introduction.md`; if it is missing,
     [write it first](#feature-introduction)), and every resource it and the request point
     to, [fetching a local copy](reference.md#fetching-feature-documents) of any document that
     has none;
   - the template (`design-doc/sources/design-doc-template.md`;
     [fetch it](reference.md#fetching-the-template) first if it doesn't exist) and, for
     structure and depth, the example design docs in `design-doc/sources/examples/`
     ([fetch them](reference.md#fetching-the-examples) first if there are none);
   - the target document, if one already exists and you are editing it (not when [redoing a
     stage from scratch](#authoring)).
3. **Author or edit** the requested stage or section(s), applying every convention below.
4. **Self-check** with the [checklist](reference.md#self-check) before finishing.

## Stages

A full doc can be written in one pass, but for a large feature it is usually better to build
it in the stages below, one request per stage. Each stage is optional and can be run on its
own — run only the ones the request asks for.

### Preparation

Working notes that feed the doc, in the feature's `preparation/` directory.

| Stage | Output | Uses | Content |
| --- | --- | --- | --- |
| P1. Understand requirements | `overview.md` | PRD, Figma | An overview of the feature, with Figma screenshots following the [screenshot conventions](#screenshots). |
| P2. Define architecture | `architecture.md` | P1 | The core architecture: data flow, datastores, REST and settings changes, grounded in real, [verified](#style-guide) APIs. |
| P3. List components | `components.md` | P1, P2 | The new React components as a [hierarchy](#tables), and anything worth flagging that isn't an implementation detail. |
| P4. Outline the detailed design | `outline.md` | P1–P3 | A skeleton of the detailed design section: sub-section headings, each with a very brief description. |

### Authoring

All authoring stages work on `design-doc.md`.

| Stage | Content |
| --- | --- |
| A1. Overview and detailed design | Write every template section up to and including the detailed design. Follow the P4 outline, if there is one. |
| A2. Refine the overview and detailed design | Revise those sections in place. |
| A3. Remaining sections, barring work estimates | Add every other template section except the work estimates. |
| A4. Work estimates | Add the [work estimates](#work-estimates) section, once the rest of the design is settled. |
| A5. Refine the whole doc | Revise all sections together for consistency, accuracy and the [style guide](#style-guide). |

The preparation notes are working material: carry their decisions into the doc, and leave
detail that an implementation brief would specify. Ground A2–A5 in the requirements and
preparation notes, not only the existing draft — the draft may have drifted from them.

**Redoing a stage from scratch** (when the request asks for a fresh version rather than an
edit): write it from the introduction, sources and preparation notes without reading the
existing output, then overwrite it. Reading a draft you are replacing anchors the new one on
its mistakes.

## Template

- **Keep the template's formatting**: its bold headings (`# **Context**`), header table and
  italic metadata block paste cleanly into Google Docs. Add `{#anchor}`s to headings as
  [needed](#intra-document-links).
- **Replace the italic prompt text** under each heading with content; don't leave it in. The
  exceptions are the prompts under Revision history and Changes during engineering, which
  stay. Also replace the template's placeholders (`<Feature Name>`, `Person`, `Date`, `File`)
  and delete its example open questions.
- **Answer every Common considerations subsection** (Dashboard sharing, Tester plugin, Site
  Health, Feature Discovery, Internal Measurement). When the feature needs nothing there, say
  so in one sentence — reviewers check each one, so don't delete the subsection.
- **Keep the revision history current**: newest row on top, the author as a `mailto:` link
  (the user's name and Google Workspace email, which may differ from their git identity:
  reuse them from an earlier row of theirs in the doc, otherwise ask), dates as
  `DD Mon YYYY`. Add a row whenever the doc changes significantly.
- **Leave "Changes during engineering" with its empty table**: delete the template's example
  rows, keeping the header row and one empty row. The epic lead maintains it once engineering
  starts; it is not written at design time.

## Screenshots

Screenshots (e.g. exported from Figma) should be:

- Saved to the `screenshots/` directory next to the document that uses them: the feature's
  `screenshots/` for the design doc, `preparation/screenshots/` for preparation notes. When the
  design doc uses a screenshot taken for a preparation note, copy it into the feature's
  `screenshots/` rather than linking across directories, so the doc stays self-contained.
- Chosen for what they show that prose can't (see [Keeping the doc
  short](#keeping-the-doc-short)).
- Named according to the feature or section they represent, with a numeric prefix, e.g.
  `01-overall-structure.png`, `02-entry-points.png`.
- Referenced in the document with standard Markdown image syntax pointing at that
  subdirectory:

  ```markdown
  ![Overall structure](screenshots/01-overall-structure.png)
  ```

Capturing them well (with the Figma connector, `get_screenshot` on a node ID taken from the
Figma URL, and `get_metadata` for its text):

- **Composite onto an opaque (white) background**, with a little padding. A transparent
  background makes dark text invisible when the doc is viewed in dark mode. With ImageMagick
  (`magick` in version 7, `convert` in version 6):
  `magick in.png -background white -flatten -bordercolor white -border 24 out.png`.
- **Keep text legible.** A tall frame scaled to page width becomes unreadable — capture it
  at full resolution, or split it into readable sections.
- **Take exact UI copy from Figma's text nodes (metadata), not by transcribing a scaled
  image** — but confirm it visually, since metadata also includes hidden/overlapping layers.
- **Render the specific inner node in isolation** to avoid the spotlight/overlay dimming a
  surrounding frame applies.
- **No orphans.** Every saved screenshot must be referenced by a document in its directory
  (the design doc, or for `preparation/screenshots/`, one of the preparation notes); delete
  any that end up unreferenced so the folder matches its documents.

## Diagrams

Author diagrams in [Mermaid](https://mermaid.js.org/). The inlined ```mermaid fence in the
document is the **authoritative source** for each diagram.

- Inline each diagram in a fenced ```` ```mermaid ```` block:

  ````markdown
  ```mermaid
  Mermaid code here
  ```
  ````

- Rendered PNGs live in the `diagrams/` directory next to the document, generated from the
  inline fences by `scripts/design-doc/markdown-mermaid-to-png.ts` (see [Preparing the doc
  for Google Docs](reference.md#preparing-the-doc-for-google-docs)). They are named after the
  document and their order in it (`design-doc-01.png`, `design-doc-02.png`, …), so the
  preparation notes can share `preparation/diagrams/`, and a document's PNGs are replaced on
  every render. They are tracked in the workspace repository, so [re-render before
  committing](#managing-the-workspace-history) a change to a diagram. Regenerate
  them from the doc rather than editing the PNGs or hand-maintaining separate `.mermaid`
  source files, which drift out of sync.
- **Validate every diagram before relying on it** with the script's `--check` mode (see the
  [self-check](reference.md#self-check)) — `mmdc` is finicky, state diagrams especially.

Avoid these Mermaid pitfalls, which break the parse or render literally:

- No semicolons inside sequence-diagram message text — they terminate the statement. Use
  commas.
- No `<br/>` inside state-diagram edge/transition labels — keep those labels single-line.
- No HTML entities (e.g. `&rarr;`) in labels — `mmdc` prints them literally. Use plain words.

## Intra-document links

The design doc (`design-doc.md`) is pasted from Markdown into Google Docs. To ensure its
internal links still resolve there, give every link target section an explicit anchor and
link to it by anchor.

Append the anchor to the target heading as `{#anchor-name}` and link to it as
`[text](#anchor-name)`.

This applies only to the design doc. The introduction and preparation notes aren't exported,
so keep their headings plain and link to the slug a Markdown viewer generates
(`## 3. Data availability dates` → `#3-data-availability-dates`).

- **Say it once.** Specify each concept or mechanic in exactly one home section and
  cross-reference it elsewhere by anchor. Don't re-explain the same behavior in several
  places — table cells especially should *identify* a thing and link to its owning section,
  not restate its behavior.
- **Prefer anchor links over positional references.** "See the section above/below" breaks
  silently when sections are reordered; use a `{#anchor}` link and keep the scheme
  consistent throughout the doc.

## Document structure

- **Structure around the reader's mental model, not discovery order.** Give each major UI
  surface (tab/view) its own section; don't leave orphan sub-sections stranded between
  unrelated parents.
- **Keep the Overview high-altitude and skimmable** — a new engineer should grasp the shape
  in a minute. Push implementation-grade detail down to its owning section (which also
  avoids a second copy to keep in sync).
- **Define the model before the API.** Describe the conceptual/data/state model first, then
  the selectors/actions that implement it, so nothing forward-references undefined semantics.
- **Include a traceability table** enumerating every item the doc must cover (e.g. each
  catalog entry → type → handling). It's the artifact reviewers check row by row, and it
  forces you to place every case, not just the tidy ones.
- **For a dense concept**, separate intent from mechanism: state the rules as a short named
  list, each with a one-line "why"; add a concrete worked example; and define any notation
  explicitly rather than glossing it inline.

## Keeping the doc short

A shorter doc is quicker to review. Design docs vary a lot with their subject, so there's no
fixed shape, but when a doc runs long, these can help:

- **Lead with the decision.** A section that opens with what it decides, in bold, reads faster
  than one that opens with how things work today.
- **Move reference material out of the way.** File paths, report options, lists of callers or
  a full set of user-facing copy matter to whoever picks up an issue, not to every reviewer.
  An appendix works, or, for a lot of it, a Google Docs tab of its own, kept in its own
  Markdown file next to the doc. Pasted Markdown can't link between tabs, so the doc mentions
  the tab by name (see [Preparing the doc for Google
  Docs](reference.md#preparing-the-doc-for-google-docs)).
- **Keep screenshots that show what words can't**, such as placement or layout, and crop them
  to the part that matters. A frame that only shows a string or a label can be a Figma link.
- **Group small changes** under one heading rather than giving each its own.
- **Link rather than restate.** Point to an earlier design doc for what it already describes.
- **Keep the epic to its feature.** A fix for an existing bug can be its own issue, named in a
  sentence.

## Tables

- Inventory surfaces as tables (e.g. `Surface | key | predicate`), not prose paragraphs.
- **Show new components by where they render**, not as a list of every affected component:
  a `Name | Rendered by | Role` table, placing each new component under the existing
  component that renders it. Draw the hierarchy as a [Mermaid](#diagrams) flowchart instead
  only when it shows the structure more clearly, e.g. when new components nest several
  levels deep.
  Leave changes to existing components (titles, labels, conditions) to the issues the doc is
  broken down into. Call out only what isn't such a detail: where the designs don't match
  the codebase, a design gap, or a dependency on unmerged work.
- Keep an identity/"Role" cell to one line that *names* the thing and links to its owning
  section — don't re-specify behavior there.
- Escape literal pipes as `\|` inside cells (e.g. type unions like `'a' \| 'b'`).

## Work estimates

- Columns: Issue # / Title / Story Points / Description / Dependencies, replacing the
  template's `Notes` column with Description and Dependencies. Lead each Description with
  `JS.`/`PHP.` and cross-reference sections by anchor. Group the rows by area, under bold
  heading rows.
- **Prefer vertical slices.** An issue is easier to test and review when it delivers
  something QA can check, so consider keeping a store, hook, selector or stored value with
  its first consumer, a dashboard rule with its PDF version, and a change with a fix it can't
  work without. Some groundwork, such as storage or a cache change, is still clearer on its
  own.
- **Combine related issues while the scope stays clear.** Separate issues usually read
  better when combining them would give an issue much larger than the others, when they're in
  different repositories, or when each already works and ships on its own, such as a PHP
  change and a JS change that don't need each other.
- When splitting or merging issues, **preserve the total story points**, renumber
  sequentially with no gaps, and update every Dependencies entry and inline `#N` reference so
  each resolves to a valid, earlier issue.
- **Title each issue by what it changes**, not by the phase or doc it belongs to.
- Keep the template's `TOTAL: XX STORY POINTS` line as a placeholder; don't fill in the
  total.
- **Treat estimating as a check on the design.** An issue that needs a decision the doc
  doesn't make, such as a surface the design skips, is a gap: settle it in the doc's own
  section, then size the issue.

## Style guide

- **Be concise, but use human-friendly language.** Favor clear prose over terse notes.
- **Use diagrams sparingly.** Reach for one only when it carries information that prose
  would carry less well.
- **Leave out what doesn't change, and who decided what.** A sentence that says some code
  needs no change, that an answer stays the same, or that someone confirmed a decision adds
  length without adding design. State the decision, and keep the record of who agreed it in
  the comment threads.
- **Don't explain the obvious.** The audience is technical, experienced Site Kit developers
  who already know the codebase and its existing features and concepts. Write for them.
- **Keep the doc self-contained.** Don't send readers to internal preparation or working
  files; linking canonical external sources (PRD, Figma, features list) is fine.
- **Verify before you cite.** Check every code reference (selector, action, component, path,
  API name) against the actual codebase; ground approaches in real, confirmed APIs, never
  plausible-sounding invented ones.
- **Decide, or defer explicitly.** Resolve open points, or move them to an "Open questions"
  section — never leave half-decided "can…" statements that read as decided-ish.
  Link each open question from the section it concerns, next to the decision it affects,
  since readers reach that section first.
- **Reserve bold** for terms being defined and for decisions. Bolding several phrases per
  paragraph drains emphasis of its signal.
- **Use US English** (color, behavior, catalog), to match the codebase style guide.
- **Name a UI surface with what it is.** Write anything the user sees by name, such as a
  dashboard section, widget title or tab label, as the UI writes it, in italics, followed by the
  kind of surface it is: "the *Site goals* section", "the *Search traffic* widget", "the *In the
  Field* tab". A feature named in passing stays in lowercase, as `docs/context/terminology.md`
  writes "visitor groups".
- **Keep current and planned behavior apart by tense.** Use the present tense for what exists
  before the change, and "will" for changes to it ("`getLatestSelectableDate()` will return
  yesterday"). Say "existing", "already" or "today" rather than "on `develop`", which will hold
  the change once engineering starts. Anything plainly new or proposed can take the present
  tense, since it reads faster and can't be misread ("A new `DataAvailabilityNotice` renders
  below…"). Where the present tense would make a change to something existing read as how it
  works today, use "will", mark the existing with "today" or "already", and keep the two in
  separate sentences. Keep "would" for hypotheticals and open questions.
- **Avoid vague magic constants.** Give a concrete value, or explicitly defer it to UX polish.
- **Edit cleanly, leaving no trace of the edit.** When editing the document in response to a
  prompt, write the updated content as if the document had always been written that way.
  Don't leave editing artifacts in the document — no "Previously…", "This has been updated
  to…", "Note: this replaces…", or wording that justifies or explains the change. Any
  explanation of what changed belongs in your reply to the user, not in the document.
  Likewise, don't pad the edited section with background or context that isn't needed to
  understand it on its own. In particular:
  - Don't justify what the design omits ("we don't need X because…"), and don't narrate
    rejected or prior approaches inline — confine rejected-alternative rationale to a
    dedicated "Alternatives considered" section.
  - When a decision changes, propagate it through every affected section, table, and diagram
    (grep for stale references) so the doc never contradicts itself.
  - Reviewer feedback arrives as inline `[COMMENT: …]` markers: apply the change and delete
    the marker.
- **Once the doc is in review, change only what the feedback needs.** Each change is more for
  reviewers to check, so leave unrelated wording alone, and rewrite only the words a decision
  changes. Then [make the same change in Google Docs](reference.md#editing-the-doc-in-google-docs).

