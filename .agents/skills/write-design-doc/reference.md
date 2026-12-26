# Design-doc tooling reference

How to set up the workspace, fetch the template, examples and feature documents, and commands
for checking a design doc, exporting it to Google Docs and editing it there. Read this when the
workspace, template, examples or a feature's documents are missing, when finishing a pass over
a doc, when preparing it for review, or when changing it during review.

## Setting up the workspace

The [workspace](SKILL.md#workspace) is a git repository at `design-doc/`, ignored by the Site
Kit repo. Create it from the plugin root:

```sh
git init design-doc
printf '%s\n' '# Regenerated on every Google Docs export.' '*-rendered.md' '*-embedded.md' \
  '# Per-machine Puppeteer config for the design doc scripts.' 'puppeteer-config.json' \
  > design-doc/.gitignore
EXCLUDE=$(git rev-parse --git-path info/exclude)
grep -qxF /design-doc/ "$EXCLUDE" \
  || { echo /design-doc/ >> "$EXCLUDE" && echo "Added /design-doc/ to $EXCLUDE"; }
```

Site Kit's `.gitignore` ignores `design-doc/` too, but only on branches that include this
skill. `.git/info/exclude` applies on every branch, so switching to an older branch doesn't
expose the workspace to `git add` or `git clean`. If the workspace already exists without the
`.gitignore` or the exclude entry, add them.

To back the workspace up or share it, the user can push it to a private repository they own:

```sh
git -C design-doc remote add origin <private-repo-url>
git -C design-doc push -u origin HEAD
```

The workspace holds copies of internal documents (PRDs, review docs, unreleased designs), so
the remote must be private. Add a remote or push only when the user asks.

`.git/info/exclude` is outside the workspace, so when the entry is added, tell the user in one
line what was added, why, and that deleting that line undoes it. Say nothing if it was already
there.

Then confirm the Site Kit repo ignores it: `git check-ignore design-doc` must print the path.
If it prints nothing, stop and tell the user rather than writing into it — the workspace would
otherwise show up as an embedded repository in Site Kit's `git status`.

## Fetching the template

The canonical template is the Google Doc
<https://docs.google.com/document/d/1ZW8HLsdqepJJBseMeLGTiHcF05ZLsqCiZVzNJxsA7jM/edit>. If the
local copy at `design-doc/sources/design-doc-template.md` doesn't exist, fetch it before
reading the context:

1. Export the doc as Markdown with the Google Drive connector (read or download file ID
   `1ZW8HLsdqepJJBseMeLGTiHcF05ZLsqCiZVzNJxsA7jM` as `text/markdown`). Without a connector, ask
   the user to download it via **File → Download → Markdown (.md)**.
2. Save it to `design-doc/sources/design-doc-template.md` unchanged.
3. [Extract its embedded images](#extracting-embedded-images), if it has any.

If the file already exists, use it as is; don't re-fetch it unless the user asks.

## Fetching the examples

Example design docs live in `design-doc/sources/examples/`. If the directory is missing or
contains no examples, fetch some before reading the context:

1. Ask the user for the Google Doc links of one or more existing design docs to use as
   examples. Don't guess or search Drive for them.
2. Export each doc as Markdown with the Google Drive connector (read or download its file ID —
   the part of the URL after `/d/` — as `text/markdown`). Without a connector, ask the user to
   download each via **File → Download → Markdown (.md)**.
3. Save each one unchanged to `design-doc/sources/examples/`, named after the doc in
   kebab-case (e.g. `key-metrics-design-doc.md`).
4. [Extract each one's embedded images](#extracting-embedded-images), if it has any.

If examples already exist, use them as they are; don't re-fetch them or ask for more unless the
user asks.

## Fetching feature documents

A feature's PRD, review documents and other written resources are kept as local copies in
`design-doc/<feature>/sources/`, so every stage reads the same version without a round trip to
Drive. When the [feature introduction](SKILL.md#feature-introduction) lists a document with
no local copy:

1. Export it as Markdown with the Google Drive connector (read or download its file ID as
   `text/markdown`). Without a connector, ask the user to download it via **File → Download →
   Markdown (.md)**.
2. Save it unchanged to the feature's `sources/` directory, named after the doc in kebab-case
   (e.g. `prd.md`, `ux-review.md`), and record the path next to its link in the introduction.
3. [Extract its embedded images](#extracting-embedded-images), if it has any.

The Markdown export leaves out comments. When the introduction says context lives in a doc's
comments, read them from the original (or ask the user to paste them) and save them alongside
as `<doc>-comments.md`.

Figma files stay remote: screenshots taken from them go in the `screenshots/` directory next to
the document that uses them, as in the [screenshot conventions](SKILL.md#screenshots).

If a local copy exists, use it as is; re-fetch it only when the user says the original has
changed.

## Extracting embedded images

Google Docs' Markdown export embeds each image as a base64 data URI, in reference-style
definitions at the end of the file (`[image1]: <data:image/png;base64,…>`). Reading such a file
pulls megabytes of base64 into context, so after saving an export, check for them and extract
them (from the plugin root):

```sh
F=path/to/export.md
grep -q '^\[[^]]*\]: *<data:image/' "$F" \
  && node scripts/design-doc/markdown-convert-embedded-images.ts extract "$F"
```

This writes `<name>-extracted.md`, with the images saved as files in a `<name>/` directory
alongside, and leaves the original unchanged. From then on, read the `-extracted.md` copy
instead of the original, and view an extracted image only when it matters. If the grep finds
nothing, the file has no embedded images: read it directly.

## Self-check

Before finishing, run these from the plugin root against the doc
(`DOC=design-doc/<feature>/design-doc.md`, or a preparation note) and fix anything they
report:

- **Every anchor link resolves** (design doc only):

  ```sh
  comm -23 <(grep -o '](#[^)]*)' "$DOC" | sed 's/](#\(.*\))/\1/' | sort -u) \
           <(grep -o '{#[^}]*}' "$DOC" | sed 's/{#\(.*\)}/\1/' | sort -u)
  ```

- **No orphan screenshots, and no broken image links** (run in bash, since zsh errors on an
  empty glob):

  ```sh
  bash -c 'cd "$(dirname "$1")" && D=$(basename "$1")
    for f in screenshots/*; do [ -e "$f" ] && ! grep -qF "$f" --exclude="*-rendered.md" --exclude="*-embedded.md" -- *.md && echo "orphan: $f"; done
    grep -oE "!\[[^]]*\]\([^)\" ]+" "$D" | sed "s/.*(//" | grep -vE "^[a-z]+:" |
      while read -r f; do [ -e "$f" ] || echo "missing: $f"; done' _ "$DOC"
  ```

  A screenshot counts as used if any source `.md` file in the doc's directory references it,
  since the preparation notes share `preparation/screenshots/`; the rendered and embedded
  copies don't count. `diagrams/` PNGs are referenced
  only by the rendered copies, so they aren't checked here.
- **Every diagram renders**: `node scripts/design-doc/markdown-mermaid-to-png.ts --check "$DOC"`
  exits without errors. `--check` renders to a temporary directory and writes nothing next to
  the doc.
- **No leftovers**: these find no review markers, template placeholders or template prompt
  text. The second matches the template's own prompt lines exactly, except the Revision
  history and Changes during engineering prompts, which stay:

  ```sh
  TPL=design-doc/sources/design-doc-template.md
  grep -nE '\[COMMENT:|\\<Feature Name\\>|PersonPerson|question \\#[12]\*\*|Do xyz|Added x, y, z' "$DOC"
  grep -nFxf <(grep -E '^\*[A-Z]' "$TPL" | grep -vE '^\*(While Google Docs|This section is intended)') "$DOC"
  ```

  Skip the second for a preparation note, which doesn't follow the template.
- **Style**: reread against the [style guide](SKILL.md#style-guide) and [Keeping the doc
  short](SKILL.md#keeping-the-doc-short) — concise, diagrams sparing, nothing obvious
  over-explained, no editing artifacts, US English.

## Preparing the doc for Google Docs

Design docs are reviewed in Google Docs, which can't render fenced ```mermaid blocks and
won't follow relative image paths. Bake a self-contained companion of the source doc:

Run both from the plugin root.

1. **Render diagrams to PNG**: `node scripts/design-doc/markdown-mermaid-to-png.ts <doc>.md`
   replaces each inline ```mermaid fence with a rendered PNG (on a white background) at
   `diagrams/<doc>-NN.png`, writing `<doc>-rendered.md`. The doc's old PNGs are replaced, so
   they always match it. If any diagram fails to render, the script writes nothing, leaving
   the previous PNGs and `<doc>-rendered.md` as they were. The script uses `mmdc` if it is
   installed, and otherwise runs the version pinned in the script with `npx`, which downloads
   it on first use.

   On Linux, if every diagram fails with Chrome's "No usable sandbox" error, stop and tell
   the user. The fix is theirs to make: a git-ignored `design-doc/puppeteer-config.json`,
   which the script uses automatically, containing
   `{ "executablePath": "/opt/google/chrome/chrome" }` (or `{ "args": [ "--no-sandbox" ] }`
   without an installed Chrome).
2. **Embed images**: `node scripts/design-doc/markdown-convert-embedded-images.ts embed
   <doc>-rendered.md` inlines every `![](…)` image as a base64 data URI, writing
   `<doc>-rendered-embedded.md` — a single file that survives a paste into Google Docs
   (`extract` reverses this). A doc with no images has nothing to embed, so the script writes
   no file, and `<doc>-rendered.md` is the one to paste.

Two Apps Scripts tidy the doc after pasting. Each holds example values in the settings at the top
of the file, so paste it into the doc's **Extensions › Apps Script** and edit those for the doc
before running it.

After pasting, tables come out centered with narrow columns and cramped cells. Run
`scripts/design-doc/google-docs-format-tables.gs` from the doc's **Extensions › Apps Script**:
it pads every cell and sizes each table's columns to fit their text, leaving tables with smart
chips, such as the reviewer table, at their widths. Set `TAB_TITLES` to the tabs just pasted,
and for a pageless doc, `MAX_TABLE_WIDTH` (the page width Apps Script reports doesn't apply).
Apps Script can't align a table, so set each one to left-aligned in its **Table options**.

When the doc spans more than one Google Docs tab, each kept in its own Markdown file, run both
steps on each file and paste each one's final file into its own tab. Pasting can't create
tabs or links between them, so after pasting, run `scripts/design-doc/google-docs-link-tabs.gs`
from **Extensions › Apps Script**, with `LINKS` listing each tab's mentions of the others, to turn
those mentions into links. A mention such as "the Reference tab's *Copy* section" links to that
heading, which needs the Google Docs API added under the script's **Services**. After pasting part of a
tab, such as a revised section, run its `fixAnchorLinks` function too: it repairs `#anchor`
links pasted without their heading. List any anchor that isn't its heading's name lowercased and
hyphenated in `ANCHOR_HEADINGS`, and the tabs to repair in `ANCHOR_TABS`.

The hand-written source `.md` is canonical; regenerate the rendered/embedded copies from it
rather than editing them. Pasting back from Google Docs leaves Markdown specials
backslash-escaped (`\+`, `\!`, `\#`, `\[`) — expect and preserve these when syncing edits
into the source.

## Editing the doc in Google Docs

Once the doc is in review, make each change in the source `.md` first, then the same change in
Google Docs. With a Google Docs connector that exposes the Docs API's `documents.batchUpdate`,
ask the user, then add it as suggestions rather than having them paste it:

- **Suggest, don't edit.** Set `writeControl.writeMode` to `SUGGEST`, and `requiredRevisionId`
  to the revision you read, so the batch fails if the doc has changed since.
- **Replace phrases, not paragraphs**, so each suggestion reads as a small diff.
- **Work from the end of the tab backwards**, so a request doesn't move the text later ones
  point to. Insert the new text at the end of the old, then delete the old: a suggested
  deletion stays in the doc, so it moves nothing.
- **Style every inserted run.** Inserted text takes the style of the text before it, so follow
  each `insertText` with an `updateTextStyle` per run, listing every property the doc uses in
  `fields` so a plain run drops an inherited code or bold style.
- **Check the result** by reading the doc again. A suggested run keeps its old style in
  `textStyle`, and its new one in `suggestedTextStyleChanges`.
