/**
 * DateRangePickerPanel component.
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
import FocusTrap from 'focus-trap-react';
import {
	CSSProperties,
	FC,
	RefObject,
	useCallback,
	useRef,
	useState,
} from 'react';
import { useClickAway } from 'react-use';

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';
import { ESCAPE } from '@wordpress/keycodes';

/**
 * Internal dependencies
 */
import { Button } from '@/js/googlesitekit-components';
import { useKeyCodesInside } from '@/js/hooks/useKeyCodesInside';
import {
	DATE_RANGE_PICKER_MONTH_OPTION_CLASS,
	DATE_RANGE_PICKER_PANEL_ID,
	DATE_RANGE_PICKER_PANEL_MIN_HEIGHT,
	DATE_RANGE_PICKER_PANEL_WIDTH,
} from './constants';
import DateFields from './DateFields';
import PresetRail from './PresetRail';

interface DateRangePickerPanelProps {
	anchorTop: number;
	anchorLeft: number;
	isApplyDisabled?: boolean;
	triggerWrapperRef: RefObject< Element | null >;
	onApply: () => void;
	onClose: () => void;
}

const DateRangePickerPanel: FC< DateRangePickerPanelProps > = ( {
	anchorTop,
	anchorLeft,
	isApplyDisabled = false,
	triggerWrapperRef,
	onApply,
	onClose,
} ) => {
	const panelRef = useRef< HTMLDivElement >( null );
	const [ focusTrapContainers, setFocusTrapContainers ] = useState<
		HTMLElement[] | undefined // eslint-disable-line sitekit/acronym-case -- Native DOM type name.
	>();

	// The month select's menu is rendered at the end of the document, outside
	// the panel, so it joins the focus trap as a second container. The menu is
	// mounted after the panel, so it is looked up when focus moves in the panel,
	// which happens before the menu can open.
	const addMonthMenuToFocusTrap = useCallback( () => {
		if ( focusTrapContainers ) {
			return;
		}

		const monthMenu = document
			.querySelector( `.${ DATE_RANGE_PICKER_MONTH_OPTION_CLASS }` )
			// eslint-disable-next-line sitekit/acronym-case -- Native DOM type name.
			?.closest< HTMLElement >( '.mdc-select__menu' );

		if ( panelRef.current && monthMenu ) {
			setFocusTrapContainers( [ panelRef.current, monthMenu ] );
		}
	}, [ focusTrapContainers ] );

	useClickAway( panelRef, ( event ) => {
		const target = event.target as Element;

		// Pressing the trigger toggles the panel, so leave that to its own
		// handler. Choosing a month happens in the month select's menu, which
		// is outside the panel.
		if (
			triggerWrapperRef.current?.contains( target ) ||
			target.closest?.( '.mdc-select__menu' )
		) {
			return;
		}

		onClose();
	} );

	useKeyCodesInside( [ ESCAPE ], panelRef, onClose );

	return (
		<FocusTrap
			containerElements={ focusTrapContainers }
			focusTrapOptions={ {
				allowOutsideClick: () => true,
				fallbackFocus: () => panelRef.current || document.body,
			} }
		>
			<div
				ref={ panelRef }
				id={ DATE_RANGE_PICKER_PANEL_ID }
				onFocus={ addMonthMenuToFocusTrap }
				className="googlesitekit-date-range-picker__panel"
				role="dialog"
				aria-modal="true"
				aria-label={ __( 'Select date range', 'google-site-kit' ) }
				tabIndex={ -1 }
				style={
					{
						'--googlesitekit-date-picker-panel-width': `${ DATE_RANGE_PICKER_PANEL_WIDTH }px`,
						'--googlesitekit-date-picker-panel-min-height': `${ DATE_RANGE_PICKER_PANEL_MIN_HEIGHT }px`,
						'--googlesitekit-date-picker-panel-top': `${ anchorTop }px`,
						'--googlesitekit-date-picker-panel-left': `${ anchorLeft }px`,
					} as CSSProperties
				}
			>
				<div className="googlesitekit-date-range-picker__rail">
					<PresetRail />
				</div>
				<div className="googlesitekit-date-range-picker__calendar-pane">
					<DateFields />
					<div className="googlesitekit-date-range-picker__calendar" />
					<div className="googlesitekit-date-range-picker__footer">
						{ /* @ts-expect-error - The `Button` component is not typed yet. */ }
						<Button onClick={ onClose } tertiary>
							{ __( 'Cancel', 'google-site-kit' ) }
						</Button>
						{ /* @ts-expect-error - The `Button` component is not typed yet. */ }
						<Button
							onClick={ onApply }
							disabled={ isApplyDisabled }
						>
							{ __( 'Apply', 'google-site-kit' ) }
						</Button>
					</div>
				</div>
			</div>
		</FocusTrap>
	);
};

export default DateRangePickerPanel;
