---
name: google-oauth-consent
description: Get through Google's account chooser and permission screens when Site Kit sends the user to Google to sign in or to grant extra access. Used as a step by Site Kit QA journeys.
---

# Google sign-in and permissions

Site Kit sends you to Google whenever it needs you to sign in or to give it more access. The test
Chrome profile is already signed in to the Google test account, so you should only need to choose
the account and approve the permissions.

**Before you start:** you have just clicked something in Site Kit that took you to a Google page
(the address starts with `accounts.google.com`).

## Do

Work through whichever of these screens appear, in whatever order Google shows them:

1. **Choose an account:** click the account shown as `<secret>GOOGLE_ACCOUNT_EMAIL</secret>`. Do not
   pick any other account, and do not click "Use another account".
2. **"Google hasn't verified this app":** this is expected while Site Kit's new permissions are on
   the staging service. Click **Advanced**, then click **Go to site-kit-dev.appspot.com (unsafe)**.
   This is not a finding.
3. **"Site Kit wants access to your Google Account"** (or similar): if there are checkboxes for
   individual permissions, tick all of them (use **Select all** if it is there). Then click
   **Continue** (or **Allow**).
4. **Confirm or sign-in prompts for Site Kit itself** (pages on `sitekit.withgoogle.com` or the
   staging Site Kit service): follow the step skill that sent you here, which says what to click.

Stop and log **Blocked** if Google asks for a password, a code, a phone number, "Verify it's you"
or a CAPTCHA. The test profile needs a human to sign in again.

## Expect

-   After the last Google screen, you are sent back to the test site.
-   Every permission screen names Site Kit (or the staging service) and lists what it will be
    allowed to do.
-   No Google error pages (for example "Access blocked" or "Error 400").
