# PHP Architecture

How Site Kit's PHP code is wired today, the direction it is moving in, and what new code does in
the meantime. Read this before you add a PHP class, a hook, or a feature flag check. The other docs
in `docs/context/php/` describe each system in detail.

## How the plugin is wired today

### The composition point

**Location**: `includes/Plugin.php`

`google-site-kit.php` loads `includes/loader.php`, which calls `Plugin::load()`. `Plugin::load()`
creates the single `Plugin` instance and calls `Plugin::register()`.

`Plugin::register()` is where Site Kit builds its services and connects them to WordPress:

-   It creates the `Context` once, in the `Plugin` constructor. No other class in `includes/`
    creates a `Context`.
-   It registers the few services whose hooks must exist as soon as the plugin file loads, such as
    activation and uninstall logic.
-   On the `init` action, once WordPress knows the current user, it creates the shared services
    (`Options`, `User_Options`, `Transients`, `Assets`, `Authentication`, `Modules`, and others),
    passes them to the classes that need them, and calls `register()` on each class.
-   It decides some feature flags there, and registers a feature's class only when its flag is on.
    See [feature-flags.md](feature-flags.md).

`Modules` creates every module class with the same five arguments: `Context`, `Options`,
`User_Options`, `Authentication`, and `Assets`. A module's `register()` method is where that
module creates and registers its own helper classes.

### Rules for new code

Existing classes do not all follow these rules yet. New classes and new code in existing classes do.

-   A class receives its collaborators as constructor arguments. See
    [dependency-injection.md](dependency-injection.md).
-   A constructor only stores its arguments. `register()` only adds hooks. Work happens in the hook
    callback or on first use.
-   A hook callback is a named method. Use a public method on a small class, or a private method
    through `Method_Proxy_Trait::get_method_proxy()`. See
    [trait-composition.md](trait-composition.md).
-   Core features live in `includes/Core/<Area>/`. Module code lives in `includes/Modules/` and
    `includes/Modules/<Module_Name>/`.

## Direction

The PHP code is moving toward one composition root that builds every shared service, small classes
with one role each, and modules as the main way to add features. The building blocks for this
(a service container, service providers, a redirector, a template renderer, and a migration runner)
do not exist on `develop` yet. Until each one lands, new code follows the "What new code does
today" column in [Patterns in transition](#patterns-in-transition).

### Principles

| Principle                                     | What it means for new code                                                                                                                                                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One composition root                          | Only `Plugin` and the code it calls to wire features (a module's `register()`, `Modules`) build shared services. Other classes receive them.                                                                                                                 |
| Share state, not objects                      | A service is shared only when other code must see its state. `User_Options`, `Authentication`, `Modules`, and `Assets` are shared. `Options`, `Transients`, `Setting` classes, and value objects are not, so code builds them with `new` where it uses them. |
| Dependencies are explicit                     | Collaborators are constructor arguments. Never a static call, a global, or `new` of a shared service. Add an interface only at a boundary to the outside world, or when there are two or more implementations.                                               |
| Constructors and `register()` do no real work | Constructors assign. `register()` adds hooks. Neither reads options, makes HTTP requests, or builds expensive objects.                                                                                                                                       |
| Hook callbacks are thin adapters              | A callback turns hook arguments into a call to a named method that holds the logic. A closure is allowed only as an adapter of three lines or fewer.                                                                                                         |
| One role per class                            | Each class has one of the [class roles](#class-roles). Add new behavior in a new class, not to a large existing class.                                                                                                                                       |
| Extend without editing the center             | A new feature plugs in through existing filters and interfaces. A feature flag is decided once, where the feature is wired.                                                                                                                                  |
| Small, role-shaped interfaces                 | A class receives the narrowest collaborator that serves it, and implements only the interfaces it uses.                                                                                                                                                      |
| Compose capabilities, don't inherit them      | Shared behavior lives in collaborators. A trait only wires an interface, as `Feature_Metrics_Trait` does for `Provides_Feature_Metrics`. A subclass never stubs a method to do nothing or throw.                                                             |
| Side effects behind small seams               | Redirects, exits, output, and time go through small classes that tests can observe or replace.                                                                                                                                                               |
| Keep it simple                                | No interface per class, and no shared base class until the third copy of a pattern.                                                                                                                                                                          |
| Fail fast on programming errors               | Misconfiguration fails loudly in development and tests, not silently in production.                                                                                                                                                                          |

### Class roles

Every new class has one role. The role says what the class may do and what it may depend on.
Dependencies point inward: handlers call services, and services never know about hooks or REST
requests.

| Role     | Responsibility                                                           | May depend on                           | Today's closest examples                                       |
| -------- | ------------------------------------------------------------------------ | --------------------------------------- | -------------------------------------------------------------- |
| Provider | Wires one area's services and decides its feature flags                  | Shared services                         | `Plugin::register()`, a module's `register()`                  |
| Handler  | Turns a WordPress hook, admin action, or REST request into service calls | Services, stores, boundaries            | REST controllers such as `REST_Conversion_Tracking_Controller` |
| Service  | Domain logic, with no hooks                                              | Stores, boundaries, other services      | `Email_Template_Renderer`                                      |
| Store    | Reads and writes persisted state                                         | `Options`, `User_Options`, `Transients` | `Setting` and `User_Setting` subclasses                        |
| Boundary | Talks to the outside world                                               | WordPress functions, the Google client  | `Exit_Handler`, `Google_Proxy`                                 |
| Value    | Data and validation, no other behavior                                   | Other values                            | `Data_Request`                                                 |

To apply the roles now:

-   When a change adds hooks and logic, put the hooks in a handler class whose callbacks call a
    service, rather than writing the logic inside the callbacks.
-   When a large class such as `Authentication`, `Assets`, `Modules`, or `Analytics_4` needs new
    behavior, add a new class with one role and call it from the large class. Do not add more
    methods to the large class.
-   A service that needs a WordPress function at a boundary (a redirect, an exit, the current time)
    receives a small class that wraps it, so a test can replace it.

## Patterns in transition

Existing code still uses the legacy patterns below. Do not copy them into new code, and do not add
new instances of them to existing code. Refactoring existing instances is separate work; a change
does not need to fix the instances it does not otherwise touch.

| Legacy pattern                                                                                                         | What new code does today                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$x ?: new X( ... )` constructor fallbacks for shared services (`User_Options`, `Authentication`, `Modules`, `Assets`) | New classes take required constructor arguments. Existing classes keep their fallbacks, and Site Kit code always passes every argument. See [dependency-injection.md](dependency-injection.md).                                                                                                      |
| Logic in a closure passed to `add_action()` or `add_filter()`                                                          | Hook a named method. Keep a closure only as an adapter of three lines or fewer.                                                                                                                                                                                                                      |
| `wp_safe_redirect( $url ); exit;` or a raw `exit` / `die`                                                              | Call `wp_safe_redirect()`, then `Exit_Handler::invoke()` on an `Exit_Handler` the class receives through its constructor. Tests replace the exit through the `googlesitekit_exit_handler` filter.                                                                                                    |
| A class that echoes markup from its logic                                                                              | Build the markup in a method that returns a string and escapes each value, and echo it only in the hook callback. For a template, follow `Email_Template_Renderer`, which renders template files from its own directory.                                                                             |
| `Feature_Flags::enabled()` deep inside a feature class                                                                 | Decide the flag once where the feature is wired, and pass the result in. See [feature-flags.md](feature-flags.md).                                                                                                                                                                                   |
| `Plugin::instance()` from Site Kit code                                                                                | Receive `Context` or the needed service through the constructor. `Plugin::instance()` stays public for code outside Site Kit.                                                                                                                                                                        |
| `new Context(` outside `Plugin`                                                                                        | Receive the `Context` through the constructor. In tests, `new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE )` is fine.                                                                                                                                                                                    |
| A migration class that hooks `admin_init` and checks `googlesitekit_db_version` itself (`Core\Util\Migration_*`)       | Follow the existing migration classes for now, and keep each migration's `DB_VERSION` check and version update together. A shared migration runner is planned.                                                                                                                                       |
| A switch on the datapoint name in a module's `create_data_request()` and `parse_data_response()`                       | Add a class that implements `Executable_Datapoint`, such as the classes in `includes/Modules/Analytics_4/Datapoints/`. See [module-architecture.md](module-architecture.md).                                                                                                                         |
| Relying on `Setting::register()` to supply a setting's default                                                         | `Setting::get()` returns the default only after `register()` has run `register_setting()`. When code can read a new setting where it may not be registered, override `get()` to return `get_default()` for a missing value, as `Date_Picker_Settings` does. `User_Setting::get()` already does this. |
