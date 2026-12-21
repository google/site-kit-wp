# Data Requirements

A data requirement is a small, reusable check for one condition in the data stores, such as "the
module is connected" or "the user has this scope". Features build a `checkRequirements` callback by
combining data requirements with the `asyncRequire*` combinators, instead of writing the logic
inline. This doc describes how to write a data requirement, where to put it, and how to combine
data requirements.

## Where `checkRequirements` Takes Data Requirements

These callers accept a `checkRequirements` callback that resolves to a boolean, so they accept a
combination of data requirements:

| Caller | Arguments passed to the callback |
|--------|----------------------------------|
| Notifications (`registerNotification()`) | `registry`, `viewContext` |
| Feature tours | `registry` |

Module registration (`registerModule()`) also takes a `checkRequirements` option, but it has a
different contract: it throws an error to fail. Do not pass data requirements to it.

A Feature Discovery Hub feature definition also takes a `checkRequirements` option, with a
different contract: it receives only `select`, runs synchronously, and returns
`boolean | undefined`. Do not pass data requirements to it.

## The Combinators

**Location**: `assets/js/util/async.ts`

| Combinator | Returns a check that… |
|------------|-----------------------|
| `asyncRequireAll( ...checks )` | Runs the checks in order. Stops and returns `false` at the first check that returns `false`. Otherwise returns `true`. |
| `asyncRequireAny( ...checks )` | Runs the checks in order. Stops and returns `true` at the first check that returns `true`. Otherwise returns `false`. |
| `asyncRequire( want, check )` | Returns `true` only when the result of `check` is strictly equal (`===`) to `want`. |

- Each combinator passes all of its arguments, including `viewContext`, to every check.
- Each combinator returns a check, so combinators nest.
- `asyncRequireAll` only fails on the value `false`. A check that returns `undefined`, `null` or
  any other value passes. `asyncRequireAny` only passes on the value `true`. A check that returns
  any other truthy value fails. This is why every data requirement must return a real boolean (see
  [Rules for a Data Requirement](#rules-for-a-data-requirement)).
- The notifications queue and feature tours treat the final result as truthy or falsy, so a
  top-level `undefined` fails there. The same `undefined` inside `asyncRequireAll` passes.
- Use `asyncRequire( false, check )` to negate a check. This is the only negation in the system.

## Writing a Data Requirement

A data requirement is a factory function. It takes the values to check against and returns a check
function. The check function receives the registry (and `viewContext`, for notifications) and
returns `boolean` or `Promise< boolean >`. The `DataRequirement` type in
`assets/js/googlesitekit/data-requirements/types.ts` describes the check.

```ts
import { DataRequirement } from '@/js/googlesitekit/data-requirements/types';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';

/**
 * Returns a function that checks if the current user has the given capability.
 *
 * @since n.e.x.t
 *
 * @param {string} capability Capability to check.
 * @return {function(Registry): Promise<boolean>} Whether the current user has the given capability or not.
 */
export function requireCapability( capability: string ): DataRequirement {
	return async ( { select, resolveSelect } ) => {
		await resolveSelect( CORE_USER ).getCapabilities();

		return true === select( CORE_USER ).hasCapability( capability );
	};
}
```

Callers always call the factory, also when it takes no arguments: `requireIsAuthenticated()`, not
`requireIsAuthenticated`.

### Rules for a Data Requirement

- **Assert a positive condition.** The name says what must be true, and the check returns `true`
  only when that condition is known to be true. Do not write a negated version of a data
  requirement (`requireModuleNotConnected`, `requireNoAdsAccount`, `requireXNotHidden`). Callers
  negate with `asyncRequire( false, requireX() )`.
- **Follow the selector's polarity.** Name the data requirement after the selector it reads, and do
  not invert it. `isModuleConnected()` gives `requireModuleConnected()`, `hasScope()` gives
  `requireScope()`, `isWebDataStreamUnavailable()` gives `requireWebDataStreamUnavailable()`. Do
  not wrap `isConsentModeEnabled()` as `requireConsentModeDisabled()`; write
  `requireConsentModeEnabled()` and negate it.
- **Return a real boolean.** For a selector that returns a boolean, compare with
  `true === select( … ).isX()`, so that `undefined` (data not known) returns `false`. For a value
  that is not a boolean, compare it to the expected value with `===`, or use an explicit test such
  as `.length > 0` or `.includes()`. Use `!!` only for an "is set" check on a value that is not a
  boolean, where any truthy value means the condition holds, such as an error object or a message
  string (`requireAuthError()`, `requireSetupError()`). Do not use `!!` on a selector that returns
  a boolean.
- **Write one flexible data requirement, not one per subject or value.** Take the subject and the
  expected value as arguments. See [Arguments](#arguments).
- **Check one condition.** A data requirement reads one selector, or the minimum set of selectors
  needed for one condition. If you want to check two conditions, write two data requirements and
  combine them where they are used.
- **Resolve before you read.** Await the resolver that the selector depends on, then call the
  selector. A check may skip resolution only when its selector has no resolver and reads no data
  that loads asynchronously, such as `requireQueryArg()` and `requireViewOnlyContext()`.
- **Have no side effects other than resolving data.** A check may call `resolveSelect()`, which can
  start a request to load the data it reads. That is the only allowed side effect. A check never
  dispatches actions, saves settings or changes state in any other way. The combinators stop early,
  so a side effect in a check runs or does not run depending on the order and the results of other
  checks.

### Arguments

A data requirement takes as arguments everything that varies between callers, so that one data
requirement covers every module, item or value that the selector supports. These are guidelines
for the shape of the arguments. Choose the form that reads most clearly at the call site, as long
as the data requirement still follows the
[Rules for a Data Requirement](#rules-for-a-data-requirement).

- **Take the subject as an argument.** When the selector takes a module slug, an item ID, a scope
  or another key, the data requirement takes it too. Write `requireModuleConnected( slug )`, not
  `requireAnalyticsConnected()`. Write `requireItemDismissed( item )`, not one data requirement
  per item.
- **Take the expected value as an argument** when the selector returns a value instead of a
  boolean. For example, `requirePaymentOption( option )` and
  `requirePublicationOnboardingState( state )`. Do not write one data requirement per value, such
  as `requirePublicationOnboardingComplete()`.
- **Name the data requirement after the property, not the value.** The name comes from the
  selector: `getPublicationOnboardingState()` gives `requirePublicationOnboardingState( state )`.
- **Start with one expected value.** The check compares the selector's result to that value with
  `===`. To accept a few values, combine one check per value with `asyncRequireAny()`:

  ```js
  asyncRequireAny(
  	requirePaymentOption( 'noPayment' ),
  	requirePaymentOption( '' )
  ),
  ```

  The resolver only fetches the data once. Each extra check waits for the cached resolution and
  calls the selector again.
- **Accept a set of values when that is a clean fit**, for example when callers usually pass a
  named constant that lists the values. `requireContentPolicyState( states )` takes an array such
  as `EXTREME_POLICY_VIOLATION_STATES` and checks the current state with `.includes()`. Give the
  argument a plural name. The other rules still apply: the check returns `true` only when the
  current value is known and in the set, and the set does not contain `undefined`.
- **Do not add an expected value to a boolean selector.** A data requirement for a selector that
  returns a boolean takes no expected value. Write `requireModuleConnected( slug )` and negate it
  with `asyncRequire( false, … )`. Do not write `requireModuleConnected( slug, false )`.
- **Prefer required arguments.** An optional last argument fits well when leaving it out means
  "is set". For example, `requireQueryArg( name )` requires the query argument to be present with
  a truthy value, and `requireQueryArg( name, value )` requires it to equal `value`.
- **Do not pass `undefined` as the expected value.** `requireX( undefined )` returns `true` when
  the data is not known, which breaks the positive-assertion rule. To require that the data is
  known, see [The Unknown State](#the-unknown-state).

### The Unknown State

A positive data requirement returns `false` when the data is not known. Its negation,
`asyncRequire( false, requireX() )`, therefore returns `true` when the data is not known. Because
data requirements await their resolvers first, "not known" after resolution usually means the
request failed or the input is not valid, for example a module slug that is not registered.

When a negated check must not pass in that case, put a check before it in `asyncRequireAll` that
fails in that case. For example, `requireCanActivateModule( slug )` fails for a module that is not
registered. Do not add a negated data requirement to handle it.

When a combination must require that a value is known, use a positive check. Pass each known value
to a value-matching data requirement inside `asyncRequireAny()`, or add a positive data requirement
for that condition. Do not negate a value-matching data requirement called with `undefined`.

### TypeScript

Write every new data requirement in TypeScript.

- When the file that the data requirement belongs in is still JavaScript, convert the file to
  TypeScript (`index.js` to `index.ts`) before you add the data requirement. Do not put the new
  data requirement in a separate file to avoid the conversion.
- Type each factory argument, for example `slug: string`.
- Declare the factory's return type as `DataRequirement`, from
  `assets/js/googlesitekit/data-requirements/types.ts`. This is the interface every data
  requirement check follows: it receives the `Registry` from `googlesitekit-data` and an optional
  `viewContext`, and returns `boolean` or `Promise< boolean >`. Do not define a local alias for
  it.
- `viewContext` is optional in `DataRequirement`, because only notifications pass it. A check that
  reads `viewContext` must handle `undefined`.
- Import `Registry` and `DataRequirement` like any other import, without the `type` keyword (see
  `component-conventions.md`).
- TypeScript does not replace JSDoc. Every data requirement keeps its full JSDoc block, with
  `{type}` annotations on `@param` and `@return` (see `jsdoc.md`).

### JSDoc

Follow `jsdoc.md`, and in addition:

- Start the description with "Returns a function that checks if …".
- Document the returned check in `@return`, for example
  `{function(Registry): Promise<boolean>} Whether <condition> or not.` Legacy JavaScript files use
  `WPDataRegistry` in place of `Registry`.
- Match the result type in `@return` to the check: `Promise<boolean>` for an `async` check,
  `boolean` for a synchronous check.
- When the check uses `viewContext`, include it in the `@return` type, for example
  `{function(Registry, string): Promise<boolean>}` for an `async` check.

## Where Data Requirements Live

Put a data requirement next to the data store it reads, not next to the feature that uses it.
There are only two locations:

| Location | For a data requirement that… |
|----------|------------------------------|
| `assets/js/googlesitekit/data-requirements/index` | Reads only core stores (`CORE_USER`, `CORE_SITE`, `CORE_MODULES`, `CORE_FEATURE_DISCOVERY`, `CORE_NOTIFICATIONS`, …), the URL or the view context. |
| `assets/js/modules/<module>/data-requirements/index` | Reads the store of that module (`MODULES_ANALYTICS_4`, `MODULES_ADSENSE`, …). |

- Export every data requirement. Do not define one privately in a notifications file, a
  `register-defaults.js` file or a `util/` file, and do not add a third location.
- Add tests to the `index.test` file next to the data requirement.

### Deciding the Location

When the table does not give a clear answer, apply these rules in order and stop at the first one
that matches:

1. **It takes a module slug or a datastore name as an argument and works for any module.** Put it
   in the core file. For example, `requireModuleConnected( slug )` and
   `requireModuleGatheringData( datastoreSlug )`.
2. **It reads a module store.** Put it in that module's file, also when it reads core stores too.
   Reading `CORE_USER` or `CORE_SITE` alongside the module store does not move it to core. For
   example, `requireAudienceSegmentationSetupCompletedByUser()` reads `CORE_USER` and
   `MODULES_ANALYTICS_4`, and lives in `analytics-4`.
3. **It reads the stores of more than one module.** Put it in the module whose store returns the
   value that decides the result. A store that the check reads only to build arguments for
   another selector does not count. If two stores each decide part of the result, the check
   covers two conditions: split it into two data requirements.
4. **It reads only core stores, but the condition is about one module or feature.** Put it in the
   core file. Take the module or feature slug as an argument instead of hardcoding it. For
   example, a check of the Feature Discovery pending setup takes the feature slug as an
   argument; it is not a private check in the Reader Revenue Manager notifications file.

The feature that uses a data requirement never decides its location. A notification in one module
may import a data requirement from another module or from core. For example, `register-defaults.js`
imports `requireAdSenseLinked()` from `analytics-4`, because that check reads the Analytics
settings.

## Combining Data Requirements

Combine data requirements inline, inside `checkRequirements`, with the combinators:

```js
checkRequirements: asyncRequireAll(
	requireModuleConnected( MODULE_SLUG_ANALYTICS_4 ),
	asyncRequire( false, requireModuleGatheringData( MODULES_ANALYTICS_4 ) ),
	asyncRequireAny(
		requireIsAuthenticated(),
		requireCanViewSharedModule( MODULE_SLUG_ANALYTICS_4 )
	)
),
```

- **Do not wrap a combination in a new `require*` function.** A function such as
  `requireModuleDataAvailable( slug )` that only returns `asyncRequireAll( … )` hides the checks
  from the reader, and its negation is hard to read. Write the combination inline at each place
  that uses it, also when it repeats.
- **Order the checks on purpose.** `asyncRequireAll` and `asyncRequireAny` run checks one after
  another and stop early. Put checks that need no data resolution first. Put a guard before a
  check that would fail or make a wrong request without it, and add a comment that explains the
  order. For example, check `requireModuleConnected()` before `requireModuleGatheringData()`,
  because a report request for an inactive module fails.
- **Comment the reason for a negation** when the name alone does not explain why the condition
  must be false.
- **Prefer a data requirement to an inline check function.** If `checkRequirements` needs a
  condition that no data requirement covers, add a data requirement in the location from
  [Where Data Requirements Live](#where-data-requirements-live), then use it.

## Examples

### Core Notifications

**Location**: `assets/js/googlesitekit/notifications/register-defaults.js`

The `authentication-error-gte` notification combines core data requirements inline, and uses
`asyncRequire( false, requireScope( … ) )` to require that a scope is missing.

### Module Data Requirements

**Location**: `assets/js/modules/reader-revenue-manager/data-requirements/index.js`

`requirePaymentOption( option )` and `requirePublicationOnboardingState( state )` take the expected
value as an argument.

### Module Notifications

**Location**: `assets/js/modules/analytics-4/notifications/index.js`

The `enhanced-measurement-notification` notification combines core data requirements with
`requireEnhancedMeasurementEnabled()` from `analytics-4` inline. It negates data requirements with
`asyncRequire( false, … )` and has a comment that explains why the legacy item must not be dismissed.
