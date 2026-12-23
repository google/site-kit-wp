/**
 * Command palette adapter.
 *
 * Site Kit by Google, Copyright 2026 Google LLC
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

/**
 * Internal dependencies
 */
import { type Registry } from 'googlesitekit-data';
import {
	type CommandsDispatch,
	type CoreCommand,
	type CoreCommandLoader,
	type WPElementHooks,
	getCommandsDispatch,
	getWPElementHooks,
} from '@/js/googlesitekit/tools/host';
import {
	type CommandPreset,
	type ToolsAPI,
} from '@/js/googlesitekit/tools/types';
import { createCommandIcon } from './command-icon';

export const PRESETS_LOADER_NAME = 'googlesitekit/tools';

const SEARCH_DEBOUNCE_MS = 200;

type OnRun = ( toolName: string, input: unknown ) => void;

interface AdapterContext {
	tools: ToolsAPI;
	registry: Registry;
	viewContext: string;
}

/**
 * Gets the core command name of a tool preset.
 *
 * @since n.e.x.t
 *
 * @param {string} toolName Tool name.
 * @param {string} presetID Preset ID.
 * @return {string} Command name.
 */
export function getCommandName( toolName: string, presetID: string ): string {
	return `googlesitekit/${ toolName }/${ presetID }`;
}

/**
 * Maps a tool preset to a core command.
 *
 * @since n.e.x.t
 *
 * @param {string}   toolName        Tool name.
 * @param {Object}   preset          Command preset.
 * @param {Function} onRun           Called with the tool name and preset input when the command runs.
 * @param {string[]} [extraKeywords] Additional keywords to match the command on.
 * @param {*}        [icon]          Command icon.
 * @return {CoreCommand} Core command.
 */
export function presetToCoreCommand(
	toolName: string,
	preset: CommandPreset,
	onRun: OnRun,
	extraKeywords: string[] = [],
	icon?: unknown
): CoreCommand {
	const keywords = [ ...( preset.keywords ?? [] ), ...extraKeywords ];

	return {
		name: getCommandName( toolName, preset.id ),
		label: preset.label,
		searchLabel: [ preset.label, ...keywords ].join( ' ' ),
		keywords: [ ...keywords, 'Site Kit' ],
		...( icon ? { icon } : {} ),
		...( preset.category ? { category: preset.category } : {} ),
		callback( { close } ) {
			close();
			onRun( toolName, preset.input );
		},
	};
}

/**
 * Collects the preset commands of all available tools.
 *
 * @since n.e.x.t
 *
 * @param {Object}   args             Arguments.
 * @param {ToolsAPI} args.tools       Tools registry.
 * @param {Object}   args.registry    Data registry.
 * @param {string}   args.viewContext View context.
 * @param {Function} args.onRun       Called when a command runs.
 * @param {*}        [args.icon]      Command icon.
 * @return {Promise<CoreCommand[]>} Core commands.
 */
export async function collectPresetCommands( {
	tools,
	registry,
	viewContext,
	onRun,
	icon,
}: AdapterContext & {
	onRun: OnRun;
	icon?: unknown;
} ): Promise< CoreCommand[] > {
	const names = await tools.getAvailableTools( viewContext );
	const commandsByTool = await Promise.all(
		names.map( async ( name ) => {
			const commands = tools.getTool( name )?.commands;

			if ( ! commands ) {
				return [];
			}

			try {
				const presets = Array.isArray( commands )
					? commands
					: await commands( { registry, viewContext } );

				return presets.map( ( preset ) =>
					presetToCoreCommand( name, preset, onRun, [], icon )
				);
			} catch ( error ) {
				global.console.error( error );

				return [];
			}
		} )
	);

	return commandsByTool.flat();
}

/**
 * Creates the loader of all preset commands.
 *
 * @since n.e.x.t
 *
 * @param {Object}   hooks   Hooks of core's copy of React.
 * @param {Function} collect Collects the preset commands.
 * @return {CoreCommandLoader} Command loader.
 */
function createPresetsLoader(
	hooks: WPElementHooks,
	collect: () => Promise< CoreCommand[] >
): CoreCommandLoader {
	const { useState, useEffect } = hooks;

	return {
		name: PRESETS_LOADER_NAME,
		hook: function usePresetCommands() {
			const [ state, setState ] = useState< {
				commands: CoreCommand[];
				isLoading: boolean;
			} >( { commands: [], isLoading: true } );

			useEffect( () => {
				let cancelled = false;

				collect()
					.catch( ( error ) => {
						global.console.error( error );

						return [];
					} )
					.then( ( commands ) => {
						if ( ! cancelled ) {
							setState( { commands, isLoading: false } );
						}
					} );

				return () => {
					cancelled = true;
				};
			}, [] );

			return state;
		},
	};
}

/**
 * Creates the loader of a tool's search commands.
 *
 * @since n.e.x.t
 *
 * @param {Object}   hooks    Hooks of core's copy of React.
 * @param {string}   toolName Tool name.
 * @param {Object}   context  Adapter context.
 * @param {Function} onRun    Called when a command runs.
 * @param {*}        icon     Command icon.
 * @return {CoreCommandLoader} Command loader.
 */
function createSearchLoader(
	hooks: WPElementHooks,
	toolName: string,
	context: AdapterContext,
	onRun: OnRun,
	icon: unknown
): CoreCommandLoader {
	const { useState, useEffect } = hooks;
	const { tools, registry, viewContext } = context;

	return {
		name: `${ PRESETS_LOADER_NAME }/${ toolName }/search`,
		hook: function useSearchCommands( { search } ) {
			const [ commands, setCommands ] = useState< CoreCommand[] >( [] );
			const [ isLoading, setIsLoading ] = useState( false );
			const hasSearch = !! search.trim();

			useEffect( () => {
				if ( ! search.trim() ) {
					setCommands( [] );
					setIsLoading( false );

					return () => {};
				}

				const controller = new AbortController();
				const { signal } = controller;

				async function loadCommands() {
					let results: CoreCommand[] = [];

					try {
						const presets = await tools
							.getTool( toolName )
							?.searchCommands?.( {
								registry,
								viewContext,
								search,
								signal,
							} );

						results = ( presets ?? [] ).map( ( preset ) =>
							presetToCoreCommand(
								toolName,
								preset,
								onRun,
								[ search ],
								icon
							)
						);
					} catch ( error ) {
						if ( ! signal.aborted ) {
							global.console.error( error );
						}
					}

					if ( ! signal.aborted ) {
						setCommands( results );
						setIsLoading( false );
					}
				}

				setIsLoading( true );
				const timeout = setTimeout( loadCommands, SEARCH_DEBOUNCE_MS );

				return () => {
					clearTimeout( timeout );
					controller.abort();
				};
			}, [ search ] );

			return hasSearch
				? { commands, isLoading }
				: { commands: [], isLoading: false };
		},
	};
}

/**
 * Exposes the tools in WordPress core's command palette.
 *
 * Does nothing when the command palette is not available.
 *
 * @since n.e.x.t
 *
 * @param {Object}   args             Arguments.
 * @param {ToolsAPI} args.tools       Tools registry.
 * @param {Object}   args.registry    Data registry.
 * @param {string}   args.viewContext View context.
 * @return {Function} Stops the adapter.
 */
export function startCommandPaletteAdapter( {
	tools,
	registry,
	viewContext,
}: AdapterContext ): () => void {
	const dispatch = getCommandsDispatch();
	const hooks = getWPElementHooks();

	if ( ! dispatch || ! hooks ) {
		return () => {};
	}

	// Keeps the narrowed type inside the functions below.
	const commandsDispatch: CommandsDispatch = dispatch;
	const context = { tools, registry, viewContext };
	const icon = createCommandIcon( hooks.createElement );
	const loaderNames: string[] = [];
	let stopped = false;

	function register( loader: CoreCommandLoader ) {
		commandsDispatch.registerCommandLoader( loader );
		loaderNames.push( loader.name );
	}

	function onRun( toolName: string, input: unknown ) {
		tools
			.executeTool( toolName, input, {
				viewContext,
				source: 'command-palette',
			} )
			.catch( ( error ) => global.console.error( error ) );
	}

	register(
		createPresetsLoader( hooks, () =>
			collectPresetCommands( { ...context, onRun, icon } )
		)
	);

	tools.getAvailableTools( viewContext ).then( ( names ) => {
		if ( stopped ) {
			return;
		}

		names
			.filter( ( name ) => tools.getTool( name )?.searchCommands )
			.forEach( ( name ) => {
				register(
					createSearchLoader( hooks, name, context, onRun, icon )
				);
			} );
	} );

	return function stop() {
		stopped = true;
		loaderNames.forEach( ( name ) =>
			commandsDispatch.unregisterCommandLoader( name )
		);
	};
}
