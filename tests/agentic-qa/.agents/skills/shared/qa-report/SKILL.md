---
name: qa-report
description: Finish a Site Kit QA run - review the screenshots for visual problems, write the run report and cut a video clip for each finding. Used as the last step of every QA journey.
---

# Write the QA report

**Before you start:** the journey is finished (or Blocked), the video is stopped, and
`runs/<run-id>/log.md` holds the steps and findings.

## Do

1. **Read the log.** Read `runs/<run-id>/log.md` in full.
2. **Review the screenshots.** Look at every screenshot in `runs/<run-id>/screenshots/` with fresh
   eyes, as a designer would. Look for things that are easy to miss while working through the flow:
   overlapping or cut-off text, misaligned elements, uneven spacing, broken images or icons, text
   running out of its container, scroll bars where there should be none, and empty or half-loaded
   areas. Add a finding for anything new (use the screenshot's time in the log for the video time,
   or leave the video time out if you cannot tell).
3. **Write `runs/<run-id>/report.md`** in the format below.
4. **Write `runs/<run-id>/clips.tsv`:** one line per finding that has a video time, with the seconds
   and a short slug separated by a single tab character, for example
   `184<tab>f02-preview-header-cut-off` (with a real tab where `<tab>` is). Slugs use
   only lowercase letters, numbers and hyphens, and start with the finding number.
5. **Cut the clips.** Run `./tools/cut-clips.sh runs/<run-id>`. If it fails, note that in the
   report rather than trying to fix it.
6. **Reply** with the result, the number of findings by label, and the path to the report.

## Report format

```markdown
# <journey name>: <Passed | Passed with findings | Failed | Blocked>

| Run      | Site      | Started | Duration  |
| -------- | --------- | ------- | --------- |
| <run-id> | <address> | <time>  | <minutes> |

## Summary

<Two or three sentences: how far the journey got, the most important problems, and anything the
person running the tests needs to fix before the next run (for example, the Google profile needs
signing in again).>

## Steps

| #   | Step   | Result                              | Notes      |
| --- | ------ | ----------------------------------- | ---------- |
| 1   | <name> | Passed / Failed / Skipped / Blocked | <one line> |

## Findings

<Ordered by label: Blocked, Bug, Visual UI, Language, Question, Enhancement. Each finding uses the
format from qa-conventions, plus a Clip line pointing to clips/<slug>.webm when there is one. Write
"No findings." if there are none.>

## Console and layout shifts

<Any console errors or warnings from the test site, and layout shifts of 0.05 or more, with the step
they happened in. Write "None." if there were none.>

## Evidence

-   Video: journey.webm
-   Screenshots: screenshots/
-   Log: log.md
```

Write findings so that someone who was not watching can understand and reproduce them: say where
on the screen the problem is and what you did just before. Do not file the findings anywhere
else; a person reviews the report first.
