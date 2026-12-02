/**
 * Reader Revenue Manager CTA type handler registry.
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
import invariant from 'invariant';

/**
 * Internal dependencies
 */
import { isFeatureEnabled } from '@/js/features';
import newsletterSignupCTATypeHandler, {
	type NewsletterConfig,
	type NewsletterSignupCTA,
} from './newsletter-signup';
import surveyCTATypeHandler, {
	type SurveyCTA,
	type SurveyConfig,
} from './survey';
import {
	CTA_STATES,
	CTA_TYPES,
	type CallToActionState,
	type CallToActionType,
	type CallToActionTypeHandler,
} from './types';

export {
	CTA_EDIT_PATH_SEGMENTS,
	CTA_STATES,
	CTA_TYPES,
	type CallToActionState,
	type CallToActionType,
	type CallToActionTypeHandler,
} from './types';

export {
	type NewsletterConfig,
	type NewsletterSignupCTA,
} from './newsletter-signup';

export {
	type CustomAnswerChoice,
	type CustomQuestion,
	type CustomQuestionResponse,
	type IdentifiedSurveyQuestion,
	type PresetQuestion,
	type SurveyCTA,
	type SurveyConfig,
	type SurveyConfigResponse,
	type SurveyQuestion,
	type SurveyQuestionResponse,
} from './survey';

interface CallToActionConfigByType {
	[ CTA_TYPES.NEWSLETTER_SIGNUP ]: NewsletterConfig;
	[ CTA_TYPES.SURVEY ]: SurveyConfig;
}

interface CallToActionByType {
	[ CTA_TYPES.NEWSLETTER_SIGNUP ]: NewsletterSignupCTA;
	[ CTA_TYPES.SURVEY ]: SurveyCTA;
}

export type CallToActionConfig<
	Type extends CallToActionType = CallToActionType
> = CallToActionConfigByType[ Type ];

export type CreateCTAData = {
	[ Type in CallToActionType ]: {
		type: Type;
		config: CallToActionConfig< Type >;
		displayName?: string;
		state?: CallToActionState;
	};
}[ CallToActionType ];

type UpdateCTAWithConfig = {
	[ Type in CallToActionType ]: {
		displayName?: string;
		state?: CallToActionState;
		type: Type;
		config: CallToActionConfig< Type >;
	};
}[ CallToActionType ];

type UpdateCTAWithoutConfig = {
	displayName?: string;
	state?: CallToActionState;
	type?: never;
	config?: never;
};

export type UpdateCTAData = UpdateCTAWithConfig | UpdateCTAWithoutConfig;

export type CTA = CallToActionByType[ CallToActionType ];

const CTA_TYPE_HANDLERS: Record< CallToActionType, CallToActionTypeHandler > = {
	[ CTA_TYPES.NEWSLETTER_SIGNUP ]: newsletterSignupCTATypeHandler,
	[ CTA_TYPES.SURVEY ]: surveyCTATypeHandler,
	// Register additional CTA type handlers here as they are added.
};

/**
 * Checks whether a value is a supported CTA type.
 *
 * @since 1.187.0
 * @since 1.193.0 The survey type is only supported when the `rrmSurveyCTA` feature flag is enabled.
 *
 * @param  type Value to check.
 * @return {boolean} Whether the value is a supported CTA type.
 */
export function isCTAType( type: unknown ): type is CallToActionType {
	if ( type === CTA_TYPES.SURVEY && ! isFeatureEnabled( 'rrmSurveyCTA' ) ) {
		return false;
	}

	return (
		typeof type === 'string' &&
		Object.values( CTA_TYPES ).includes( type as CallToActionType )
	);
}

/**
 * Checks whether a value is a supported CTA state.
 *
 * @since 1.189.0
 *
 * @param  state Value to check.
 * @return {boolean} Whether the value is a supported CTA state.
 */
export function isCTAState( state: unknown ): state is CallToActionState {
	return (
		typeof state === 'string' &&
		Object.values( CTA_STATES ).includes( state as CallToActionState )
	);
}

/**
 * Gets the handler registered for a CTA type.
 *
 * @since 1.187.0
 *
 * @param  type CTA type.
 * @return {CallToActionTypeHandler} CTA type handler.
 */
export function getCTATypeHandler( type: unknown ): CallToActionTypeHandler {
	invariant( isCTAType( type ), 'type is not supported.' );

	return CTA_TYPE_HANDLERS[ type ];
}
