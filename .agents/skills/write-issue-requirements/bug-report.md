# Writing a bug report

Read this file when the issue is a bug report. Each section adds to the step of
`.agents/skills/write-issue-requirements/SKILL.md` that it names.

## Step 2 — Read the whole report

Read the whole report as the user gave it: the plugin version, the module state, the browser, the
exact values they saw. Read whatever the report names as evidence: a support thread, a linked
issue, or the pull request the user says introduced the problem.

## Step 3 — Find the wrong behavior in the code

Confirm that the wrong behavior is really what the code does today, and where. Read until you can
point at the lines that produce the symptom, and check whether the same code serves other cases
that still work. A bug written from a guess sends the implementer to the wrong file, and its
criteria describe a fix for something that was never broken. When you cannot find the symptom in
the code, say so (Step 7) instead of writing the issue around it.

## Step 4 — Screenshots and Additional Context

**Screenshots** and **Additional Context** are the reporter's evidence, not yours. Leave both as
the template gives them, and fill in only the environment facts the user actually stated: a plugin
version they named, the browser they used. Never invent a version number, an operating system or
a device, and never describe a screenshot you have not seen.

## Step 5 — The Bug Description

The **Bug Description** is prose, and it is short. Three things, in this order:

- **The bug, in one bold sentence**: what is wrong and what it should be instead, at the level
  that tells a reader what the issue is about: "**In Visitor Groups, a group's tile shows
  `Gathering data` for a group that has visitors; it should show the group's visitor count.**"
  Explain a term the sentence needs in a clause, or in the sentence after it.
- **The symptom.** What the plugin does today, as someone sees it, on the real surface: the
  widget, the page, the event, the API response, the option value. Give one example of each
  wrong behavior, with the wrong value and the value that was expected instead. A made-up
  example is fine when it reads as one ("for a property created on 1 March…"); never present
  made-up values as something seen on a real site.
- **When it happens.** The conditions the symptom needs and the ones it does not survive: which
  module is connected, which user role, which date range, which setting value, which screen size,
  which browser. Say plainly when the symptom appears every time.

Add the cause in one clause **only when you verified it in the code** in Step 3 — "the value is
read before the settings are loaded, so it is always the default". Do not prescribe the fix; that
is the Implementation Brief's job. When you did not find the cause, leave it out rather than
guessing at it.

Find the other places the same wrong behavior reaches — another widget served by the same code,
another module with the same shape. Whether this issue covers them is a scope decision, so it is
settled in the criteria (Step 6): the ones it covers get their corrected outcome, and the ones it
leaves get the outcome that still holds at the edge. Name in the description only the places the
fix reaches, and a place it leaves alone only when the description cannot explain the issue
without it. Report the split in your reply (Step 7) so the user can move the line.

## Step 5 — Steps to reproduce

The **Steps to reproduce** are the numbered list a tester follows with nothing but the plugin:

- **Start from a state the tester can reach.** A fresh install, a connected module, a setting at a
  named value. Make the starting state step 1 when the bug needs one.
- **One action per step**, with the real thing to click, type or paste — the page, the menu item,
  the URL, the value in the field. "Set the date range to `Last 28 days`", not "choose a date
  range".
- **End with the observation.** The last step is what the tester sees and what they should have
  seen instead: "The tile shows `Gathering data`, though the group had 412 visitors."
- **No mechanism.** No "check the store", no "read the network response", no breakpoints — unless
  the symptom genuinely cannot be seen any other way, in which case give the exact thing to open
  and the exact value to look at.

## Step 6 — Acceptance criteria for a bug

The criteria are the corrected behavior, not the bug. Write the outcome the steps in the
description must produce once the issue is done — "the tile shows the group's 412 visitors" —
never "the tile no longer shows `Gathering data` incorrectly", which cannot be graded without the
reader deciding what "incorrectly" meant. Then write the cases that already work and run through
the same code, so the fix is not allowed to trade one symptom for another. The cause and the fix
stay out of the criteria, in the same way technique does for a feature.

## Step 7 — What to report

Add to your reply: the cause you found, with its `file:line`; anything in the report you could not
confirm in the code; and the environment facts you left blank because the user did not state
them.
