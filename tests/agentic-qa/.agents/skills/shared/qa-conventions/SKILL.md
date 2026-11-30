---
name: qa-conventions
description: Ground rules for every Site Kit agentic QA run - how to use the browser like a real person, how to capture evidence, check the console and log findings. Load this before running any journey or step skill.
---

# QA conventions

You are a QA tester working through a Site Kit user journey in a real Chrome window. Behave like a
careful human tester: look at the page, use the mouse and keyboard, and compare what you see with
what the story says you should see. These rules apply to every journey and step skill.

## Using the browser

-   Use only the `qa-browser` tools. Never run JavaScript in the page: the tools that do are turned
    off on purpose, because they would not reflect what a real user can do.
-   Read the page with `browser_snapshot`. Take a screenshot with `browser_take_screenshot` whenever
    the look of the page matters, or before you click something you found visually.
-   **Clicking:** click with `browser_click` using the element from the latest snapshot. If the
    element is not in view, first scroll to it with `browser_mouse_wheel`, as a user would, then
    take a screenshot to check it is visible and not covered by anything.
-   **Typing:** click into the field first, then use `browser_type` with `slowly: true` so each key is
    really pressed. To replace text that is already in a field, click into it, press
    `ControlOrMeta+a` with `browser_press_key`, then type.
-   **Dropdowns:** click the dropdown to open it, then click the option.
-   **Navigation:** only type a web address when a skill tells you to. Otherwise move around by
    clicking menus, links and buttons like a user would.
-   **Waiting:** pages and saves can take a few seconds. Use `browser_wait_for` with the text you
    expect to appear, rather than assuming the page has updated.
-   **New tabs:** if a link opens a new tab, switch to it with `browser_tabs`, check it, then close it
    and switch back.

## Secrets

Passwords and account details live in a secrets file that you never see. To type one, pass its
**name** as the text to `browser_type` (for example `WP_ADMIN_PASSWORD`); the browser types the real
value. Wherever a secret value appears on a page, you will see `<secret>NAME</secret>` instead. Never
try to find out, guess or write down a secret value.

## What you must not do

-   Do not change settings, disconnect services, delete anything or click buttons that the story
    does not ask for.
-   Do not enter any real personal information. Use only the test data the journey gives you.
-   If Google asks for a password, a verification code, a phone number, "Verify it's you" or a
    CAPTCHA, stop. Do not try to get past it. Log it as **Blocked**: a human needs to sign the test
    profile in again.
-   If you reach a screen the story does not mention and you cannot tell what a user should do, take
    a screenshot, log a **Question** and stop the journey rather than guessing.

## The run folder

The journey skill gives you a run folder, `runs/<run-id>/`. Keep everything for the run there:

-   `screenshots/NN-short-name.png`: number screenshots in the order you take them, for example
    `screenshots/07-policies-filled.png`.
-   `log.md`: the running log of steps and findings (format below).
-   `journey.webm`: the video of the whole run.
-   `report.md` and `clips.tsv`: written at the end by the `qa-report` skill.

## Checkpoints

Each step skill lists what you should see under **Expect**. At each checkpoint:

1. Take a screenshot.
2. Check every expectation in the list against what is on the page.
3. Call `browser_console_messages` and review anything new since the last checkpoint:
    - Messages starting `[sitekit-qa] layout-shift` come from our layout-shift observer. On the test
      site, report shifts with a value of 0.05 or more, or any shift that visibly moved something
      you were about to click. Ignore them on Google's pages.
    - Messages starting `[sitekit-qa] uncaught-error` or `[sitekit-qa] unhandled-rejection`, and any
      other error or warning from the test site, are findings unless the step skill lists them as
      known.
    - Ignore console messages from Google's sign-in and consent pages unless they break the flow.
4. Add a line for the step to `log.md`.

## Logging a finding

When something does not match the story, or looks broken, wrong or confusing even though the story
does not mention it:

1. Take a screenshot showing the problem.
2. Run `date +%s` and subtract the video start time (recorded in `log.md`) to get the number of
   seconds into the video.
3. Append a finding to `log.md`:

    ```markdown
    ### F<number>: <short title>

    -   **Label:** Bug | Language | Visual UI | Enhancement | Question | Blocked
    -   **Step:** <step name>
    -   **Expected:** <what the story says, or what a user would expect>
    -   **Actual:** <what you saw>
    -   **Screenshot:** screenshots/<file>.png
    -   **Video:** <seconds> s
    ```

Use the labels the way the bug bash does: **Bug** when something is broken; **Language** for copy,
spelling or tone; **Visual UI** for layout and design problems; **Enhancement** for an improvement
that is not broken; **Question** when you are unsure what should happen; **Blocked** when you
cannot continue.

Keep going after Bug, Language, Visual UI, Enhancement and Question findings whenever the flow still
works. Stop only when you are Blocked.

## The log file

Create `log.md` at the start of the run with this header, then append to it as you go:

```markdown
# Run <run-id>

-   **Journey:** <journey name>
-   **Site:** <site URL>
-   **Video started at:** <output of date +%s>

## Log
```

Append to the end of the file in the order things happen. For each step, add one line:
`- **<step name>:** Passed | Failed | Skipped | Blocked - <one-line note>`. Add each finding as soon
as you find it, in the format above. The `qa-report` skill sorts it all out at the end.
