---
name: qa-journey-rrm-newsletter-express-setup
description: Only run this when someone asks for this journey by name. QA journey - a site owner installs Site Kit on a fresh site, sets it up, then uses Reader Revenue Manager Express Setup to create a new publication and publish a newsletter sign-up form. Creates its own InstaWP site.
---

# Journey: RRM newsletter Express Setup (happy path)

## The story

Sam runs a WordPress news site and is new to Reader Revenue Manager. Sam installs Site Kit, connects it to Google, creates a publication for the site, and then adds a newsletter sign-up form to the site without leaving the Site Kit dashboard. Everything should work first time; this journey does not test errors.

**To run it,** load the `qa-journey` skill and follow it with this journey. It starts, records and reports the run.

## What it needs

One test site and one Google account, which must be able to create Reader Revenue Manager publications: each run creates a new one, named after the run, even if the account already has some. Express Setup is behind the `rrmExpressSetup` feature flag, so turn that on once the site exists. Everything happens on a desktop-sized browser.

## Google sign-in and permission screens

Site Kit sends you to Google whenever it needs you to sign in or to give it more access (the address starts with `accounts.google.com`). The browser is already signed in to the Google test account, so you should only need to choose the account and approve the permissions. Work through whichever of these screens appear, in whatever order Google shows them:

1. **Choose an account:** the list should show exactly one signed-in account, the Google test account: click it. Never click "Use another account" or "Add another account". If more than one account is listed, or none is, stop and log **Blocked**.
2. **"Site Kit wants access to your Google Account"** (or similar): if there are checkboxes for individual permissions, tick all of them (use **Select all** if it is there). Then click **Continue** (or **Allow**).
3. **Confirm or sign-in prompts for Site Kit itself** (pages on `sitekit.withgoogle.com`): the step that sent you here says what to click.

Stop and log **Blocked** if Google asks for a password, a code, a phone number, "Verify it's you" or a CAPTCHA. Never type anything into a Google sign-in page: the person running the tests needs to start a new run and sign in again.

**Expect:**

-   After the last Google screen, you are sent back to the test site.
-   Every permission screen names Site Kit and lists what it will be allowed to do.
-   No Google error pages (for example "Access blocked" or "Error 400").

## Steps

Each step says what to do, then what to expect. Check every expectation at the step's checkpoint. Use the text given in the steps exactly, so runs can be compared.

### 1. Set up Site Kit

You are signed in to WordPress as the administrator.

**Do:**

1. In the WordPress admin menu, click **Site Kit**, then **Dashboard**.
2. If the Site Kit dashboard shows straight away (with sections like Traffic), Site Kit is already set up. Log the step as **Skipped** with the note "already set up" and go on to step 2.
3. On the Site Kit splash screen, if there is a ticked checkbox to connect Google Analytics as part of setup, untick it. This journey does not need Analytics.
4. Click **Sign in with Google**, then work through the Google sign-in and permission screens.
5. Work through Site Kit's setup steps:
    1. **Verify site ownership:** click **Verify ownership**.
    2. **Turn on metrics in your dashboard:** click **Allow metrics**.
    3. **Set up Search Console:** click **Set up**.
    4. **Tell us your main goal:** click any answer, then click **Complete setup**.
6. When the **Welcome to Site Kit** window appears, click **Get started**.

**Expect:**

-   Each setup step shows a clear heading and a single main button, and moves on after you click it.
-   You end up on the Site Kit dashboard with the welcome window closed.
-   The dashboard has no error notices.

### 2. Start Express Setup from the Traffic banner

You are on the Site Kit dashboard as an administrator.

**Do:**

1. Scroll down with the mouse wheel to the end of the **Traffic** section.
2. Find the banner titled **Collect reader emails directly on your site**. Check it against **Expect** before clicking anything.
3. Click **Set up a sign-up form**.
4. If you are sent to Google, work through the Google sign-in and permission screens. The first time, Site Kit asks for an extra permission that lets it create things on your behalf.

**Expect,** on the banner:

-   Title: "Collect reader emails directly on your site".
-   A description that ends with a **Learn more** link, and a "Powered by Reader Revenue Manager" badge.
-   A primary **Set up a sign-up form** button and a secondary **No thanks** button.

After clicking (and any Google permission screens):

-   The Express Setup screen: a list of steps down the left (the step rail) and the current step's content on the right.
-   A "Powered by Reader Revenue Manager" badge with the step rail.
-   An **Exit setup** link at the top right.

### 3. Create the publication

**Do:**

1. If the step shows a **Publication** dropdown (the account already has publications), take a screenshot, then click **Create new publication** below the dropdown. If the account has none, the create form is already showing.
2. Check the create form against **Expect**.
3. Click the **Name** field, replace what is in it with the run ID, and check it shows the run ID.
4. Leave **Primary language** and **Home country** as they are.
5. Tick the checkbox that starts "By checking this box, you certify that your publication is principally and permanently located in the country you selected".
6. Click **Create publication**.

**Expect,** on the create form:

-   The first step in the step rail reads **Create publication** and is highlighted.
-   The heading "Let's get started!", a short description and a **Learn more** link.
-   **URL** shows the test site's address.
-   **Name** is already filled in with the site's name.
-   **Primary language** and **Home country** are already filled in (for a default WordPress site, English and United States).
-   A **Use existing publication** link if the account already has publications.
-   **Create publication** is disabled until the certify checkbox is ticked and every field is filled in.

After clicking **Create publication**:

-   The button shows it is busy while the publication is created.
-   The flow moves on to **Accept terms of service**, and **Create publication** is ticked in the step rail.

### 4. Accept the terms of service

A new publication has not accepted them, so this step should show. If the flow skips it, log a **Bug**.

**Do:**

1. Check the screen against **Expect**.
2. Scroll through the terms of service panel with the mouse wheel.
3. Under **Publication status**, make sure **For profit** is selected. Click it if it is not.
4. Tick the checkbox that starts "Yes, send me customized help".
5. Click **I agree**.

**Expect,** on the step:

-   The heading "Terms of service" and a **Learn more** link.
-   The terms are shown in a scrollable panel inside Site Kit, not on another site.
-   **For profit** is selected by default. A **Non-profit** option is also there, with a note that Reader Revenue Manager does not offer subscription or contribution features for non-profit publishers.
-   An optional checkbox, unticked by default, reading "Yes, send me customized help, performance suggestions, and product updates for Reader Revenue Manager".

After clicking **I agree**:

-   The button shows it is busy while saving.
-   The flow moves on to **Publication policies**, and **Accept terms of service** is ticked in the step rail.

### 5. Add publication policies

**Do:**

1. Check the screen against **Expect**, including what is already in the fields.
2. Replace whatever is in the **Terms of service** field with the site's address followed by `/terms-of-service/`.
3. Replace whatever is in the **Privacy policy** field with the site's address followed by `/privacy-policy/`.
4. Click **Submit policies**.

**Expect,** on the step:

-   The heading "Publication policies", a short description and a **Learn more** link.
-   Two link fields: **Terms of service** and **Privacy policy**.
-   If the site has a WordPress privacy policy page, the **Privacy policy** field is already filled in with its address.
-   **Submit policies** is disabled while either field is empty or not a valid link.

After clicking **Submit policies**:

-   The flow moves on to **Set up a sign-up form**, and **Publication policies** is ticked in the step rail.

### 6. Set up the sign-up form

**Do:**

1. Check the screen against **Expect**, including the default values.
2. Fill in **CTA name** with `QA newsletter` followed by a space and the run ID, **Header** with `Get our weekly briefing`, and **Body** with `The five stories you need to read this week, straight to your inbox every Friday.` Check the live preview shows the header and body.
3. In **Display CTAs**, choose **Site wide**.
4. Tick **Require name before signing up**. Check the preview.
5. Tick **Require consent before signing up**, then fill in **Reader consent text** with `I agree to receive the weekly briefing by email.` Check the preview shows it.
6. Switch the preview between **Pop-up** and **Inline**, and check both show your text. Take a screenshot of each.
7. Click **Publish to your site**.

**Expect,** on the step:

-   A title, description and **Learn more** link at the top.
-   A configuration form on the left and a live preview on the right.
-   **CTA name** (up to 40 characters), with a note that it is for internal use only and not shown to readers.
-   Optional **Header** (up to 90 characters) and **Body** (up to 140 characters) fields.
-   **Display CTAs** offers "Specific content types", "Specific pages" and "Site wide". With "Specific content types" you can choose Posts and Pages.
-   **Require name before signing up** and **Require consent before signing up** checkboxes. Ticking the consent checkbox shows a **Reader consent text** field (up to 90 characters).
-   **Popup dismissal**, **Frequency cap** and **Max. display frequency** show the defaults "Allowed", "Low" and "24 hours", with a note that these can be changed later in Publisher Center.
-   The preview updates as you type, without a page reload.
-   **Publish to your site** stays disabled until every required field is valid.

After clicking **Publish to your site**:

-   A spinner shows while publishing.
-   The flow moves on to **Setup complete**, and **Set up a sign-up form** is ticked in the step rail.

### 7. Check Setup complete

The publication is new, so this is its first CTA.

**Do:**

1. Check the screen against **Expect**.
2. Click **View on your site**. It opens the home page in a new tab. Check the page loads and look for the sign-up form, then close the tab and go back.
3. Click **Return to Dashboard**.

**Expect:**

-   The heading "Your newsletter signup form is ready!", with a success icon.
-   A "What to know about your new CTA:" section with:
    -   **Placement settings**, with a link to Site Kit settings.
    -   **Content**, with a **Publisher center** link.
    -   **Don't see it on your site?**, with a **contact support** link.
-   A primary **Return to Dashboard** button and a secondary **View on your site** link.
-   No **Display order** note (that only shows when the publication already had other CTAs).
-   On the home page, the sign-up form may take a moment to appear, and may not show at all while the publication waits for approval in Publisher Center. If it does not appear, log a **Question** rather than a **Bug**.

After clicking **Return to Dashboard**:

-   The Site Kit dashboard loads with no error notices.
-   The **Collect reader emails directly on your site** banner no longer shows in the Traffic section.

### 8. Check the settings

**Do:**

1. In the WordPress admin menu, click **Site Kit**, then **Settings**.
2. On the **Connected Services** tab, click **Reader Revenue Manager** to expand it.
3. Check the settings view against **Expect**.
4. Click **Edit** and check the edit screen against **Expect**.
5. Click one **Manage settings** link. It opens a new tab; check it goes to Publisher Center, then close the tab and go back.
6. Click **Cancel** to leave the edit screen without saving.

**Expect,** in the settings view:

-   A **CTAs** item that lists the new form by its CTA name, straight away and without reloading the page.
-   **Display CTAs** shows **Site wide**.
-   No "Your publication requires further setup in Reader Revenue Manager" warning.

On the edit screen:

-   A **CTAs** section listing the CTA with a **Manage settings** link.
-   **Display CTAs** still shows **Site wide**.

## What counts as a pass

The default in `qa-conventions`.
