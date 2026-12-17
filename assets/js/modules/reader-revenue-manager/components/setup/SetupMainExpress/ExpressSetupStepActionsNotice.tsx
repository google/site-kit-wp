/**
 * Reader Revenue Manager express setup step actions notice.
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
import type { FC, Key } from 'react';

/**
 * WordPress dependencies
 */
import { useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import Notice, { NoticeProps } from '@/js/components/Notice';
import {
	NOTICE_TYPES,
	NOTICE_VARIANTS,
} from '@/js/components/Notice/constants';
import CloseIcon from '@/svg/icons/close.svg';

export interface ExpressSetupStepActionsNoticeProps extends NoticeProps {
	// Milliseconds after which the notice dismisses itself, by calling the
	// dismiss button's `onClick` without an event.
	autoDismissAfter?: number;
	// Shows a new notice when it changes, such as for each later save, which
	// restarts the auto-dismiss timeout and announces the notice again.
	id?: Key;
}

const ExpressSetupStepActionsNotice: FC<
	ExpressSetupStepActionsNoticeProps
> = ( { autoDismissAfter, dismissButton, id, ...props } ) => {
	const onDismiss = dismissButton?.onClick;

	useEffect( () => {
		if ( ! autoDismissAfter || ! onDismiss ) {
			return undefined;
		}

		const timeout = setTimeout( onDismiss, autoDismissAfter );

		return () => clearTimeout( timeout );
	}, [ autoDismissAfter, onDismiss, id ] );

	return (
		<Notice
			key={ id }
			dismissButton={
				dismissButton
					? {
							ariaLabel: __( 'Close', 'google-site-kit' ),
							icon: <CloseIcon width={ 14 } height={ 14 } />,
							variant: 'icon',
							...dismissButton,
					  }
					: undefined
			}
			type={ NOTICE_TYPES.INFO_ALT_2 }
			variant={ NOTICE_VARIANTS.SIDE_PANEL }
			hideIcon
			{ ...props }
		/>
	);
};

export default ExpressSetupStepActionsNotice;
