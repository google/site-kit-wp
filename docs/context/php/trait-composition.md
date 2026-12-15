# Trait Composition

Site Kit uses PHP traits extensively to share functionality across classes without deep inheritance hierarchies, following a composition-over-inheritance approach.

## What are Traits?

Traits are a mechanism for code reuse in PHP that enables a class to use methods from multiple traits, avoiding the limitations of single inheritance.

### Benefits

-   **Horizontal code reuse**: Share functionality across unrelated classes
-   **Avoid deep inheritance**: Flatten class hierarchies
-   **Mix-and-match capabilities**: Combine multiple traits as needed
-   **Cleaner architecture**: Separate concerns into focused traits

## Common Traits in Site Kit

### Method_Proxy_Trait

**Location**: `includes/Core/Util/Method_Proxy_Trait.php`

Provides method proxies for clean WordPress hook registration.

```php
trait Method_Proxy_Trait {
    /**
     * Get a proxy closure for a class method.
     *
     * \@param string $method Method name.
     * \@return callable Proxy closure.
     */
    private function get_method_proxy( $method ) {
        return function ( ...$args ) use ( $method ) {
            return $this->{ $method }( ...$args );
        };
    }

    /**
     * Get a proxy closure that only executes once.
     *
     * \@param string $method Method name.
     * \@return callable Proxy closure.
     */
    private function get_method_proxy_once( $method ) {
        return function ( ...$args ) use ( $method ) {
            static $called;
            static $return_value;

            if ( ! $called ) {
                $called       = true;
                $return_value = $this->{ $method }( ...$args );
            }

            return $return_value;
        };
    }
}
```

**Usage**:

```php
class MyClass {
    use Method_Proxy_Trait;

    public function register() {
        add_action( 'init', $this->get_method_proxy( 'initialize' ) );
        add_filter( 'the_content', $this->get_method_proxy( 'filter_content' ) );
    }

    private function initialize() {
        // Initialization code
    }

    private function filter_content( $content ) {
        return $content . ' [Modified]';
    }
}
```

### User_Aware_Trait

**Location**: `includes/Core/Storage/User_Aware_Trait.php`

Provides user ID management and context switching.

```php
trait User_Aware_Trait {
    private $user_id;

    /**
     * Gets the associated user ID.
     *
     * \@return int User ID.
     */
    public function get_user_id() {
        return (int) $this->user_id;
    }

    /**
     * Switches the current user to the one with the given ID.
     *
     * \@param int $user_id User ID.
     * \@return callable A closure to switch back to the original user.
     */
    public function switch_user( $user_id ) {
        $prev_user_id = $this->user_id;

        $this->user_id = (int) $user_id;

        return function () use ( $prev_user_id ) {
            $this->user_id = $prev_user_id;
        };
    }
}
```

**Usage**:

```php
final class User_Options implements User_Options_Interface {
    use User_Aware_Trait;

    private $context;

    public function __construct( Context $context, $user_id = 0 ) {
        $this->context = $context;
        $this->user_id = empty( $user_id ) ? get_current_user_id() : (int) $user_id;
    }

    public function get( $option ) {
        $user_id = $this->get_user_id();  // From trait

        return get_user_option( $option, $user_id );
    }
}
```

## Module-Specific Traits

### Module_With_Settings_Trait

**Location**: `includes/Core/Modules/Module_With_Settings_Trait.php`

Provides lazy-loaded settings management for modules.

```php
trait Module_With_Settings_Trait {
    protected $settings;

    /**
     * Set up module settings.
     *
     * \@return Module_Settings Settings instance.
     */
    abstract protected function setup_settings();

    /**
     * Get module settings instance.
     *
     * \@return Module_Settings Settings instance.
     */
    public function get_settings() {
        if ( ! $this->settings instanceof Module_Settings ) {
            $this->settings = $this->setup_settings();
        }
        return $this->settings;
    }
}
```

**Usage**:

```php
final class Analytics_4 extends Module implements Module_With_Settings {
    use Module_With_Settings_Trait;

    protected function setup_settings() {
        return new Settings( $this->options );
    }

    public function some_method() {
        // Settings are lazily instantiated
        $account_id = $this->get_settings()->get()['accountID'];
    }
}
```

### Module_With_Scopes_Trait

**Location**: `includes/Core/Modules/Module_With_Scopes_Trait.php`

Registers the hook that adds the module's required OAuth scopes to the global
`googlesitekit_auth_scopes` list. The trait does not implement `get_scopes()` itself;
that method is declared by the `Module_With_Scopes` interface and implemented directly
by each module.

```php
trait Module_With_Scopes_Trait {

    /**
     * Registers the hook to add required scopes.
     */
    private function register_scopes_hook() {
        add_filter(
            'googlesitekit_auth_scopes',
            function ( array $scopes ) {
                return array_merge( $scopes, $this->get_scopes() );
            }
        );
    }
}
```

**Usage**:

```php
final class Analytics_4 extends Module implements Module_With_Scopes {
    use Module_With_Scopes_Trait;

    public function register() {
        $this->register_scopes_hook();
    }

    // Required by the Module_With_Scopes interface.
    public function get_scopes() {
        return array( self::READONLY_SCOPE );
    }
}
```

### Module_With_Owner_Trait

**Location**: `includes/Core/Modules/Module_With_Owner_Trait.php`

Manages module ownership and provides owner-specific OAuth client.

```php
trait Module_With_Owner_Trait {
    protected $owner_oauth_client;

    /**
     * Gets an owner ID for the module.
     *
     * \@return int Owner ID.
     */
    public function get_owner_id() {
        if ( ! $this instanceof Module_With_Settings ) {
            return 0;
        }

        $settings = $this->get_settings()->get();
        if ( empty( $settings['ownerID'] ) ) {
            return 0;
        }

        return $settings['ownerID'];
    }

    /**
     * Gets the OAuth_Client instance for the module owner.
     *
     * \@return OAuth_Client OAuth_Client instance.
     */
    public function get_owner_oauth_client() {
        if ( $this->owner_oauth_client instanceof OAuth_Client ) {
            return $this->owner_oauth_client;
        }

        $user_options = new User_Options( $this->context, $this->get_owner_id() );

        $this->owner_oauth_client = new OAuth_Client(
            $this->context,
            $this->options,
            $user_options,
            $this->authentication->credentials(),
            $this->authentication->get_google_proxy(),
            new Profile( $user_options ),
            new Token( $user_options )
        );

        return $this->owner_oauth_client;
    }
}
```

**Usage**:

```php
final class Analytics_4 extends Module implements Module_With_Owner {
    use Module_With_Owner_Trait;

    public function fetch_data_as_owner() {
        // Get OAuth client for module owner, not current user
        $client = $this->get_owner_oauth_client();

        // Make API call with owner's credentials
        $response = $client->get_client()->execute( $request );
    }
}
```

### Module_With_Assets_Trait

**Location**: `includes/Core/Modules/Module_With_Assets_Trait.php`

Provides asset management for modules.

```php
trait Module_With_Assets_Trait {
    protected $registerable_assets;

    /**
     * Sets up the module's assets to register.
     *
     * \@return Asset[] List of Asset objects.
     */
    abstract protected function setup_assets();

    /**
     * Gets the assets to register for the module.
     *
     * \@return Asset[] List of Asset objects.
     */
    public function get_assets() {
        if ( null === $this->registerable_assets ) {
            $this->registerable_assets = $this->setup_assets();
        }
        return $this->registerable_assets;
    }

    // Also provides enqueue_assets( $asset_context ), which enqueues every
    // registered asset whose context matches the given page context.
}
```

**Usage**:

```php
final class Analytics_4 extends Module implements Module_With_Assets {
    use Module_With_Assets_Trait;

    protected function setup_assets() {
        $base_url = $this->context->url( 'dist/assets/' );

        return array(
            new Script(
                'googlesitekit-modules-analytics-4',
                array(
                    'src'          => $base_url . 'js/googlesitekit-modules-analytics-4.js',
                    'dependencies' => array( 'googlesitekit-vendor' ),
                )
            ),
        );
    }
}
```

### Module_With_Tag_Trait

**Location**: `includes/Core/Modules/Module_With_Tag_Trait.php`

Provides helpers for detecting whether a module's tracking tag has been placed in
page content and for identifying the URL where the tag should appear.

A module that uses it implements `get_tag_attribute_ids()`, with the tag IDs its elements print in their `data-googlesitekit-tag` attribute (`Module_Tag::TAG_ID_ATTRIBUTE`). A module whose tag loads through Site Kit's Google tag also overrides `get_google_tag_ids()`, as Analytics, Ads and Tag Manager do.

```php
trait Module_With_Tag_Trait {

    /**
     * Checks if the module tag is found in the provided content.
     *
     * \@param string $content Content to search for the tags.
     * \@return int A Module_Tag_Matchers::TAG_* constant:
     *              TAG_PLACED_BY_SITE_KIT, TAG_EXISTS, or NO_TAG_FOUND.
     */
    public function has_placed_tag_in_content( $content ) {
        // Looks for one of the module's tag IDs in a data-googlesitekit-tag
        // attribute, and for one of its Google tag IDs in Site Kit's Google
        // tag. Then looks for the regex patterns returned by
        // $this->get_tag_matchers()->regex_matchers().
    }

    /**
     * Gets the tag IDs that the module's elements can have in their tag ID attribute.
     *
     * \@return string[] Tag IDs.
     */
    abstract protected function get_tag_attribute_ids();

    /**
     * Gets the tag IDs that the module adds to Site Kit's Google tag.
     *
     * \@return string[] Tag IDs. An empty array by default.
     */
    protected function get_google_tag_ids() {
        return array();
    }

    /**
     * Gets the URL of the page where a tag for the module would be placed.
     * Defaults to home_url(); modules like Sign in with Google override this.
     *
     * \@return string The page URL where tags are detected.
     */
    public function get_content_url() {
        return home_url();
    }
}
```

**Usage**:

```php
// Check whether the module's tag is present in a page's HTML content.
$result = $module->has_placed_tag_in_content( $page_html );
if ( Module_Tag_Matchers::NO_TAG_FOUND !== $result ) {
    // Tag was detected.
}

// Get the URL to fetch when verifying tag placement.
$check_url = $module->get_content_url();
```

### Module_With_Data_Available_State_Trait

**Location**: `includes/Core/Modules/Module_With_Data_Available_State_Trait.php`

Tracks when module data becomes available.

```php
trait Module_With_Data_Available_State_Trait {
    protected $data_available_state;

    /**
     * Set up data available state.
     *
     * \@return Data_Available_State State instance.
     */
    abstract protected function setup_data_available_state();

    /**
     * Get data available state instance.
     *
     * \@return Data_Available_State State instance.
     */
    public function get_data_available_state() {
        if ( ! $this->data_available_state instanceof Data_Available_State ) {
            $this->data_available_state = $this->setup_data_available_state();
        }
        return $this->data_available_state;
    }
}
```

## Settings-Specific Traits

### Setting_With_Owned_Keys_Trait

**Location**: `includes/Core/Storage/Setting_With_Owned_Keys_Trait.php`

Tracks which settings are "owned" by the module owner.

```php
trait Setting_With_Owned_Keys_Trait {
    /**
     * Get owned setting keys.
     *
     * \@return array List of owned keys.
     */
    protected function get_owned_keys() {
        return array();
    }

    /**
     * Check if owned settings have changed.
     *
     * \@return bool True if owned settings changed.
     */
    public function have_owned_settings_changed() {
        $settings   = $this->get();
        $saved      = $this->get_saved();
        $owned_keys = $this->get_owned_keys();

        foreach ( $owned_keys as $key ) {
            if ( isset( $settings[ $key ], $saved[ $key ] ) ) {
                if ( $settings[ $key ] !== $saved[ $key ] ) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Get owned settings slugs.
     *
     * \@return array Owned setting keys.
     */
    public function get_owned_settings_slugs() {
        return $this->get_owned_keys();
    }
}
```

**Usage**:

```php
final class Settings extends Module_Settings {
    use Setting_With_Owned_Keys_Trait;

    protected function get_owned_keys() {
        return array(
            'accountID',
            'propertyID',
            'webDataStreamID',
        );
    }
}

// Check if owned settings changed (requires re-authentication)
if ( $settings->have_owned_settings_changed() ) {
    // Transfer ownership to current user
    $settings->merge( array( 'ownerID' => get_current_user_id() ) );
}
```

## Trait Composition Pattern

Multiple traits can be combined in a single class.

### Example: Full Module Implementation

```php
final class Analytics_4 extends Module implements
    Module_With_Assets,
    Module_With_Settings,
    Module_With_Scopes,
    Module_With_Owner,
    Module_With_Tag,
    Module_With_Data_Available_State {

    // Compose functionality from multiple traits
    use Module_With_Assets_Trait;
    use Module_With_Settings_Trait;
    use Module_With_Scopes_Trait;
    use Module_With_Owner_Trait;
    use Module_With_Tag_Trait;
    use Module_With_Data_Available_State_Trait;

    // Implement abstract methods from traits
    protected function setup_assets() { /* ... */ }
    protected function setup_settings() { /* ... */ }
    protected function setup_scopes() { /* ... */ }
    protected function get_tag_attribute_ids() { /* ... */ }
    protected function setup_data_available_state() { /* ... */ }

    // Module-specific methods
    public function register() {
        // Use functionality from all traits
        $this->get_settings()->register();
        $this->get_tag()->register();

        $assets = $this->get_assets();
        $scopes = $this->get_scopes();
    }
}
```

## Lazy Initialization Pattern

Most Site Kit traits use lazy initialization to defer object creation until first use.

### Pattern Example

```php
trait Lazy_Object_Trait {
    protected $object;

    abstract protected function setup_object();

    public function get_object() {
        // Only create object when first accessed
        if ( ! $this->object instanceof Expected_Class ) {
            $this->object = $this->setup_object();
        }
        return $this->object;
    }
}
```

### Benefits

1. **Performance**: Objects created only when needed
2. **Memory**: Reduced memory usage for unused features
3. **Dependencies**: Allows conditional object creation

### Example in Module Traits

```php
// Settings are only created when get_settings() is first called
public function get_settings() {
    if ( ! $this->settings instanceof Module_Settings ) {
        $this->settings = $this->setup_settings();
    }
    return $this->settings;
}

// OAuth client created only when needed
public function get_owner_oauth_client() {
    if ( $this->owner_oauth_client instanceof OAuth_Client ) {
        return $this->owner_oauth_client;
    }

    // Expensive object creation happens only once
    $user_options = new User_Options( $this->context, $this->get_owner_id() );
    $this->owner_oauth_client = new OAuth_Client( /* ... */ );

    return $this->owner_oauth_client;
}
```

## Abstract Methods in Traits

Traits can define abstract methods that must be implemented by the using class.

```php
trait My_Trait {
    // Abstract method - must be implemented by class
    abstract protected function setup_config();

    // Concrete method - uses abstract method
    public function get_config() {
        if ( ! $this->config ) {
            $this->config = $this->setup_config();
        }
        return $this->config;
    }
}

class My_Class {
    use My_Trait;

    // Required implementation
    protected function setup_config() {
        return array( 'option' => 'value' );
    }
}
```

## Best Practices

### DO

1. **Use traits for horizontal code reuse**

    ```php
    trait Logging_Trait {
        protected function log( $message ) {
            error_log( $message );
        }
    }
    ```

2. **Use lazy initialization in traits**

    ```php
    public function get_service() {
        if ( ! $this->service ) {
            $this->service = $this->setup_service();
        }
        return $this->service;
    }
    ```

3. **Define abstract methods for required implementations**

    ```php
    trait Config_Trait {
        abstract protected function setup_config();
    }
    ```

4. **Name traits descriptively**

    - Use `_Trait` suffix
    - Describe what the trait provides

5. **Document trait usage**
    ```php
    /**
     * Provides OAuth scope management.
     */
    trait Module_With_Scopes_Trait {
    ```

### DON'T

1. **Don't use traits for unrelated functionality**

    ```php
    // Bad - mixed concerns
    trait Everything_Trait {
        protected function get_settings() { }
        protected function send_email() { }
        protected function log() { }
    }

    // Good - focused traits
    trait Settings_Trait { }
    trait Email_Trait { }
    trait Logging_Trait { }
    ```

2. **Don't create property conflicts**

    ```php
    // Bad - both traits use $data property
    trait Trait_A {
        protected $data;
    }

    trait Trait_B {
        protected $data;  // Conflict!
    }

    // Good - use distinct property names
    trait Trait_A {
        protected $config_data;
    }

    trait Trait_B {
        protected $user_data;
    }
    ```

3. **Don't skip lazy initialization checks**

    ```php
    // Bad - creates object every time
    public function get_service() {
        return $this->setup_service();
    }

    // Good - lazy initialization
    public function get_service() {
        if ( ! $this->service ) {
            $this->service = $this->setup_service();
        }
        return $this->service;
    }
    ```

4. **Don't use traits to bypass single inheritance**
    - Traits are for code reuse, not inheritance hierarchies
    - If you need inheritance, use class extension

## Trait Composition Diagram

```
Analytics_4 Module
│
├── Module (base class)
│   ├── Context
│   ├── Options
│   ├── User_Options
│   ├── Authentication
│   └── Assets
│
└── Traits (horizontal composition)
    ├── Module_With_Settings_Trait
    │   └── provides: get_settings()
    │
    ├── Module_With_Scopes_Trait
    │   └── provides: get_scopes()
    │
    ├── Module_With_Owner_Trait
    │   ├── provides: get_owner_id()
    │   └── provides: get_owner_oauth_client()
    │
    ├── Module_With_Assets_Trait
    │   └── provides: get_assets()
    │
    ├── Module_With_Tag_Trait
    │   └── provides: get_tag()
    │
    └── Module_With_Data_Available_State_Trait
        └── provides: get_data_available_state()
```
