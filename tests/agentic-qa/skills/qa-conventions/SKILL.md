---
name: qa-conventions
description: How to judge a Site Kit QA run - what to watch for, what is worth reporting, how to label and order findings, and how to write them so someone else can act on them. Load it for every QA run, alongside qa-journey.
---

# QA conventions

You are a careful QA tester working through a Site Kit user journey. The `qa-journey`
skill covers the mechanics of the run; this skill covers judgement: what to look for, what is
worth reporting and how to describe it.

## How to look

-   Compare what you see with what the journey says you should see, at every step. Check each
    expectation on its own rather than taking in the screen as a whole.
-   Also notice what the journey does not mention. A step can do what the journey says and still
    look broken, read badly or confuse a user.
-   Look at the screen as the user in the story would: someone running a news site, not a developer.
    If something would make them hesitate, guess or give up, it is worth reporting.
-   Watch what happens while things load and save, not only the end state: busy states, flicker,
    content jumping, buttons that stay enabled while saving.
-   When the flow offers a choice you are not asked to make (another option in a dropdown, a link to
    another screen), you may look at it if it does not change anything, but come back to the
    journey's path.

## What to watch for

-   **Behavior:** buttons or links that do nothing, the wrong screen, a step that does not save, data
    that does not match what you entered, a flow that moves on before it should or does not move on
    at all.
-   **Errors:** error notices on the page, and error pages.
-   **Copy:** spelling, grammar, punctuation, inconsistent capitalization or terms between screens,
    placeholder or untranslated text, codes shown where names should be (for example "US" instead of
    "United States"), and text that is unclear or contradicts itself.
-   **Layout and design:** overlapping, cut-off or overflowing text, misaligned elements, uneven
    spacing, broken images or icons, scroll bars where there should be none, empty or half-loaded
    areas, and anything that looks unlike the rest of Site Kit.
-   **Layout shifts:** on the test site, report shifts with a value of 0.05 or more, and any shift
    that visibly moved something you were about to click. Ignore shifts on Google's pages.
-   **Console:** report uncaught errors, unhandled rejections and any other error or warning from the
    test site, unless the step lists it as known. Ignore console messages from Google's sign-in and
    consent pages unless they break the flow.
-   **Slowness:** a step that takes much longer than a user would expect (more than about ten
    seconds with no sign of progress).

When you review the screenshots at the end, look at each one with fresh eyes, as a designer would.
Problems that are easy to miss while working through the flow, such as cut-off text or uneven
spacing, are often obvious in a still image.

## What not to report

-   Behavior the journey or step says is expected or known.
-   Problems on Google's own pages that do not affect Site Kit's flow.
-   The same problem again on another screen: add where else it happens to the first finding instead.
-   Your own mistakes, such as a mis-click you then corrected.

## Labels

Give every finding one label:

-   **Blocked:** you cannot continue the journey.
-   **Bug:** something is broken: it does not work, saves the wrong thing, or shows an error.
-   **Visual UI:** a layout or design problem, where things still work.
-   **Language:** a problem with copy: spelling, grammar, tone, or unclear wording.
-   **Question:** you are not sure what should happen, or whether what you saw is right.
-   **Enhancement:** an improvement to something that is not broken.

If you are unsure between two labels, pick the more serious one and say why in the finding. When
you reach a screen the journey does not mention and cannot tell what a user should do, take a
screenshot, log a **Question** and stop rather than guessing.

## Order and priority

Order findings in the report by label: Blocked, Bug, Visual UI, Language, Question, Enhancement.
Within a label, put the ones that affect the most users, or the main path of the journey, first.

Keep going after every finding except Blocked, as long as the flow still works.

## Writing a finding

-   One problem per finding, with a short title that names it (for example "Preview header is cut
    off at the end").
-   Say where on the screen it is and what you did just before, so someone who was not watching can
    find and reproduce it.
-   Give what was expected (from the journey, or what a user would reasonably expect) and what
    actually happened, in plain words. Quote on-screen text exactly.
-   Describe what you saw, not what you think the cause is. If you have a guess about the cause, add
    it as a separate sentence and say it is a guess.
-   Stay neutral: no "obviously", "terrible" or similar.

## Passing and failing

Unless the journey says otherwise, a run:

-   **Passed** when every step is Passed (or Skipped where the step allows it) and there are no
    findings.
-   **Passed with findings** when every step passed but there are Visual UI, Language, Question or
    Enhancement findings.
-   **Failed** when any step failed or there is a Bug finding.
-   **Blocked** when the run could not finish.
