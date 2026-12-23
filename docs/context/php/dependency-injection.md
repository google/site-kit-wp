# Dependency Injection Pattern

Site Kit uses constructor-based dependency injection throughout the PHP codebase to achieve loose coupling, testability, and maintainable code architecture.

For how the plugin is wired as a whole, and for the legacy patterns that new code must not copy, see [architecture.md](architecture.md).

## What is Dependency Injection?

Dependency Injection (DI) is a design pattern where a class receives its dependencies from external sources rather than creating them internally. In Site Kit, dependencies are injected through class constructors, making them explicit and allowing for easy testing with test doubles.

## Core Principles

### 1. Constructor Injection

All dependencies are passed through the constructor, making requirements explicit.

`Plugin::register()` (`includes/Plugin.php`) is where Site Kit builds its shared services. On the `init` action it creates `Options`, `User_Options`, `Transients`, `Assets`, `Authentication`, `Modules`, and other services once, and passes them to the constructors of the classes that need them. `Modules` then passes `Context`, `Options`, `User_Options`, `Authentication`, and `Assets` to every module it creates.

A class that needs one of these services receives it as a constructor argument. It never builds its own copy and never looks it up.

### 2. Required Arguments in New Classes

A new class takes every collaborator as a required constructor argument:

```php
final class Example_Feature {

    private $context;
    private $user_options;
    private $settings;

    public function __construct(
        Context $context,
        User_Options $user_options,
        Example_Settings $settings
    ) {
        $this->context      = $context;
        $this->user_options = $user_options;
        $this->settings     = $settings;
    }
}
```

`REST_Conversion_Tracking_Controller` is an existing class that follows this pattern: its constructor takes a required `Conversion_Tracking_Settings`.

Do not give a new class optional arguments with `?: new` fallbacks. A fallback hides a missing argument, and for a shared service it creates a second instance whose state differs from the one the rest of the plugin uses.

### 3. Changing Existing Classes

Many existing classes, such as `Module`, `Modules`, `Authentication`, and `Conversion_Tracking`, take optional arguments and fall back to a new instance:

```php
public function __construct( Context $context, ?Options $options = null ) {
    $this->options = $options ?: new Options( $context );
}
```

Code outside Site Kit may construct these classes, so their signatures must not change in a breaking way. When you change an existing class:

-   Keep its existing optional arguments and their `?: new` fallbacks.
-   Add a new argument at the end of the signature, as an optional argument.
-   Pass every argument from Site Kit code, including the optional ones. The fallbacks only exist for code outside Site Kit.
-   Never add a new `?: new` fallback for a shared service: `User_Options`, `Authentication`, `Modules`, or `Assets`. If the class needs one of them, Site Kit code passes the shared instance. When the new argument is optional for compatibility, the class handles `null` without building its own instance, for example by skipping the behavior that needs it.

`Email_Reporting` shows the shape: its required arguments (`Context`, `Modules`, `Email_Reporting_Data_Requests`, `Golinks`, `Authentication`) come first, and its optional `Options` and `User_Options` come last.

### 4. Type Hinting

All dependencies use type hints to ensure type safety and provide IDE autocomplete support. A nullable type (`?Options`) appears only on an optional argument of an existing class.

## Common Dependency Patterns

### Pattern 1: Context Dependency

Almost every class in Site Kit receives the `Context` object as its first dependency.

**Location**: `includes/Context.php`

```php
class SomeClass {
    private $context;

    public function __construct( Context $context ) {
        $this->context = $context;
    }

    public function some_method() {
        $plugin_url = $this->context->url( 'assets/js/file.js' );
        $is_amp     = $this->context->is_amp();
    }
}
```

**Why**: The Context object provides access to:

-   File paths and URLs
-   Site configuration
-   Multisite detection
-   AMP mode detection
-   Environment information
-   Request data

`Plugin` creates the `Context` once. Other Site Kit classes receive it through their constructors. They never call `new Context(` and never call `Plugin::instance()->context()`. See [context-pattern.md](context-pattern.md).

### Pattern 2: Storage Dependencies

Classes that need to read or write settings depend on `Options` and `User_Options`. `User_Options` is a shared service: it holds the current user ID, which `Plugin` updates when the user changes. Always receive it through the constructor.

**Location**: `includes/Core/Authentication/Authentication.php`

`Authentication` takes `Context`, then optional `Options`, `User_Options`, `Transients`, and `User_Input`. `Plugin::register()` passes all five.

### Pattern 3: Internally Constructed Dependencies

Not every collaborator is injected. A class may build a collaborator with `new` when the collaborator holds no state of its own that other code must see. `Options`, `Transients`, `Setting` subclasses, value objects, and small helpers belong here, because they read through to WordPress, which caches the data itself.

The base `Module` class builds its `Transients` from the context instead of receiving it. Subclasses read and write the cache through `$this->transients`, which exposes `get( $transient )` and `set( $transient, $value, $expiration )`:

```php
$cached = $this->transients->get( 'some_cache_key' );
if ( false === $cached ) {
    $cached = $this->fetch_fresh_data();
    $this->transients->set( 'some_cache_key', $cached, HOUR_IN_SECONDS );
}
```

Never build a shared service this way. `User_Options`, `Authentication`, `Modules`, and `Assets` always come from the constructor.

### Pattern 4: Service Dependencies

Complex services depend on other services to build hierarchies.

**Location**: `includes/Core/Modules/Modules.php`

`Modules` receives `Context`, `Options`, `User_Options`, `Authentication`, and `Assets`, and passes the same instances to each module it creates. Every module therefore shares the plugin's `Authentication` and `User_Options`.

### Pattern 5: Lazy Initialization

Some dependencies are created when first needed, from dependencies the class already received.

**Location**: `includes/Core/Modules/Module_With_Owner_Trait.php`

`get_owner_oauth_client()` builds an `OAuth_Client` for the module owner on first use, from the injected `Options` and `Authentication`, and stores it for later calls. It creates a `User_Options` for the owner's user ID. That instance is separate on purpose: it belongs to the owner, not to the current user, so it does not replace the shared `User_Options`.

## Dependency Graphs

### Simple Dependency Chain

```
User_Options
    └── Context

Options
    └── Context

Transients
    └── Context
```

### Complex Dependency Chain

```
Modules (constructor-injected)
    ├── Context
    ├── Options
    │   └── Context
    ├── User_Options
    │   └── Context
    ├── Authentication
    │   ├── Context
    │   ├── Options
    │   ├── User_Options
    │   ├── Transients
    │   └── User_Input
    └── Assets
        └── Context

Module (base class)
    ├── Context              (injected)
    ├── Options              (injected; Site Kit always passes it)
    │   └── Context
    ├── User_Options         (injected; Site Kit always passes it)
    │   └── Context
    ├── Authentication       (injected; Site Kit always passes it)
    │   └── (see above)
    ├── Assets               (injected; Site Kit always passes it)
    │   └── Context
    └── Transients           (built internally from Context, not injected)
        └── Context
```

## Testing with Dependency Injection

Constructor injection lets a test pass the collaborators it needs. Prefer real instances of storage classes (`Options`, `User_Options`), because the WordPress test suite rolls the database back after each test. Use a test double only for a boundary, such as an HTTP client. See [phpunit.md](phpunit.md).

```php
class Example_FeatureTest extends TestCase {

    public function test_feature_reads_user_setting() {
        $context      = new Context( GOOGLESITEKIT_PLUGIN_MAIN_FILE );
        $user_options = new User_Options( $context, $this->factory()->user->create() );
        $settings     = new Example_Settings( new Options( $context ) );

        $feature = new Example_Feature( $context, $user_options, $settings );

        // Assert on the feature's behavior.
    }
}
```

## Implementation Guidelines

### Creating New Classes

#### 1. When Context is required, always require it as the first parameter

```php
public function __construct( Context $context, /* other dependencies */ ) {
    $this->context = $context;
}
```

#### 2. Use type hints for all dependencies

```php
// Good
public function __construct( Context $context, Options $options ) { }

// Bad - no type hints
public function __construct( $context, $options ) { }
```

#### 3. Make every dependency required

```php
// Good
public function __construct( Context $context, User_Options $user_options ) {
    $this->user_options = $user_options;
}

// Bad - a fallback builds a second User_Options for the wrong user state
public function __construct( Context $context, ?User_Options $user_options = null ) {
    $this->user_options = $user_options ?: new User_Options( $context );
}
```

Optional arguments belong only on existing classes, for backward compatibility. See [Changing Existing Classes](#3-changing-existing-classes).

#### 4. Store dependencies as private properties

```php
class MyClass {
    private $context;
    private $options;

    public function __construct( Context $context, Options $options ) {
        $this->context = $context;
        $this->options = $options;
    }
}
```

#### 5. Document constructor parameters

```php
/**
 * Constructor.
 *
 * @since n.e.x.t
 *
 * @param Context          $context      Plugin context.
 * @param User_Options     $user_options User option API instance.
 * @param Example_Settings $settings     Example settings instance.
 */
public function __construct(
    Context $context,
    User_Options $user_options,
    Example_Settings $settings
) {
    // Implementation
}
```

## Best Practices

### DO

1. **Always inject dependencies through the constructor**

    ```php
    public function __construct( Context $context, Options $options ) {
        $this->context = $context;
        $this->options = $options;
    }
    ```

2. **Make dependencies required in new classes**

3. **Pass every argument from Site Kit code**, including the optional arguments of existing classes.

4. **Add new arguments to existing classes at the end**, as optional arguments.

5. **Document all constructor parameters**

    ```php
    /**
     * @param Context $context Plugin context.
     * @param Options $options Option API instance.
     */
    ```

6. **Keep the dependency list reasonable (5-7 max)**

    - If you need more, the class probably has more than one role. Split it. See [architecture.md](architecture.md#class-roles).

### DON'T

1. **Don't create shared services inside the class**

    ```php
    // Bad
    public function __construct( Context $context ) {
        $this->user_options = new User_Options( $context ); // A second instance with its own user ID
    }

    // Good
    public function __construct( Context $context, User_Options $user_options ) {
        $this->user_options = $user_options;
    }
    ```

2. **Don't add a new `?: new` fallback for a shared service** (`User_Options`, `Authentication`, `Modules`, `Assets`), not even on an existing class.

3. **Don't call `Plugin::instance()` from Site Kit code**

    ```php
    // Bad
    $path = Plugin::instance()->context()->path( 'dist/manifest.php' );

    // Good - Context comes from the constructor
    $path = $this->context->path( 'dist/manifest.php' );
    ```

    `Plugin::instance()` stays public for code outside Site Kit. A few existing classes still call it; do not add more.

4. **Don't use global state or static methods for dependencies**

    ```php
    // Bad
    public function some_method() {
        $options = Options::get_instance(); // Static coupling
    }

    // Good
    public function some_method() {
        $value = $this->options->get( 'some_key' ); // Use injected dependency
    }
    ```

5. **Don't use service locators**

    ```php
    // Bad
    $service = ServiceContainer::get( 'some_service' );

    // Good - inject the service
    public function __construct( SomeService $service ) { }
    ```

6. **Don't do work in the constructor.** Assign the arguments, and leave option reads, HTTP requests, and hooks to `register()`, hook callbacks, or first use.
