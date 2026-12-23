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
import { ChangeEvent, FC, FocusEvent, KeyboardEvent, MouseEvent } from 'react';

/**
 * WordPress dependencies
 */
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { TextField } from 'googlesitekit-components';
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { CORE_FORMS } from '@/js/googlesitekit/datastore/forms/constants';
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import useFormValue from '@/js/hooks/useFormValue';
import { formatDate, resolveDateRangeSelection } from '@/js/util/dates';
import { getLocale } from '@/js/util/i18n';
import CloseIcon from '@/svg/icons/close.svg';
import {
	FOCUS_TARGET_END_DATE,
	FOCUS_TARGET_START_DATE,
	FORM_DATE_RANGE_PICKER,
	FORM_KEY_END_DATE_INVALID,
	FORM_KEY_FOCUS_TARGET,
	FORM_KEY_SELECTION,
	FORM_KEY_START_DATE_INVALID,
	FORM_KEY_VISIBLE_MONTH,
} from './constants';
import {
	createDateInputMatcher,
	foldDateInput,
} from './createDateInputMatcher';
import { useDraftDates } from './useDraftDates';

const CLEAR_BUTTON_CLASS_NAME =
	'googlesitekit-date-range-picker__date-field-clear';

export interface DateFieldProps {
	label: string;
	value: string;
	endpoint: typeof FOCUS_TARGET_START_DATE | typeof FOCUS_TARGET_END_DATE;
}

const DateField: FC< DateFieldProps > = ( { label, value, endpoint } ) => {
	const fieldRef = useRef< HTMLDivElement >( null );
	const inputRef = useRef< HTMLInputElement | HTMLTextAreaElement | null >(
		null
	);

	// The text being typed, or `null` while the field shows the draft's date.
	const [ inputText, setInputText ] = useState< string | null >( null );

	const invalidKey =
		endpoint === FOCUS_TARGET_START_DATE
			? FORM_KEY_START_DATE_INVALID
			: FORM_KEY_END_DATE_INVALID;
	const [ isInvalid, setIsInvalid ] = useFormValue< boolean >(
		FORM_DATE_RANGE_PICKER,
		invalidKey
	);

	const { selection, setSelection, setFocusTarget } = useDraftDates();

	const referenceDate = useSelect(
		( select: Select ) => select( CORE_USER ).getReferenceDate(),
		[]
	) as string;
	const earliestSelectableDate = useSelect(
		( select: Select ) => select( CORE_USER ).getEarliestSelectableDate(),
		[]
	) as string;
	const latestSelectableDate = useSelect(
		( select: Select ) => select( CORE_USER ).getLatestSelectableDate(),
		[]
	) as string;

	const { setValues } = useDispatch( CORE_FORMS );

	// Any other change to the draft replaces what was typed. This watches the
	// selection because a preset can have the same dates as the custom range
	// it replaces.
	const previousSelectionRef = useRef( selection );
	useEffect( () => {
		if ( previousSelectionRef.current === selection ) {
			return;
		}

		previousSelectionRef.current = selection;
		setInputText( null );
		setIsInvalid( false );
	}, [ selection, setIsInvalid ] );

	// Choosing the preset or month the draft already holds clears the error
	// without changing the selection.
	useEffect( () => {
		if ( ! isInvalid ) {
			setInputText( null );
		}
	}, [ isInvalid ] );

	const resolveInputText = useCallback( () => {
		if ( inputText === null || ! selection ) {
			return;
		}

		const locale = getLocale();

		if ( ! foldDateInput( inputText, locale ) ) {
			setInputText( null );
			setIsInvalid( false );
			return;
		}

		const typedDate = createDateInputMatcher(
			locale,
			earliestSelectableDate,
			latestSelectableDate
		)( inputText );

		if ( ! typedDate ) {
			setIsInvalid( true );
			return;
		}

		const range = {
			...resolveDateRangeSelection( selection, referenceDate ),
			[ endpoint ]: typedDate,
		};
		const isInverted =
			!! range.startDate &&
			!! range.endDate &&
			range.startDate > range.endDate;
		const otherEndpoint =
			endpoint === FOCUS_TARGET_START_DATE
				? FOCUS_TARGET_END_DATE
				: FOCUS_TARGET_START_DATE;

		if ( isInverted ) {
			range[ otherEndpoint ] = '';
		}

		setValues( FORM_DATE_RANGE_PICKER, {
			[ FORM_KEY_SELECTION ]: { type: 'custom', ...range },
			[ FORM_KEY_VISIBLE_MONTH ]: typedDate.slice( 0, 7 ),
			[ invalidKey ]: false,
			...( isInverted && { [ FORM_KEY_FOCUS_TARGET ]: otherEndpoint } ),
		} );
		setInputText( null );
	}, [
		earliestSelectableDate,
		endpoint,
		inputText,
		invalidKey,
		latestSelectableDate,
		referenceDate,
		selection,
		setIsInvalid,
		setValues,
	] );

	// Lets the delayed call in `onBlur` use the latest text and draft.
	const resolveInputTextRef = useRef( resolveInputText );
	useEffect( () => {
		resolveInputTextRef.current = resolveInputText;
	}, [ resolveInputText ] );

	const captureInput = useCallback(
		( input: HTMLInputElement | HTMLTextAreaElement | null ) => {
			inputRef.current = input;
		},
		[]
	);

	const fieldText = inputText ?? formatDate( value );

	// The clear button is only visible while focus is in the field, but it
	// stays in the document so that Shift+Tab can reach it from outside.
	const hasClearButton = !! fieldText && ! isInvalid;

	const onChange = useCallback(
		( event: ChangeEvent< HTMLInputElement > ) =>
			setInputText( event.target.value ),
		[]
	);

	const onKeyDown = useCallback(
		( event: KeyboardEvent< HTMLInputElement > ) => {
			if ( event.key === 'Enter' ) {
				resolveInputText();
			}
		},
		[ resolveInputText ]
	);

	const onFocus = useCallback( () => {
		setFocusTarget( endpoint );
	}, [ endpoint, setFocusTarget ] );

	const resolveTimeoutRef = useRef< ReturnType< typeof setTimeout > >();

	useEffect( () => () => clearTimeout( resolveTimeoutRef.current ), [] );

	const isClearButtonFocusedRef = useRef( false );

	const onClearButtonFocus = useCallback( () => {
		isClearButtonFocusedRef.current = true;
	}, [] );

	// A date typed in the other field can empty this one, which removes the
	// clear button. Keep focus in the field if the button had it.
	useLayoutEffect( () => {
		if ( ! hasClearButton && isClearButtonFocusedRef.current ) {
			isClearButtonFocusedRef.current = false;
			inputRef.current?.focus();
		}
	}, [ hasClearButton ] );

	const onBlur = useCallback(
		( event: FocusEvent< HTMLInputElement | HTMLButtonElement > ) => {
			const nextElement = event.relatedTarget as Element | null;

			isClearButtonFocusedRef.current = false;

			// Focus moving between the input and its clear button stays in the
			// field.
			if ( fieldRef.current?.contains( nextElement ) ) {
				return;
			}

			// Resolving can remove a clear button, and removing one while focus
			// is moving from or to it loses focus. Wait for the move to finish.
			if (
				event.target !== inputRef.current ||
				nextElement?.classList?.contains( CLEAR_BUTTON_CLASS_NAME )
			) {
				clearTimeout( resolveTimeoutRef.current );
				resolveTimeoutRef.current = setTimeout( () =>
					resolveInputTextRef.current()
				);
				return;
			}

			// Otherwise resolve immediately, so that Apply uses the typed date
			// when clicking it is what moves focus.
			resolveInputText();
		},
		[ resolveInputText ]
	);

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
			ref={ fieldRef }
			className="googlesitekit-date-range-picker__date-field"
		>
			<TextField
				label={ label }
				value={ fieldText }
				inputRef={ captureInput }
				onChange={ onChange }
				onKeyDown={ onKeyDown }
				onFocus={ onFocus }
				onBlur={ onBlur }
				errorMessage={
					isInvalid
						? sprintf(
								/* translators: 1: earliest date that can be selected, 2: latest date that can be selected. */
								__(
									'Enter a date between %1$s and %2$s',
									'google-site-kit'
								),
								formatDate( earliestSelectableDate ),
								formatDate( latestSelectableDate )
						  )
						: undefined
				}
				trailingIcon={
					hasClearButton ? (
						<button
							type="button"
							className={ CLEAR_BUTTON_CLASS_NAME }
							aria-label={ sprintf(
								/* translators: %s: date field label, such as "Start date". */
								__( 'Clear %s', 'google-site-kit' ),
								label
							) }
							onMouseDown={ preventFocusChange }
							onFocus={ onClearButtonFocus }
							onBlur={ onBlur }
						>
							<CloseIcon width={ 10 } height={ 10 } />
						</button>
					) : undefined
				}
				onTrailingIconSelect={ hasClearButton ? onClear : undefined }
				outlined
			/>
		</div>
	);
};

export default DateField;
