/**
 * Reader Revenue Manager ExpressSetupStepErrorNotices component.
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
import { FC } from 'react';

/**
 * WordPress dependencies
 */
import { useCallback, useEffect, useRef } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useSelect } from 'googlesitekit-data';
import StoreErrorNotices, {
	type StoreErrorNoticesProps,
} from '@/js/components/StoreErrorNotices';
import useExpressSetupStepEventLabel from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupStepEventLabel';
import useExpressSetupTrackEvent from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useExpressSetupTrackEvent';
import useStep from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/hooks/useStep';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import { MODULES_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/datastore/constants';
import { isPermissionScopeError } from '@/js/util/errors';

export type ExpressSetupStepErrorNoticesProps = Omit<
	StoreErrorNoticesProps,
	'moduleSlug' | 'storeName'
>;

const ExpressSetupStepErrorNotices: FC<
	ExpressSetupStepErrorNoticesProps
> = ( { onRetry, ...props } ) => {
	const [ stepSlug ] = useStep();

	const eventLabel = useExpressSetupStepEventLabel( stepSlug );
	const trackEvent = useExpressSetupTrackEvent();

	// Only errors that `ErrorNotice` renders count as shown: it renders
	// nothing for errors without a message, or for permission scope errors.
	const hasShownErrors = useSelect(
		( select: Select ) =>
			select( MODULES_READER_REVENUE_MANAGER )
				.getErrors()
				.some(
					( error: { message?: string } ) =>
						!! error?.message && ! isPermissionScopeError( error )
				),
		[]
	);

	const hasTrackedErrorRef = useRef( false );

	const handleRetry = useCallback( () => {
		trackEvent( 'retry_step', eventLabel );
		onRetry?.();
	}, [ eventLabel, onRetry, trackEvent ] );

	useEffect( () => {
		if ( ! hasShownErrors ) {
			hasTrackedErrorRef.current = false;
			return;
		}

		// The label is not ready while the publication setup step loads
		// its publications, so wait for it.
		if ( hasTrackedErrorRef.current || ! eventLabel ) {
			return;
		}

		hasTrackedErrorRef.current = true;

		trackEvent( 'step_error', eventLabel );
	}, [ eventLabel, hasShownErrors, trackEvent ] );

	return (
		<StoreErrorNotices
			{ ...props }
			moduleSlug={ MODULE_SLUG_READER_REVENUE_MANAGER }
			onRetry={ handleRetry }
			storeName={ MODULES_READER_REVENUE_MANAGER }
		/>
	);
};

export default ExpressSetupStepErrorNotices;
