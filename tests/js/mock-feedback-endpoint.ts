/**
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
import fetchMock from 'fetch-mock';

export const feedbackEndpoint = new RegExp(
	'^/google-site-kit/v1/core/user/data/feedback'
);

/**
 * Answers every request to the feedback endpoint as accepted, so a vote in a
 * story sends no request to a real endpoint.
 *
 * @since n.e.x.t
 *
 * @return {void}
 */
export function mockFeedbackEndpoint() {
	fetchMock.post(
		feedbackEndpoint,
		{ body: { success: true } },
		{ overwriteRoutes: true }
	);
}
