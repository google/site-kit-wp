/**
 * Tool input validation tests.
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
import { validateInput } from './validate-input';

describe( 'validateInput', () => {
	const schema = {
		type: 'object',
		properties: {
			days: { type: 'integer', enum: [ 7, 14, 28, 90 ] },
			slugs: {
				type: 'array',
				items: { type: 'string', enum: [ 'a', 'b', 'c' ] },
				minItems: 2,
				maxItems: 3,
			},
			subscribed: { type: 'boolean' },
		},
		required: [ 'days' ],
	};

	it( 'should accept valid input and ignore unknown properties', () => {
		expect( () =>
			validateInput( schema, { days: 7, extra: 'x' } )
		).not.toThrow();
	} );

	it( 'should accept anything when the schema is undefined', () => {
		expect( () =>
			validateInput( undefined, { anything: 1 } )
		).not.toThrow();
	} );

	it( 'should reject a missing required property', () => {
		expect( () => validateInput( schema, {} ) ).toThrow(
			'Invalid input: days is required'
		);
	} );

	it( 'should reject a value outside the enum', () => {
		expect( () => validateInput( schema, { days: 5 } ) ).toThrow(
			'Invalid input: days must be one of 7, 14, 28, 90'
		);
	} );

	it( 'should reject a non-integer for an integer property', () => {
		expect( () => validateInput( schema, { days: '7' } ) ).toThrow(
			'Invalid input: days must be of type integer'
		);
	} );

	it( 'should reject arrays outside minItems/maxItems and invalid items', () => {
		expect( () =>
			validateInput( schema, { days: 7, slugs: [ 'a' ] } )
		).toThrow( 'Invalid input: slugs must have at least 2 items' );
		expect( () =>
			validateInput( schema, {
				days: 7,
				slugs: [ 'a', 'b', 'c', 'a' ],
			} )
		).toThrow( 'Invalid input: slugs must have at most 3 items' );
		expect( () =>
			validateInput( schema, { days: 7, slugs: [ 'a', 'z' ] } )
		).toThrow( 'Invalid input: slugs[1] must be one of a, b, c' );
	} );

	it( 'should reject a non-object input for an object schema', () => {
		expect( () => validateInput( schema, null ) ).toThrow(
			'Invalid input: input must be of type object'
		);
	} );
} );
