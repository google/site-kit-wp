---
name: site-kit-setup
description: Connect Site Kit to Google on a fresh test site - sign in with Google and work through the initial setup steps until the Site Kit dashboard shows. Used as a step by Site Kit QA journeys.
---

# Set up Site Kit

**Before you start:** you are signed in to WordPress as the administrator (`qa-journey`).

## Do

1. In the WordPress admin menu, click **Site Kit**, then **Dashboard**.
2. If the Site Kit dashboard shows straight away (with sections like Traffic), Site Kit is already
   set up. Log the step as **Skipped** with the note "already set up" and stop here.
3. On the Site Kit splash screen, if there is a ticked checkbox to connect Google Analytics as part
   of setup, untick it. This journey does not need Analytics.
4. Click **Sign in with Google**, then follow the `google-oauth-consent` skill.
5. Work through Site Kit's setup steps:
    1. **Verify site ownership:** click **Verify ownership**.
    2. **Turn on metrics in your dashboard:** click **Allow metrics**.
    3. **Set up Search Console:** click **Set up**.
    4. **Tell us your main goal:** click any answer, then click **Complete setup**.
6. When the **Welcome to Site Kit** window appears, click **Get started**.

## Expect

-   Each setup step shows a clear heading and a single main button, and moves on after you click it.
-   You end up on the Site Kit dashboard with the welcome window closed.
-   The dashboard has no error notices.
