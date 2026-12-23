/**
 * Feature setup action shared by the setup CTA and the tools API.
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
import { type Registry, type Select } from 'googlesitekit-data';
import { FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID } from '@/js/components/feature-discovery/constants';
import { CORE_FEATURE_DISCOVERY } from '@/js/googlesitekit/datastore/feature-discovery/constants';
import {
	getFeatureResumeSurveyTriggerID,
	getFeatureSetupSurveyTriggerID,
} from '@/js/googlesitekit/datastore/feature-discovery/utils';
import {
	CORE_USER,
	SURVEY_TRIGGER_MAX_TTL,
} from '@/js/googlesitekit/datastore/user/constants';
import { trackEvent } from '@/js/util/tracking';

/**
 * Starts the setup of a feature, or resumes it where it is in progress.
 *
 * Tracks the event and sends the survey triggers that go with the setup CTA.
 *
 * @since n.e.x.t
 *
 * @param {Object} registry                Data registry.
 * @param {string} slug                    Feature's slug.
 * @param {Object} options                 Options.
 * @param {string} options.gaEventCategory Event category to track the setup under.
 * @return {Promise.<Object>} The `action` taken (`setup` or `resume`), with an `error` if it failed.
 */
export async function startFeatureSetup(
	registry: Registry,
	slug: string,
	{ gaEventCategory }: { gaEventCategory: string }
): Promise< { action: 'setup' | 'resume'; error?: unknown } > {
	const select = registry.select as Select;
	const inProgress =
		select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress( slug ) === true;

	trackEvent(
		gaEventCategory,
		inProgress ? 'click_resume_setup_cta' : 'click_setup_cta',
		slug
	);

	const { triggerSurvey } = registry.dispatch( CORE_USER );

	// Not awaited, so that a failed trigger never blocks the interaction.
	triggerSurvey( FDH_OPENED_WITH_INTERACTION_SURVEY_TRIGGER_ID, {
		ttl: SURVEY_TRIGGER_MAX_TTL,
	} );

	// The survey trigger is awaited, because a setup or a resume can navigate
	// away at once, which would cancel a request that is still in flight.
	await triggerSurvey(
		inProgress
			? getFeatureResumeSurveyTriggerID( slug )
			: getFeatureSetupSurveyTriggerID( slug )
	);

	const { resumeSetup, setupFeature } = registry.dispatch(
		CORE_FEATURE_DISCOVERY
	);
	const { error } = await ( inProgress
		? resumeSetup( slug )
		: setupFeature( slug ) );

	return { action: inProgress ? 'resume' : 'setup', error };
}
