# JSDoc Documentation Standards

Site Kit maintains comprehensive JSDoc documentation for utility functions, hooks, and complex API functionality while relying on TypeScript types (or, for JS files not yet migrated to TypeScript: PropTypes) for React component type documentation.

## JSDoc Usage Patterns

### File-Level Documentation

Every JavaScript and TypeScript file (`.js`, `.jsx`, `.ts`, `.tsx`) must include the standardized header format (same as component header):

```javascript
/**
 * [Component/Module Name] [component/utility/etc.]
 *
 * Site Kit by Google, Copyright [current year] Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
```

### Function Documentation Standards

All utility functions, hooks, and complex API functions should follow this pattern:

```javascript
/**
 * [Function behaviour (eg. input/output), beginning with a verb]
 *
 * [Brief description of function purpose]
 *
 * \@since 1.173.0
 *
 * \@param {type} paramName Description of parameter.
 * \@param {type} [optionalParam] Description of optional parameter.
 * \@return {type} Description of return value.
 */
function myFunction( paramName, optionalParam = defaultValue ) {
	// implementation
}
```

### Required JSDoc Tags

#### \@since Tag

**Always required** - Documents when the feature was introduced. Use the `n.e.x.t` placeholder label for unreleased code; it is automatically replaced with the actual version number when a release is cut. (The custom `jsdoc-requires-since` ESLint rule accepts only a valid semver value or the `n.e.x.t` label.)

```javascript
/**
 * Returns a callback to activate a module.
 *
 * \@since n.e.x.t
 *
 * \@param {string} moduleSlug Module slug.
 * \@return {Function|null} Callback to activate module.
 */
```

A block can have more than one `\@since` tag. The first tag is the version that introduced the code. Each later tag is the version of a change, followed by a description of the change. The `jsdoc-requires-since` rule requires that description on every tag after the first, starting with a capital letter and ending with a period. The rule also requires the released versions in order. It doesn't check where an `n.e.x.t` tag sits, so put it last yourself.

Give a block **at most one `\@since n.e.x.t` tag**. All unreleased changes ship in the same version, so a second `n.e.x.t` tag adds nothing:

-   **Code that is new in the unreleased version** has only a bare `\@since n.e.x.t` tag. Do not add a change tag when a later pull request changes it before the release.
-   **Code that has a released version** keeps its released tags and gets one `\@since n.e.x.t` tag with a short, general description of the change. When another change lands before the release, broaden that description. Do not add another tag. The block's description and its `\@param` and `\@return` tags carry the details.

```javascript
/**
 * Decodes an encoded response.
 *
 * \@since 1.189.0
 * \@since 1.191.0 Returns `visits` in place of `visitors`.
 * \@since n.e.x.t Decodes the content markers and the daily expected ranges.
 *
 * \@param {*} encoded The encoded response.
 * \@return {Object|null} The decoded response, or null when it cannot be read.
 */
```

The release replaces every `n.e.x.t` with the same version number, so stacked `n.e.x.t` tags become several tags for one version. The `jsdoc-requires-since` rule reports several tags for one released version ("Each version should have only one @since tag."), but it skips `n.e.x.t` tags in this check, so it does not report stacked `n.e.x.t` tags before the release.

#### \@param Tag

**Required for all parameters** - Documents parameter types and descriptions:

```javascript
// Basic parameter
\@param {string} dateRange The date range slug.

// Optional parameter with default
\@param {boolean} [invertColor=false] Whether to reverse the +/- colors.

// Complex object parameter
\@param {Object} options Configuration options.
\@param {string} options.baseName The base name to use.
\@param {Function} options.controlCallback Callback function to issue the API request.
\@param {Function} [options.validateParams] Optional validation function.
```

#### \@return Tag

**Required for functions that return values** - Documents return type and description:

```javascript
\@return {Object} Partial store object with properties 'actions', 'controls', and 'reducer'.
\@return {Function|null} Callback function or null if module doesn't exist.
\@return {Array.<Object>} Array of widget objects.
```

### Complex Type Documentation

#### \@typedef for Complex Data Structures

In JavaScript files, use `\@typedef` to define complex object structures:

```javascript
/**
 * Parse Analytics 4 report into data suitable for rendering.
 *
 * \@typedef {Object} OverallPageMetricsData
 * \@property {string}         metric          Google Analytics metric identifier.
 * \@property {string}         title           Translated metric title.
 * \@property {Array.<Object>} sparkLineData   Data for rendering the sparkline.
 * \@property {string}         [datapointUnit] Optional datapoint unit, e.g. '%', 's'.
 * \@property {number}         total           Total count for the metric.
 * \@property {number}         change          Monthly change for the metric.
 *
 * \@param {Object} report    Raw Analytics report data.
 * \@param {string} startDate Start date for the report.
 * \@return {Array.<OverallPageMetricsData>} Processed metrics data.
 */
function calculateOverallPageMetricsData( report, startDate ) {
	// implementation
}
```

In TypeScript files, define an `interface` (or `type`) for the shape instead of a `\@typedef`, and annotate the function with it — see `docs/context/js/component-conventions.md`. The JSDoc block stays (description, `\@since`, `\@param`, `\@return`), and `\@param`/`\@return` still carry their `{type}` annotations as in JS — only `\@typedef`/`\@property` are dropped in favour of the TypeScript type.

#### Hook Documentation

Custom hooks require comprehensive JSDoc documentation:

```javascript
/**
 * Returns a callback to activate a module. If the call to activate the module
 * fails, an error will be returned to the returned callback.
 *
 * \@since 1.173.0
 *
 * \@param {string} moduleSlug Module slug.
 * \@return {Function|null} Callback to activate module, null if the module doesn't exist.
 */
export default function useActivateModuleCallback( moduleSlug ) {
	// hook implementation
}
```

### Utility Function Documentation

Utility functions require detailed documentation with examples for complex cases:

```javascript
/**
 * Creates a store object implementing the necessary infrastructure for making
 * asynchronous API requests and storing their data.
 *
 * \@since 1.173.0
 *
 * \@param {Object}   args                   Arguments for creating the fetch store.
 * \@param {string}   args.baseName          The base name to use for all actions.
 * \@param {Function} args.controlCallback   Callback function to issue the API request.
 * \@param {Function} [args.reducerCallback] Optional reducer to modify state.
 * \@param {Function} [args.argsToParams]    Function that reduces argument list to params.
 * \@param {Function} [args.validateParams]  Function that validates params before request.
 * \@return {Object} Partial store object with properties 'actions', 'controls', 'reducer', 'resolvers', and 'selectors'.
 */
export function createFetchStore( {
	baseName,
	controlCallback,
	reducerCallback,
	argsToParams,
	validateParams,
} ) {
	// implementation
}
```

## JSDoc Documentation Requirements

### Always Document

1. **Utility functions** - Complete JSDoc with all tags
2. **Custom hooks** - Full documentation with usage patterns
3. **API functions** - Detailed parameter and return documentation
4. **Complex algorithms** - Step-by-step documentation
5. **Public interfaces** - Complete interface documentation

### Conditionally Document

1. **Event handlers** - Document complex callback functions
2. **Internal helpers** - Document if logic is non-obvious

### Never Document (Use Types Instead)

1. **Component props** - Type-check via component props, not JSDoc. In TypeScript files use a props `interface` (see `docs/context/js/component-conventions.md`); in JS files not yet migrated to TypeScript use PropTypes.
2. **Simple getters/setters** - Self-explanatory functions
3. **Trivial functions** - One-line utility functions

## Best Practices

### Parameter Documentation

1. **Use descriptive parameter names** in the function signature
2. **Document optional parameters** with bracket notation: `[optionalParam]`
3. **Include default values** in documentation: `[enabled=true]`
4. **Document object properties** when passing configuration objects

### Type Documentation

1. **Use specific types** instead of generic `Object` when possible
2. **Document array contents**: `Array.<string>` instead of `Array`
3. **Use union types**: `{Function|null}` for multiple possible types
4. **Create typedefs** for complex recurring data structures in JS files (in TS files, use an `interface`/`type` instead)

### Version Tracking

1. **Always include \@since** for new functions and significant changes using the `n.e.x.t` placeholder label, with at most one `n.e.x.t` tag per block (see the \@since Tag section)
2. **Document breaking changes** in function descriptions

### Consistency Rules

1. **Follow established patterns** for similar function types
2. **Use consistent terminology** across related functions
3. **Maintain uniform formatting** for JSDoc blocks
4. **Keep descriptions concise** but complete
