# Server-Side Events

Site Kit sends events such as `sign_up` and `comment_submit` to Google Analytics from the server,
through the Measurement Protocol. Event providers add these events to a collector from WordPress
actions while the visitor's request runs. The collector checks each event, and sends the events to
Google Analytics in one request at the end of the visitor's request. The request to Google Analytics
needs the Measurement Protocol secret, an API secret of the connected web data stream. Site Kit gets
that secret from Google Analytics and stores it.

`Analytics_4::register()` creates `Server_Events_Guard`, the daily check of the secret,
`Event_Collector` and the providers only with the `serverSideEvents` feature flag on. The two
datapoints of the secret, the two Site Health fields and three feature metrics also exist only with
the flag on. With the flag off, `Analytics_4` still registers the setting of the stored secret, and
deletes the stored secret, as the part on `Measurement_Protocol_Settings` says.

## Event providers

### Server_Events_Provider

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Server_Events_Provider.php`

The abstract base class of every provider. A provider adds events to the collector from the actions
of one plugin, or of one WordPress feature such as comments. Its constructor takes Site Kit's
`Context`.

A provider sets or implements these:

- `SLUG`: the provider's slug, such as `woocommerce`. `Server_Events_Providers` keys the provider by
  it, and `get_event_params()` sends it as `googlesitekit_event_provider`. The base class sets it to
  `''`, so set a slug of its own in each provider.
- `is_active()`: returns whether the plugin is active, such as `class_exists( 'WooCommerce' )` or
  `defined( 'LEARNDASH_VERSION' )`. The base class returns `false`.
- `get_event_names()`: returns the names of the events the provider sends. Each provider
  implements it.
- `register_hooks( Event_Collector $collector )`: adds the provider's callbacks to the plugin's
  actions. Each callback adds its events with `$collector->add()`. Each provider implements it.
- `get_debug_data()`: returns the provider's row in Site Health. The base class returns the event
  names joined with `, `.

A provider calls these protected methods of the base class:

- `add_action_safely( $hook_name, callable $callback, $accepted_args = 1, $priority = 10 )`: adds
  `$callback` to the action, and runs it through `run_safely()`. So an error in the callback, or an
  action fired with fewer arguments than the callback takes, never breaks the visitor's request.
  Each provider adds its actions with it.
- `run_safely( callable $callback )`: runs the callback, and catches any `Throwable` it throws.
- `get_event_params( $method )`: returns the params of an event that has a `method`. They are
  `method` set to `$method`, `googlesitekit_event_provider` set to the provider's `SLUG`, and the
  params of `get_referer_params()`.
- `get_referer_params()`: returns `page_location` and `page_title` of the page the visitor came
  from, by the `Referer` header of the request. For a published post of a viewable post type,
  `page_location` is its permalink, and `page_title` is its title as plain text. For another page
  of the site, `page_location` is the address without its query string and fragment, and there is
  no `page_title`. It returns an empty array if there is no referer, or if the referer has another
  scheme, host or port. It does the same for an address outside the path of `home_url()`, and, on a
  network, for an address of another site.
- `is_public_post( WP_Post $post )`: returns whether the post is published and its post type is
  viewable. Check it before the title of a post goes into an event, as `Comments` does. So the title
  of a post that is not public, such as a draft, never reaches Google Analytics.
- `is_request_for_later_part()`: returns whether the request has a `Range` header that does not
  start at the first byte. A browser sends such a request when it resumes a download. Call it before
  a download event, so a resumed download sends no second event, as
  `Ecommerce_Provider::add_product_download()` does.

#### Rules

- Key each event as `<event name>:<object type>:<object ID>`. `Server_Events_Guard` reads the
  object type and ID from the key, and a key with fewer than three parts raises a PHP notice or
  warning.
- `Server_Events_Providers` calls `is_active()` inside `Analytics_4::register()`.
  `Modules::register()` calls `Analytics_4::register()` on `init`, before it adds the
  `googlesitekit_is_module_connected` filter. So `is_active()` cannot use that filter.
  A provider of a Site Kit module reads the module's settings itself, as `Sign_In_With_Google` reads
  its client ID.
- A provider sends no event whose name `Conversion_Reporting_Events_Sync::EVENT_NAMES` lists. If a
  provider sent one, Site Kit would report its own event as a detected event, as if a plugin on the
  site sent it. A test of `Server_Events_Providers` checks the event names of every provider in
  `PROVIDERS`.

### Ecommerce_Provider and Sign_Up_Method_Provider

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Ecommerce_Provider.php`
and `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Sign_Up_Method_Provider.php`

Two abstract subclasses of `Server_Events_Provider` cover the common kinds of provider. Extend one
of them if it fits. Extend `Server_Events_Provider` itself otherwise, as `Comments`, `Accounts` and
`Sign_In_With_Google` do.

- `Ecommerce_Provider` is for an e-commerce plugin that creates customer accounts and serves
  purchased files. Its `get_event_names()` returns `sign_up` and `product_download`. Call
  `add_sign_up( $collector, $user_id )` from the plugin's action for a new customer account, in the
  request that creates it. Call `add_product_download( $collector, $download_id )` from its action
  for a download. `add_product_download()` adds nothing for a request for a later part of the file.
  `WooCommerce` and `Easy_Digital_Downloads` extend it.
- `Sign_Up_Method_Provider` is for a plugin whose registration form creates the account with
  `wp_insert_user()`, so `Accounts` already adds `sign_up` with the method `wordpress` in that
  request. Its `get_event_names()` returns `sign_up`. Call
  `upgrade_sign_up( $collector, $user_id )` from the plugin's registration action. It adds a
  `sign_up` with the provider's `SLUG` as the method, in place of the one the collector has. It adds
  nothing if `$collector->has()` finds no `sign_up` of that user. So it also fits a registration
  action that can fire in a request that created no account. One such request comes from a member
  who buys a second membership. The providers of course and membership plugins, such as `LearnDash`
  and `MemberPress`, extend it.

### Server_Events_Providers

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Server_Events_Providers.php`

The class that lists the providers and registers the active ones. Its `PROVIDERS` constant maps the
`SLUG` of each provider to its class. `Analytics_4::register()` calls
`register( Event_Collector $collector )`, which calls `register_hooks()` of each provider whose
`is_active()` returns true. `get_active_providers()` returns the active providers, keyed by slug. It
throws a `LogicException` for a class in `PROVIDERS` that does not exist or does not extend
`Server_Events_Provider`. Only `Analytics_4` calls `Server_Events_Providers`.

### Adding a provider

Create the class in `includes/Modules/Analytics_4/Measurement_Protocol/Providers/`. This provider
sends `sign_up` from an action that an example plugin fires once it creates an account:

```php
namespace Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Providers;

use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event;
use Google\Site_Kit\Modules\Analytics_4\Measurement_Protocol\Event_Collector;

class Example_Plugin extends Server_Events_Provider {

	const SLUG = 'example-plugin';

	public function is_active() {
		return defined( 'EXAMPLE_PLUGIN_VERSION' );
	}

	public function get_event_names() {
		return array( 'sign_up' );
	}

	public function register_hooks( Event_Collector $collector ) {
		$this->add_action_safely(
			'example_plugin_account_created',
			fn ( $user_id ) => $collector->add(
				new Event( 'sign_up', $this->get_event_params( self::SLUG ), "sign_up:user:{$user_id}", 10 )
			)
		);
	}
}
```

Then add it to `Server_Events_Providers::PROVIDERS`:

```php
Example_Plugin::SLUG => Example_Plugin::class,
```

Its specificity, `10`, is above the `0` of the `sign_up` that `Accounts` adds for the same account
in the same request. So the collector keeps this one. The collector keeps no event past the end of
its request. So if the plugin's action can fire in a request that created no account, extend
`Sign_Up_Method_Provider` instead, and call `upgrade_sign_up()` from the action.

### Provider Examples

#### Comments

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Comments.php`

Always active. It adds `comment_submit` from `comment_post` for each comment that is not spam or
trash, on a post that `is_public_post()` accepts. If the comment is approved straight away, it
adds `comment_publish` too. Site Kit sends no `comment_publish` for a comment that a moderator
approves later. It builds its params itself, because it sends no `method` and takes its page from
the post of the comment. `comment_post` fires for the comment forms of WordPress, and not for a
comment created through the REST API.

#### WooCommerce

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/WooCommerce.php`

Active when the `WooCommerce` class exists. It extends `Ecommerce_Provider`. It calls
`add_sign_up()` from `woocommerce_created_customer`, and `add_product_download()` from
`woocommerce_download_product`. WooCommerce fires the download action only once it has checked that
the customer may download the file.

#### Sign_In_With_Google

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Providers/Sign_In_With_Google.php`

Its slug is the slug of the Sign in with Google module, `sign-in-with-google`. It is active when
the Sign in with Google settings have a client ID. It adds `sign_up` from
`Authenticator::ACTION_USER_CREATED`, `googlesitekit_sign_in_with_google_user_created`, with the
method `google` and the specificity `10`. `Sign_In_With_Google\Authenticator` fires that action
once it has created an account, so signing in to an existing account sends no `sign_up`.

## Events and the collector

### Event

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Event.php`

One event, as Site Kit sends it. A provider creates it and passes it to `Event_Collector::add()`.

**Constructor Arguments**:

| Argument | Type | Description |
|----------|------|-------------|
| `name` | string | Required. The name of the event, such as `sign_up`. |
| `params` | array | Required. The params of the event, keyed by param name. `Event` drops a param whose value is not a scalar, and cuts each value to `Event::MAX_PARAM_VALUE_LENGTH` characters. |
| `dedupe_key` | string | Required. The event name, and the type and ID of the object the event is about, as `<event name>:<object type>:<object ID>`, such as `sign_up:user:5`. |
| `specificity` | int | Decides which of two events with one dedupe key the collector keeps. Default `0`. |

### Event_Collector

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Event_Collector.php`

The collector of the events of one request. `Analytics_4::register()` creates it, and passes it to
`register_hooks()` of each provider. It keeps the events in memory until the end of the request,
and writes nothing to the database.

- `add( Event $event )` drops the event in each of these cases:
  - Its name or a param name does not match `NAME_PATTERN`.
  - Its name is in `RESERVED_EVENT_NAMES`, or a param name starts with one of
    `RESERVED_PARAM_PREFIXES`.
  - It has more params than `MAX_EVENT_PARAMS` allows. The count includes the three params that
    `Measurement_Protocol_Client::send()` adds.
  - `Server_Events_Guard::can_send()` refuses it.
  - The visitor has no current Google Analytics session.
- The collector keeps one event for each dedupe key. A later event with the same key replaces the
  stored one only if its specificity is higher. Every provider keys the `sign_up` of an account
  as `sign_up:user:<user ID>`, with these specificities:
  - `0` in `Accounts`, for each account that `wp_insert_user()` creates.
  - `10` in `Ecommerce_Provider::add_sign_up()` and in `Sign_In_With_Google`.
  - `20` in `Sign_Up_Method_Provider::upgrade_sign_up()`.
- Every other event of the providers takes the default specificity, `0`.
- `has( string $dedupe_key )` returns whether an event with that key was added in the request. An
  event that `add()` dropped is not there.

### GA_Session

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/GA_Session.php`

`GA_Session::from_input( Input $input, string $measurement_id )` reads the client ID and the session
of the visitor from two cookies: `_ga`, and `_ga_` followed by the measurement ID without its `G-`.
The collector calls it once in a request, at the first event that passes the other checks. A
visitor who lacks either cookie, or whose last hit is older than the session timeout, has no
session. Site Kit then sends none of their events.

- The `googlesitekit_analytics_4_ga_cookie_names` filter changes the two cookie names. It receives
  an array with the keys `client` and `session`, and the measurement ID. PHP reads a dot or a space
  in the name of a cookie as an underscore, so return each name in that form. A result that is not
  an array with a non-empty string under each key is ignored.
- The `googlesitekit_analytics_4_session_timeout` filter changes the timeout in seconds, by default
  `GA_Session::DEFAULT_SESSION_TIMEOUT`. A result that is not a positive integer is ignored.

## Checks before sending

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Server_Events_Guard.php`

`Event_Collector::add()` calls `Server_Events_Guard::can_send( $dedupe_key )` for each event that
meets the name and param rules. Site Kit sends the event only if each check passes. `can_send()`
runs these checks of the request once, at the first event, and keeps the result for the rest of the
request:

- Analytics is connected, with a valid property ID and measurement ID.
- Plugin conversion tracking is on.
- A secret is stored for the connected property and web data stream.
- Site Kit may place the Analytics tag. The `googlesitekit_analytics-4_tag_blocked` filter does not
  block it, the `useSnippet` setting is on, and the environment type of the site is one that the
  `googlesitekit_allowed_tag_environment_types` filter allows, `production` by default.
- No tracking exclusion of `Tracking_Exclusions` applies to the visitor. `Server_Events_Guard`
  reads the exclusions at the end of `init`, or at the first event if that event comes earlier. It
  reads them that early because a registration can sign the visitor in later in the request.
- The visitor has not denied statistics consent through the WP Consent API.
- The request does not submit a form that the AMP plugin converted on an AMP page.

`can_send()` runs these checks for each event:

- The request is not a cron run, a WP-CLI command or a run of the queue of Action Scheduler.
- The browser did not send the request to prefetch a page.
- The current user is not someone who manages the site. For a key with the object type `comment`,
  that is a user who can `edit_comment` the comment. For `user`, it is a user who can
  `create_users`. A key of another object type gets no such check.

Consent Mode and `data-block-on-consent` act in the browser alone, so neither stops a server-side
event.

## Sending the events

`Analytics_4::register()` adds `Event_Collector::flush()` to the `shutdown` action at priority
`PHP_INT_MAX`, because `flush()` can finish the response to the visitor. So it runs after WordPress
ends the output buffers at priority 1, and after other callbacks that print at the end of the page.

- `flush()` sends nothing if no event was added, or if the measurement ID or the secret is empty.
  Otherwise it sends the first `Event_Collector::MAX_EVENTS` events in one request, through
  `Measurement_Protocol_Client::send()`.
- `send()` adds `session_id`, `engagement_time_msec` and `event_source` to the params of each event.
  Each of them replaces a param of the event with the same name, so use none of these names in a
  provider's params.
- `send()` sends nothing if the body of the request has
  `Measurement_Protocol_Client::MAX_BODY_BYTES` bytes or more.
- The `googlesitekit_analytics_4_mp_dispatch_mode` filter sets how `flush()` sends the request:
  - `finish`, the default, finishes the response to the visitor first, then waits up to 2 seconds
    for the answer of Google Analytics. If the server cannot finish the response, or an output
    buffer is still open, Site Kit sends the request as `async`.
  - `blocking` waits up to 2 seconds for the answer, and the visitor waits with it.
  - `async` does not read the answer. The cURL transport of WordPress still waits up to 1 second
    for the request to end.
  - Any other value becomes `finish`.
- The `googlesitekit_analytics_4_mp_endpoint` filter changes the address that Site Kit sends the
  request to, by default `Measurement_Protocol_Client::DEFAULT_ENDPOINT`. A result that is not a URL
  is ignored.

## Measurement Protocol secret

### Measurement_Protocol_Settings

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Measurement_Protocol_Settings.php`

The setting that stores the secret. `Analytics_4` creates it on `Encrypted_Options`, so the option
`Measurement_Protocol_Settings::OPTION` keeps the secret encrypted. The value has the keys
`secretValue`, `propertyID`, `webDataStreamID`, `secretID` and `source`, each a string. A stored
value that lacks one of these keys reads as no secret stored.

- `Analytics_4` registers the setting with the flag off too.
- A change of the property, the web data stream or the measurement ID deletes the stored secret
  through `clear()`. Disconnecting Analytics deletes it too. Both happen with the flag on or off,
  and both leave the secret in Google Analytics.
- The Analytics settings keep the ID of the secret as `measurementProtocolSecretID`, and never its
  value.

### Measurement_Protocol_Secret

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Measurement_Protocol_Secret.php`

The class that gets, stores and clears the secret. Site Kit uses one secret of the connected web
data stream, the one whose display name is `Measurement_Protocol_Secret::DISPLAY_NAME`, "Site Kit by
Google".

- `get_api_secret()` returns the value of the stored secret if it belongs to the connected
  property and web data stream, and `''` otherwise.
- `get_status()` returns `set` for a secret of the connected property and web data stream,
  `other-stream` for a secret of another one, and `not-set` if none is stored.
- `get_source()` returns `adopted` for a secret that Site Kit found on the stream, `created` for one
  it created, and `''` if no secret of the connected stream is stored.
- `adopt()` looks through the secrets of the connected web data stream for one named `DISPLAY_NAME`,
  and stores it with the source `adopted`. It returns `true` if it finds one, `false` if there is
  none, and a `WP_Error` if no web data stream is connected or the request fails.
- `create()` calls `adopt()`, and creates a secret named `DISPLAY_NAME` if `adopt()` finds none.
  It stores a secret it creates with the source `created`. It returns `true` once a secret of the
  connected stream is stored, and a `WP_Error` otherwise.
- `refresh()` reads the stored secret from Google Analytics again, and stores its current value with
  the same source. If Google Analytics answers `404`, it clears the stored secret and returns
  `false`. Any other failure returns a `WP_Error`, and the stored secret stays. Call it only while a
  secret is stored, because with none the request to Google Analytics goes out with no secret ID.
- `clear()` deletes the stored secret, and empties the `measurementProtocolSecretID` setting.
- Storing a secret also saves its ID in the `measurementProtocolSecretID` setting.

### Getting a secret

The daily check reuses a secret named `DISPLAY_NAME` that it finds, and never creates one. A request
to `POST:create-measurement-protocol-secret` calls `create()`, which creates the secret if the
stream has none.

- `POST:create-measurement-protocol-secret` takes `propertyID` and `webDataStreamID`, and refuses
  values other than the connected ones. It returns `measurementProtocolSecretID` alone, and never
  the value of the secret.
- `POST:acknowledge-user-data-collection` takes `propertyID`, and records the user data collection
  acknowledgement, `Acknowledge_User_Data_Collection::ACKNOWLEDGEMENT`, for the property. Google
  Analytics creates no secret for a property without it.
- Both need the `analytics.edit` scope, `Analytics_4::EDIT_SCOPE`, and neither is shareable. If the
  user has less than Editor access to the property, both return the error
  `analytics_editor_access_required`.

### Sync_Measurement_Protocol_Secret

**Location**: `includes/Modules/Analytics_4/Measurement_Protocol/Sync_Measurement_Protocol_Secret.php`

The daily check of the secret, a repeating WP-Cron event of the action
`Sync_Measurement_Protocol_Secret::CRON_ACTION`.

- `maybe_schedule()` runs on `admin_init`. It schedules the check if Analytics is connected,
  Plugin conversion tracking is on and no check is scheduled yet.
- Each run clears the schedule if Analytics is disconnected or Plugin conversion tracking is off.
- Otherwise the run switches to the owner of the Analytics module, and does nothing if the owner
  cannot view the authenticated dashboard. It calls `adopt()` if no secret of the connected stream
  is stored, and `refresh()` otherwise.
- On a change of the property, the web data stream or the measurement ID, `Analytics_4` calls
  `reschedule()`. That clears the schedule and, if the check can run, schedules it again from now.
  So the check runs at the next WP-Cron run.
- Disconnecting Analytics clears the schedule. Deactivating, resetting and uninstalling Site Kit
  clear it too.

## Debugging

With the flag on, the Site Kit by Google section of the Site Health Info tab has two more fields:

- **Analytics: Measurement Protocol secret** (`analytics_4_measurement_protocol_secret`) shows
  "Set", "Not set" or "Set for a different property or web data stream", by `get_status()`. Its
  `debug` value is the result of `get_status()`. It never shows the secret.
- **Analytics: Server event providers** (`analytics_4_server_event_providers`) has a row for each
  active provider, keyed by slug, with the `get_debug_data()` of the provider. For example, the row
  `comments` has `comment_submit, comment_publish`.

`Analytics_4::get_feature_metrics()` adds three metrics. `mp_secret_configured` is whether
`get_status()` returns `set`. `mp_secret_source` is the result of `get_source()`.
`server_events_providers` lists the slugs of the active providers.
