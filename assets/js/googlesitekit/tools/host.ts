/**
 * Host APIs that the tools are exposed through.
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

/* eslint-disable sitekit/acronym-case -- `JSONSchema` is the conventional name of the type. */
/* eslint-disable @typescript-eslint/no-explicit-any -- The host globals are not typed. */

/**
 * Internal dependencies
 */
import {
	type CommandCategory,
	type JSONSchema,
	type ToolAnnotations,
} from './types';

export interface CoreCommand {
	name: string;
	label: string;
	searchLabel?: string;
	icon?: unknown;
	keywords?: string[];
	category?: CommandCategory;
	callback: ( args: { close: () => void } ) => void;
}

export interface CoreCommandLoader {
	name: string;
	hook: ( args: { search: string } ) => {
		commands: CoreCommand[];
		isLoading: boolean;
	};
}

export interface CommandsDispatch {
	registerCommand( command: CoreCommand ): void;
	unregisterCommand( name: string ): void;
	registerCommandLoader( loader: CoreCommandLoader ): void;
	unregisterCommandLoader( name: string ): void;
}

export interface WPElementHooks {
	createElement: (
		type: string,
		props: Record< string, unknown >,
		...children: unknown[]
	) => unknown;
	useState: < T >( initial: T ) => [ T, ( value: T ) => void ];
	useEffect: (
		effect: () => void | ( () => void ),
		deps?: unknown[]
	) => void;
}

export interface WebMCPToolDescriptor {
	name: string;
	description: string;
	inputSchema: JSONSchema;
	outputSchema?: JSONSchema;
	annotations?: ToolAnnotations;
	execute: (
		input: unknown,
		options?: { signal?: AbortSignal }
	) => Promise< unknown >;
}

export interface ModelContext {
	registerTool(
		tool: WebMCPToolDescriptor,
		options?: { signal?: AbortSignal }
	): Promise< void > | void;
}

/**
 * Gets the actions of WordPress core's command palette store.
 *
 * @since n.e.x.t
 *
 * @return {CommandsDispatch|undefined} Actions, or undefined without a command palette.
 */
export function getCommandsDispatch(): CommandsDispatch | undefined {
	return ( global as any ).wp?.data?.dispatch?.( 'core/commands' );
}

/**
 * Gets the hooks and element factory of WordPress core's copy of React.
 *
 * @since n.e.x.t
 *
 * @return {WPElementHooks|undefined} Hooks, or undefined without `wp.element`.
 */
export function getWPElementHooks(): WPElementHooks | undefined {
	return ( global as any ).wp?.element;
}

/**
 * Gets the WebMCP model context.
 *
 * @since n.e.x.t
 *
 * @return {ModelContext|undefined} Model context, or undefined without WebMCP support.
 */
export function getModelContext(): ModelContext | undefined {
	return (
		( global as any ).document?.modelContext ??
		( global as any ).navigator?.modelContext
	);
}
