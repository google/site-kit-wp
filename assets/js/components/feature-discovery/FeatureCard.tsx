/**
 * FeatureCard component.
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
import classnames from 'classnames';
import { FC, ReactNode, useCallback } from 'react';

/**
 * WordPress dependencies
 */
import { useInstanceId } from '@wordpress/compose';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { Button } from 'googlesitekit-components';
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import Badge from '@/js/components/Badge';
import EffortIndicator from '@/js/components/feature-discovery/EffortIndicator';
import FeatureCTA from '@/js/components/feature-discovery/FeatureCTA';
import FeatureServiceIdentity from '@/js/components/feature-discovery/FeatureServiceIdentity';
import FeatureSetupRequirementsNotice from '@/js/components/feature-discovery/FeatureSetupRequirementsNotice';
import useFeatureDiscoveryInteractionSurveyTrigger from '@/js/components/feature-discovery/useFeatureDiscoveryInteractionSurveyTrigger';
import FeedbackMenu, {
	FeedbackMenuOption,
} from '@/js/components/feedback/FeedbackMenu';
import Link from '@/js/components/Link';
import { NOTICE_TYPES } from '@/js/components/Notice/constants';
import Typography from '@/js/components/Typography';
import {
	SIZE_LARGE,
	SIZE_MEDIUM,
	TYPE_TITLE,
} from '@/js/components/Typography/constants';
import P from '@/js/components/Typography/P';
import {
	CORE_FEATURE_DISCOVERY,
	FEATURE_BADGES,
	FEATURE_BADGE_PROPS,
	FEATURE_HUB_FEEDBACK_NAMESPACE,
	FEATURE_RELEVANCY_FEEDBACK_KEYS,
	FEATURE_RELEVANCY_REASONS,
} from '@/js/googlesitekit/datastore/feature-discovery/constants';
import {
	Feature,
	FeatureBadge,
} from '@/js/googlesitekit/datastore/feature-discovery/types';
import { getFeatureRelevancyFeedbackGroup } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import useViewContext from '@/js/hooks/useViewContext';
import { trackEvent } from '@/js/util';
import CloseIcon from '@/svg/icons/close.svg';
import { FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY } from './constants';

export interface FeatureCardProps {
	slug: string;
	isDismissible?: boolean;
	hideNewBadge?: boolean;
	hideUnreadDot?: boolean;
	// Replaces the card's call to action, for features that bring their own
	// setup.
	ctaButton?: ReactNode;
}

const FeatureCard: FC< FeatureCardProps > = ( {
	slug,
	isDismissible = false,
	hideNewBadge = false,
	hideUnreadDot = false,
	ctaButton,
} ) => {
	const viewContext = useViewContext();
	const gaEventCategory = `${ viewContext }_feature-card`;

	const [ showUnreadDot, setShowUnreadDot ] = useState( false );
	const [ isFeedbackMenuOpen, setIsFeedbackMenuOpen ] = useState( false );
	const dismissButtonRef = useRef< HTMLButtonElement >( null );
	const menuWrapperRef = useRef< HTMLDivElement >( null );
	const menuID = useInstanceId(
		FeatureCard,
		'feature-feedback-menu'
	) as string;
	const { dismissFeature } = useDispatch( CORE_FEATURE_DISCOVERY );
	const { setValue } = useDispatch( CORE_UI );
	const { sendFeedback } = useDispatch( CORE_USER );
	const triggerInteractionSurvey =
		useFeatureDiscoveryInteractionSurveyTrigger();

	const feedbackOptions = useMemo< FeedbackMenuOption[] >(
		() => [
			{
				id: FEATURE_RELEVANCY_REASONS.JUST_HIDE,
				label: __( 'Just hide this suggestion', 'google-site-kit' ),
			},
			{
				id: FEATURE_RELEVANCY_REASONS.NOT_RELEVANT,
				label: __(
					'It’s not relevant to my site goals',
					'google-site-kit'
				),
				value: FEATURE_RELEVANCY_REASONS.NOT_RELEVANT,
			},
			{
				id: FEATURE_RELEVANCY_REASONS.ALREADY_USING,
				label: __(
					'I’m already using another tool',
					'google-site-kit'
				),
				value: FEATURE_RELEVANCY_REASONS.ALREADY_USING,
			},
		],
		[]
	);

	const onCloseFeedbackMenu = useCallback( () => {
		setIsFeedbackMenuOpen( false );
	}, [] );

	const onSelectFeedback = useCallback(
		( value: string | undefined ) => {
			dismissFeature( slug );

			if ( value ) {
				// Feedback is independent of dismissal and must not delay it.
				sendFeedback( {
					namespace: FEATURE_HUB_FEEDBACK_NAMESPACE,
					group: getFeatureRelevancyFeedbackGroup( slug ),
					key: FEATURE_RELEVANCY_FEEDBACK_KEYS.DISMISS_REASON,
					value,
				} );

				// Only a dismissal with a reason counts as an interaction, so
				// "Just hide this suggestion", which has no value, does not.
				triggerInteractionSurvey();
			}
		},
		[ dismissFeature, sendFeedback, slug, triggerInteractionSurvey ]
	);

	const isFeatureNew = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isFeatureNew( slug ) === true,
		[ slug ]
	);

	const isFeatureUnread = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isFeatureUnread( slug ) === true,
		[ slug ]
	);

	const isFeatureInProgress = useSelect(
		( select: Select ) =>
			select( CORE_FEATURE_DISCOVERY ).isFeatureInProgress( slug ) ===
			true,
		[ slug ]
	);

	const feature = useSelect(
		( select: Select ): Feature | null =>
			select( CORE_FEATURE_DISCOVERY ).getFeature( slug ),
		[ slug ]
	);

	const onClickDismiss = useCallback( () => {
		if ( ! isFeedbackMenuOpen ) {
			trackEvent( gaEventCategory, 'open_dismiss_menu', slug );
		}

		setIsFeedbackMenuOpen( ( isOpen ) => ! isOpen );
	}, [ gaEventCategory, isFeedbackMenuOpen, slug ] );

	const onClickReadMore = useCallback( () => {
		trackEvent( gaEventCategory, 'click_read_more', slug );
		triggerInteractionSurvey();

		setValue( FEATURE_DETAIL_PANEL_FEATURE_SLUG_KEY, slug );
	}, [ gaEventCategory, setValue, slug, triggerInteractionSurvey ] );

	useEffect( () => {
		if ( isFeatureUnread ) {
			setShowUnreadDot( true );
			return undefined;
		}

		const visibilityTimeout = setTimeout( () => {
			setShowUnreadDot( false );
		}, 3000 );

		return () => {
			clearTimeout( visibilityTimeout );
		};
	}, [ isFeatureUnread ] );

	if ( ! feature ) {
		return null;
	}

	const { title, shortDescription, effort, badges = [] } = feature;

	let userBadges: FeatureBadge[] = [];

	if ( isFeatureInProgress ) {
		userBadges = [ FEATURE_BADGES.IN_PROGRESS ];
	} else if ( isFeatureNew && ! hideNewBadge ) {
		userBadges = [ FEATURE_BADGES.NEW ];
	}

	const allBadges = [ ...userBadges, ...badges ];

	const hasMeta = allBadges.length > 0 || isDismissible;

	return (
		<article
			className={ classnames( 'googlesitekit-feature-card', {
				'googlesitekit-feature-card--in-progress': isFeatureInProgress,
			} ) }
		>
			<div className="googlesitekit-feature-card__layout">
				<div className="googlesitekit-feature-card__status">
					<span
						aria-hidden="true"
						className={ classnames(
							'googlesitekit-feature-card__dot',
							{
								'googlesitekit-feature-card__dot--visible':
									showUnreadDot && ! hideUnreadDot,
							}
						) }
					/>
				</div>

				{ hasMeta ? (
					<div className="googlesitekit-feature-card__meta">
						{ allBadges.map( ( badge ) => (
							<Badge
								{ ...FEATURE_BADGE_PROPS[ badge ] }
								key={ badge }
							/>
						) ) }
						{ isDismissible && (
							<div
								ref={ menuWrapperRef }
								className="googlesitekit-feature-card__dismiss-menu mdc-menu-surface--anchor"
							>
								<Link
									aria-controls={ menuID }
									aria-expanded={ isFeedbackMenuOpen }
									aria-haspopup="menu"
									ref={ dismissButtonRef }
									aria-label={ sprintf(
										/* translators: %s: feature name */
										__( 'Dismiss %s', 'google-site-kit' ),
										title
									) }
									className="googlesitekit-feature-card__dismiss"
									onClick={ onClickDismiss }
									linkButton
								>
									<CloseIcon width={ 12 } height={ 12 } />
								</Link>
								<FeedbackMenu
									id={ menuID }
									isOpen={ isFeedbackMenuOpen }
									onClose={ onCloseFeedbackMenu }
									onSelect={ onSelectFeedback }
									options={ feedbackOptions }
									placement="top-end"
									sourceRef={ dismissButtonRef }
									wrapperRef={ menuWrapperRef }
								/>
							</div>
						) }
					</div>
				) : null }
				<Typography
					as="h3"
					className="googlesitekit-feature-card__heading"
					size={ SIZE_LARGE }
					type={ TYPE_TITLE }
				>
					{ title }
				</Typography>
				<div className="googlesitekit-feature-card__content">
					<div className="googlesitekit-feature-card__details">
						<P
							className="googlesitekit-feature-card__description"
							size={ SIZE_MEDIUM }
						>
							{ shortDescription }
						</P>

						<EffortIndicator effort={ effort } />
					</div>
					<footer className="googlesitekit-feature-card__footer">
						<FeatureServiceIdentity feature={ feature } />

						<div className="googlesitekit-feature-card__actions">
							{ ctaButton ?? (
								<FeatureCTA
									gaEventCategory={ gaEventCategory }
									slug={ slug }
									isFeatureCardCTA
								/>
							) }
							{ /* @ts-expect-error - The `Button` component is not typed yet. */ }
							<Button onClick={ onClickReadMore }>
								{ __( 'Read more', 'google-site-kit' ) }
							</Button>
						</div>

						{ ! ctaButton && (
							<FeatureSetupRequirementsNotice
								className="googlesitekit-feature-card__requirements-notice"
								slug={ slug }
								type={ NOTICE_TYPES.INFO_CIRCLE }
							/>
						) }
					</footer>
				</div>
			</div>
		</article>
	);
};

export default FeatureCard;
