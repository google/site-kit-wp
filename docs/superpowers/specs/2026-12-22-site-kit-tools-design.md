# Site Kit Tools: command palette and WebMCP (hackathon proof of concept)

## Intent

Let users run real Site Kit dashboard actions, using live application state, from the WordPress
command palette (Cmd/Ctrl+K). The same actions should also be exposable to AI agents as WebMCP
tools. A previous attempt (commit `ac7bb7f66f`) only registered static navigation links. This one
targets stateful, client-side actions.

This is a hackathon proof of concept: messy is acceptable, and substantial refactors that move
logic out of UI components into shared helpers are in scope.

## Goals

- A central registry of **Tools**, registered like notifications: core defaults plus module
  `registerTools( Tools )` entry points.
- A tool is one action. It has an input schema and an `execute` function, and it is exposed:
  - to the command palette as one or more **commands** (fixed presets, or commands generated from
    the palette's search text), each calling the tool with a fixed input;
  - to WebMCP as a single tool with the same name, description and input schema.
- The nine requested commands work: key metrics, visitor groups, email subscribe
  (weekly/monthly/quarterly), email unsubscribe, sharing settings, PDF report, date range
  (7/14/28/90 days), URL search, and re-running the speed test.

## Non-goals

- Any tool that navigates. A tool, and every command it exposes, is only available on screens where
  its action can be taken in place. Nothing deep-links to another screen or redirects (no OAuth).
- WordPress versions before 6.9. The adapters feature-detect and do nothing.
- Command icons. Site Kit bundles React 17, and its elements can't render inside core's palette
  (React 18 via `wp.element`).
- A full test suite, Storybook stories or VRT.

## Anti-goals

- Re-implementing a UI action inside a tool when the logic could be shared. Move the logic into a
  helper that both the UI and the tool call.
- A tool that behaves differently depending on its caller. Behavior is driven only by input;
  `source` is used for tracking only.

## Constraints

- **Two Reacts, two data registries.** Site Kit bundles React 17 and its own `@wordpress/data`
  registry (`global.googlesitekit.data`, see `assets/js/googlesitekit-data.ts`). The palette is
  core's `wp.commands`, rendered with `wp.element` and the `core/commands` store in `wp.data`.
  - Registering commands and loaders is a plain `wp.data.dispatch( 'core/commands' )` call, so it
    works from anywhere.
  - A loader's `hook` runs inside core's React tree. It must use `wp.element` hooks
    (`useState`/`useEffect`), never Site Kit's `useSelect` or bundled React.
- **WP 6.9+ loads the palette on every admin screen** (Trac #63845). Site Kit's minimum is 5.2, so
  feature-detect `global.wp?.commands` and `global.wp?.data?.dispatch( 'core/commands' )`.
- **WebMCP** (Chrome docs, current as of 2026-12):
  - Use `document.modelContext`; `navigator.modelContext` was removed in Chrome 152. Use
    `document.modelContext ?? navigator.modelContext`.
  - `registerTool( descriptor, { signal } )` returns a promise. To unregister, abort the signal;
    `unregisterTool`, `provideContext` and `clearContext` were removed.
  - The descriptor is `{ name, description, inputSchema, outputSchema?, annotations?, execute }`.
    The annotations are `readOnlyHint`, `untrustedContentHint`, `consequentialHint` and
    `debugging`.
  - `execute( input, { signal } )` returns a plain JSON-serializable value.
  - The browser does **not** validate input against `inputSchema` or apply defaults.
- The palette (cmdk) filters items by `searchLabel ?? label`. Search-generated commands must put
  the search text in `searchLabel`, or results that matched on URL rather than title are dropped.

## Approaches considered

- **A: central registry (chosen).** Commands are declared centrally with metadata and
  requirements, like the Notifications API. This matches the existing Notifications and Feature
  Discovery patterns, can offer commands for things that aren't mounted, and is testable as units.
  It costs refactors to move logic out of components.
- **B: register in place.** Components register commands while mounted (like `useCommand`).
  Availability comes for free from mounting, but commands end up scattered and come and go with
  rendering. They can't exist for unmounted UI and don't map onto WebMCP tools.
- The **Tools** layer was added on top of A so one action can produce several palette commands and
  one WebMCP tool.

## API

`assets/js/googlesitekit/tools/types.ts`:

```ts
type ToolSource = 'command-palette' | 'webmcp';

interface ToolContext {
	registry: Registry;
	viewContext: string;
	source: ToolSource;
	signal?: AbortSignal;
}

interface CommandPreset< Input > {
	id: string; // core command name: `googlesitekit/<tool>/<id>`
	label: string;
	keywords?: string[];
	input: Input;
}

type CommandsContext = Omit< ToolContext, 'source' >;

interface ToolSettings< Input extends object = {}, Output = unknown > {
	description: string;
	inputSchema?: JSONSchema | ( ( select: Select ) => JSONSchema );
	outputSchema?: JSONSchema;
	annotations?: { readOnlyHint?: boolean; consequentialHint?: boolean };
	execute: ( input: Input, context: ToolContext ) => Output | Promise< Output >;

	viewContexts?: string[];
	featureFlag?: string;
	checkRequirements?: ( registry: Registry, viewContext: string ) => Promise< boolean >;

	commands?:
		| CommandPreset< Input >[]
		| ( ( context: CommandsContext ) => Promise< CommandPreset< Input >[] > );
	searchCommands?: (
		context: CommandsContext & { search: string; signal: AbortSignal }
	) => Promise< CommandPreset< Input >[] >;
	webmcp?: boolean; // default true
}

interface ToolsAPI {
	registerTool( name: string, settings: ToolSettings ): void;
	getTool( name: string ): ToolSettings | undefined;
	getAvailableTools( viewContext: string ): Promise< string[] >;
	executeTool(
		name: string,
		input: unknown,
		context: { viewContext: string; source: ToolSource; signal?: AbortSignal }
	): Promise< unknown >;
}
```

- `createTools( registry ): ToolsAPI` returns a plain object holding a map, like
  `createIntents()`, not a datastore.
- Tool names are snake_case and unique. Registering a name twice warns and ignores the second
  registration (as Intents does).
- `checkRequirements` uses the same contract as notifications, so reuse `asyncRequireAll` and the
  `require*` helpers in `assets/js/googlesitekit/data-requirements`.
- `inputSchema` may be a function of `select`, for enums that depend on state (metric slugs,
  audiences). Resolve it at WebMCP registration and before validation.

### `executeTool` steps

1. Look up the tool, or throw `Unknown tool`.
2. Check availability:
   - `viewContexts` includes the current view context (when set);
   - `featureFlag` is enabled (`isFeatureEnabled`);
   - `checkRequirements` resolves `true`.

   Otherwise throw `Tool not available`.
3. Resolve `inputSchema` and validate `input` with `tools/util/validate-input.ts`. This is a small
   JSON Schema subset: `type` (object, string, integer, number, boolean, array), `enum`,
   `required`, `items`, `minItems`, `maxItems`. Throw on the first failure, with a readable
   message.
4. Call `execute( input, { registry, viewContext, source, signal } )`.
5. `trackEvent( `${ viewContext }_tools`, `execute_${ name }`, source )`.
6. Return the result. It must be JSON-serializable.

Errors are thrown as `Error` with a user-readable message.

## Tools

| Tool | Registered by | Input | Palette commands | Notes |
|---|---|---|---|---|
| `set_date_range` | core | `{ days: 7 \| 14 \| 28 \| 90 }` | One per range from `getAvailableDateRanges()`, current range hidden | Dashboard view contexts, including view-only |
| `save_email_reporting_settings` | core | `{ subscribed: boolean, frequency?: 'weekly' \| 'monthly' \| 'quarterly' }` | "Subscribe to {frequency} email reports" for each frequency other than the current subscribed one; "Unsubscribe from email reports" only when subscribed | Opens `USER_SETTINGS_SELECTION_PANEL_OPENED_KEY`, sets the frequency, then saves. The notice shows in the panel. Same visibility as the FeaturesMenu item. |
| `select_key_metrics` | core | `{ widgetSlugs?: string[] }` (2–8, enum of selectable slugs) | "Select key metrics", `input: {}` | No slugs: open `KEY_METRICS_SELECTION_PANEL_OPENED_KEY`. With slugs: plain `saveKeyMetricsSettings`. The enum leaves out metrics whose Analytics custom dimensions don't exist yet, so saving never creates dimensions or redirects to OAuth (the panel's `MetricsSelectionPanel/Footer.js` does both). Requirement pulled out of `DashboardMainApp`'s `showKeyMetricsSelectionPanel`. |
| `select_visitor_groups` | analytics-4 | `{ audienceResourceNames?: string[] }` | "Select visitor groups", `input: {}` | No names: open `AUDIENCE_SELECTION_PANEL_OPENED_KEY`. With names: `setConfiguredAudiences` + `saveUserAudienceSettings`. Requires configured audiences (the panel's mount condition). |
| `open_dashboard_sharing_settings` | core | none | "Dashboard sharing settings" | `setValue( SETTINGS_DIALOG, true )`. Not view-only. |
| `open_pdf_report_panel` | core | none | "Download PDF report" | `setValue( PDF_DOWNLOAD_PANEL_OPENED_KEY, true )`. Main dashboard and Feature Discovery only; see "Where each tool is available". |
| `run_speed_test` | pagespeed-insights | none | "Run speed test again", hidden while a report is resolving | Same cache invalidation and `invalidateResolution` as `DashboardPageSpeed/Footer.js`, for both strategies |
| `view_url_details` | core | `{ url: string }` | `searchCommands`: one per `searchEntities( search )` result, `label: title`, `keywords: [ url ]` | Navigates to the entity dashboard as `EntitySearchInput` does |
| `search_urls` | core | `{ query: string }` | none (WebMCP only) | `readOnlyHint: true`; returns `[ { title, url } ]` |
| `start_feature_setup` | core | `{ slug: string }` (enum of features whose card CTA is actionable) | One per actionable feature card; see "Feature setup tool" | Same as the card's "Set up now" button. `consequentialHint: true`. |

### Feature setup tool (`start_feature_setup`)

This tool runs exactly what a feature card's CTA does on the Feature Discovery Hub. Like the
button, it may activate a module and then navigate to the module's setup screen or to Google
sign-in.

**What it calls.** The CTA's click logic is inline in `FeatureCTA`'s `onClick`
(`components/feature-discovery/FeatureCTA.tsx:121-160`). Extract it into
`startFeatureSetup( registry, slug, { gaEventCategory } )`. `FeatureCTA` keeps its local busy
state and `onSetupComplete`, and calls the helper. The helper:

1. Reads `isFeatureInProgress( slug )` to decide between setup and resume.
2. Calls `trackEvent( gaEventCategory, inProgress ? 'click_resume_setup_cta' : 'click_setup_cta', slug )`.
3. Triggers the interaction survey (not awaited):
   `dispatch( CORE_USER ).triggerSurvey( FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID, { ttl: SURVEY_TRIGGER_MAX_TTL } )`.
4. Awaits `triggerSurvey( getFeatureSetupSurveyTriggerID( slug ) )`, or
   `getFeatureResumeSurveyTriggerID( slug )` for a resume.
5. Awaits `dispatch( CORE_FEATURE_DISCOVERY ).setupFeature( slug )`, or `resumeSetup( slug )`
   for a resume.

The tool's `execute`:
- re-checks that `slug` is actionable, and throws otherwise;
- calls the helper with `gaEventCategory: `${ viewContext }_${ source }``;
- then throws if `getErrorForAction( 'setupFeature' | 'resumeSetup', [ slug ] )` is set, and
  otherwise returns `{ slug, action: 'setup' | 'resume' }`.

When setup navigates away, the page unloads and a WebMCP call may never resolve. That's acceptable.

**Which features get a command.** These are the features whose card shows an actionable CTA. No
selector exists for this yet. Add `getFeaturesWithActionableSetupCTA()` to the feature-discovery
datastore. It returns `undefined` while anything is still resolving, and otherwise every feature
that passes all of these, combining `getAvailableFeatures()` with the `FeatureCTA.tsx:162-189`
gates:
- it is in `getAvailableFeatures()`;
- `isFeatureConnected( slug ) !== true` (connected features show a success notice instead);
- `setup.ctaLabel` is set;
- `isFeatureInProgress( slug )` is resolved, and if it is `true`, `getFeatureResumeURL( slug )`
  is set;
- if `getFeatureSetupModuleSlug( feature )` returns a module, `canActivateModule( module ) === true`
  (`undefined` hides the button, `false` disables it);
- `isSetupInProgress( slug )` is not `true`;
- there is no `setupFeature` or `resumeSetup` error for the slug (the card is replaced by a retry
  notice).

The tool's `inputSchema( select )` enum and its `commands()` both come from this selector. The
`commands()` function waits for it to resolve.

**Command labels.** Use the side-sheet's long label:
- `setup.ctaLabel`, for example "Set up Sign in with Google" or "Enable enhanced measurement";
- while in progress, `setup.resumeCTALabel`, falling back to "Complete setup".

When a label isn't unique among the actionable features, use
`sprintf( '%1$s: %2$s', label, feature.name )`. The three in-place-panel features all use
"Try it now", so they read for example "Try it now: Dashboard sharing". `keywords` are
`[ feature.name, feature.title ]`.

**Visitor groups.** Its card is a custom `SetupComponent` (`VisitorGroupsFeatureSetup`).
`setupFeature( 'visitor-groups' )` only sets `CORE_UI FEATURE_DISCOVERY_SETUP_REQUEST_KEY`, and the
work runs when that card is mounted. If the current hub tab or category filter hides the card, the
request waits until the card mounts. The side sheet's CTA already behaves this way, so the proof of
concept accepts it. The setup survey trigger fires twice for this feature, which also matches the
side sheet.

The commands for every tool are only offered when the tool itself is available.

### Where each tool is available

Rule (decided): a tool is available only where its UI is already mounted, so its action works
without navigating. `viewContexts` selects the screens. Within those, `checkRequirements` mirrors
the UI's own mount or visibility condition.

| Tool | View contexts | Requirement within them |
|---|---|---|
| `set_date_range` | main, entity (both incl. view-only) | none |
| `view_url_details`, `search_urls` | main, entity (both incl. view-only) | none |
| `save_email_reporting_settings` | main, entity (both incl. view-only), settings, featureDiscovery | Same visibility as the FeaturesMenu "Manage email reports" item: view-only needs Analytics or Search Console access; otherwise not during the initial setup flow |
| `open_dashboard_sharing_settings` | main, entity, featureDiscovery (not view-only) | Same condition as `DashboardSharingSettingsButton` |
| `open_pdf_report_panel` | main (incl. view-only), featureDiscovery | none (`PDFSectionsSelectionPanel` and `PDFExportRoot` are always mounted there) |
| `select_key_metrics` | main (incl. view-only only if the panel mounts there) | `requireKeyMetricsSelectionAvailable()`, equivalent to `DashboardMainApp`'s `showKeyMetricsSelectionPanel` |
| `select_visitor_groups` | main | Configured audiences exist (`DashboardMainApp` mounts `AudienceSelectionPanel` only then) |
| `run_speed_test` | main, entity (both incl. view-only) | The PageSpeed Insights module is connected and viewable by the user |
| `start_feature_setup` | featureDiscovery only (`featureFlag: 'featureDiscoveryHub'`) | `getFeaturesWithActionableSetupCTA()` is non-empty. Its action is the card's own button, which is on this screen, even when the setup it starts then navigates. |

The main dashboard entry also renders the intent and module-setup views (`VIEW_CONTEXT_INTENT`,
`VIEW_CONTEXT_MODULE_SETUP`). These aren't in any tool's `viewContexts`.

## Helpers to move out of the UI

Each helper is shared by the existing UI and the tool. The UI keeps its own tracking calls.

- `setDashboardDateRange( registry, slug )`: `resetInViewHook()` + `setDateRange( slug )`, taken
  from `DateRangeSelector`.
- Email reporting:
  - Move the panel's `notice` state from `useState` into a `CORE_UI` key.
  - Add `subscribeToEmailReports( registry, frequency? )` and
    `unsubscribeFromEmailReports( registry )`, which save and set that notice.
  - `UserSettingsSelectionPanel` calls them and reads the notice from `CORE_UI`.
- `searchEntities( query, signal )`: the `core/search/entity-search` request from
  `PostSearcherAutoSuggest`.
- `navigateToEntityDashboard( registry, url )`: from `EntitySearchInput`.
- `rerunPageSpeedReport( registry )`: from `DashboardPageSpeed/Footer.js`. "Is running" comes from
  the store's resolution state for `getReport`.
- `startFeatureSetup( registry, slug, { gaEventCategory } )`, from `FeatureCTA`'s `onClick`, and
  the new `getFeaturesWithActionableSetupCTA()` selector (see "Feature setup tool").
  `FeatureCTA` keeps its own gating for the proof of concept.
- `requireKeyMetricsSelectionAvailable()`: a data requirement equivalent to
  `showKeyMetricsSelectionPanel`. `DashboardMainApp` may keep its inline version for the proof of
  concept.

## Adapters

Both adapters are started by `<ToolsAdapters />`. It is rendered in the apps that host tool UI,
not in `Root`:
- `DashboardMainApp`
- `DashboardEntityApp`
- `SettingsApp`
- `FeatureDiscoveryApp`

This means the admin bar, the WP dashboard widget, splash and activation never load tools, and
WebMCP tools are never registered on the front end. The component reads `viewContext` with
`useViewContext()`, starts the adapters in an effect and stops them on unmount. These are the only
files that touch WordPress core's palette or WebMCP.

### Command palette (`tools/adapters/command-palette.ts`)

- Bail if `core/commands` isn't available.
- Register one loader, `googlesitekit/tools`. Its hook, built with `wp.element`:
  - on mount, computes the available tools and resolves each tool's `commands`, showing
    `isLoading` until that is done;
  - maps each preset to a core command: `name: googlesitekit/<tool>/<id>`, `label`,
    `searchLabel: [ label, ...keywords, 'Site Kit' ].join( ' ' )`, and a callback that runs
    `close()` then `executeTool( tool, input, { viewContext, source: 'command-palette' } )`.
- Register one loader for each tool with `searchCommands`:
  - the hook debounces the search text by 200 ms and aborts the previous request;
  - it returns nothing for an empty search;
  - each result's `searchLabel` includes the raw search text.
- Errors from `executeTool` are logged with `console.error` (proof of concept).
- On stop, unregister every loader.

### WebMCP (`tools/adapters/webmcp.ts`)

- `const modelContext = document.modelContext ?? navigator.modelContext`. Bail if it's missing.
- For each available tool with `webmcp !== false`:
  - resolve its `inputSchema`;
  - call `registerTool()` with `{ name, description, inputSchema, outputSchema, annotations, execute }`
    and its own `AbortController` signal;
  - `execute( input, { signal } )` calls
    `executeTool( name, input, { viewContext, source: 'webmcp', signal } )`.
- After every `executeTool` call from either source, sync again: register tools that became
  available and abort the ones that are no longer available.
- On stop, abort everything.

## Wiring

- `assets/js/googlesitekit-tools.ts`:
  - `global.googlesitekit.tools = createTools( Data )`;
  - runs `registerDefaults( Tools )`;
  - is a new webpack entry next to `googlesitekit-notifications`.
- Add `'googlesitekit-tools': [ 'googlesitekit', 'tools' ]` to `siteKitExternals` in
  `webpack/common.js` and to `assets/webpack/modules.config.js`.
- In `includes/Core/Assets/Assets.php`:
  - register `googlesitekit-tools` like `googlesitekit-notifications`;
  - add it as a dependency of the main dashboard, entity dashboard, settings and Feature Discovery
    entries, and of the analytics-4 and pagespeed-insights module bundles, which call
    `registerTools`. No other entry imports it.
- Modules:
  - `modules/analytics-4/tools/index.ts` and `modules/pagespeed-insights/tools/index.ts` export
    `registerTools`;
  - `googlesitekit-modules-analytics-4.ts` and the pagespeed entry call `registerTools( Tools )`.

## Testing

Only what helps authoring:

- unit tests for `createTools().executeTool`: availability gating, input validation, and the result
  passed through;
- a unit test for mapping presets to core command objects in the palette adapter.

## Calls made by Claude (check these)

- **Key metrics over WebMCP saves only metrics that are ready.** This follows from the
  no-navigation rule: creating custom dimensions can require an OAuth redirect.
- **`set_date_range` keeps `{ days }` presets even with the `datePicker` flag on.** No custom or
  month ranges in the proof of concept. When the current selection is custom or a month,
  `getDateRange()` matches no preset, so all four presets are shown.
- **Tools are available on the Feature Discovery screen** for email, sharing and PDF, because that
  app mounts those panels.
- **`start_feature_setup` may navigate.** The no-navigation rule is read as "available only on the
  screen where the action's UI is", and this tool replicates the card's button, navigation
  included.
- **Duplicate CTA labels get the feature name added** ("Try it now: Dashboard sharing"). These sit
  next to the `open_*` commands for the same panels on the hub, which is redundant but harmless.
- **The feature setup tool tracks its own source.** Its `gaEventCategory` is
  `featureDiscovery_command-palette` or `featureDiscovery_webmcp`, not `_feature-card`.
- **Visitor groups' tab and filter edge case is accepted** (see "Feature setup tool").

## Left to the builder

- Exact command labels and keywords (use American English and `docs/context/terminology.md`).
- Whether the email tool's "switch frequency while subscribed" preset reads "Subscribe to …" or
  "Switch to …".
- How the date range helper maps `days` to slugs.
- Internal structure of the adapters, provided the contracts above hold.
