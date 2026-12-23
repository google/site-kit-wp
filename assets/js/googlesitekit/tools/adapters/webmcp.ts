/**
 * WebMCP adapter.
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
 * External dependencies
 */
import { debounce } from 'lodash';

/**
 * Internal dependencies
 */
import { type Registry } from 'googlesitekit-data';
import {
	type ModelContext,
	type WebMCPToolDescriptor,
	getModelContext,
} from '@/js/googlesitekit/tools/host';
import { type ToolsAPI } from '@/js/googlesitekit/tools/types';

const REGISTRY_DEBOUNCE_MS = 1000;
const REGISTRY_MAX_WAIT_MS = 5000;

interface AdapterContext {
	tools: ToolsAPI;
	registry: Registry;
	viewContext: string;
}

interface Registration {
	controller: AbortController;
	schema: string;
}

/**
 * Exposes the tools through WebMCP.
 *
 * Does nothing when WebMCP is not available.
 *
 * @since n.e.x.t
 *
 * @param {Object}   args             Arguments.
 * @param {ToolsAPI} args.tools       Tools registry.
 * @param {Object}   args.registry    Data registry.
 * @param {string}   args.viewContext View context.
 * @return {Function} Stops the adapter.
 */
export function startWebMCPAdapter( {
	tools,
	registry,
	viewContext,
}: AdapterContext ): () => void {
	const host = getModelContext();

	if ( ! host ) {
		return () => {};
	}

	// Keeps the narrowed type inside the functions below.
	const modelContext: ModelContext = host;
	const registrations = new Map< string, Registration >();
	let isSyncing = false;
	let isSyncPending = false;
	let stopped = false;

	function unregister( name: string ) {
		registrations.get( name )?.controller.abort();
		registrations.delete( name );
	}

	async function register( name: string ) {
		const tool = tools.getTool( name );

		if ( ! tool ) {
			return;
		}

		const inputSchema = tools.resolveInputSchema( name ) ?? {
			type: 'object',
			properties: {},
		};
		const schema = JSON.stringify( inputSchema );

		if ( registrations.get( name )?.schema === schema ) {
			return;
		}

		unregister( name );

		const controller = new AbortController();
		registrations.set( name, { controller, schema } );

		const descriptor: WebMCPToolDescriptor = {
			name,
			description: tool.description,
			inputSchema,
			outputSchema: tool.outputSchema,
			annotations: tool.annotations,
			execute: ( input, options ) =>
				tools.executeTool( name, input ?? {}, {
					viewContext,
					source: 'webmcp',
					signal: options?.signal,
				} ),
		};

		try {
			await modelContext.registerTool( descriptor, {
				signal: controller.signal,
			} );
		} catch ( error ) {
			// Forgets the failed attempt so that the next sync retries it.
			if ( registrations.get( name )?.controller === controller ) {
				registrations.delete( name );
			}

			throw error;
		}
	}

	async function syncTools() {
		const availableNames = await tools.getAvailableTools( viewContext );

		if ( stopped ) {
			return;
		}

		const names = availableNames.filter(
			( name ) => tools.getTool( name )?.webmcp !== false
		);

		Array.from( registrations.keys() )
			.filter( ( name ) => ! names.includes( name ) )
			.forEach( unregister );

		await Promise.all(
			names.map( ( name ) =>
				register( name ).catch( ( error ) =>
					global.console.error( error )
				)
			)
		);
	}

	async function sync() {
		if ( isSyncing ) {
			isSyncPending = true;

			return;
		}

		isSyncing = true;

		do {
			isSyncPending = false;

			try {
				await syncTools();
			} catch ( error ) {
				global.console.error( error );
			}
		} while ( isSyncPending && ! stopped );

		isSyncing = false;
	}

	// `maxWait` keeps a busy page from postponing the sync indefinitely.
	const debouncedSync = debounce( sync, REGISTRY_DEBOUNCE_MS, {
		maxWait: REGISTRY_MAX_WAIT_MS,
	} );
	const unsubscribeTools = tools.subscribe( sync );
	const unsubscribeRegistry = registry.subscribe( debouncedSync );

	sync();

	return function stop() {
		stopped = true;
		unsubscribeTools();
		unsubscribeRegistry();
		debouncedSync.cancel();
		Array.from( registrations.keys() ).forEach( unregister );
	};
}
