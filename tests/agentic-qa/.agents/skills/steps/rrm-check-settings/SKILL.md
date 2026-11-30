---
name: rrm-check-settings
description: Check that a newly created sign-up form shows correctly in Site Kit's Reader Revenue Manager settings, in both the view and edit screens. Used as a step by Site Kit QA journeys.
---

# Check Reader Revenue Manager settings

**Before you start:** you have just finished Express Setup and are on the Site Kit dashboard. The
journey gives you the CTA name and placement you used.

## Do

1. In the WordPress admin menu, click **Site Kit**, then **Settings**.
2. On the **Connected Services** tab, click **Reader Revenue Manager** to expand it.
3. Check the settings view against **Expect**.
4. Click **Edit** and check the edit screen against **Expect**.
5. Click one **Manage settings** link. It opens a new tab; check it goes to Publisher Center, then
   close the tab and go back.
6. Click **Cancel** to leave the edit screen without saving.

## Expect

Settings view:

-   A **CTAs** item that lists the new form by its CTA name, straight away and without reloading
    the page. If the publication has more than one CTA, they are listed separated by commas.
-   **Display CTAs** and the content types match the placement you chose.
-   No "Your publication requires further setup in Reader Revenue Manager" warning.

Edit screen:

-   A **CTAs** section listing each CTA with a **Manage settings** link.
-   **Display CTAs** and the content types still match the placement you chose.
