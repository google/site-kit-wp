/**
 * Tools API.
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
import { type Registry, type Select } from 'googlesitekit-data';
import { isFeatureEnabled } from '@/js/features';
import { trackEvent } from '@/js/util/tracking';
import {
	type ExecuteToolOptions,
	type JSONSchema,
	type ToolSettings,
	type ToolsAPI,
} from './types';
import { validateInput } from './validate-input';

export * from './types';
export { registerDefaults } from './register-defaults';

/**
 * Creates the tools registry.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry Data registry the tools run against.
 * @return {ToolsAPI} Tools registry.
 */
export function createTools( registry: Registry ): ToolsAPI {
	const registeredTools: Record< string, ToolSettings > =
		Object.create( null );
	const listeners = new Set< () => void >();

	function getTool( name: string ): ToolSettings | undefined {
		return registeredTools[ name ];
	}

	function getToolNames(): string[] {
		return Object.keys( registeredTools );
	}

	async function isToolAvailable(
		name: string,
		viewContext: string
	): Promise< boolean > {
		const tool = getTool( name );

		if ( ! tool ) {
			return false;
		}

		const { viewContexts, featureFlag, checkRequirements } = tool;

		if ( viewContexts && ! viewContexts.includes( viewContext ) ) {
			return false;
		}

		if ( featureFlag && ! isFeatureEnabled( featureFlag ) ) {
			return false;
		}

		if ( ! checkRequirements ) {
			return true;
		}

		try {
			return (
				( await checkRequirements( registry, viewContext ) ) === true
			);
		} catch ( error ) {
			global.console.error(
				`Could not check requirements for tool "${ name }".`,
				error
			);

			return false;
		}
	}

	async function getAvailableTools( viewContext: string ) {
		const names = getToolNames();
		const availability = await Promise.all(
			names.map( ( name ) => isToolAvailable( name, viewContext ) )
		);

		return names.filter( ( _, index ) => availability[ index ] );
	}

	function resolveInputSchema( name: string ): JSONSchema | undefined {
		const inputSchema = getTool( name )?.inputSchema;

		return typeof inputSchema === 'function'
			? inputSchema( registry.select as Select )
			: inputSchema;
	}

	async function executeTool(
		name: string,
		input: unknown,
		{ viewContext, source, signal }: ExecuteToolOptions
	): Promise< unknown > {
		try {
			const tool = getTool( name );

			if ( ! tool ) {
				throw new Error( `Unknown tool "${ name }".` );
			}

			if ( ! ( await isToolAvailable( name, viewContext ) ) ) {
				throw new Error( `Tool "${ name }" is not available.` );
			}

			validateInput( resolveInputSchema( name ), input );

			const result = await tool.execute( input, {
				registry,
				viewContext,
				source,
				signal,
			} );

			trackEvent( `${ viewContext }_tools`, `execute_${ name }`, source );

			return result;
		} finally {
			listeners.forEach( ( listener ) => listener() );
		}
	}

	return {
		registerTool( name: string, settings: ToolSettings ): void {
			if ( registeredTools[ name ] !== undefined ) {
				global.console.warn(
					`Could not register tool "${ name }". Tool "${ name }" is already registered.`
				);

				return;
			}

			registeredTools[ name ] = settings;
		},
		getTool,
		getToolNames,
		isToolAvailable,
		getAvailableTools,
		resolveInputSchema,
		executeTool,
		subscribe( listener: () => void ) {
			listeners.add( listener );

			return () => {
				listeners.delete( listener );
			};
		},
	};
}
