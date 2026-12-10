/**
 * Reader Revenue Manager connect publication component.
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
import { FC, Fragment } from 'react';

/**
 * WordPress dependencies
 */
import {
	createInterpolateElement,
	useCallback,
	useEffect,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import DocumentationLink from '@/js/components/DocumentationLink';
import StoreErrorNotices from '@/js/components/StoreErrorNotices';
import { SIZE_MEDIUM } from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import {
	ExpressSetupStepDetails,
	ExpressSetupStepHeadline,
	PublicationSelect,
} from '@/js/modules/reader-revenue-manager/components/common';
import ExpressSetupStepActions from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/ExpressSetupStepActions';
import useExpressSetupTrackEvent from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	EXPRESS_SETUP_STEPS,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { type Publication } from '@/js/modules/reader-revenue-manager/datastore/publications';
import { languageCodeFormat, regionCodeFormat } from '@/js/util/i18n';

interface ConnectPublicationProps {
	description?: string;
	onComplete: () => void;
	onGoBack?: () => void;
}

const ConnectPublication: FC< ConnectPublicationProps > = ( {
	description,
	onComplete,
	onGoBack,
} ) => {
	const trackEvent = useExpressSetupTrackEvent();

	const [ isSubmitting, setIsSubmitting ] = useState( false );

	const { findMatchedPublication, selectPublication, submitChanges } =
		useDispatch( MODULES_READER_REVENUE_MANAGER );

	const defaultDescription = __(
		'To use Reader Revenue Manager, connect your publication or create a new one.',
		'google-site-kit'
	);

	const descriptionWithLink = createInterpolateElement(
		sprintf(
			/* translators: %s: Connect publication setup step description. */
			__( '%s <a>Learn more</a>', 'google-site-kit' ),
			description || defaultDescription
		),
		{
			a: (
				<DocumentationLink
					slug="rrm-publication"
					onClick={ () =>
						trackEvent(
							'click_learn_more_link',
							EXPRESS_SETUP_STEPS.CONNECT_PUBLICATION
						)
					}
					external
				/>
			),
		}
	);

	const canSubmitChanges: boolean = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).canSubmitChanges(),
		[]
	);

	const hasResolvedSettings: boolean = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).hasFinishedResolution(
				'getSettings'
			),
		[]
	);

	const isDoingSubmitChanges: boolean = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).isDoingSubmitChanges(),
		[]
	);

	const publicationID: string | undefined = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).getPublicationID(),
		[]
	);

	const publications: Publication[] | undefined = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER ).getPublications(),
		[]
	);

	const publication = publications?.find(
		// eslint-disable-next-line sitekit/acronym-case
		( p ) => p.publicationId === publicationID
	);

	const languageCode = publication?.languageCode
		? languageCodeFormat( publication.languageCode )
		: __( 'Unknown', 'google-site-kit' );

	const regionCode = publication?.regionCode
		? regionCodeFormat( publication.regionCode )
		: __( 'Unknown', 'google-site-kit' );

	const onSubmit = useCallback(
		async ( event ) => {
			event.preventDefault();

			if ( ! publication ) {
				return;
			}

			setIsSubmitting( true );

			const { error } = await submitChanges();

			if ( error ) {
				setIsSubmitting( false );

				return;
			}

			// The spinner stays on until the step changes, as the flow may
			// check the publication's CTAs before moving on.
			onComplete();
		},
		[ onComplete, publication, submitChanges ]
	);

	const isBusy = isDoingSubmitChanges || isSubmitting;

	// Automatically pre-select a publication.
	useEffect( () => {
		async function autoSelectPublication() {
			const matchedPublication = await findMatchedPublication();

			if ( matchedPublication ) {
				selectPublication( matchedPublication );
			}
		}

		/**
		 * Selecting a publication sets publication-related module settings.
		 * This will cause settings to be defined, preventing the fetching of
		 * default settings from the server, which can lead to
		 * `canSubmitChanges` returning as `false` because settings are
		 * incomplete if `publications` resolves before settings.
		 */
		if ( hasResolvedSettings && publications && ! publicationID ) {
			autoSelectPublication();
		}
	}, [
		findMatchedPublication,
		hasResolvedSettings,
		publicationID,
		publications,
		selectPublication,
	] );

	return (
		<form
			className="googlesitekit-rrm-express-setup-step__form"
			onSubmit={ onSubmit }
		>
			<div className="googlesitekit-rrm-express-setup-step__form-content">
				<ExpressSetupStepHeadline className="googlesitekit-rrm-express-setup-step__headline">
					{ __( 'Connect your publication', 'google-site-kit' ) }
				</ExpressSetupStepHeadline>

				<StoreErrorNotices
					moduleSlug={ MODULE_SLUG_READER_REVENUE_MANAGER }
					storeName={ MODULES_READER_REVENUE_MANAGER }
					scrollIntoView
					hasButton
				/>

				<P
					className="googlesitekit-rrm-express-setup-step__description"
					size={ SIZE_MEDIUM }
				>
					{ descriptionWithLink }
				</P>

				<div className="googlesitekit-rrm-express-setup-step__form-controls">
					<PublicationSelect />

					{ publication ? (
						<ExpressSetupStepDetails>
							{ ( Item ) => (
								<Fragment>
									<Item
										description={ languageCode }
										term={ __(
											'Primary language',
											'google-site-kit'
										) }
									/>
									<Item
										description={ regionCode }
										term={ __(
											'Home country',
											'google-site-kit'
										) }
									/>
								</Fragment>
							) }
						</ExpressSetupStepDetails>
					) : null }
				</div>
			</div>
			<ExpressSetupStepActions
				canGoForward={ canSubmitChanges }
				isGoingForward={ isBusy }
				label={ __(
					'Connect existing publication',
					'google-site-kit'
				) }
				onGoBack={ onGoBack }
			/>
		</form>
	);
};

export default ConnectPublication;
