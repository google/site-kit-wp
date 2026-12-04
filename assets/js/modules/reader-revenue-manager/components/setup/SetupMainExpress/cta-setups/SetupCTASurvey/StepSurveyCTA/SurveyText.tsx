/**
 * Reader Revenue Manager survey CTA step survey text section.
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
import { ChangeEvent, FC } from 'react';
import { useMount } from 'react-use';

/**
 * WordPress dependencies
 */
import { useCallback } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { TextField } from 'googlesitekit-components';
import useFormValue from '@/js/hooks/useFormValue';
import {
	SURVEY_FORM,
	SURVEY_LIMITS,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/constants';
import { getDefaultSurveyText } from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/cta-setups/SetupCTASurvey/utils';
import FormSection from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/FormSection';
import { EXPRESS_SETUP_CTA_FORMS } from '@/js/modules/reader-revenue-manager/datastore/constants';

const SurveyText: FC = () => {
	const [ surveyText, setSurveyText ] = useFormValue< string >(
		EXPRESS_SETUP_CTA_FORMS.SURVEY,
		SURVEY_FORM.SURVEY_TEXT
	);

	const onSurveyTextChange = useCallback(
		( { currentTarget }: ChangeEvent< HTMLInputElement > ) => {
			setSurveyText( currentTarget.value );
		},
		[ setSurveyText ]
	);

	useMount( () => {
		if ( surveyText === undefined ) {
			setSurveyText( getDefaultSurveyText() );
		}
	} );

	return (
		<FormSection title={ __( 'Survey text', 'google-site-kit' ) }>
			<div className="googlesitekit-rrm-express-setup-step__form-controls">
				<div className="googlesitekit-rrm-express-setup-step__form-input">
					<TextField
						label={ __( 'Header', 'google-site-kit' ) }
						maxLength={ SURVEY_LIMITS.SURVEY_TEXT }
						name={ SURVEY_FORM.SURVEY_TEXT }
						onChange={ onSurveyTextChange }
						value={ surveyText || '' }
						outlined
						showCharacterCounter
					/>
				</div>
			</div>
		</FormSection>
	);
};

export default SurveyText;
