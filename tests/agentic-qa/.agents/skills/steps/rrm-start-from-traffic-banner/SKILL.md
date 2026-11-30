---
name: rrm-start-from-traffic-banner
description: Start Reader Revenue Manager Express Setup from the "Collect reader emails directly on your site" banner in the Site Kit dashboard's Traffic section. Used as a step by Site Kit QA journeys.
---

# Start Express Setup from the Traffic banner

**Before you start:** you are on the Site Kit dashboard as an administrator, and Reader Revenue
Manager is not fully set up yet.

## Do

1. Scroll down with the mouse wheel to the end of the **Traffic** section.
2. Find the banner titled **Collect reader emails directly on your site**. Check it against
   **Expect** below before clicking anything.
3. Click **Set up a sign-up form**.
4. If you are sent to Google, follow the `google-oauth-consent` skill. The first time, Site Kit asks
   for an extra permission that lets it create things on your behalf.

## Expect

The banner, before clicking:

-   Title: "Collect reader emails directly on your site".
-   A description that ends with a **Learn more** link, and a "Powered by Reader Revenue Manager"
    badge.
-   A primary **Set up a sign-up form** button and a secondary **No thanks** button.

After clicking (and any Google permission screens):

-   You land on the Express Setup screen: a list of steps down the left (the step rail) and the
    current step's content on the right.
-   A "Powered by Reader Revenue Manager" badge sits with the step rail.
-   An **Exit setup** link at the top right.
