/**
 * Feedback utilities.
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
import {
	VOTE_DIRECTION_DOWN,
	VOTE_DIRECTION_UP,
	VoteDirection,
} from './constants';

/**
 * Gets the current user's vote that is kept as a dismissed item.
 *
 * A vote is kept as a dismissed item whose slug names the vote's direction,
 * so the vote is the direction whose item is dismissed.
 *
 * @since n.e.x.t
 *
 * @param {(string[]|undefined)} dismissedItems The current user's dismissed items, or `undefined` while they load.
 * @param {Function}             getVoteSlug    Gets the slug of the dismissed item of a vote in a direction.
 * @return {(string|null|undefined)} `up` or `down`, null when neither is dismissed, or `undefined` while the dismissed items load.
 */
export function getDismissedVote(
	dismissedItems: string[] | undefined,
	getVoteSlug: ( direction: VoteDirection ) => string
): VoteDirection | null | undefined {
	if ( dismissedItems === undefined ) {
		return undefined;
	}

	if ( dismissedItems.includes( getVoteSlug( VOTE_DIRECTION_UP ) ) ) {
		return VOTE_DIRECTION_UP;
	}

	if ( dismissedItems.includes( getVoteSlug( VOTE_DIRECTION_DOWN ) ) ) {
		return VOTE_DIRECTION_DOWN;
	}

	return null;
}

/**
 * Gets the other direction of a vote.
 *
 * @since n.e.x.t
 *
 * @param {string} direction The direction of the vote: `up` or `down`.
 * @return {string} `down` for `up`, and `up` for `down`.
 */
export function getOppositeVoteDirection(
	direction: VoteDirection
): VoteDirection {
	return direction === VOTE_DIRECTION_UP
		? VOTE_DIRECTION_DOWN
		: VOTE_DIRECTION_UP;
}
