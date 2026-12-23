/**
 * Tools API types.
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

/**
 * Internal dependencies
 */
import { type Registry, type Select } from 'googlesitekit-data';

/**
 * Where a tool was run from. Only used for tracking.
 *
 * @since n.e.x.t
 */
export type ToolSource = 'command-palette' | 'webmcp';

export type JSONSchema = Record< string, unknown >;

export interface ToolAnnotations {
	readOnlyHint?: boolean;
	consequentialHint?: boolean;
}

export interface ToolContext {
	registry: Registry;
	viewContext: string;
	source: ToolSource;
	signal?: AbortSignal;
}

export type CommandsContext = Omit< ToolContext, 'source' >;

export interface SearchCommandsContext extends CommandsContext {
	search: string;
	signal: AbortSignal;
}

/**
 * Category the WordPress command palette shows next to a command. Core
 * defaults to `action`.
 */
export type CommandCategory = 'command' | 'view' | 'edit' | 'action';

export interface CommandPreset< Input = Record< string, unknown > > {
	id: string;
	label: string;
	keywords?: string[];
	category?: CommandCategory;
	input: Input;
}

// Each tool declares its own input type, so the registry accepts any.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ToolSettings< Input = any, Output = unknown > {
	description: string;
	inputSchema?: JSONSchema | ( ( select: Select ) => JSONSchema );
	outputSchema?: JSONSchema;
	annotations?: ToolAnnotations;
	execute: (
		input: Input,
		context: ToolContext
	) => Output | Promise< Output >;
	viewContexts?: string[];
	featureFlag?: string;
	checkRequirements?: (
		registry: Registry,
		viewContext: string
	) => boolean | Promise< boolean >;
	commands?:
		| CommandPreset< Input >[]
		| ( (
				context: CommandsContext
		  ) => Promise< CommandPreset< Input >[] > );
	searchCommands?: (
		context: SearchCommandsContext
	) => Promise< CommandPreset< Input >[] >;
	webmcp?: boolean;
}

export interface ExecuteToolOptions {
	viewContext: string;
	source: ToolSource;
	signal?: AbortSignal;
}

export interface ToolsAPI {
	registerTool( name: string, settings: ToolSettings ): void;
	getTool( name: string ): ToolSettings | undefined;
	getToolNames(): string[];
	isToolAvailable( name: string, viewContext: string ): Promise< boolean >;
	getAvailableTools( viewContext: string ): Promise< string[] >;
	resolveInputSchema( name: string ): JSONSchema | undefined;
	executeTool(
		name: string,
		input: unknown,
		options: ExecuteToolOptions
	): Promise< unknown >;
	/** Calls the listener after every `executeTool` settles. */
	subscribe( listener: () => void ): () => void;
}
