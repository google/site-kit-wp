---
name: qa-journey
description: Run, record and report a Site Kit QA journey in the QA Chrome with the qa-run tools - the run, the test site, the video, checkpoints, findings and the HTML report. Use for every QA run, whether the journey comes from a skill or is described in the prompt.
---

# Run a Site Kit QA journey

This skill is the technical side of every QA run: how to start it, record it, log it and report on
it. The journey says what to test, in its own words. The `qa-conventions` skill says what is worth
reporting and how to judge it. Load `qa-conventions` now and apply it throughout.

## Reading the journey

A journey is written for a person, not as a form to fill in. It may be a skill or described in the
prompt. Before you start, read it and work out:

-   **What to call the run.** Choose a short name for the report from the journey's title, and a
    slug of a few lowercase words joined by hyphens for the run ID, for example `rrm-newsletter`.
-   **The Google accounts it needs**, if any, and what each must be able to do. Give each a short
    profile name: `main` for the first, then names such as `second-account`. Setting up Site Kit
    needs one.
-   **Feature flags** to turn on, and when, if it mentions any.
-   **The steps**, each with what to do and what to expect. Where a step names another skill, such
    as `site-kit-setup`, follow it.
-   **What counts as a pass**, if it says, or else the default in `qa-conventions`.

Use the text and choices the journey gives, exactly, so runs can be compared. Where it needs data it
does not give, make up clearly fake data that includes the run ID.

Each run starts from a fresh WordPress site with Site Kit installed but not set up. If the journey
needs something you cannot do through the browser from there (for example a specific server
setting, or data only a mock could provide), test what you can and say what you could not in the
report.

### What the person running the tests looks after

You cannot check most of these, so if the run fails in a way that suggests one is missing, say so
in the report:

-   They are at the computer to sign in to Google when you ask, if the journey needs a Google
    account.
-   The InstaWP API token and the download addresses of the Site Kit and Site Kit Tester builds to
    test are set, in the plugin's settings or as `SITE_KIT_QA_*` environment variables.
-   Anything the journey says the person needs to have ready.

## Rules for the whole run

### Using the browser

-   Use only the `qa-browser` tools. Never run JavaScript in the page: the tools that do are turned
    off on purpose, because they would not reflect what a real user can do.
-   Read the page with `browser_snapshot`. Take a screenshot whenever the look of the page matters,
    or before you click something you found visually, with the qa-run `screenshot` tool (not
    `browser_take_screenshot`). It saves the full-size image in the run folder for the report and
    shows you a half-size copy in the same call, so do not open the file. Ask for `detail: full`
    only when you need to read small text, and `full_page: true` only when the whole page matters.
-   **Finding things on a long page:** use `browser_find` with the text you are looking for (or a
    `regex`) to get the matching elements and their refs. To look at one part of the page, pass
    `browser_snapshot` a `target` (a ref from an earlier snapshot) or a `depth`. Never save a
    snapshot or search result to a file.
-   **Clicking:** click with `browser_click` using the element from the latest snapshot. If the
    element is not in view, first scroll to it with `browser_mouse_wheel`, as a user would, then
    take a screenshot to check it is visible and not covered by anything.
-   **Typing:** click into the field first, then use `browser_type` with `slowly: true` so each key is
    really pressed. To replace text that is already in a field, click into it, press
    `ControlOrMeta+a` with `browser_press_key`, then type.
-   **Dropdowns:** click the dropdown to open it, then click the option.
-   **Navigation:** only type a web address when a skill or the journey tells you to. Otherwise move
    around by clicking menus, links and buttons like a user would.
-   **Waiting:** pages and saves can take a few seconds. Use `browser_wait_for` with the text you
    expect to appear, or with `time` in seconds, rather than assuming the page has updated.
-   **New tabs:** if a link opens a new tab, switch to it with `browser_tabs`, check it, then close it
    and switch back. `screenshot` captures the tab in front, so switch before taking one.

### Saving calls

Every call re-reads the whole run so far, so fewer calls make a run faster and cheaper.

-   When calls do not depend on each other's results, make them together in one message. For
    example, at a checkpoint call `screenshot` and `browser_console_messages` together, and then
    `log_step` together with the first action of the next step. Do not batch a call with one whose
    result it needs, such as a click with the snapshot that gives its ref.
-   Keep `browser_find` searches narrow: search for the exact text of the control you need rather
    than a broad regex, which returns every match with its surroundings.
-   Do not take a snapshot to check something the last result already showed.

### The run tools

The `qa-run` tools do everything outside the browser: `start_run`, `create_site`,
`set_feature_flags`, `prepare_profile`, `open_chrome`, `sign_in_to_site`, `next_video`,
`video_time`, `screenshot`, `log_step`, `log_finding`, `log_console` and `finish_run`. Never use a shell or write files yourself, even if you can: the tools
keep the log and write the report.

### Accounts and secrets

-   `create_site` creates the InstaWP site and installs the plugins, and `sign_in_to_site` signs
    Chrome in to its WordPress admin. You never use InstaWP or a WordPress password.
-   A person signs each profile in to its Google account. You never sign in to Google yourself: never
    type anything into a Google sign-in page, and never click "Use another account", "Add another
    account" or "Sign out" on a Google page.
-   If Google asks for a password, a verification code, a phone number, "Verify it's you" or a
    CAPTCHA, stop. Do not try to get past it. Log it as **Blocked**: the person running the tests
    needs to start a new run and sign in again.
-   Never write a Google account's email address or name, a sign-in link or a download address in a
    step, finding or summary. Call the account "the Google test account".

### Staying within the journey

-   Do not change settings, disconnect services, delete anything or click buttons that the journey
    does not ask for.
-   Do not enter any real personal information. Use only the journey's data, or clearly fake data.
-   If you are **Blocked** at any point, log it, then go straight to **Finish the run**.

## Start the run

1. **Start it.** Call `start_run` with the name and slug you chose. It creates the run ID (for
   example `20261210-221500-rrm-newsletter`) and the run folder. The run folder is a full path,
   which may be outside your working folder: use it exactly as given, and do not search for it.
2. **Prepare the Google profiles.** Do this before creating the site, so everything that needs
   the person is done before the long wait. For each Google account the journey needs:

    1. Ask the person to confirm they are ready, and wait for their answer. Say that Chrome will
       open at Google's sign-in page, that they should sign in with a Google account that [what
       the account must be able to do], and that they should quit Chrome or close
       its window when they are signed in. If you have a tool for asking the person a question
       with choices, use it, so they can answer with one click: in Claude Code that is
       `AskUserQuestion`, with options such as "Open Chrome" and "Not now". Otherwise ask in a
       short message and end your turn until they reply.
    2. When they confirm, call `prepare_profile` with the profile name and what the account must be
       able to do. It
       waits until they quit Chrome or close its window.
    3. If they decline, or it says the profile was not kept, ask them once whether to try again.
       If not, or if it fails again, the run is **Blocked**.

    Skip this for a journey that needs no Google account.

3. **Create the site.** Call `create_site`. It creates the site with Site Kit and the Tester, which
   takes a few minutes, and returns the site's address: that is the site address for the rest of
   the run.
4. **Set the feature flags** the journey needs now with `set_feature_flags`, if any.
5. **Open Chrome.** Call `open_chrome` with the first profile the journey uses (any name, such as
   `main`, when it needs no Google account), then `sign_in_to_site`. Check the browser with
   `browser_tabs`: one tab, on the WordPress dashboard of the test site, signed in, with **Site
   Kit** in the admin menu.
6. **Start recording.** Call `next_video`, then `browser_start_video` with `filename` set to the
   path it gives and `cursor: true`.

If a tool fails, or the tab shows the WordPress login screen instead, the run is **Blocked**: go to
**Finish the run**. Do not try to fix it yourself.

### Switching profile

When the journey moves to another profile:

1. Stop recording with `browser_stop_video`.
2. Call `open_chrome` with the other profile. The first time a profile is used, or whenever its
   tab shows the WordPress login screen, call `sign_in_to_site` too.
3. Call `next_video`, then `browser_start_video` with `filename` set to the path it gives.

### Changing feature flags

Call `set_feature_flags` whenever the journey says, with the full list that should be on, then
reload the page.

## Work through the journey

For each step, do what it says, then check it at a checkpoint:

1. Take a screenshot and call `browser_console_messages`, together in one message.
2. Check every expectation for the step against what is on the page.
3. Review the console messages that are new since the last checkpoint. Messages
   starting `[site-kit-qa] layout-shift` come from our layout-shift observer; messages starting
   `[site-kit-qa] uncaught-error` or `[site-kit-qa] unhandled-rejection` come from our error observer.
   Log the ones `qa-conventions` says are worth reporting with `log_console`.
4. Call `log_step` with the step's name, Passed, Failed, Skipped or Blocked, and a one-line note.

Log a finding with `log_finding` as soon as you find it, with the label `qa-conventions` gives it and
the path of a screenshot showing the problem, as `screenshot` gave it. Its video time is when that
screenshot was taken.

## Finish the run

Do these even when the run is Blocked, skipping any that cannot apply (there is no video to stop if
recording never started).

1. **Stop recording** with `browser_stop_video`, if a video is recording.
2. **Review.** Look again at every screenshot you took, with fresh eyes, as `qa-conventions`
   describes, and log a finding for anything new, with that screenshot. They are already in your
   conversation, so do not open the files again; take a new `screenshot` only of a page that is
   still open, if you need a closer look.
3. **Finish.** Call `finish_run` with the result (see `qa-conventions` and the journey), a summary of
   two or three sentences, and anything in the journey you could not test. The summary
   says how far the journey got, the most important problems, and anything the person running the
   tests needs to fix before the next run. `finish_run` closes Chrome, deletes the run's
   profiles, cuts a clip for each finding, writes `report.html` and `result.json`, and opens the
   report.
4. **Reply** with the result, the number of findings by label, and the path to the report.

Do not file the findings anywhere else; a person reviews the report first.
