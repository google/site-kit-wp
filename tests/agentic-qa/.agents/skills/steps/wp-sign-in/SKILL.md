---
name: wp-sign-in
description: Sign in to the WordPress admin of the test site as the administrator. Used as a step by Site Kit QA journeys.
---

# Sign in to WordPress

**Before you start:** you need the test site address, which the journey gives you.

## Do

1. Go to `<site address>/wp-login.php`.
2. If you land on the WordPress dashboard straight away, you are already signed in. Skip to
   **Expect**.
3. If InstaWP shows a notice or banner over the page, close it.
4. Click the **Username or Email Address** field and type `WP_ADMIN_USER`.
5. Click the **Password** field and type `WP_ADMIN_PASSWORD`.
6. Click **Log In**.

## Expect

-   The WordPress dashboard loads, with the admin menu on the left and the toolbar at the top.
-   **Site Kit** is in the admin menu.
-   No error message on the login screen.

If the login screen shows an error, log it as **Blocked**: the site credentials are probably wrong,
and a human needs to check the secrets file.
