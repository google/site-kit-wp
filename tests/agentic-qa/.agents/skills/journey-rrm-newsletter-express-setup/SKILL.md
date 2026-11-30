---
name: journey-rrm-newsletter-express-setup
description: QA journey - a site owner sets up Site Kit on a fresh site, then uses Reader Revenue Manager Express Setup to connect an existing publication and publish a newsletter sign-up form. Run it with the test site address, optionally followed by the publication name.
argument-hint: <site-url> [publication name]
disable-model-invocation: true
---

# Journey: RRM newsletter Express Setup (happy path)

## The story

Sam runs a WordPress news site and already has a Reader Revenue Manager publication. Sam installs
Site Kit, connects it to Google, and then adds a newsletter sign-up form to the site without leaving
the Site Kit dashboard. Everything should work first time; this journey does not test errors.

## Run details

-   **Site address:** the first word of `$ARGUMENTS`.
-   **Publication to connect:** the rest of `$ARGUMENTS`. If nothing is given, connect the
    publication that is selected by default.
-   **Viewport:** desktop (the browser opens at 1440 × 900).

## Before you start

The person starting the run is responsible for these. You cannot check most of them, so if the
journey fails in a way that suggests one is missing, say so in the report.

-   The site is a fresh copy of the `rrm-newsletter` InstaWP snapshot: HTTPS, Site Kit from the
    develop branch, the `rrmExpressSetup` feature flag on, the staging proxy plugin active, and
    Site Kit not set up yet.
-   The test Chrome profile is signed in to the Google test account.
-   The Google test account has the publication above, and it has already accepted the Reader
    Revenue Manager terms of service. If it has not, the flow will show the terms step, which is
    fine.

## Test data

Use exactly this data, so runs can be compared:

-   **Terms of service link:** `<site address>/terms-of-service/`
-   **Privacy policy link:** `<site address>/privacy-policy/` (if the field is already filled in
    with the site's privacy policy page, check that, then replace it with this link)
-   **CTA name:** `QA newsletter <run-id>`
-   **Header:** `Get our weekly briefing`
-   **Body:** `The five stories you need to read this week, straight to your inbox every Friday.`
-   **Display CTAs:** Site wide
-   **Require name before signing up:** ticked
-   **Require consent before signing up:** ticked
-   **Reader consent text:** `I agree to receive the weekly briefing by email.`

## Steps

First, load the `qa-conventions` skill and follow it throughout.

1. **Start the run.** Run `date +%Y%m%d-%H%M%S` and use `<output>-rrm-newsletter` as the run ID.
   Open `<site address>/wp-login.php`, then start a video with `browser_start_video`, saving it to
   `runs/<run-id>/journey.webm` with `cursor` on. Run
   `date +%s` and create `runs/<run-id>/log.md` as `qa-conventions` describes.
2. **Sign in to WordPress:** follow `wp-sign-in`.
3. **Set up Site Kit:** follow `site-kit-setup`.
4. **Start Express Setup:** follow `rrm-start-from-traffic-banner`.
5. **Connect the publication:** follow `rrm-connect-publication`.
6. **Accept the terms of service:** follow `rrm-accept-terms`. It is expected to be skipped.
7. **Add publication policies:** follow `rrm-publication-policies`.
8. **Set up the sign-up form:** follow `rrm-newsletter-form`.
9. **Check Setup complete:** follow `rrm-setup-complete`. Previous runs may have left CTAs on the
   publication, so either version of the screen is acceptable; note which one you saw.
10. **Check the settings:** follow `rrm-check-settings`.
11. **Finish.** Stop the video with `browser_stop_video`, then follow `qa-report`.

If you are **Blocked** at any step, skip straight to step 11.

## What counts as a pass

The journey passes when every step above is Passed (or Skipped where the step allows it) and there
are no Bug or Blocked findings. Language, Visual UI, Enhancement and Question findings do not fail
the journey, but they all go in the report.
