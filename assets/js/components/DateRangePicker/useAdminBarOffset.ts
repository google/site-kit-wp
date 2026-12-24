/**
 * `useAdminBarOffset` hook.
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
 * WordPress dependencies
 */
import { useEffect, useState } from '@wordpress/element';

function getAdminBarOffset(): number {
	const adminBar = document.getElementById( 'wpadminbar' );

	return Math.max( adminBar?.getBoundingClientRect().bottom ?? 0, 0 );
}

/**
 * Gets how far the WordPress admin bar extends into the viewport.
 *
 * On phones the admin bar scrolls away with the page, so the offset shrinks to
 * zero as it does.
 *
 * @since n.e.x.t
 *
 * @return {number} The offset from the top of the viewport, in pixels.
 */
export function useAdminBarOffset(): number {
	const [ offset, setOffset ] = useState( getAdminBarOffset );

	useEffect( () => {
		function updateOffset() {
			setOffset( getAdminBarOffset() );
		}

		global.addEventListener( 'scroll', updateOffset, { passive: true } );
		global.addEventListener( 'resize', updateOffset );

		return () => {
			global.removeEventListener( 'scroll', updateOffset );
			global.removeEventListener( 'resize', updateOffset );
		};
	}, [] );

	return offset;
}
