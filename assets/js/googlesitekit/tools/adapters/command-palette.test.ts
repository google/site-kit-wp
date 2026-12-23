/**
 * Command palette adapter tests.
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

/* eslint-disable @typescript-eslint/no-explicit-any -- The host globals are not typed. */

/**
 * WordPress dependencies
 */
import { createElement, useEffect, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { type Registry } from 'googlesitekit-data';
import { ToolsAPI, createTools } from '@/js/googlesitekit/tools';
import { renderHook, waitFor } from '@tests/js/test-utils';
import { createTestRegistry } from '@tests/js/utils';
import { createCommandIcon } from './command-icon';
import {
	collectPresetCommands,
	presetToCoreCommand,
	startCommandPaletteAdapter,
} from './command-palette';

describe( 'command palette adapter', () => {
	let registry: Registry;
	let tools: ToolsAPI;

	beforeEach( () => {
		registry = createTestRegistry();
		tools = createTools( registry );
	} );

	afterEach( () => {
		delete ( global as any ).wp;
	} );

	it( 'should map a preset to a core command', () => {
		const onRun = jest.fn();
		const close = jest.fn();
		const command = presetToCoreCommand(
			'set_date_range',
			{
				id: 'last-7-days',
				label: 'Last 7 days',
				keywords: [ 'date range' ],
				input: { days: 7 },
			},
			onRun
		);

		expect( command ).toMatchObject( {
			name: 'googlesitekit/set_date_range/last-7-days',
			label: 'Last 7 days',
			searchLabel: 'Last 7 days date range',
			keywords: [ 'date range', 'Site Kit' ],
		} );

		command.callback( { close } );

		expect( close ).toHaveBeenCalled();
		expect( onRun ).toHaveBeenCalledWith( 'set_date_range', { days: 7 } );
	} );

	it( 'should pass the preset category to the core command, and leave it unset otherwise', () => {
		const viewCommand = presetToCoreCommand(
			'view_url_details',
			{
				id: 'https://example.com/a',
				label: 'View metrics: A',
				category: 'view',
				input: { url: 'https://example.com/a' },
			},
			jest.fn()
		);
		const defaultCommand = presetToCoreCommand(
			'set_date_range',
			{ id: 'last-7-days', label: 'Last 7 days', input: { days: 7 } },
			jest.fn()
		);

		expect( viewCommand.category ).toBe( 'view' );
		expect( defaultCommand ).not.toHaveProperty( 'category' );
	} );

	it( 'should set the icon on a core command when one is given', () => {
		const icon = {};
		const command = presetToCoreCommand(
			'set_date_range',
			{ id: 'last-7-days', label: 'Last 7 days', input: { days: 7 } },
			jest.fn(),
			[],
			icon
		);

		expect( command.icon ).toBe( icon );
	} );

	it( 'should create the command icon with the given element factory', () => {
		const fakeCreateElement = jest.fn( ( type, props, ...children ) => ( {
			type,
			props,
			children,
		} ) );

		expect( createCommandIcon( fakeCreateElement ) ).toMatchObject( {
			type: 'svg',
			props: { viewBox: '0 0 20 20' },
			children: [
				{
					type: 'path',
					props: {
						d: 'M17.6 8.5h-7.5v3h4.4c-.4 2.1-2.3 3.5-4.4 3.4-2.6-.1-4.6-2.1-4.7-4.7-.1-2.7 2-5 4.7-5.1 1.1 0 2.2.4 3.1 1.2l2.3-2.2C14.1 2.7 12.1 2 10.2 2c-4.4 0-8 3.6-8 8s3.6 8 8 8c4.6 0 7.7-3.2 7.7-7.8-.1-.6-.1-1.1-.3-1.7z',
					},
				},
			],
		} );
	} );

	it( 'should give search results distinct search labels and include the search text as a keyword', () => {
		const [ a, b ] = [ 'https://ex.com/a', 'https://ex.com/b' ].map(
			( url ) =>
				presetToCoreCommand(
					'view_url_details',
					{
						id: url,
						label: 'Hello',
						keywords: [ url ],
						input: { url },
					},
					jest.fn(),
					[ 'hel' ]
				)
		);

		expect( a.searchLabel ).not.toBe( b.searchLabel );
		expect( a.keywords ).toContain( 'hel' );
	} );

	it( 'should collect presets from available tools only and skip a tool whose commands reject', async () => {
		tools.registerTool( 'one', {
			description: '1',
			execute: jest.fn(),
			commands: [ { id: 'a', label: 'A', input: {} } ],
		} );
		tools.registerTool( 'elsewhere', {
			description: '2',
			execute: jest.fn(),
			viewContexts: [ 'settings' ],
			commands: [ { id: 'b', label: 'B', input: {} } ],
		} );
		tools.registerTool( 'broken', {
			description: '3',
			execute: jest.fn(),
			commands: () => Promise.reject( new Error( 'boom' ) ),
		} );

		const commands = await collectPresetCommands( {
			tools,
			registry,
			viewContext: 'mainDashboard',
			onRun: jest.fn(),
		} );

		expect( commands.map( ( { name } ) => name ) ).toEqual( [
			'googlesitekit/one/a',
		] );
		expect( console ).toHaveErrored();
	} );

	it( 'should do nothing and return a no-op stop when core/commands is missing', () => {
		expect( () =>
			startCommandPaletteAdapter( {
				tools,
				registry,
				viewContext: 'mainDashboard',
			} )()
		).not.toThrow();
	} );

	it( 'should register the presets loader and unregister it on stop', async () => {
		const dispatch = {
			registerCommandLoader: jest.fn(),
			unregisterCommandLoader: jest.fn(),
		};
		( global as any ).wp = {
			data: { dispatch: () => dispatch },
			element: {
				createElement: jest.fn(),
				useState: jest.fn(),
				useEffect: jest.fn(),
			},
		};

		const stop = startCommandPaletteAdapter( {
			tools,
			registry,
			viewContext: 'mainDashboard',
		} );

		await waitFor( () =>
			expect( dispatch.registerCommandLoader ).toHaveBeenCalledWith(
				expect.objectContaining( { name: 'googlesitekit/tools' } )
			)
		);

		stop();

		expect( dispatch.unregisterCommandLoader ).toHaveBeenCalledWith(
			'googlesitekit/tools'
		);
	} );

	it( 'should log an error when a command runs a tool that is no longer available', async () => {
		let isAvailable = true;
		tools.registerTool( 'one', {
			description: '1',
			execute: jest.fn(),
			checkRequirements: () => isAvailable,
			commands: [ { id: 'a', label: 'A', input: {} } ],
		} );

		const dispatch = {
			registerCommandLoader: jest.fn(),
			unregisterCommandLoader: jest.fn(),
		};
		( global as any ).wp = {
			data: { dispatch: () => dispatch },
			element: { createElement, useState, useEffect },
		};

		const stop = startCommandPaletteAdapter( {
			tools,
			registry,
			viewContext: 'mainDashboard',
		} );
		const [ { hook } ] = dispatch.registerCommandLoader.mock.calls[ 0 ];
		const { result } = await renderHook( () => hook( { search: '' } ), {
			registry,
		} );

		await waitFor( () =>
			expect( result.current.commands ).toHaveLength( 1 )
		);

		isAvailable = false;
		result.current.commands[ 0 ].callback( { close: jest.fn() } );

		await waitFor( () =>
			expect( console ).toHaveErroredWith(
				new Error( 'Tool "one" is not available.' )
			)
		);

		stop();
	} );
} );
