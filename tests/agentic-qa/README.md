# Site Kit Agentic QA

An AI agent works through Site Kit user journeys written in plain English, in a real Chrome window, and writes a report with screenshots, videos and a clip for each finding.

Install as a plugin in Google Antigravity, Claude Code or OpenAI's Codex.

| Path                   | What it is                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `.antigravity-plugin/` | The Google Antigravity plugin manifest.                                                                                 |
| `.claude-plugin/`      | The Claude Code plugin manifest and the marketplace that both Claude Code and Codex install from.                       |
| `.codex-plugin/`       | The Codex plugin manifest.                                                                                              |
| `qa-browser/`          | The browser MCP server: Playwright MCP, attached to the QA Chrome, with an observer that logs layout shifts and errors. |
| `qa-run/`              | The run MCP server: the site, feature flags, Chrome profiles, video, screenshots, the log and the report.               |
| `skills/`              | How to run, record and judge a QA run.                                                                                  |
| `mcp_config.json`      | The MCP server manifest for Google Antigravity only.                                                                    |

## System requirements

| What                | Notes                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| macOS or Linux      | Linux needs a desktop session for the Chrome window used to sign in to Google.                      |
| Google Chrome       | Or Chromium. Snap and Flatpak browsers do not work; on Linux, install Chrome from its .deb or .rpm. |
| Node.js 22 or later | It must be on the `PATH` your agent sees.                                                           |
| ffmpeg and ffprobe  | For the clip of each finding.                                                                       |
| An AI agent         | Google Antigravity, Claude Code or Codex.                                                           |

## Setup

Do these once, before installing the plugin in your agent.

1. **Install the requirements** above. If Chrome is somewhere unusual, set `SITE_KIT_QA_CHROME_PATH` to the Chrome executable (or, on macOS, the Chrome app).
2. **Create an InstaWP API token** with read and write access at [API tokens](https://app.instawp.io/user/api-tokens).
3. **Get the download addresses** of the Site Kit and Site Kit Tester plugin zips you want to test with.
4. **Make them available to the run tools.** Export them as environment variables, in your shell profile or when you start your agent:

    ```bash
    export SITE_KIT_QA_INSTAWP_TOKEN=...
    export SITE_KIT_QA_PLUGIN_ZIP_URL=https://...
    export SITE_KIT_QA_TESTER_ZIP_URL=https://...
    ```

    In Claude Code you can put them in the plugin's settings instead (see below).

5. **Prepare the Google test accounts** the journeys need.

Other optional variables:

| Variable                    | What it does                                                                  |
| --------------------------- | ----------------------------------------------------------------------------- |
| `SITE_KIT_QA_WORKSPACE`     | Where the artifacts from QA runs are written.                                 |
| `SITE_KIT_QA_CHROME_PATH`   | The path to a Chrome executable.                                              |
| `SITE_KIT_QA_SHOW_CHROME`   | Set to `1` to watch the Chrome the agent uses. By default it is hidden.       |
| `SITE_KIT_QA_ALLOWED_HOSTS` | More domains Chrome may reach, separated by commas, each with its subdomains. |

## Connect AI agents

Paths below are relative the root of the Site Kit repository.

### Antigravity

```bash
agy plugin install ./tests/agentic-qa
```

Antigravity installs a copy of the folder, so run the command again after changing it.

### Claude Code

```bash
claude plugin marketplace add ./tests/agentic-qa
```

```bash
claude plugin install site-kit-agentic-qa@site-kit-wp
```

Claude Code asks for the plugin's settings when it installs it. To change them later, run `/plugin`, then choose **site-kit-agentic-qa** and **Configure options**. Leave a setting empty to use its environment variable.

### OpenAI Codex

```bash
codex plugin marketplace add ./tests/agentic-qa
```

```bash
codex plugin add site-kit-agentic-qa@site-kit-wp
```

Codex also installs a copy of the folder, so run `codex plugin add` again after changing it.

## Running a journey

Ask the agent to use the `qa-journey` skill with a user journey, from a skill or pasted into the prompt (see **Writing journeys**). Each run starts from a fresh site with Site Kit installed but not set up.

Stay at the computer for the start: the agent asks you to sign in to Google for each account the journey needs. After that it works on its own, and the report opens in your default browser when it finishes.

### How a run works

1. **Google sign-in.** For each Google account the journey needs, the agent opens a separate Chrome window with a new profile at Google's sign-in page. The user signs in to the test account and then quits that Chrome (closing its window is not enough on macOS). The agent uses the signed-in profile from then on, so it never needs or sees the password. This is the only time the user needs to be there: when Site Kit later sends the agent to Google to connect, the profile is already signed in.
2. **Test site.** The InstaWP CLI creates a temporary site using the user's API token. Site Kit and the Site Kit Tester are installed, and any feature flags the journey needs are turned on. This takes a few minutes. The site is set to expire at the end of the next day.
3. **WordPress sign-in.** The agent opens a hidden Chrome with the run's signed-in profile. Chrome signs in to the site's WordPress admin with InstaWP's one-time login link, which the agent never sees.
4. **The journey.** Recording starts and the agent works through the journey. It logs what it observes, including console errors and layout shifts, with a screenshot of each.
5. **Clean-up.** Recording stops. Each Chrome profile is signed out of Google, which ends its Google session, and then deleted.
6. **The report.** A clip is cut around each observation. An HTML report with the video, screenshots and clips opens in the user's browser.

Every QA Chrome can only reach the domains a run needs: InstaWP, Google, WordPress.org and Gravatar, as listed in `qa-run/lib/allowlist.js`. Other sites fail to load, so a page cannot send data elsewhere.

You can run journeys in several agent sessions at once: each gets its own Chrome, profiles and site. Runs on the same Google account share its data, so they can affect each other.

## Results

By default everything goes in a `site-kit-qa` directory in the system's temporary folder or a path given by `SITE_KIT_QA_WORKSPACE`, if it's set.

| Folder             | What it holds                                                 |
| ------------------ | ------------------------------------------------------------- |
| `runs/`            | A folder for each run (see below).                            |
| `chrome-profiles/` | The Chrome profiles of runs in progress, signed in to Google. |
| `logs/`            | The InstaWP CLI's output for each run.                        |

Each run generates:

-   `report.html`: the result, the steps, the findings and any console problems, with the run's videos and a clip and screenshot for each finding.
-   `journey-1.webm`, `journey-2.webm`, …: a video of each Chrome window, in order.
-   `clips/`: a short clip around each finding.
-   `screenshots/` and `log.md`: everything the agent saw and noted along the way.
-   `result.json`: the result, steps and findings as data, for scripts.
-   `run.json`: everything the run tools recorded, used to write the files above.

## How it fits together

### Skills

-   `qa-journey`: the technical side of every run: starting it, recording it, logging and reporting.
-   `qa-conventions`: judgement: what to watch for, what is worth reporting, and how to label and write findings.

### MCP servers

-   `qa-browser`: a wrapper that configures Playwright MCP with default settings, an observer for console errors and layout shifts, and a relay making the Chrome instance available to `qa-run`'s tools. It leaves out `browser_run_code_unsafe`, which runs code outside the browser, and tools that pages register themselves.
-   `qa-run`: provides the rest of the tools needed for the skills.

### Tools

| Tool                | What it does                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `start_run`         | Checks the system requirements, creates the run ID and folder, and records the agent, model and effort for the report. |
| `prepare_profile`   | Opens Chrome at Google's sign-in for a new profile and waits until the person quits Chrome.                            |
| `create_site`       | Creates an InstaWP site with Site Kit and the Site Kit Tester installed and sets it to expire the next day.            |
| `set_feature_flags` | Sets the Tester's feature flags to exactly the list given, at any point in the run.                                    |
| `open_chrome`       | Opens Chrome as a profile, closing the one that is open.                                                               |
| `sign_in_to_site`   | Signs the open Chrome in to the site's WordPress admin with InstaWP's one-time login link.                             |
| `next_video`        | Starts timing a new video of the open Chrome and gives its path for `browser_start_video`.                             |
| `video_time`        | Gives how many seconds the current video has been recording.                                                           |
| `screenshot`        | Saves a numbered screenshot of the tab in front and shows the agent a smaller copy.                                    |
| `log_step`          | Logs a step's result.                                                                                                  |
| `log_finding`       | Logs a finding with its screenshot, at the video time the screenshot was taken.                                        |
| `log_console`       | Logs a console message or layout shift worth reporting.                                                                |
| `finish_run`        | Signs the profiles out of Google, closes Chrome, deletes the profiles, cuts clips, and writes and opens the report.    |

## Writing journeys

A journey can be a skill or a prompt. It should:

-   **Use the `qa-journey` skill.** Ask the agent to follow it, and describe the journey as steps for the agent to follow, starting from a fresh Site Kit install.
-   **Say up front what it needs.** List the feature flags to turn on, if any, and what the Google account being used is expected to have, such as pre-existing Analytics properties.
-   **Give each step actions and expected results.** Say what the agent should do, and what it should see when it has.
-   **Read like instructions for a person.** Describe what a user would see and do, in plain language, and name buttons and links as they appear on screen. Do not rely on markup, such as CSS selectors or element IDs.

## Known limitations

-   macOS and Linux desktops only, and desktop viewports only.
-   A person has to sign in to Google at the start of every run that needs a Google account, so those runs cannot happen unattended.
-   Every Chrome profile signs in to the site as its default admin account, so flows involving several WordPress users, each with their own Google account, are not supported yet.
