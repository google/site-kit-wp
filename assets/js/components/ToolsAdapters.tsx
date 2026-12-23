/**
 * ToolsAdapters component.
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
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { useEffect } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { type Registry, useRegistry } from 'googlesitekit-data';
import Tools from 'googlesitekit-tools';
import { startCommandPaletteAdapter } from '@/js/googlesitekit/tools/adapters/command-palette';
import { startWebMCPAdapter } from '@/js/googlesitekit/tools/adapters/webmcp';
import useViewContext from '@/js/hooks/useViewContext';

/**
 * Exposes the Site Kit tools in the command palette and through WebMCP
 * while mounted.
 *
 * @since n.e.x.t
 *
 * @return {null} Renders nothing.
 */
const ToolsAdapters: FC = () => {
	// `@wordpress/data` types `useRegistry()` as returning `Function`.
	const registry = useRegistry() as unknown as Registry;
	const viewContext = useViewContext();

	useEffect( () => {
		const args = { tools: Tools, registry, viewContext };
		const stopCommandPalette = startCommandPaletteAdapter( args );
		const stopWebMCP = startWebMCPAdapter( args );

		return () => {
			stopCommandPalette();
			stopWebMCP();
		};
	}, [ registry, viewContext ] );

	return null;
};

export default ToolsAdapters;
