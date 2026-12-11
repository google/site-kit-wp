---
name: google-oauth-consent
description: Get through Google's account chooser and permission screens when Site Kit sends the user to Google to sign in or to grant extra access. Used as a step by Site Kit QA journeys.
---

# Google sign-in and permissions

Site Kit sends you to Google whenever it needs you to sign in or to give it more access. The
browser is already signed in to the Google test account (`qa-journey`), so you should only need
to choose the account and approve the permissions.

**Before you start:** you have just clicked something in Site Kit that took you to a Google page
(the address starts with `accounts.google.com`).

## Do

Work through whichever of these screens appear, in whatever order Google shows them:

1. **Choose an account:** the list should show exactly one signed-in account, the Google test
   account: click it. Never click "Use another account" or "Add another account". If more than one
   account is listed, or none is, stop and log **Blocked**.
2. **"Site Kit wants access to your Google Account"** (or similar): if there are checkboxes for
   individual permissions, tick all of them (use **Select all** if it is there). Then click
   **Continue** (or **Allow**).
3. **Confirm or sign-in prompts for Site Kit itself** (pages on `sitekit.withgoogle.com`): follow
   the skill or journey that sent you here, which says what to click.

Stop and log **Blocked** if Google asks for a password, a code, a phone number, "Verify it's you"
or a CAPTCHA. Never type anything into a Google sign-in page: the person running the tests needs to
start a new run and sign in again.

## Expect

-   After the last Google screen, you are sent back to the test site.
-   Every permission screen names Site Kit and lists what it will be allowed to do.
-   No Google error pages (for example "Access blocked" or "Error 400").
