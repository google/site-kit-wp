# Site Kit Tools (command palette + WebMCP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a central Site Kit Tools registry. Its tools run real dashboard actions on live state
and are exposed both as WordPress command palette commands and as WebMCP tools.

**Architecture:**
- The `googlesitekit-tools` bundle exposes `global.googlesitekit.tools`. It is a plain-object
  registry, `createTools( registry )`, like Intents.
- Core tools are registered in `googlesitekit/tools/register-defaults.ts`. The analytics-4 and
  pagespeed-insights modules each export `registerTools`.
- Two adapters connect the registry to the outside: one to WordPress core's `core/commands` store
  (with loader hooks built from `global.wp.element`), one to `document.modelContext`.
- A `<ToolsAdapters />` component starts the adapters. It is mounted only in the dashboard,
  Settings and Feature Discovery apps.
- UI logic each tool needs is moved into shared helpers, which both the UI and the tool call.

**Tech Stack:**
- TypeScript and JavaScript, with Site Kit's bundled React 17 and `@wordpress/data` registry
  (`googlesitekit-data`).
- WordPress core `wp.commands` / `wp.data` / `wp.element` (WP 6.9+, via globals only).
- WebMCP `document.modelContext`.
- Jest with `@wordpress/jest-console`, webpack, and PHP asset registration.

**Spec:** `docs/superpowers/specs/2026-12-22-site-kit-tools-design.md`

## Global Constraints

- **Never commit, push or open a PR** (CLAUDE.md), so this plan has no commit steps. Leave all
  changes uncommitted.
- **Hackathon proof of concept.** Write tests only where the task lists them, to help authoring.
  No Storybook stories, VRT or E2E.
- **Feature-detect host APIs.** The palette needs WordPress 6.9+:
  - feature-detect `global.wp?.data?.dispatch?.( 'core/commands' )`;
  - feature-detect `document.modelContext ?? navigator.modelContext`;
  - if either is missing, do nothing without throwing.
- **Two Reacts.** Command loader hooks run inside core's React tree. They must use
  `global.wp.element.useState` / `useEffect` only, never imports from `@wordpress/element`,
  `react` or `googlesitekit-data` hooks.
- **Names:**
  - tool names are snake_case;
  - core command names are `googlesitekit/<tool>/<preset id>`;
  - loader names are `googlesitekit/tools` (presets) and `googlesitekit/tools/<tool>/search`.
- **A tool's behavior depends only on its input.** `source` (`'command-palette' | 'webmcp'`) is
  used only for tracking.
- **No navigation except where the UI itself navigates:**
  - Only `view_url_details` and `start_feature_setup` may navigate.
  - Key metrics over WebMCP never creates custom dimensions or redirects to OAuth.
- **Copy rules:**
  - American English, the Oxford comma, and capitalization from `docs/context/terminology.md`;
  - text domain `google-site-kit`.
- **Code conventions:**
  - the Apache license header on new files (copy from
    `assets/js/components/feature-discovery/useNewFeatureCount.ts:1-17`, year 2026);
  - `@since n.e.x.t` on every JSDoc block with tags;
  - import groups "WordPress dependencies" / "External dependencies" / "Internal dependencies";
  - acronym case (`URL`, `ID`, `CTA`);
  - cross-folder imports use `@/js/...`;
  - one React component per file.
- **Commands:**
  - run one test file with `npm run test:js -- <path>` (never `npm test`, which builds and
    watches);
  - lint with `npm run lint:js:files -- <files>`;
  - type-check with `npm run typecheck-staged -- <files>`;
  - build with `npm run build:dev`.
- **`@wordpress/jest-console` is active.** Any test that triggers `console.error` or
  `console.warn` must assert it with `expect( console ).toHaveErrored()` /
  `toHaveWarnedWith( ... )`.
- **Deviations from the spec, decided while planning:**
  1. `googlesitekit-tools` is added to the shared `get_asset_dependencies()` list. Module bundles
     that call `registerTools` load on every Site Kit screen, so the bundle must load wherever they
     do. It has no UI, and the adapters still start only where `<ToolsAdapters />` is mounted.
  2. `getFeaturesWithActionableSetupCTA()` returns `Feature[]`, never `undefined`. Its callers
     resolve CORE_MODULES data first, because the feature-discovery store has no resolvers.
  3. Commands put their search terms in core's native `keywords` field, which core's palette
     matches on. `searchLabel` is still set and must be unique.
  4. The visitor groups tool's save also clears `audience-tile-*` dismissed items, as the panel's
     save does.
  5. The email reports tool also requires `requireSiteEmailReportingNotDisabled()`.
  6. `select_visitor_groups` is also available on the view-only main dashboard. `DashboardMainApp`
     mounts `AudienceSelectionPanel` there when the user has Analytics access.
  7. Only `setupFeature` errors exclude a feature from `start_feature_setup`. Only those replace
     the card with a retry notice (`FeatureListItem.tsx`).
  8. Helper signatures differ from the spec:
     - `validateInput` lives in `tools/validate-input.ts`;
     - the email helpers take `( registry, viewContext )`, and the frequency is set separately
       with `setEmailReportingFrequency`;
     - key metrics availability is the helper `isKeyMetricsSelectionPanelAvailable( select )`,
       used inside the tool's `checkRequirements`, instead of a data requirement;
     - `rerunPageSpeedReport` takes `referenceURL`.
  9. The WebMCP adapter syncs again when the data registry changes (debounced) and re-registers a
     tool whose resolved `inputSchema` changed. Data resolves after mount, so a single sync on
     mount would leave tools or schema enums missing.
- **Imports:** `asyncRequireAll` comes from `@/js/util/async`; the `require*` helpers come from
  `@/js/googlesitekit/data-requirements`.
- **Waiting for data in requirements.** In any `checkRequirements`, `await resolveSelect( … )` only
  waits for selectors that have their own resolver. For derived selectors (`getViewableModules`,
  `hasAccessToShareableModule`, `getKeyMetricsSetupCompletedBy`), await the underlying resolvers
  or use the existing `require*` helper.

## Review Focus

1. **The palette opens before Site Kit data has resolved.** The presets loader should report
   `isLoading`, then show commands, and never throw. A tool whose `commands()` rejects is skipped
   and its error logged (test in Task 2).
2. **An agent sends `{}`, wrong types or extra properties.** `executeTool` should reject with a
   readable `Invalid input: …` message and ignore unknown properties (tests in Task 1).
3. **A tool is run after its requirement turned false since the palette opened** (for example,
   already unsubscribed). `executeTool` should reject with `Tool "<name>" is not available.`, and
   the palette should log it without crashing (tests in Tasks 1 and 2).
4. **The search text is a full URL, or two results share a title.** Each result should get its own
   command, with no id collision in the palette (test in Task 2).
5. **Two features share a CTA label and one has no `name`.** The label should fall back to the
   feature's `title` (test in Task 11).

---

### Task 1: Tools registry, input validation, bundle wiring

**Files:**
- Create: `assets/js/googlesitekit/tools/types.ts`
- Create: `assets/js/googlesitekit/tools/validate-input.ts`
- Create: `assets/js/googlesitekit/tools/index.ts`
- Create: `assets/js/googlesitekit/tools/register-defaults.ts` (empty
  `registerDefaults( tools: ToolsAPI ): void` for now; later tasks add to it)
- Create: `assets/js/googlesitekit-tools.ts`
- Modify:
  - `webpack/common.js` (`siteKitExternals`): add `'googlesitekit-tools': [ 'googlesitekit', 'tools' ]`
  - `assets/webpack/modules.config.js` (`entry`, next to `'googlesitekit-notifications'`): add
    `'googlesitekit-tools': './js/googlesitekit-tools.ts'`
  - `tsconfig.json` (`compilerOptions.paths`): add `"googlesitekit-tools": [ "./assets/js/googlesitekit-tools" ]`
  - `.eslintrc.json` (`settings["import/core-modules"]`): add `"googlesitekit-tools"`
  - `includes/Core/Assets/Assets.php`:
    - register a new `Script` `'googlesitekit-tools'` after `'googlesitekit-feature-discovery'`,
      with `src` `$base_url . 'js/googlesitekit-tools.js'` and dependencies
      `array( 'googlesitekit-api', 'googlesitekit-data', 'googlesitekit-i18n' )`;
    - add `'googlesitekit-tools'` after `'googlesitekit-intents'` in `get_asset_dependencies()`.
- Test: `assets/js/googlesitekit/tools/validate-input.test.ts`
- Test: `assets/js/googlesitekit/tools/index.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  export type ToolSource = 'command-palette' | 'webmcp';
  export type JSONSchema = Record< string, unknown >;
  export interface ToolAnnotations { readOnlyHint?: boolean; consequentialHint?: boolean; }
  export interface ToolContext { registry: Registry; viewContext: string; source: ToolSource; signal?: AbortSignal; }
  export type CommandsContext = Omit< ToolContext, 'source' >;
  export interface SearchCommandsContext extends CommandsContext { search: string; signal: AbortSignal; }
  export interface CommandPreset< Input = Record< string, unknown > > { id: string; label: string; keywords?: string[]; input: Input; }
  export interface ToolSettings< Input = any, Output = unknown > {
  	description: string;
  	inputSchema?: JSONSchema | ( ( select: Select ) => JSONSchema );
  	outputSchema?: JSONSchema;
  	annotations?: ToolAnnotations;
  	execute: ( input: Input, context: ToolContext ) => Output | Promise< Output >;
  	viewContexts?: string[];
  	featureFlag?: string;
  	checkRequirements?: ( registry: Registry, viewContext: string ) => boolean | Promise< boolean >;
  	commands?: CommandPreset< Input >[] | ( ( context: CommandsContext ) => Promise< CommandPreset< Input >[] > );
  	searchCommands?: ( context: SearchCommandsContext ) => Promise< CommandPreset< Input >[] >;
  	webmcp?: boolean;
  }
  export interface ExecuteToolOptions { viewContext: string; source: ToolSource; signal?: AbortSignal; }
  export interface ToolsAPI {
  	registerTool( name: string, settings: ToolSettings ): void;
  	getTool( name: string ): ToolSettings | undefined;
  	getToolNames(): string[];
  	isToolAvailable( name: string, viewContext: string ): Promise< boolean >;
  	getAvailableTools( viewContext: string ): Promise< string[] >;
  	resolveInputSchema( name: string ): JSONSchema | undefined;
  	executeTool( name: string, input: unknown, options: ExecuteToolOptions ): Promise< unknown >;
  	subscribe( listener: () => void ): () => void; // called after every executeTool settles
  }
  ```
- Produces: `validateInput( schema: JSONSchema | undefined, input: unknown ): void` in
  `validate-input.ts`. It throws `Error( 'Invalid input: <path> <problem>' )`.
- Produces: `createTools( registry: Registry ): ToolsAPI` in `index.ts`. `index.ts` also re-exports
  `registerDefaults` from `./register-defaults`.
- Produces: the default export of `googlesitekit-tools.ts` is the `ToolsAPI` instance, assigned to
  `global.googlesitekit.tools`.

- [ ] **Step 1: Write the failing `validate-input` tests**

```ts
describe( 'validateInput', () => {
	const schema = { type: 'object', properties: {
		days: { type: 'integer', enum: [ 7, 14, 28, 90 ] },
		slugs: { type: 'array', items: { type: 'string', enum: [ 'a', 'b', 'c' ] }, minItems: 2, maxItems: 3 },
		subscribed: { type: 'boolean' },
	}, required: [ 'days' ] };
	it( 'should accept valid input and ignore unknown properties', () => {
		expect( () => validateInput( schema, { days: 7, extra: 'x' } ) ).not.toThrow();
	} );
	it( 'should accept anything when the schema is undefined', () => {
		expect( () => validateInput( undefined, { anything: 1 } ) ).not.toThrow();
	} );
	it( 'should reject a missing required property', () => {
		expect( () => validateInput( schema, {} ) ).toThrow( 'Invalid input: days is required' );
	} );
	it( 'should reject a value outside the enum', () => {
		expect( () => validateInput( schema, { days: 5 } ) ).toThrow( 'Invalid input: days must be one of 7, 14, 28, 90' );
	} );
	it( 'should reject a non-integer for an integer property', () => {
		expect( () => validateInput( schema, { days: '7' } ) ).toThrow( 'Invalid input: days must be of type integer' );
	} );
	it( 'should reject arrays outside minItems/maxItems and invalid items', () => {
		expect( () => validateInput( schema, { days: 7, slugs: [ 'a' ] } ) ).toThrow( 'Invalid input: slugs must have at least 2 items' );
		expect( () => validateInput( schema, { days: 7, slugs: [ 'a', 'b', 'c', 'a' ] } ) ).toThrow( 'Invalid input: slugs must have at most 3 items' );
		expect( () => validateInput( schema, { days: 7, slugs: [ 'a', 'z' ] } ) ).toThrow( 'Invalid input: slugs[1] must be one of a, b, c' );
	} );
	it( 'should reject a non-object input for an object schema', () => {
		expect( () => validateInput( schema, null ) ).toThrow( 'Invalid input: input must be of type object' );
	} );
} );
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm run test:js -- assets/js/googlesitekit/tools/validate-input.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `validateInput` in `validate-input.ts`**

- Recursive over the subset: `type` (object, string, integer, number, boolean, array), `enum`,
  `required`, `properties`, `items`, `minItems`, `maxItems`.
- The root path name is `input`. Property paths are the bare key (`days`), and array items are
  `key[index]`.
- Messages must match the tests exactly.

- [ ] **Step 4: Run the tests and make sure they pass**

Run: `npm run test:js -- assets/js/googlesitekit/tools/validate-input.test.ts`
Expected: PASS

- [ ] **Step 5: Write the failing `createTools` tests** (`index.test.ts`)

Use `createTestRegistry` from `@tests/js/utils`. Spy on `trackEvent`, following the
`registerPointerTracking.test.ts` idiom:
`jest.spyOn( tracking, 'trackEvent' ).mockImplementation( () => Promise.resolve() )` with
`import * as tracking from '@/js/util/tracking'`. Use `setEnabledFeatures` from
`@tests/js/test-utils` for the flag case.

```ts
it( 'should keep the first registration and warn on a duplicate name', () => {
	tools.registerTool( 'do_thing', { description: 'A', execute: () => 'a' } );
	tools.registerTool( 'do_thing', { description: 'B', execute: () => 'b' } );
	expect( tools.getTool( 'do_thing' )?.description ).toBe( 'A' );
	expect( console ).toHaveWarnedWith( 'Could not register tool "do_thing". Tool "do_thing" is already registered.' );
} );
it( 'should execute a tool with its input and context, track it, notify subscribers and return its result', async () => {
	const execute = jest.fn( () => ( { ok: true } ) );
	const listener = jest.fn();
	tools.subscribe( listener );
	tools.registerTool( 'do_thing', { description: 'A', inputSchema: { type: 'object', properties: { n: { type: 'integer' } }, required: [ 'n' ] }, execute } );
	await expect( tools.executeTool( 'do_thing', { n: 1 }, { viewContext: 'mainDashboard', source: 'webmcp' } ) ).resolves.toEqual( { ok: true } );
	expect( execute ).toHaveBeenCalledWith( { n: 1 }, expect.objectContaining( { registry, viewContext: 'mainDashboard', source: 'webmcp' } ) );
	expect( mockTrackEvent ).toHaveBeenCalledWith( 'mainDashboard_tools', 'execute_do_thing', 'webmcp' );
	expect( listener ).toHaveBeenCalledTimes( 1 );
} );
it( 'should reject an unknown tool', async () => {
	await expect( tools.executeTool( 'nope', {}, opts ) ).rejects.toThrow( 'Unknown tool "nope".' );
} );
it.each( [
	[ 'view context', { viewContexts: [ 'settings' ] } ],
	[ 'feature flag', { featureFlag: 'someFlag' } ],
	[ 'requirement', { checkRequirements: async () => false } ],
] )( 'should reject a tool unavailable by %s, without executing it', async ( _, extra ) => {
	const execute = jest.fn();
	tools.registerTool( 'gated', { description: 'G', execute, ...extra } );
	await expect( tools.executeTool( 'gated', {}, { viewContext: 'mainDashboard', source: 'command-palette' } ) ).rejects.toThrow( 'Tool "gated" is not available.' );
	expect( execute ).not.toHaveBeenCalled();
} );
it( 'should treat a tool whose requirement throws as unavailable and log the error', async () => {
	tools.registerTool( 'ok', { description: 'O', execute: jest.fn() } );
	tools.registerTool( 'throws', { description: 'T', execute: jest.fn(), checkRequirements: async () => { throw new Error( 'x' ); } } );
	await expect( tools.getAvailableTools( 'mainDashboard' ) ).resolves.toEqual( [ 'ok' ] );
	expect( console ).toHaveErrored();
} );
it( 'should reject invalid input without executing', async () => { /* required n missing → rejects 'Invalid input: n is required' */ } );
it( 'should resolve a function inputSchema with the registry select', () => { /* inputSchema: ( select ) => ( { type: 'object', marker: typeof select } ) → resolveInputSchema returns marker 'function' */ } );
it( 'should list only available tools for a view context', async () => { /* two tools, one with viewContexts [ 'settings' ] → getAvailableTools( 'mainDashboard' ) equals [ 'open' ] */ } );
```

- [ ] **Step 6: Run them to make sure they fail**

Run: `npm run test:js -- assets/js/googlesitekit/tools/index.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 7: Implement `createTools` in `index.ts`, and the entry `googlesitekit-tools.ts`**

`createTools`:
- Tools are kept in an `Object.create( null )` map, as `createIntents` does.
- Availability check order: `viewContexts` → `featureFlag` (`isFeatureEnabled` from `@/js/features`)
  → `checkRequirements( registry, viewContext )`.
- `isToolAvailable` wraps `checkRequirements` in try/catch. On a throw or rejection it logs with
  `global.console.error` and returns `false`. Only a strict `true` counts as available.
- `executeTool` order: lookup → availability → `validateInput( resolveInputSchema( name ), input )`
  → `execute` → `trackEvent( `${ viewContext }_tools`, `execute_${ name }`, source )` → return.
- Listeners are notified in a `finally` block, so they run whether execution succeeds or fails.

The entry file mirrors `googlesitekit-intents.ts`: `createTools( Data )`, `registerDefaults( Tools )`,
assign `global.googlesitekit.tools`, then `export default Tools`.

- [ ] **Step 8: Run the tests and make sure they pass**

Run: `npm run test:js -- assets/js/googlesitekit/tools`
Expected: PASS (both files)

- [ ] **Step 9: Lint, type-check and build**

Run:
- `npm run lint:js:files -- assets/js/googlesitekit/tools assets/js/googlesitekit-tools.ts`
- `npm run typecheck-staged -- assets/js/googlesitekit/tools/*.ts assets/js/googlesitekit-tools.ts`
- `npm run build:dev`

Expected: no errors. The build lists `googlesitekit-tools.js` among its assets.

---

### Task 2: Host API accessors and command palette adapter

**Files:**
- Create: `assets/js/googlesitekit/tools/host.ts`
- Create: `assets/js/googlesitekit/tools/adapters/command-palette.ts`
- Test: `assets/js/googlesitekit/tools/adapters/command-palette.test.ts`

**Interfaces:**
- Consumes: `ToolsAPI`, `CommandPreset`, `ToolSettings` (Task 1).
- Produces (`host.ts`):
  ```ts
  export interface CoreCommand { name: string; label: string; searchLabel?: string; keywords?: string[]; callback: ( args: { close: () => void } ) => void; }
  export interface CoreCommandLoader { name: string; hook: ( args: { search: string } ) => { commands: CoreCommand[]; isLoading: boolean }; }
  export interface CommandsDispatch { registerCommand( command: CoreCommand ): void; unregisterCommand( name: string ): void; registerCommandLoader( loader: CoreCommandLoader ): void; unregisterCommandLoader( name: string ): void; }
  export interface WPElementHooks { useState: < T >( initial: T ) => [ T, ( value: T ) => void ]; useEffect: ( effect: () => void | ( () => void ), deps?: unknown[] ) => void; }
  export interface WebMCPToolDescriptor { name: string; description: string; inputSchema: JSONSchema; outputSchema?: JSONSchema; annotations?: ToolAnnotations; execute: ( input: unknown, options?: { signal?: AbortSignal } ) => Promise< unknown >; }
  export interface ModelContext { registerTool( tool: WebMCPToolDescriptor, options?: { signal?: AbortSignal } ): Promise< void > | void; }
  export function getCommandsDispatch(): CommandsDispatch | undefined;   // global.wp?.data?.dispatch?.( 'core/commands' )
  export function getWPElementHooks(): WPElementHooks | undefined;       // global.wp?.element
  export function getModelContext(): ModelContext | undefined;           // document.modelContext ?? navigator.modelContext
  ```
  Read globals through `( global as any )`, so `globals.d.ts` doesn't need changing.
- Produces (`command-palette.ts`):
  ```ts
  export const PRESETS_LOADER_NAME = 'googlesitekit/tools';
  export function getCommandName( toolName: string, presetID: string ): string; // `googlesitekit/${ toolName }/${ presetID }`
  export function presetToCoreCommand( toolName: string, preset: CommandPreset, onRun: ( toolName: string, input: unknown ) => void, extraKeywords: string[] = [] ): CoreCommand;
  export async function collectPresetCommands( args: { tools: ToolsAPI; registry: Registry; viewContext: string; onRun: ( toolName: string, input: unknown ) => void } ): Promise< CoreCommand[] >;
  export function startCommandPaletteAdapter( args: { tools: ToolsAPI; registry: Registry; viewContext: string } ): () => void; // returns stop()
  ```
- `presetToCoreCommand` contract:
  - `name: getCommandName( toolName, preset.id )`;
  - `label: preset.label`;
  - `keywords: [ ...( preset.keywords ?? [] ), ...extraKeywords, 'Site Kit' ]`;
  - `searchLabel: [ preset.label, ...( preset.keywords ?? [] ), ...extraKeywords ].join( ' ' )`;
  - `callback( { close } ) { close(); onRun( toolName, preset.input ); }`.
- `collectPresetCommands`:
  - for every name in `await tools.getAvailableTools( viewContext )` with `commands`, resolve the
    presets (an array, or `await commands( { registry, viewContext } )`) and map them;
  - when a tool's `commands()` rejects, `global.console.error` the error and skip that tool.
- The adapter's `onRun` is
  `tools.executeTool( name, input, { viewContext, source: 'command-palette' } ).catch( ( error ) => global.console.error( error ) )`.
- `startCommandPaletteAdapter` returns a no-op stop when `getCommandsDispatch()` or
  `getWPElementHooks()` is undefined. Otherwise it registers:
  - **`PRESETS_LOADER_NAME`.** The hook holds `{ commands, isLoading: true }` in state. On mount,
    an effect runs `collectPresetCommands` and sets the result, guarded by a cancelled flag in
    cleanup. If `collectPresetCommands` rejects, the effect logs the error and sets
    `{ commands: [], isLoading: false }`, so the loader never stays loading.
  - **`googlesitekit/tools/<tool>/search`, one per available tool with `searchCommands`.** The hook
    keeps `[]` for empty or whitespace-only search. Otherwise it waits 200 ms (`setTimeout`), then
    calls `searchCommands( { registry, viewContext, search, signal } )` with a fresh
    `AbortController`. Cleanup clears the timer and aborts the controller. Each result is mapped
    with `presetToCoreCommand( tool, preset, onRun, [ search ] )`. Errors other than an abort are
    logged and give `[]`.

  `stop()` unregisters every loader it registered.

- [ ] **Step 1: Write the failing tests**

```ts
it( 'should map a preset to a core command', () => {
	const onRun = jest.fn();
	const close = jest.fn();
	const command = presetToCoreCommand( 'set_date_range', { id: 'last-7-days', label: 'Last 7 days', keywords: [ 'date range' ], input: { days: 7 } }, onRun );
	expect( command ).toMatchObject( { name: 'googlesitekit/set_date_range/last-7-days', label: 'Last 7 days', searchLabel: 'Last 7 days date range', keywords: [ 'date range', 'Site Kit' ] } );
	command.callback( { close } );
	expect( close ).toHaveBeenCalled();
	expect( onRun ).toHaveBeenCalledWith( 'set_date_range', { days: 7 } );
} );
it( 'should give search results distinct search labels and include the search text as a keyword', () => {
	const a = presetToCoreCommand( 'view_url_details', { id: 'https://ex.com/a', label: 'Hello', keywords: [ 'https://ex.com/a' ], input: { url: 'https://ex.com/a' } }, jest.fn(), [ 'hel' ] );
	const b = presetToCoreCommand( 'view_url_details', { id: 'https://ex.com/b', label: 'Hello', keywords: [ 'https://ex.com/b' ], input: { url: 'https://ex.com/b' } }, jest.fn(), [ 'hel' ] );
	expect( a.searchLabel ).not.toBe( b.searchLabel );
	expect( a.keywords ).toContain( 'hel' );
} );
it( 'should collect presets from available tools only and skip a tool whose commands reject', async () => {
	tools.registerTool( 'one', { description: '1', execute: jest.fn(), commands: [ { id: 'a', label: 'A', input: {} } ] } );
	tools.registerTool( 'elsewhere', { description: '2', execute: jest.fn(), viewContexts: [ 'settings' ], commands: [ { id: 'b', label: 'B', input: {} } ] } );
	tools.registerTool( 'broken', { description: '3', execute: jest.fn(), commands: async () => { throw new Error( 'boom' ); } } );
	const commands = await collectPresetCommands( { tools, registry, viewContext: 'mainDashboard', onRun: jest.fn() } );
	expect( commands.map( ( { name } ) => name ) ).toEqual( [ 'googlesitekit/one/a' ] );
	expect( console ).toHaveErrored();
} );
it( 'should do nothing and return a no-op stop when core/commands is missing', () => {
	delete ( global as any ).wp;
	expect( () => startCommandPaletteAdapter( { tools, registry, viewContext: 'mainDashboard' } )() ).not.toThrow();
} );
it( 'should register the presets loader and unregister it on stop', async () => {
	const dispatch = { registerCommand: jest.fn(), unregisterCommand: jest.fn(), registerCommandLoader: jest.fn(), unregisterCommandLoader: jest.fn() };
	( global as any ).wp = { data: { dispatch: () => dispatch }, element: { useState: jest.fn(), useEffect: jest.fn() } };
	const stop = startCommandPaletteAdapter( { tools, registry, viewContext: 'mainDashboard' } );
	await waitFor( () => expect( dispatch.registerCommandLoader ).toHaveBeenCalledWith( expect.objectContaining( { name: 'googlesitekit/tools' } ) ) );
	stop();
	expect( dispatch.unregisterCommandLoader ).toHaveBeenCalledWith( 'googlesitekit/tools' );
} );
```

In `afterEach`, delete `( global as any ).wp`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm run test:js -- assets/js/googlesitekit/tools/adapters/command-palette.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `host.ts` and `command-palette.ts` as specified in Interfaces**

The search loaders depend on which tools are available, so registering them is async. Collect
their names as they register, so `stop()` can unregister them even if it runs before the async
registration finishes. Keep a `stopped` flag that skips registering after stop.

- [ ] **Step 4: Run the tests and make sure they pass**

Run: `npm run test:js -- assets/js/googlesitekit/tools/adapters/command-palette.test.ts`
Expected: PASS

---

### Task 3: WebMCP adapter and `<ToolsAdapters />`

**Files:**
- Create: `assets/js/googlesitekit/tools/adapters/webmcp.ts`
- Create: `assets/js/components/ToolsAdapters.tsx`
- Modify: `assets/js/components/DashboardMainApp.js`. Render `<ToolsAdapters />` as the first
  child of the returned `<Fragment>` (around line 343).
- Modify: `assets/js/components/DashboardEntityApp.js`. Same, in the main return only (around line
  240). The `currentEntityURL === null` early return mounts no tool UI.
- Modify: `assets/js/components/settings/SettingsApp.js` (return around line 63).
- Modify: `assets/js/components/feature-discovery/FeatureDiscoveryApp.tsx` (return around line 183).

**Interfaces:**
- Consumes: `getModelContext` and `WebMCPToolDescriptor` (Task 2); `ToolsAPI` (Task 1);
  `startCommandPaletteAdapter` (Task 2).
- Produces: `startWebMCPAdapter( args: { tools: ToolsAPI; registry: Registry; viewContext: string } ): () => void`.
  - It returns a no-op when `getModelContext()` is undefined.
  - `sync()`:
    - `await tools.getAvailableTools( viewContext )`, then filter out `webmcp === false`;
    - for each available name, compute
      `schema = tools.resolveInputSchema( name ) ?? { type: 'object', properties: {} }`;
    - if the name is already registered with the same `JSON.stringify( schema )`, skip it;
    - otherwise abort the old controller, if any, create a new `AbortController`, and call
      `modelContext.registerTool( descriptor, { signal } )`, remembering the serialized schema.
      The descriptor's `execute` is
      `( input, options ) => tools.executeTool( name, input ?? {}, { viewContext, source: 'webmcp', signal: options?.signal } )`;
    - abort the controller of each name that is no longer available.
  - `sync()` is serialized. A call made while one is running sets a flag, and one more sync runs
    when the current one finishes.
  - Triggers:
    - start;
    - `tools.subscribe( sync )`;
    - `registry.subscribe( debouncedSync )`, with `debounce` from `lodash` at 1000 ms, so tools and
      enums appear once data resolves.
  - `stop()` unsubscribes both, cancels the debounce and aborts every controller. Registration
    errors are logged with `global.console.error`.
- Produces: `ToolsAdapters` (default export, `FC`, no props, renders `null`).
  - It uses `useRegistry` from `googlesitekit-data` and `useViewContext` from
    `@/js/hooks/useViewContext`.
  - It imports `Tools from 'googlesitekit-tools'`.
  - Its effect is keyed on `[ registry, viewContext ]`. It calls
    `startCommandPaletteAdapter( { tools: Tools, registry, viewContext } )` and
    `startWebMCPAdapter( { tools: Tools, registry, viewContext } )`, and returns a cleanup that
    calls both stops.

- [ ] **Step 1: Implement `webmcp.ts` and `ToolsAdapters.tsx`, and mount it in the four apps**

There's no unit test for this task. It's verified by build and in the browser (Task 12).

- [ ] **Step 2: Lint and type-check**

Run:
- `npm run lint:js:files -- assets/js/googlesitekit/tools/adapters assets/js/components/ToolsAdapters.tsx assets/js/components/DashboardMainApp.js assets/js/components/DashboardEntityApp.js assets/js/components/settings/SettingsApp.js assets/js/components/feature-discovery/FeatureDiscoveryApp.tsx`
- `npm run typecheck-staged -- assets/js/googlesitekit/tools/adapters/webmcp.ts assets/js/components/ToolsAdapters.tsx`

Expected: no errors.

- [ ] **Step 3: Run the existing app tests that render these components**

Run: `npm run test:js -- assets/js/components/DashboardMainApp assets/js/components/DashboardEntityApp assets/js/components/settings/SettingsApp assets/js/components/feature-discovery/FeatureDiscoveryApp`
Expected: PASS, with snapshots unchanged, because `<ToolsAdapters />` renders `null`. If a test
fails because `global.wp` is missing, fix the adapter guard, not the test.

---

### Task 4: `set_date_range` tool

**Files:**
- Create: `assets/js/util/dashboard-date-range.ts`
- Modify: `assets/js/components/DateRangeSelector.js` (`handleMenuItemSelect`). Replace
  `resetInViewHook(); setDateRange( newDateRange );` with
  `setDashboardDateRange( registry, newDateRange )`, using `useRegistry()`. Keep its `trackEvent`.
- Create: `assets/js/googlesitekit/tools/core/set-date-range.ts`
- Create: `assets/js/googlesitekit/tools/constants.ts`
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- Produces: `setDashboardDateRange( registry: Registry, slug: string ): void`, which calls
  `registry.dispatch( CORE_UI ).resetInViewHook()` then
  `registry.dispatch( CORE_USER ).setDateRange( slug )`.
- Produces (`constants.ts`):
  `DASHBOARD_VIEW_CONTEXTS = [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_ENTITY_DASHBOARD, VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY, VIEW_CONTEXT_ENTITY_DASHBOARD_VIEW_ONLY ]`,
  with the constants imported from `@/js/googlesitekit/constants`.
- Produces: `setDateRangeTool: ToolSettings< { days: number } >`, registered as `'set_date_range'`.
  - `description`: `'Sets the date range used by all reports on the Site Kit dashboard.'`
  - `inputSchema`: `{ type: 'object', properties: { days: { type: 'integer', enum: [ 7, 14, 28, 90 ] } }, required: [ 'days' ] }`
  - `viewContexts: DASHBOARD_VIEW_CONTEXTS`
  - `execute`: `setDashboardDateRange( registry, `last-${ days }-days` )`, returning
    `{ dateRange: `last-${ days }-days` }`
  - `commands`: one preset per entry of `Object.values( getAvailableDateRanges() )` whose `slug !==
    registry.select( CORE_USER ).getDateRange()`, as
    `{ id: slug, label, keywords: [ __( 'date range', 'google-site-kit' ) ], input: { days } }`.
    `DateRangeOption` has `days`.

- [ ] **Step 1: Implement the helper, refactor `DateRangeSelector`, add the tool and register it**

No new test (by the plan's test limit). Behavior is checked in Task 12.

- [ ] **Step 2: Run the existing `DateRangeSelector` tests**

Run: `npm run test:js -- assets/js/components/DateRangeSelector`
Expected: PASS (or "no tests found"). Lint and type-check the changed files as in Task 3, Step 2.

---

### Task 5: `view_url_details` and `search_urls` tools

**Files:**
- Create: `assets/js/util/entity-search.ts`
- Modify: `assets/js/components/PostSearcherAutoSuggest.js`. In the request effect, replace the
  inline `get( 'core', 'search', 'entity-search', … )` call with
  `searchEntities( debouncedValue, controller?.signal )`. Keep its own `lastFetchRequest` and
  loading logic.
- Modify: `assets/js/components/EntitySearchInput.js`. In the `detailsURL` effect, replace
  `navigateTo( detailsURL )` with `navigateToEntityDashboard( registry, match.url )`, using
  `useRegistry()`. It stays inside the existing `trackEvent( … ).finally( … )`. Keep the
  `trackEvent` call and the `detailsURL` guard.
- Create: `assets/js/googlesitekit/tools/core/view-url-details.ts`
- Create: `assets/js/googlesitekit/tools/core/search-urls.ts`
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- Produces (`entity-search.ts`):
  - `export interface EntitySearchResult { id: number; title: string; url: string; type: string; }`
  - `searchEntities( query: string, signal?: AbortSignal ): Promise< EntitySearchResult[] >`. It
    calls
    `get( 'core', 'search', 'entity-search', { query: encodeURIComponent( query ) }, { useCache: false, signal } )`
    and returns `[]` for an empty or whitespace-only query without a request.
  - `navigateToEntityDashboard( registry: Registry, url: string ): Promise< void >`:
    1. `await registry.resolveSelect( CORE_SITE ).getSiteInfo()`;
    2. `registry.select( CORE_SITE ).getAdminURL( 'googlesitekit-dashboard', { permaLink: url } )`;
    3. `registry.dispatch( CORE_LOCATION ).navigateTo( detailsURL )`.
- Produces: `viewURLDetailsTool`, registered as `'view_url_details'`.
  - `description`: `'Opens the Site Kit dashboard for a single URL on this site.'`
  - `inputSchema`: `{ type: 'object', properties: { url: { type: 'string' } }, required: [ 'url' ] }`
  - `viewContexts: DASHBOARD_VIEW_CONTEXTS`
  - `annotations: { consequentialHint: false }`
  - `execute`: `await navigateToEntityDashboard( registry, url )`, returning `{ url }`
  - `searchCommands`: `( await searchEntities( search, signal ) ).map( ( { title, url } ) => ( { id: url, label: title, keywords: [ url ], input: { url } } ) )`
- Produces: `searchURLsTool`, registered as `'search_urls'`.
  - `description`: `'Finds URLs on this site by title or URL.'`
  - `annotations: { readOnlyHint: true }`
  - `inputSchema`: `{ type: 'object', properties: { query: { type: 'string' } }, required: [ 'query' ] }`
  - `viewContexts: DASHBOARD_VIEW_CONTEXTS`
  - `execute`: `searchEntities( query, signal )`, mapped to `{ title, url }`
  - no `commands`

- [ ] **Step 1: Implement and register; run the existing PostSearcherAutoSuggest / EntitySearchInput tests**

Run: `npm run test:js -- assets/js/components/PostSearcherAutoSuggest assets/js/components/EntitySearchInput`
Expected: PASS (or "no tests found"). Lint and type-check the changed files.

---

### Task 6: `open_dashboard_sharing_settings` and `open_pdf_report_panel` tools

**Files:**
- Create: `assets/js/googlesitekit/tools/core/open-dashboard-sharing-settings.ts`
- Create: `assets/js/googlesitekit/tools/core/open-pdf-report-panel.ts`
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- `'open_dashboard_sharing_settings'`:
  - `description`: `'Opens the dashboard sharing settings dialog.'`
  - `viewContexts: [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_ENTITY_DASHBOARD, VIEW_CONTEXT_FEATURE_DISCOVERY ]`
  - `execute`: `registry.dispatch( CORE_UI ).setValue( SETTINGS_DIALOG, true )`, returning
    `{ opened: true }`
  - `commands`: `[ { id: 'open', label: __( 'Dashboard sharing settings', 'google-site-kit' ), keywords: [ __( 'share', 'google-site-kit' ), __( 'permissions', 'google-site-kit' ) ], input: {} } ]`
- `'open_pdf_report_panel'`:
  - `description`: `'Opens the panel for downloading a PDF report of the dashboard.'`
  - `viewContexts: [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY, VIEW_CONTEXT_FEATURE_DISCOVERY ]`
  - `execute`: `setValue( PDF_DOWNLOAD_PANEL_OPENED_KEY, true )`, returning `{ opened: true }`
  - `commands`: `[ { id: 'open', label: __( 'Download PDF report', 'google-site-kit' ), keywords: [ __( 'export', 'google-site-kit' ) ], input: {} } ]`

- [ ] **Step 1: Implement and register; lint and type-check the changed files**

---

### Task 7: `save_email_reporting_settings` tool

**Files:**
- Modify: `assets/js/components/email-reporting/constants.ts`. Add
  `export const USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY = 'emailReportingUserSettingsSelectionPanelNotice';`
- Create: `assets/js/components/email-reporting/email-reporting-actions.ts`
- Modify: `assets/js/components/email-reporting/UserSettingsSelectionPanel/index.js`:
  - read the notice with
    `useSelect( ( select ) => select( CORE_UI ).getValue( USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY ) ?? null )`
    instead of `useState`;
  - every `setNotice( x )` becomes `setValue( USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY, x )`;
  - `onSubscribe` / `onUnsubscribe` become
    `() => subscribeToEmailReports( registry, viewContext )` /
    `() => unsubscribeFromEmailReports( registry, viewContext )`.
- Create: `assets/js/googlesitekit/tools/core/save-email-reporting-settings.ts`
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- Produces (`email-reporting-actions.ts`):
  - `subscribeToEmailReports( registry: Registry, viewContext: string ): Promise< { error?: unknown } >`
  - `unsubscribeFromEmailReports( registry: Registry, viewContext: string ): Promise< { error?: unknown } >`

  Each moves the body of the panel's `onSubscribe` / `onUnsubscribe` unchanged: the same
  `saveEmailReportingSettings` call, `trackEvent` category and action, and notice copy. The notice
  is written to `CORE_UI` `USER_SETTINGS_SELECTION_PANEL_NOTICE_KEY`.
- Produces: `requireEmailReportsAvailable(): ( registry: Registry, viewContext: string ) => Promise< boolean >`,
  in the same file. It mirrors `FeaturesMenu`'s `showEmailReportsItem`:
  - in a view-only context (`SITE_KIT_VIEW_ONLY_CONTEXTS.includes( viewContext )`):
    `await Promise.all( [ resolveSelect( CORE_MODULES ).getModules(), resolveSelect( CORE_USER ).getCapabilities() ] )`,
    then `const viewable = select( CORE_USER ).getViewableModules() ?? []`, and return
    `viewable.includes( 'analytics-4' ) || viewable.includes( 'search-console' )`.
    `getViewableModules` has no resolver of its own;
  - otherwise: `getQueryArg( global.location.href, 'showProgress' ) !== 'true'`.
- Produces: `'save_email_reporting_settings'`, `ToolSettings< { subscribed: boolean; frequency?: 'weekly' | 'monthly' | 'quarterly' } >`.
  - `description`: `'Subscribes the current user to Site Kit email reports at a weekly, monthly, or quarterly frequency, or unsubscribes them.'`
  - `inputSchema`: `subscribed` (boolean, required); `frequency` (string, enum `EMAIL_REPORT_FREQUENCIES`)
  - `viewContexts: [ ...DASHBOARD_VIEW_CONTEXTS, VIEW_CONTEXT_SETTINGS, VIEW_CONTEXT_FEATURE_DISCOVERY ]`
  - `checkRequirements: asyncRequireAll( requireEmailReportsAvailable(), requireSiteEmailReportingNotDisabled() )`
  - `execute`:
    0. `await registry.resolveSelect( CORE_USER ).getEmailReportingSettings()`, so setting the
       frequency never stores a partial settings object;
    1. `setValue( USER_SETTINGS_SELECTION_PANEL_OPENED_KEY, true )`;
    2. if `frequency`, `dispatch( CORE_USER ).setEmailReportingFrequency( frequency )`;
    3. `subscribed ? subscribeToEmailReports(…) : unsubscribeFromEmailReports(…)`;
    4. throw `new Error( error.message )` on `error`, otherwise return `{ subscribed, frequency }`.
  - `commands`: first `await resolveSelect( CORE_USER ).getEmailReportingSettings()`, then build:
    - for each frequency in `EMAIL_REPORT_FREQUENCIES`, unless
      `settings.subscribed && settings.frequency === frequency`:
      `{ id: `subscribe-${ frequency }`, label: sprintf( __( 'Subscribe to %s email reports', 'google-site-kit' ), frequencyLabel ), input: { subscribed: true, frequency } }`,
      where `frequencyLabel` is `__( 'weekly' )` / `__( 'monthly' )` / `__( 'quarterly' )`;
    - when subscribed, also
      `{ id: 'unsubscribe', label: __( 'Unsubscribe from email reports', 'google-site-kit' ), input: { subscribed: false } }`.

- [ ] **Step 1: Implement the helpers and refactor the panel**

- [ ] **Step 2: Run the panel's existing tests**

Run: `npm run test:js -- assets/js/components/email-reporting/UserSettingsSelectionPanel`
Expected: PASS. Fix the refactor if the notice tests fail; don't change the tests.

- [ ] **Step 3: Implement and register the tool; lint and type-check the changed files**

---

### Task 8: `select_key_metrics` tool

**Files:**
- Modify: `assets/js/components/KeyMetrics/hooks/useDisplayCTAWidget.js`. Export a plain
  `shouldDisplayKeyMetricsCTAWidget( select ): boolean`, holding the existing logic including the
  `keepKeyMetricsSetupCTAWidgetVisible` UI value and `isModuleDataAvailableOnLoad`. The hook
  becomes `useSelect( shouldDisplayKeyMetricsCTAWidget )`.
- Create: `assets/js/components/KeyMetrics/key-metrics-selection.ts`
- Modify: `assets/js/components/DashboardMainApp.js`. `showKeyMetricsSelectionPanel` becomes
  `useSelect( isKeyMetricsSelectionPanelAvailable )`.
- Create: `assets/js/googlesitekit/tools/core/select-key-metrics.ts`
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- Produces (`key-metrics-selection.ts`):
  - `isKeyMetricsSelectionPanelAvailable( select: Select ): boolean`. This is the exact
    `showKeyMetricsSelectionPanel` expression from `DashboardMainApp.js:296-309`, using
    `isKeyMetricsWidgetHidden()` and `shouldDisplayKeyMetricsCTAWidget( select )`.
  - `getSaveableKeyMetricSlugs( select: Select, isViewOnlyDashboard: boolean ): string[]`. It takes
    the slugs of `KEY_METRICS_WIDGETS` that pass the same filter as
    `MetricsSelectionPanel/MetricItems.js:36-85` (`isKeyMetricAvailable`, then
    `displayInSelectionPanel`). It then drops any slug whose `requiredCustomDimensions` is non-empty
    and for which `select( MODULES_ANALYTICS_4 ).hasCustomDimensions( requiredCustomDimensions )`
    is not `true`.
- Produces: `'select_key_metrics'`, `ToolSettings< { widgetSlugs?: string[] } >`.
  - `description`: `'Opens the key metrics selection panel, or saves a new selection of key metrics when widgetSlugs is given.'`
  - `viewContexts: [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY ]`
  - `checkRequirements`:
    1. `await Promise.all( [ resolveSelect( CORE_SITE ).getSiteInfo(), resolveSelect( CORE_USER ).getAuthentication(), resolveSelect( CORE_USER ).getKeyMetricsSettings(), resolveSelect( CORE_USER ).getDismissedItems(), resolveSelect( CORE_MODULES ).getModules() ] )`;
    2. if `select( CORE_MODULES ).isModuleConnected( MODULE_SLUG_ANALYTICS_4 )`, also
       `await resolveSelect( MODULES_ANALYTICS_4 ).getAvailableCustomDimensions()`, so the schema
       enum is complete;
    3. return `isKeyMetricsSelectionPanelAvailable( select ) === true`.
  - `inputSchema( select )`:
    `{ type: 'object', properties: { widgetSlugs: { type: 'array', items: { type: 'string', enum: getSaveableKeyMetricSlugs( select, isViewOnly ) }, minItems: MIN_SELECTED_METRICS_COUNT, maxItems: MAX_SELECTED_METRICS_COUNT } } }`.
    `isViewOnly` can't come from `select` here, so use `false`. View-only dashboards still get the
    panel command.
  - `execute`:
    - without `widgetSlugs`: `setValue( KEY_METRICS_SELECTION_PANEL_OPENED_KEY, true )`, returning
      `{ opened: true }`;
    - with `widgetSlugs`: `await dispatch( CORE_USER ).saveKeyMetricsSettings( { widgetSlugs } )`,
      throwing on `error`, otherwise returning `{ widgetSlugs }`.
  - `commands`: `[ { id: 'open', label: __( 'Select key metrics', 'google-site-kit' ), keywords: [ __( 'metrics', 'google-site-kit' ) ], input: {} } ]`

- [ ] **Step 1: Extract the helpers and refactor the hook and `DashboardMainApp`**

- [ ] **Step 2: Run the existing tests**

Run: `npm run test:js -- assets/js/components/KeyMetrics assets/js/components/DashboardMainApp`
Expected: PASS

- [ ] **Step 3: Implement and register the tool; lint and type-check the changed files**

---

### Task 9: `select_visitor_groups` tool (analytics-4 module)

**Files:**
- Create: `assets/js/modules/analytics-4/components/audience-segmentation/dashboard/AudienceSelectionPanel/save-configured-audiences.ts`
- Modify: `assets/js/modules/analytics-4/components/audience-segmentation/dashboard/AudienceSelectionPanel/Footer.js`.
  `saveSettings` (with `const registry = useRegistry()`):
  1. `setDismissedItemsErrorSlug( null )`;
  2. `const { error, dismissedItemsError } = await saveConfiguredAudiences( registry, selectedAudiences )`;
  3. `if ( dismissedItemsError ) { setDismissedItemsErrorSlug( dismissedItemsError ); }`;
  4. `return { error: error || dismissedItemsError }`.

  This keeps today's behavior, where a dismissed-items failure keeps the panel open.
- Create: `assets/js/modules/analytics-4/tools/index.ts`
- Create: `assets/js/modules/analytics-4/tools/select-visitor-groups.ts`
- Modify: `assets/js/modules/analytics-4/index.js`. Add `export { registerTools } from './tools';`
- Modify: `assets/js/googlesitekit-modules-analytics-4.ts`. Add
  `import Tools from 'googlesitekit-tools';`, `registerTools` in the import list, and
  `registerTools( Tools );`.
- Modify: `includes/Modules/Analytics_4.php` (`setup_assets`). Add `'googlesitekit-tools'` to the
  `googlesitekit-modules-analytics-4` dependencies.

**Interfaces:**
- Produces: `saveConfiguredAudiences( registry: Registry, audienceResourceNames: string[] ): Promise< { error?: unknown; dismissedItemsError?: unknown } >`.
  This is `Footer.js`'s `saveSettings` body (lines 78-125).
  `hiddenTileDismissedItems` = `( await resolveSelect( CORE_USER ).getDismissedItems() )?.filter( ( item ) => item.startsWith( 'audience-tile-' ) )`.
  A failure in the dismissed-items step is returned as `dismissedItemsError`, not `error`.
- Produces: `registerTools( tools: ToolsAPI ): void`, registering `'select_visitor_groups'`:
  - `description`: `'Opens the visitor groups selection panel, or saves a new selection of visitor groups when audienceResourceNames is given.'`
  - `viewContexts: [ VIEW_CONTEXT_MAIN_DASHBOARD, VIEW_CONTEXT_MAIN_DASHBOARD_VIEW_ONLY ]`
  - `checkRequirements`:
    `asyncRequireAll( requireAccessToShareableModule( MODULE_SLUG_ANALYTICS_4 ), async ( { select, resolveSelect } ) => { await resolveSelect( CORE_USER ).getUserAudienceSettings(); await resolveSelect( MODULES_ANALYTICS_4 ).getOrSyncAvailableAudiences(); return !! select( CORE_USER ).getConfiguredAudiences(); } )`.
    It awaits the audiences so the schema enum is complete.
  - `inputSchema( select )`: `audienceResourceNames` array, `items.enum` =
    `( select( MODULES_ANALYTICS_4 ).getConfigurableAudiences() ?? [] ).map( ( { name } ) => name )`,
    `minItems: MIN_SELECTED_AUDIENCES_COUNT`, `maxItems: MAX_SELECTED_AUDIENCES_COUNT`
  - `execute`:
    - without names: `setValue( AUDIENCE_SELECTION_PANEL_OPENED_KEY, true )`, returning
      `{ opened: true }`;
    - with names: `saveConfiguredAudiences`, throwing on `error || dismissedItemsError`,
      otherwise returning `{ audienceResourceNames }`.
  - `commands`: `[ { id: 'open', label: __( 'Select visitor groups', 'google-site-kit' ), keywords: [ __( 'audiences', 'google-site-kit' ) ], input: {} } ]`

- [ ] **Step 1: Extract the helper and refactor `Footer.js`**

- [ ] **Step 2: Run the existing panel tests**

Run: `npm run test:js -- assets/js/modules/analytics-4/components/audience-segmentation/dashboard/AudienceSelectionPanel`
Expected: PASS

- [ ] **Step 3: Implement the module tools and wiring; lint and type-check; `npm run build:dev`**

Expected: the build passes.

---

### Task 10: `run_speed_test` tool (pagespeed-insights module)

**Files:**
- Create: `assets/js/modules/pagespeed-insights/utils/rerun-report.ts`
- Modify: `assets/js/modules/pagespeed-insights/components/dashboard/DashboardPageSpeed/Footer.js`.
  `updateReport` calls `event.preventDefault()`, then `await rerunPageSpeedReport( registry, referenceURL )`.
- Create: `assets/js/modules/pagespeed-insights/tools/index.ts`
- Modify: `assets/js/modules/pagespeed-insights/index.js`. Add `export { registerTools } from './tools';`
- Modify: `assets/js/googlesitekit-modules-pagespeed-insights.ts`. Import Tools and call
  `registerTools( Tools )`, as in Task 9.
- Modify: `includes/Modules/PageSpeed_Insights.php` (`setup_assets`). Add `'googlesitekit-tools'`
  to the dependencies.

**Interfaces:**
- Produces (`rerun-report.ts`):
  - `rerunPageSpeedReport( registry: Registry, referenceURL: string ): Promise< void >`. This is
    Footer's `updateReport` body unchanged:
    `await invalidateCache( 'modules', MODULE_SLUG_PAGESPEED_INSIGHTS, 'pagespeed' )`, then
    `invalidateResolution( 'getReport', [ referenceURL, STRATEGY_DESKTOP ] )` and the same for
    `STRATEGY_MOBILE`. Use exactly these args, with no `fetchOptions`.
  - `isPageSpeedReportRunning( select: Select, referenceURL: string ): boolean`. True when
    `! hasFinishedResolution( 'getReport', [ referenceURL, strategy ] )` for either strategy, after
    resolution has started. Use `isResolving( 'getReport', … )` for each strategy.
- Produces: `registerTools( tools: ToolsAPI ): void`, registering `'run_speed_test'`:
  - `description`: `'Runs the PageSpeed Insights speed test again for the page shown on the dashboard.'`
  - `viewContexts: DASHBOARD_VIEW_CONTEXTS`
  - `checkRequirements`: `asyncRequireAll( requireModuleConnected( MODULE_SLUG_PAGESPEED_INSIGHTS ), requireAccessToShareableModule( MODULE_SLUG_PAGESPEED_INSIGHTS ) )`
  - `execute`:
    1. `await resolveSelect( CORE_SITE ).getSiteInfo()`;
    2. `referenceURL = select( CORE_SITE ).getCurrentReferenceURL()`;
    3. `await rerunPageSpeedReport( registry, referenceURL )`;
    4. `await Promise.all( [ STRATEGY_DESKTOP, STRATEGY_MOBILE ].map( ( strategy ) => resolveSelect( MODULES_PAGESPEED_INSIGHTS ).getReport( referenceURL, strategy ) ) )`,
       so the reports refetch even when the widget is out of view;
    5. return `{ referenceURL }`.
  - `commands`: `[]` while `isPageSpeedReportRunning`. Otherwise
    `[ { id: 'run', label: __( 'Run speed test again', 'google-site-kit' ), keywords: [ __( 'PageSpeed Insights', 'google-site-kit' ), __( 'performance', 'google-site-kit' ) ], input: {} } ]`.

- [ ] **Step 1: Extract the helper, refactor Footer, implement and wire the tool**

- [ ] **Step 2: Run the existing DashboardPageSpeed tests; lint, type-check and `npm run build:dev`**

Run: `npm run test:js -- assets/js/modules/pagespeed-insights/components/dashboard/DashboardPageSpeed`
Expected: PASS, and the build passes.

---

### Task 11: `start_feature_setup` tool (Feature Discovery Hub)

**Files:**
- Modify: `assets/js/googlesitekit/datastore/feature-discovery/selectors.ts`. Add
  `getFeaturesWithActionableSetupCTA` to `selectors`.
- Test: `assets/js/googlesitekit/datastore/feature-discovery/selectors.test.ts` (new `describe`)
- Create: `assets/js/googlesitekit/feature-discovery/start-feature-setup.ts`
- Modify: `assets/js/components/feature-discovery/FeatureCTA.tsx`. `onClick` keeps
  `setIsStartingSetup` / `isMounted` / `onSetupComplete` and calls
  `await startFeatureSetup( registry, slug, { gaEventCategory } )` in place of its inline track,
  survey and setup calls.
- Create: `assets/js/googlesitekit/tools/core/start-feature-setup.ts`
- Test: `assets/js/googlesitekit/tools/core/start-feature-setup.test.ts` (labels only)
- Modify: `assets/js/googlesitekit/tools/register-defaults.ts`

**Interfaces:**
- Produces: `getFeaturesWithActionableSetupCTA: createRegistrySelector( ( select ) => (): Feature[] )`.
  It returns `getAvailableFeatures()`, filtered to features where all of these hold:
  - `isFeatureConnected( slug ) !== true`;
  - `!! feature.setup.ctaLabel`;
  - `isFeatureInProgress( slug ) !== undefined`;
  - if in progress, `getFeatureResumeURL( slug ) !== undefined`;
  - if `getFeatureSetupModuleSlug( feature )` returns a module, then
    `select( CORE_MODULES ).canActivateModule( module ) === true`;
  - `! isSetupInProgress( slug )`;
  - `! getErrorForAction( 'setupFeature', [ slug ] )`.
- Produces:
  `startFeatureSetup( registry: Registry, slug: string, options: { gaEventCategory: string } ): Promise< { action: 'setup' | 'resume'; error?: unknown } >`.
  It does exactly `FeatureCTA.tsx:121-141`:
  1. `inProgress = select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress( slug ) === true`;
  2. `trackEvent( gaEventCategory, inProgress ? 'click_resume_setup_cta' : 'click_setup_cta', slug )`;
  3. `dispatch( CORE_USER ).triggerSurvey( FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID, { ttl: SURVEY_TRIGGER_MAX_TTL } )`
     (not awaited);
  4. `await triggerSurvey( getFeatureResumeSurveyTriggerID( slug ) | getFeatureSetupSurveyTriggerID( slug ) )`;
  5. `const { error } = await ( inProgress ? resumeSetup( slug ) : setupFeature( slug ) )`.
- Produces:
  `getFeatureSetupCommandLabels( features: Feature[], select: Select ): Record< string, string >`.
  - The base label is `feature.setup.ctaLabel`. When `isFeatureInProgress( slug ) === true`, it is
    `feature.setup.resumeCTALabel || __( 'Complete setup', 'google-site-kit' )`.
  - When the base label occurs more than once in the set, the label is
    `sprintf( /* translators: 1: Call to action label. 2: Feature name. */ __( '%1$s: %2$s', 'google-site-kit' ), base, feature.name || feature.title )`.
- Produces: `'start_feature_setup'`, `ToolSettings< { slug: string } >`.
  - `description`: `'Starts setting up a Site Kit feature from the Feature Discovery Hub, exactly as its setup button does. This may activate a module and navigate to its setup screen or to Google sign-in.'`
  - `annotations: { consequentialHint: true }`
  - `viewContexts: [ VIEW_CONTEXT_FEATURE_DISCOVERY ]`
  - `featureFlag: 'featureDiscoveryHub'`
  - `checkRequirements`: `await resolveActionableFeatures( registry )`, where
    `resolveActionableFeatures`:
    - awaits `resolveSelect( CORE_MODULES ).getModules()`;
    - for each available feature's setup module, awaits
      `resolveSelect( CORE_MODULES ).canActivateModule( module )`;
    - returns `select( CORE_FEATURE_DISCOVERY ).getFeaturesWithActionableSetupCTA()`.

    The requirement passes when that list is non-empty.
  - `inputSchema( select )`:
    `{ type: 'object', properties: { slug: { type: 'string', enum: getFeaturesWithActionableSetupCTA().map( ( { slug } ) => slug ) } }, required: [ 'slug' ] }`
  - `execute`:
    1. re-check that `slug` is in `getFeaturesWithActionableSetupCTA()`, and throw
       `Feature "<slug>" cannot be set up right now.` otherwise;
    2. `startFeatureSetup( registry, slug, { gaEventCategory: `${ viewContext }_${ source }` } )`;
    3. throw `new Error( error.message )` on `error`, otherwise return `{ slug, action }`.
  - `commands`: from `await resolveActionableFeatures( registry )` and
    `getFeatureSetupCommandLabels`, build
    `{ id: slug, label, keywords: [ feature.name, feature.title ].filter( Boolean ), input: { slug } }`.

- [ ] **Step 1: Write the failing selector tests**

Use the file's existing `registerFeature( slug, overrides )` helper and `provideModules`. Seed
`canActivateModule` with
`registry.dispatch( CORE_MODULES ).receiveCheckRequirementsSuccess( 'analytics-4' )` or
`receiveCheckRequirementsError( 'analytics-4', { code: 'x', message: 'x' } )`.

```ts
describe( 'getFeaturesWithActionableSetupCTA', () => {
	const slugs = () => registry.select( CORE_FEATURE_DISCOVERY ).getFeaturesWithActionableSetupCTA().map( ( { slug } ) => slug );
	it( 'should include an available feature with a CTA label whose module can be activated', () => { /* analytics-4 not connected, receiveCheckRequirementsSuccess → [ 'feat' ] */ } );
	it( 'should exclude a feature without a ctaLabel', () => { /* setup: { type: SETUP_FLOW, moduleSlug: 'analytics-4' } → [] */ } );
	it( 'should exclude a feature whose module cannot be activated', () => { /* receiveCheckRequirementsError → [] */ } );
	it( 'should exclude a connected feature even while its success notice shows', () => { /* connected + SUCCEEDED_FEATURES_UI_KEY includes slug → [] */ } );
	it( 'should exclude an in-progress feature without a resume URL', () => { /* BACKGROUND_TOGGLE, ctaLabel, isEnabled: () => false, isInProgress: () => true, no getResumeURL → [] */ } );
	it( 'should exclude a feature while its setup is running', () => {
		/* registry.stores[ CORE_FEATURE_DISCOVERY ].store.dispatch( { type: 'START_FEATURE_SETUP', payload: { slug: 'feat' } } )
		   (the idiom in assets/js/all-datastores.test.ts:41) → [] */
	} );
	it( 'should exclude a feature after a setup error', () => {
		/* registry.dispatch( CORE_FEATURE_DISCOVERY ).setErrorForAction( { code: 'x', message: 'x' }, 'setupFeature', [ 'feat' ] ) → [] */
	} );
} );
```

- [ ] **Step 2: Write the failing label tests** (`start-feature-setup.test.ts`)

```ts
it( 'should use each feature CTA label when unique', () => { /* [ { slug: 'siwg', setup: { ctaLabel: 'Set up Sign in with Google' } } ] → { siwg: 'Set up Sign in with Google' } */ } );
it( 'should add the feature name to duplicate labels and fall back to the title', () => {
	/* a: ctaLabel 'Try it now', name 'Dashboard sharing'; b: ctaLabel 'Try it now', no name, title 'PDF export'
	   → { a: 'Try it now: Dashboard sharing', b: 'Try it now: PDF export' } */
} );
it( 'should use the resume label for an in-progress feature', () => { /* select stub isFeatureInProgress → true, resumeCTALabel 'Finish sign-up form' */ } );
```

Pass a minimal `select` stub:
`( store ) => ( { isFeatureInProgress: ( slug ) => inProgress.includes( slug ) } )`.

- [ ] **Step 3: Run them to make sure they fail**

Run: `npm run test:js -- assets/js/googlesitekit/datastore/feature-discovery/selectors.test.ts assets/js/googlesitekit/tools/core/start-feature-setup.test.ts`
Expected: FAIL, because the selector and module are missing.

- [ ] **Step 4: Implement the selector, `startFeatureSetup`, the `FeatureCTA` refactor, the tool and its registration**

- [ ] **Step 5: Run the new and existing tests and make sure they pass**

Run: `npm run test:js -- assets/js/googlesitekit/datastore/feature-discovery assets/js/googlesitekit/tools/core assets/js/components/feature-discovery/FeatureCTA`
Expected: PASS. `FeatureCTA.test.tsx` passes unchanged. Lint and type-check the changed files.

---

### Task 12: Build and verify in the browser

**Files:** none (verification only).

- [ ] **Step 1: Full build and test run of what changed**

Run:
- `npm run build:dev`
- `npm run test:js -- assets/js/googlesitekit/tools assets/js/googlesitekit/datastore/feature-discovery`
- `npm run typecheck`

Expected: the build passes, the tests pass, and type-checking reports no new errors.

- [ ] **Step 2: Check each screen's command palette in the local WordPress site (7.2)**

Open the palette with Cmd/Ctrl+K on each screen and check the following, using
`wp.data.select( 'core/commands' ).getCommandLoaders()` in the console to confirm loader
registration.

- **Main dashboard:**
  - "Last 7 days" (and the other ranges except the current one) changes the range.
  - "Select key metrics", "Select visitor groups" (when audiences are configured), "Dashboard
    sharing settings" and "Download PDF report" each open their panel.
  - "Subscribe to monthly email reports" opens the panel and shows the success notice.
  - "Unsubscribe from email reports" then appears, and works.
  - "Run speed test again" refetches.
  - Typing a post title lists matching posts, and choosing one opens its entity dashboard.
- **Entity dashboard:** the date range, URL search, sharing, email and speed test commands are
  present. There are no key metrics, PDF or visitor groups commands.
- **Settings:** only the email commands.
- **Feature Discovery Hub (`featureDiscoveryHub` flag on):**
  - one command per actionable card, labeled with its long CTA label;
  - "Try it now: Dashboard sharing" opens the sharing dialog;
  - a module feature (for example "Set up PageSpeed Insights") activates it.
- **Admin bar, WP dashboard and Splash:** no Site Kit commands.

- [ ] **Step 3: Check WebMCP, if the browser exposes `document.modelContext`**

On the main dashboard:
- the console tool list (`await document.modelContext.getTools()`, where supported) includes
  `set_date_range`, `save_email_reporting_settings`, `select_key_metrics` and `search_urls`;
- calling `set_date_range` with `{ days: 14 }` changes the range;
- calling it with `{ days: 5 }` rejects with
  `Invalid input: days must be one of 7, 14, 28, 90`.

If the browser has no WebMCP, report that this step was skipped.
