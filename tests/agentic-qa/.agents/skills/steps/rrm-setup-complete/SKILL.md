---
name: rrm-setup-complete
description: Check the Setup complete step at the end of Reader Revenue Manager Express Setup, including the View on your site link, then return to the dashboard. Used as a step by Site Kit QA journeys.
---

# Check Setup complete

**Before you start:** you have just published a sign-up form and the **Setup complete** step is
showing. The journey tells you whether the publication had other CTAs before this run.

There are two versions of this screen. Which one you should see depends on whether the publication
already had other CTAs. If the journey does not know, decide from the screen and log a line saying
which version you saw.

## Do

1. Check the screen against **Expect**.
2. If there is a **View on your site** link, click it. It opens a new tab. Check the page loads
   and look for the sign-up form (see **Expect**), then close the tab and go back.
3. Click **Return to Dashboard**.

## Expect

Both versions:

-   The heading "Your newsletter signup form is ready!", with a success icon.
-   A "What to know about your new CTA:" section with:
    -   **Placement settings**, with a link to Site Kit settings.
    -   **Content**, with a **Publisher center** link.
    -   **Don't see it on your site?**, with a **contact support** link.
-   A primary **Return to Dashboard** button.

If this is the publication's first CTA:

-   A secondary **View on your site** link, but only when the placement is "Specific content types"
    or "Site wide". With "Site wide" it opens the home page; with "Specific content types" it opens
    a published post of that type.
-   On that page, the sign-up form may take a moment to appear and may not show at all if the
    publication is still waiting for approval in Publisher Center. If it does not appear, log a
    **Question** rather than a **Bug**, and note it in the report.

If the publication already had other CTAs:

-   An extra **Display order** note explaining the new form will show last, with a **Publisher
    center** link to reorder CTAs.
-   No **View on your site** link.

After clicking **Return to Dashboard**:

-   The Site Kit dashboard loads with no error notices.
-   The **Collect reader emails directly on your site** banner no longer shows in the Traffic
    section.
