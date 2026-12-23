/**
 * Tool input validation.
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
import { type JSONSchema } from './types';

interface Schema {
	type?: 'object' | 'string' | 'integer' | 'number' | 'boolean' | 'array';
	enum?: unknown[];
	required?: string[];
	properties?: Record< string, Schema >;
	items?: Schema;
	minItems?: number;
	maxItems?: number;
}

const TYPE_CHECKS = {
	object: ( value: unknown ) =>
		typeof value === 'object' && value !== null && ! Array.isArray( value ),
	string: ( value: unknown ) => typeof value === 'string',
	integer: ( value: unknown ) => Number.isInteger( value ),
	number: ( value: unknown ) => Number.isFinite( value ),
	boolean: ( value: unknown ) => typeof value === 'boolean',
	array: ( value: unknown ) => Array.isArray( value ),
};

function fail( path: string, problem: string ): never {
	throw new Error( `Invalid input: ${ path } ${ problem }` );
}

function validateValue( schema: Schema, value: unknown, path: string ): void {
	if ( schema.type && ! TYPE_CHECKS[ schema.type ]( value ) ) {
		fail( path, `must be of type ${ schema.type }` );
	}

	if ( schema.enum && ! schema.enum.includes( value ) ) {
		fail( path, `must be one of ${ schema.enum.join( ', ' ) }` );
	}

	if ( TYPE_CHECKS.object( value ) ) {
		const object = value as Record< string, unknown >;

		schema.required?.forEach( ( key ) => {
			if ( object[ key ] === undefined ) {
				fail( key, 'is required' );
			}
		} );

		Object.entries( schema.properties || {} ).forEach(
			( [ key, propertySchema ] ) => {
				if ( object[ key ] !== undefined ) {
					validateValue( propertySchema, object[ key ], key );
				}
			}
		);
	}

	if ( Array.isArray( value ) ) {
		if ( schema.minItems !== undefined && value.length < schema.minItems ) {
			fail( path, `must have at least ${ schema.minItems } items` );
		}

		if ( schema.maxItems !== undefined && value.length > schema.maxItems ) {
			fail( path, `must have at most ${ schema.maxItems } items` );
		}

		const { items } = schema;

		if ( items ) {
			value.forEach( ( item, index ) => {
				validateValue( items, item, `${ path }[${ index }]` );
			} );
		}
	}
}

/**
 * Validates tool input against the supported subset of JSON Schema.
 *
 * Properties that the schema does not describe are ignored.
 *
 * @since n.e.x.t
 *
 * @param {JSONSchema|undefined} schema Input schema. Any input is valid without one.
 * @param {*}                    input  Input to validate.
 * @return {void}
 * @throws {Error} When the input does not match the schema.
 */
export function validateInput(
	schema: JSONSchema | undefined,
	input: unknown
): void {
	if ( schema ) {
		validateValue( schema as Schema, input, 'input' );
	}
}
