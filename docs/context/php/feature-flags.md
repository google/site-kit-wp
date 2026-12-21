# PHP Feature Flags

How PHP code checks a feature flag, where the check belongs, and how to test flagged code. For the
JavaScript side, see `docs/context/js/feature-flags.md`.

## Feature_Flags

**Location**: `includes/Core/Util/Feature_Flags.php`

`feature-flags.json` at the project root lists every flag. The build writes the list into
`dist/config.php`, and `Plugin::load()` passes it to `Feature_Flags::set_features()`.

| Method                                      | Description                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Feature_Flags::enabled( string $feature )` | Returns whether the flag is on. Returns `false` for a flag that is not in the configured list. |
| `Feature_Flags::get_enabled_features()`     | Returns the names of all flags that are on. `Assets` sends this list to JavaScript.            |
| `Feature_Flags::get_available_features()`   | Returns every configured flag name.                                                            |

A flag is off unless a callback on the `googlesitekit_is_feature_enabled` filter turns it on. The
filter receives the current state (`bool`) and the flag name (`string`), and returns a `bool`.
`Remote_Features_Activation` uses it to turn flags on from the remote features stored for the site.
The E2E tests use it too, through `tests/playwright/docker/wordpress/mu-plugins/e2e-feature-flags.php`.

## The rule: decide a flag once, where the feature is wired

A flag is checked where the feature is wired, and nowhere else. The classes that make up the
feature receive the decision. They do not ask `Feature_Flags` for it.

Where the feature is wired today:

-   **A core feature**: `Plugin::register()`. For example, `Plugin::register()` creates and
    registers `Date_Picker`, `Google_Tag_Gateway`, and `Enhanced_Conversions` only when
    `datePicker`, `googleTagGateway`, and `gtagUserData` are on.
-   **A module feature**: the module class. `Modules` creates every module with the same five
    constructor arguments, so a module cannot receive a flag decision. The module class decides
    the flag in its `register()` method, and in the methods the module API calls to collect what
    the module contributes, such as `get_datapoint_definitions()`, `get_scopes()`,
    `get_debug_fields()`, and `get_feature_metrics()`. It passes the decision to the helper classes
    it creates.

Do not check a flag in a module's helper classes (its `Settings`, its datapoint classes, or classes
such as `Reader_Revenue_Manager\Synchronization`), in a core feature's classes, or in a shared class
such as `GTag`, `Assets`, or `Debug_Data`. Existing code still does this in several places; see
[Patterns in transition](architecture.md#patterns-in-transition). Do not add new checks there.

Keep the part that varies as small as the behavior that actually differs. Shared code runs in both
states, and neither branch copies the other.

## Techniques

What the flag changes picks the technique.

| What the flag does                                                                    | Technique                                                                                                                                                                    | How to apply it today                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Adds items: hooks, settings, crons, scopes, datapoints, debug fields, feature metrics | **Contributor.** The feature has its own class. The wiring code registers it or adds its items only when the flag is on.                                                     | `Plugin::register()` registers `Google_Tag_Gateway` only when `googleTagGateway` is on. In a module, add the flagged datapoint in `get_datapoint_definitions()`, or register the flagged class in `register()`.               |
| Adds a step that does nothing when the flag is off                                    | **Null Object.** The wiring code passes the real collaborator, or one that does nothing. The off version must produce exactly the output the code produces without the flag. | WooCommerce `user_data` (`gtagUserData`): a collaborator that returns an empty array when the flag is off lets the existing `empty()` check in `WooCommerce` handle both states.                                              |
| Replaces a step                                                                       | **Strategy.** Two classes implement one interface, and the wiring code picks one.                                                                                            | Pass the chosen class to the constructor of the class that uses it.                                                                                                                                                           |
| Adds new behavior that falls back to the old behavior                                 | **Decorator.** The new class wraps the old one and calls it when the new behavior does not apply, so the fallback is not written twice.                                      | The Reader Revenue Manager publication source (`rrmExpressSetup`): use the `publication` datapoint when `organizationID` is set, and otherwise the existing `publications` source.                                            |
| Reacts to an event                                                                    | **Listener.** The feature adds its own hook callback. The existing callback does not change.                                                                                 | `Search_Console::register()` hooks `add_search_query_rows()` to `googlesitekit_benchmarking_contextual_data` only when `typicalTraffic` is on.                                                                                |
| Changes a value in a small way                                                        | **Optional collaborator or injected boolean.** The wiring code passes the collaborator, or `null`, or a boolean. Use this only where a class of its own would add nothing.   | `GTag::is_google_tag_gateway_active()` checks `googleTagGateway` itself. The fix is an optional last constructor argument, such as `?Google_Tag_Gateway_Settings`, that `Plugin::register()` passes only when the flag is on. |

When a feature needs several of these, put the feature in one class, and let the wiring code
include or leave out that class as a whole.

To pass a decision to an existing class, add an optional constructor argument at the end of its
signature, and pass it from the wiring code. See
[dependency-injection.md](dependency-injection.md#3-changing-existing-classes).

## Flag lifecycle

| Step                         | Change                                                                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a flag                   | Add the name to `feature-flags.json`. Add the feature's classes, and one check where the feature is wired.                                                                        |
| Launch                       | Turn the flag on through remote features. No code change.                                                                                                                         |
| Remove the flag after launch | Remove the name from `feature-flags.json`. The check becomes unconditional wiring. Delete any Null Object or replaced strategy, and inline a seam that only existed for the flag. |
| Drop the feature             | Remove the name from `feature-flags.json`, delete the feature's classes, and delete its line in the wiring code.                                                                  |

When the flag is checked in one place, each step changes that place and the feature's own classes,
and nothing else.

## Testing flagged code

-   The test bootstrap boots the plugin with every flag off (`tests/phpunit/bootstrap.php` adds
    `__return_false` to `googlesitekit_is_feature_enabled`). Anything `Plugin::register()` wires
    behind a flag is therefore not registered in tests.
-   Turn a flag on with `TestCase::enable_feature( $feature )` before you create and register the
    class under test. The test then builds and registers that class itself, for example
    `( new Google_Tag_Gateway( $context, $options ) )->register()`. Turning a flag on after the class
    has made its decision does not change its behavior.
-   `enable_feature()` returns a callback that turns the flag off again. `TestCase` isolates hooks
    between tests, so a test only needs the callback to turn the flag off within the same test.
-   Test the feature's classes directly, with the decision passed in, without depending on the flag.
-   Test the wiring once per flag: with the flag on, the wiring code includes the feature, and with
    the flag off, it leaves the feature out. Assert the hook with its callback, as
    [phpunit.md](phpunit.md#asserting-hooks) describes.
