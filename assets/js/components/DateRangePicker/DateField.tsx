/**
 * DateField component.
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
import { FC, FocusEvent, MouseEvent } from 'react';

/**
 * WordPress dependencies
 */
import { useCallback, useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { TextField } from 'googlesitekit-components';
import { Select, useSelect } from 'googlesitekit-data';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { formatDate, resolveDateRangeSelection } from '@/js/util/dates';
import CloseIcon from '@/svg/icons/close.svg';
import { FOCUS_TARGET_END_DATE, FOCUS_TARGET_START_DATE } from './constants';
import { useDraftDates } from './useDraftDates';

export interface DateFieldProps {
	label: string;
	value: string;
	endpoint: typeof FOCUS_TARGET_START_DATE | typeof FOCUS_TARGET_END_DATE;
}

const DateField: FC< DateFieldProps > = ( { label, value, endpoint } ) => {
	const inputRef = useRef< HTMLInputElement | HTMLTextAreaElement | null >(
		null
	);
	const [ isFocused, setIsFocused ] = useState( false );

	const { selection, setSelection, setFocusTarget } = useDraftDates();

	const referenceDate = useSelect(
		( select: Select ) => select( CORE_USER ).getReferenceDate(),
		[]
	) as string;

	const captureInput = useCallback(
		( input: HTMLInputElement | HTMLTextAreaElement | null ) => {
			inputRef.current = input;
		},
		[]
	);

	const showClearButton = isFocused && !! value;

	const onFocus = useCallback( () => {
		setFocusTarget( endpoint );
		setIsFocused( true );
	}, [ endpoint, setFocusTarget ] );

	const blurTimeoutRef = useRef< ReturnType< typeof setTimeout > >();

	useEffect( () => () => clearTimeout( blurTimeoutRef.current ), [] );

	// Focus moving between the input and its clear button stays in the field.
	// The clear button is removed only once focus has finished moving: removing
	// the focused button while the browser moves focus with Tab sends focus to
	// the page, and the panel's focus trap then moves it to the first preset.
	const onBlur = useCallback( ( event: FocusEvent< HTMLDivElement > ) => {
		const field = event.currentTarget;

		if ( field.contains( event.relatedTarget as Node | null ) ) {
			return;
		}

		clearTimeout( blurTimeoutRef.current );
		blurTimeoutRef.current = setTimeout( () => {
			if ( ! field.contains( field.ownerDocument.activeElement ) ) {
				setIsFocused( false );
			}
		} );
	}, [] );

	const onClear = useCallback( () => {
		if ( selection ) {
			const { startDate, endDate } = resolveDateRangeSelection(
				selection,
				referenceDate
			);

			setSelection( {
				type: 'custom',
				startDate:
					endpoint === FOCUS_TARGET_START_DATE ? '' : startDate,
				endDate: endpoint === FOCUS_TARGET_END_DATE ? '' : endDate,
			} );
		}

		setFocusTarget( endpoint );
		inputRef.current?.focus();
	}, [ endpoint, referenceDate, selection, setFocusTarget, setSelection ] );

	// Keep focus in the input when the clear button is pressed with a pointer.
	const preventFocusChange = useCallback( ( event: MouseEvent ) => {
		event.preventDefault();
	}, [] );

	return (
		<div
			className="googlesitekit-date-range-picker__date-field"
			onBlur={ onBlur }
		>
			<TextField
				label={ label }
				value={ formatDate( value ) }
				inputRef={ captureInput }
				// Typed dates are accepted from #13615.
				onChange={ () => {} }
				onFocus={ onFocus }
				trailingIcon={
					showClearButton ? (
						<button
							type="button"
							className="googlesitekit-date-range-picker__date-field-clear"
							aria-label={ sprintf(
								/* translators: %s: date field label, such as "Start date". */
								__( 'Clear %s', 'google-site-kit' ),
								label
							) }
							onMouseDown={ preventFocusChange }
						>
							<CloseIcon width={ 10 } height={ 10 } />
						</button>
					) : undefined
				}
				onTrailingIconSelect={ showClearButton ? onClear : undefined }
				outlined
			/>
		</div>
	);
};

export default DateField;
