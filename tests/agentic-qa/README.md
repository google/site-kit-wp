# Agentic QA (prototype)

Claude works through Site Kit user journeys written in plain English, in a real Chrome window, and
writes a report with screenshots, a video and a clip for each finding.

This is a prototype covering one journey: setting up a Reader Revenue Manager newsletter sign-up
form with Express Setup.

## How it fits together

| Part                             | What it is                                                                                   | Who edits it         |
| -------------------------------- | -------------------------------------------------------------------------------------------- | -------------------- |
| `.agents/skills/journey-*`       | A user journey: the story, test data and the order of steps.                                 | QA                   |
| `.agents/skills/steps/<step>`    | One reusable step (sign in, connect a publication and so on): what to do and what to expect. | QA                   |
| `.agents/skills/shared/qa-*`     | House rules for every run, and how to write the report.                                      | QA and engineering   |
| `.claude/skills/<name>/SKILL.md` | A symlink to each skill above, so Claude Code finds it.                                      | Whoever adds a skill |
| `.mcp.json`                      | The browser: Playwright MCP driving Google Chrome with a dedicated profile.                  | Engineering          |
| `.claude/settings.json`          | What the agent may do. Anything not listed is refused without asking, so runs never stop.    | Engineering          |
| `tools/`                         | The layout-shift and error observer loaded into every page, and the video clip script.       | Engineering          |

Journeys sit at the top of `.agents/skills/`; the steps they are built from are in `steps/`, and the
house rules every run follows are in `shared/`. Claude Code only finds skills one level down in
`.claude/skills/`, so each skill also has a flat symlink at `.claude/skills/<name>/SKILL.md`
pointing to its source (for example `../../../.agents/skills/steps/wp-sign-in/SKILL.md`). The
folders do not change skill names: skills still refer to each other as `wp-sign-in`, `qa-report`
and so on.

The agent can only use the browser like a person: it reads the page and screenshots, clicks, scrolls
with the mouse wheel and types key by key. The tools that run JavaScript in the page, or set form
values directly, are turned off in `.claude/settings.json`.

## One-time setup

You need Google Chrome, ffmpeg (`brew install ffmpeg`), Node.js and Claude Code.

1. **Create the secrets file** outside the repo:

    ```bash
    mkdir -p ~/.sitekit-qa && cp secrets.env.example ~/.sitekit-qa/secrets.env && chmod 600 ~/.sitekit-qa/secrets.env
    ```

    Fill in `GOOGLE_ACCOUNT_EMAIL` now. You fill in the WordPress details for each site.

2. **Sign the test Chrome profile in to Google.** Make sure no window from this profile is open,
   then start Chrome with the profile and the same keychain setting the test browser uses (without
   it, the test browser cannot read the saved sign-in):

    ```bash
    open -na "Google Chrome" --args --user-data-dir="$HOME/.sitekit-qa/chrome-profile" --use-mock-keychain --password-store=basic
    ```

    Sign in to the **Google test account** (never a personal account), then quit Chrome completely.
    Repeat this step whenever a run reports it is Blocked at Google sign-in.

3. **Prepare the Google test account.** It needs at least one Reader Revenue Manager publication,
   ideally two, with the terms of service already accepted on the one the journey connects.

## Before each run

1. Create a fresh site from the `rrm-newsletter` InstaWP snapshot. Do not set up Site Kit.
2. Put the site's WordPress administrator details in `~/.sitekit-qa/secrets.env`
   (`WP_ADMIN_USER`, `WP_ADMIN_PASSWORD`).
3. Quit any Chrome window that is using the test profile.

## Running a journey

From this folder, either watch it in an interactive session:

```bash
claude
```

and then type:

```text
/journey-rrm-newsletter-express-setup https://your-site.instawp.co Publication name
```

or run it unattended, with only this folder's settings and browser (so your personal plugins and
connectors stay out of the run):

```bash
claude -p "/journey-rrm-newsletter-express-setup https://your-site.instawp.co Publication name" --setting-sources project --strict-mcp-config --mcp-config .mcp.json
```

Chrome opens in its own window with its own profile, so you can keep using your usual browser.

## Results

Each run gets a folder in `runs/` (not committed):

-   `report.md`: the result, the steps, the findings and any console problems.
-   `journey.webm`: a video of the whole run. Open it in Chrome, Safari or Firefox; QuickTime
    cannot play WebM.
-   `clips/`: a short clip around each finding.
-   `screenshots/` and `log.md`: everything the agent saw and noted along the way.

## Writing and changing journeys

-   To change what is checked on a screen, edit the **Expect** list in that step's skill.
-   To change what the agent does, edit the **Do** list. Name buttons and links exactly as they
    appear on screen, in bold.
-   To add a journey, copy `.agents/skills/journey-rrm-newsletter-express-setup` and change the
    story, test data and steps. Reuse step skills wherever you can.
-   To add a step, create `.agents/skills/steps/<name>/SKILL.md`, with `name: <name>` in its front
    matter.
-   Every new skill also needs its symlink, or Claude Code will not find it. From this folder, for a
    step:

    ```bash
    mkdir -p .claude/skills/<name> && ln -s ../../../.agents/skills/steps/<name>/SKILL.md .claude/skills/<name>/SKILL.md
    ```

    For a journey, leave out `steps/`.

-   Describe what a user would see and do, not how the page is built: no CSS selectors, element IDs
    or code.

## Known limitations

-   Desktop only. Tablet and mobile need a viewport step.
-   Covers the happy path only. Error handling (the Tweak rules in the bug bash) is not covered.
-   Sites and Google test data are set up by hand.
-   Each run adds a CTA to the publication, so the "first CTA" version of the Setup complete screen
    only shows on a publication with no CTAs.
