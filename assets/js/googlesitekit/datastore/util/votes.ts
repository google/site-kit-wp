/**
 * `core/user` data store: utils for votes kept as dismissed items.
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
import { Select } from 'googlesitekit-data';
import {
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from '@/js/components/feedback/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';

/**
 * Gets the current user's vote from the dismissed items.
 *
 * The vote is kept as one dismissed item, whose slug says its direction.
 *
 * @since 1.194.0
 *
 * @param {Function} select  The registry's `select()`.
 * @param {Function} getSlug Function that returns the slug of the item of a direction, `up` or `down`.
 * @return {(string|null|undefined)} The vote, `up` or `down`. It is null when neither item is dismissed, and `undefined` while the dismissed items load.
 */
export function getVoteFromDismissedItems(
	select: Select,
	getSlug: ( direction: VoteDirection ) => string
): VoteDirection | null | undefined {
	const { getDismissedItems, isItemDismissed } = select( CORE_USER );

	if ( getDismissedItems() === undefined ) {
		return undefined;
	}

	if ( isItemDismissed( getSlug( VOTE_DIRECTION_UP ) ) ) {
		return VOTE_DIRECTION_UP;
	}

	if ( isItemDismissed( getSlug( VOTE_DIRECTION_DOWN ) ) ) {
		return VOTE_DIRECTION_DOWN;
	}

	return null;
}
