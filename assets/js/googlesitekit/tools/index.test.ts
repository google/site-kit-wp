/**
 * Tools API tests.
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
import * as tracking from '@/js/util/tracking';
import { setEnabledFeatures } from '@tests/js/test-utils';
import { createTestRegistry } from '@tests/js/utils';
import { ExecuteToolOptions, ToolsAPI, createTools } from './index';

const mockTrackEvent = jest.spyOn( tracking, 'trackEvent' );
mockTrackEvent.mockImplementation( () => Promise.resolve() );

describe( 'createTools', () => {
	const opts: ExecuteToolOptions = {
		viewContext: 'mainDashboard',
		source: 'command-palette',
	};

	let registry: Registry;
	let tools: ToolsAPI;

	beforeEach( () => {
		mockTrackEvent.mockClear();
		setEnabledFeatures( [] );
		registry = createTestRegistry();
		tools = createTools( registry );
	} );

	it( 'should keep the first registration and warn on a duplicate name', () => {
		tools.registerTool( 'do_thing', {
			description: 'A',
			execute: () => 'a',
		} );
		tools.registerTool( 'do_thing', {
			description: 'B',
			execute: () => 'b',
		} );

		expect( tools.getTool( 'do_thing' )?.description ).toBe( 'A' );
		expect( tools.getToolNames() ).toEqual( [ 'do_thing' ] );
		expect( console ).toHaveWarnedWith(
			'Could not register tool "do_thing". Tool "do_thing" is already registered.'
		);
	} );

	it( 'should execute a tool with its input and context, track it, notify subscribers and return its result', async () => {
		const execute = jest.fn( () => ( { ok: true } ) );
		const listener = jest.fn();
		tools.subscribe( listener );
		tools.registerTool( 'do_thing', {
			description: 'A',
			inputSchema: {
				type: 'object',
				properties: { n: { type: 'integer' } },
				required: [ 'n' ],
			},
			execute,
		} );

		await expect(
			tools.executeTool(
				'do_thing',
				{ n: 1 },
				{ viewContext: 'mainDashboard', source: 'webmcp' }
			)
		).resolves.toEqual( { ok: true } );

		expect( execute ).toHaveBeenCalledWith(
			{ n: 1 },
			expect.objectContaining( {
				registry,
				viewContext: 'mainDashboard',
				source: 'webmcp',
			} )
		);
		expect( mockTrackEvent ).toHaveBeenCalledWith(
			'mainDashboard_tools',
			'execute_do_thing',
			'webmcp'
		);
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should notify subscribers when execution fails, until they unsubscribe', async () => {
		const listener = jest.fn();
		const unsubscribe = tools.subscribe( listener );
		tools.registerTool( 'fails', {
			description: 'F',
			execute: () => Promise.reject( new Error( 'Nope' ) ),
		} );

		await expect( tools.executeTool( 'fails', {}, opts ) ).rejects.toThrow(
			'Nope'
		);
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( mockTrackEvent ).not.toHaveBeenCalled();

		unsubscribe();
		await expect( tools.executeTool( 'fails', {}, opts ) ).rejects.toThrow(
			'Nope'
		);
		expect( listener ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should reject an unknown tool', async () => {
		await expect( tools.executeTool( 'nope', {}, opts ) ).rejects.toThrow(
			'Unknown tool "nope".'
		);
	} );

	it.each( [
		[ 'view context', { viewContexts: [ 'settings' ] } ],
		[ 'feature flag', { featureFlag: 'someFlag' } ],
		[
			'requirement',
			{ checkRequirements: () => Promise.resolve( false ) },
		],
	] )(
		'should reject a tool unavailable by %s, without executing it',
		async ( _, extra ) => {
			const execute = jest.fn();
			tools.registerTool( 'gated', {
				description: 'G',
				execute,
				...extra,
			} );

			await expect(
				tools.executeTool( 'gated', {}, opts )
			).rejects.toThrow( 'Tool "gated" is not available.' );
			expect( execute ).not.toHaveBeenCalled();
		}
	);

	it( 'should treat a tool behind an enabled feature flag as available', async () => {
		setEnabledFeatures( [ 'someFlag' ] );
		tools.registerTool( 'flagged', {
			description: 'F',
			execute: jest.fn(),
			featureFlag: 'someFlag',
		} );

		await expect(
			tools.isToolAvailable( 'flagged', 'mainDashboard' )
		).resolves.toBe( true );
	} );

	it( 'should treat a tool whose requirement throws as unavailable and log the error', async () => {
		tools.registerTool( 'ok', { description: 'O', execute: jest.fn() } );
		tools.registerTool( 'throws', {
			description: 'T',
			execute: jest.fn(),
			checkRequirements: () => Promise.reject( new Error( 'x' ) ),
		} );

		await expect(
			tools.getAvailableTools( 'mainDashboard' )
		).resolves.toEqual( [ 'ok' ] );
		expect( console ).toHaveErrored();
	} );

	it( 'should reject invalid input without executing', async () => {
		const execute = jest.fn();
		tools.registerTool( 'do_thing', {
			description: 'A',
			inputSchema: {
				type: 'object',
				properties: { n: { type: 'integer' } },
				required: [ 'n' ],
			},
			execute,
		} );

		await expect(
			tools.executeTool( 'do_thing', {}, opts )
		).rejects.toThrow( 'Invalid input: n is required' );
		expect( execute ).not.toHaveBeenCalled();
	} );

	it( 'should resolve a function inputSchema with the registry select', () => {
		tools.registerTool( 'do_thing', {
			description: 'A',
			inputSchema: ( select ) => ( {
				type: 'object',
				marker: typeof select,
			} ),
			execute: jest.fn(),
		} );

		expect( tools.resolveInputSchema( 'do_thing' ) ).toEqual( {
			type: 'object',
			marker: 'function',
		} );
	} );

	it( 'should list only available tools for a view context', async () => {
		tools.registerTool( 'open', { description: 'O', execute: jest.fn() } );
		tools.registerTool( 'settings_only', {
			description: 'S',
			execute: jest.fn(),
			viewContexts: [ 'settings' ],
		} );

		await expect(
			tools.getAvailableTools( 'mainDashboard' )
		).resolves.toEqual( [ 'open' ] );
	} );
} );
