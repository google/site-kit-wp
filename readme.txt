=== Site Kit by Google - Analytics, Search Console, AdSense, Speed ===

Contributors:      google
Requires at least: 5.2
Tested up to:      7.2
Requires PHP:      7.4
Stable tag:        1.194.0
License:           Apache License 2.0
License URI:       https://www.apache.org/licenses/LICENSE-2.0
Tags:              google, search-console, analytics, adsense, pagespeed-insights

Site Kit is a one-stop solution for WordPress users to use everything Google has to offer to make them successful on the web.

== Description ==

Site Kit is the official WordPress plugin from Google for insights about how people find and use your site. Site Kit is the one-stop solution to deploy, manage, and get insights from critical Google tools to make the site successful on the web. It provides authoritative, up-to-date insights from multiple Google products directly on the WordPress dashboard for easy access, all for free.

= Bringing the best of Google tools to WordPress =

Site Kit includes powerful features that make using these Google products seamless and flexible:

* Easy-to-understand stats directly on your WordPress dashboard
* Official stats from multiple Google tools, all in one dashboard
* Quick setup for multiple Google tools without having to edit the source code of your site
* Metrics for your entire site and for individual posts
* Easy-to-manage, granular permissions across WordPress and different Google products

= Supported Google tools =

Site Kit shows key metrics and insights from different Google products:

* **Search Console:** Understand how Google Search discovers and displays your pages in Google Search. Track how many people saw your site in Search results, and what query they used to search for your site.
* **Analytics:** Explore how users navigate your site and track goals you've set up for your users to complete.
* **AdSense:** Keep track of how much your site is earning you.
* **PageSpeed Insights:** See how your pages perform compared to other real-world sites. Improve performance with actionable tips from PageSpeed Insights.
* **Tag Manager:** Use Site Kit to easily set up Tag Manager- no code editing required. Then, manage your tags in Tag Manager.
* **Sign in with Google:** Allows visitors to sign up and log in to your site with their existing Google account.
* **Reader Revenue Manager:** Helps you grow, retain, and engage your site visitors via subscription, contribution, newsletters, surveys, and custom prompts.
* **Ads:** Get customers and sell more with targeted traffic from Google Ads.

== Installation ==

**Note**: Make sure that your website is live. If your website isn't live yet, Site Kit can't show you any data.
However, if you have a staging environment in addition to your production site, Site Kit can display data from your production site in the staging environment. Learn how to use [Site Kit with a staging environment](https://sitekit.withgoogle.com/documentation/using-site-kit/staging/).

= Installation from within WordPress =

1. Visit **Plugins > Add New**.
2. Search for **Site Kit by Google**.
3. Install and activate the Site Kit by Google plugin.
4. Connect Site Kit to your Google account. If there are multiple WordPress admins, keep in mind that each admin must connect their own Google account in order to access the plugin.

= Manual installation =

1. Upload the entire `google-site-kit` folder to the `/wp-content/plugins/` directory.
2. Visit **Plugins**.
3. Activate the Site Kit by Google plugin.
4. Connect Site Kit to your Google account. If there are multiple WordPress admins, keep in mind that each admin must connect their own Google account in order to access the plugin.

= After activation =

1. Visit the new **Site Kit** menu.
2. Follow the instructions in the setup flow.
3. Go to the main Site Kit dashboard which already displays key metrics from Search Console.
4. Connect additional Google tools under **Site Kit > Settings**. Learn more about [which tools are right for you](https://sitekit.withgoogle.com/documentation/getting-started/connecting-services/).

== Frequently Asked Questions ==

For more information, visit the [official Site Kit website](https://sitekit.withgoogle.com/documentation/).

= Is Site Kit free? =

The Site Kit plugin is free and open source, and will remain so. Individual Google products included in Site Kit are subject to standard terms and fees (if any) for those products.

= What are the minimum requirements for Site Kit? =

In order to successfully install and use Site Kit, your site must meet the following requirements:

* WordPress version 5.2+
* PHP version 7.4+
* Modern browser – Internet Explorer is not supported
* Is publicly accessible – it isn’t in maintenance mode, accessible only via password, or otherwise blocked
* REST API is available – Site Kit must be able to communicate via REST API with Google services. To ensure that the REST API is available for your site, go to Tools > Site Health.

= Why is my dashboard showing “gathering data” and none of my service data? =

It can take a few days after connecting Site Kit to a Google service for data to begin to display in your dashboard. The “gathering data” message typically appears when you’ve recently set up a Google service (i.e. just created a new Analytics account) and/or your site is new, and data is not yet available for display.

If you are still seeing this message after a few days, feel free to get in touch with us on the [support forum](https://wordpress.org/support/plugin/google-site-kit/).

= Why aren’t any ads appearing on my site after I connected AdSense? =

If you’re new to AdSense when you connect via Site Kit, your new AdSense account and your site will need to be manually reviewed and approved for ads by the AdSense team. Ads will not display until your account and site have been approved. [Check out this guide for more information about the approval process and timeline.](https://support.google.com/adsense/answer/76228)

You can check your approval status in Site Kit by going to **Settings > Connected Services > AdSense** and clicking **Check your site status**. This link will direct you to AdSense. If you see “Ready,” your account and site have been approved and should be displaying ads. If you see “Getting ready…,” your account and site are still under review and your site will not display ads until they have been approved.

If Site Kit has successfully added the AdSense snippet to your site and your account and site have been approved, but your site is still not showing ads, [contact the AdSense Help Center for assistance](https://support.google.com/adsense/#topic=3373519).

You can find more information on how Site Kit works with AdSense in our [Managing AdSense guide](https://sitekit.withgoogle.com/documentation/using-site-kit/managing-adsense/).

= Is Site Kit GDPR compliant? =

When using Site Kit, site owners are responsible for managing notice and consent requirements – including GDPR requirements – as described in [Google’s Terms of Service](https://policies.google.com/terms).

By default, Site Kit does anonymize IP addresses upon activation of the Google Analytics module. This setting can be turned off in **Site Kit > Settings > Analytics > Anonymize IP addresses**.

There are a number of third-party plugins that allow you to block Google Analytics, Tag Manager, or AdSense from capturing data until a visitor to the site consents. Some of these work natively with Site Kit by providing plugin-specific configurations. You can find out more about these by visiting our [GDPR compliance and privacy page](https://sitekit.withgoogle.com/documentation/using-site-kit/gdpr-compliance-and-privacy/).

= Where can I get additional support? =

Please create a new topic on our [WordPress.org support forum](https://wordpress.org/support/plugin/google-site-kit/). Be sure to follow the [support forum guidelines](https://wordpress.org/support/guidelines/) when posting.

== Changelog ==

= 1.194.0 =

**Added**

* Add metadata to prerelease zips when testing. See [#14335](https://github.com/google/site-kit-wp/issues/14335).

**Enhanced**

* Launch the Feature Discovery Hub by force-enabling the feature flag in the plugin. See [#14408](https://github.com/google/site-kit-wp/issues/14408).
* Update the "Learn more" link on the auto-updates banner. See [#14256](https://github.com/google/site-kit-wp/issues/14256).
* Disable the setup CTA and show a warning in a feature card when its setup activates a module that fails its requirements. See [#14249](https://github.com/google/site-kit-wp/issues/14249).
* Add the Tag Manager feature to the Feature Discovery Hub. See [#14247](https://github.com/google/site-kit-wp/issues/14247).
* Remove the "Setup seems complex" option from the feature card's dismiss menu. See [#14165](https://github.com/google/site-kit-wp/issues/14165).
* Update the Ads setup checklist in the Feature Discovery Hub. See [#14067](https://github.com/google/site-kit-wp/issues/14067).
* Add thumbs up and down feedback, with reasons, to the AI insight on the Site Goals widgets. See [#14057](https://github.com/google/site-kit-wp/issues/14057).
* Add checks that decide when Site Kit may send a server-side Analytics event. See [#14037](https://github.com/google/site-kit-wp/issues/14037).
* Add a collector that sends server-side events to Google Analytics through the Measurement Protocol. See [#14035](https://github.com/google/site-kit-wp/issues/14035).
* Add a daily check that keeps the Measurement Protocol secret in sync with Google Analytics. See [#14034](https://github.com/google/site-kit-wp/issues/14034).
* Add REST endpoints for Analytics Measurement Protocol Secrets. See [#14030](https://github.com/google/site-kit-wp/issues/14030).
* Add the AI insight notice in the Site Goals widgets and tabs. See [#14027](https://github.com/google/site-kit-wp/issues/14027).
* Align the source link to the right in all widget footers. See [#14009](https://github.com/google/site-kit-wp/issues/14009).
* Add feedback elements to the performance benchmarking insights. See [#13950](https://github.com/google/site-kit-wp/issues/13950).
* Show feedback buttons on the key factor cards. See [#13801](https://github.com/google/site-kit-wp/issues/13801).
* Show the in-progress state for a feature in its detail panel on the Feature Discovery Hub. See [#13787](https://github.com/google/site-kit-wp/issues/13787).
* Resume the newsletter sign-up form setup when clicking the "Complete setup" CTA on its feature card in the Feature Discovery Hub. See [#13786](https://github.com/google/site-kit-wp/issues/13786).
* Show the newsletter sign-up form's in-progress state on its feature card in the Feature Discovery Hub. See [#13785](https://github.com/google/site-kit-wp/issues/13785).
* Require a nonce to disconnect from the user menu, and only remove a user's token on the "revoked" splash screen when Google refuses to refresh it. See [#13773](https://github.com/google/site-kit-wp/issues/13773).
* Add the survey CTA step to the Reader Revenue Manager survey setup. See [#13742](https://github.com/google/site-kit-wp/issues/13742).
* Add a draft survey CTA that saves the selected questions in the Reader Revenue Manager survey setup. See [#13741](https://github.com/google/site-kit-wp/issues/13741).
* Add the survey questions step to the Reader Revenue Manager survey setup. See [#13740](https://github.com/google/site-kit-wp/issues/13740).
* Add a datapoint and action for updating a Reader Revenue Manager publication's CTA. See [#13738](https://github.com/google/site-kit-wp/issues/13738).
* Add necessary infrastructure to retrieve a specific Reader Revenue Manager publication. See [#13737](https://github.com/google/site-kit-wp/issues/13737).
* Add necessary infrastructure to retrieve catalog of Reader Revenue Manager survey questions. See [#13736](https://github.com/google/site-kit-wp/issues/13736).
* Update the RRM newsletter feature's release version to the correct value. See [#13558](https://github.com/google/site-kit-wp/issues/13558).
* Add a "Help us improve" menu with feedback reasons to the thumbs feedback in the Site Goals widgets and selection panel. See [#13447](https://github.com/google/site-kit-wp/issues/13447).

**Fixed**

* Fix the layout of the Ads conversion tracking screen so its content sits on a white panel, like other Site Kit setup screens. See [#14396](https://github.com/google/site-kit-wp/issues/14396).
* Update Google Tag Container Destination IDs when Analytics sources change. See [#14334](https://github.com/google/site-kit-wp/issues/14334).
* Fix typos and align with the style guide for grammar and punctuation in copy for features on the Feature Discovery Hub. See [#14218](https://github.com/google/site-kit-wp/issues/14218).
* Fix inconsistent locales in Google support article links. See [#14217](https://github.com/google/site-kit-wp/issues/14217).
* Fix the "Show me" button on PageSpeed Insights and visitor groups success notices. See [#14216](https://github.com/google/site-kit-wp/issues/14216).
* Ensure the Reader Revenue Manager newsletter sign-up feature's card remains present on the "What's new?" tab when its setup is interrupted. See [#14215](https://github.com/google/site-kit-wp/issues/14215).
* Add an info icon with a tooltip to the “Visitor breakdown” tile in the latest post performance section of the Recent activity tab. See [#14111](https://github.com/google/site-kit-wp/issues/14111).
* Ensure WooCommerce purchase events with discounts reflect actual price paid in event tracking. See [#14095](https://github.com/google/site-kit-wp/issues/14095).
* Fix the Key action rate in Site Goals, the Sales rate and Form completion rate Key Metrics tiles, the dashboard PDF, and the email report showing values above 100%. See [#14010](https://github.com/google/site-kit-wp/issues/14010).

[See changelog for all versions](https://raw.githubusercontent.com/google/site-kit-wp/main/changelog.txt).
