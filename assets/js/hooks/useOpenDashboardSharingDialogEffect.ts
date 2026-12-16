/**
 * Open Dashboard Sharing Dialog hook.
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
import { useMount } from 'react-use';

/**
 * Internal dependencies
 */
import { useDispatch } from 'googlesitekit-data';
import { SETTINGS_DIALOG } from '@/js/components/dashboard-sharing/DashboardSharingSettings/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import useQueryArg from '@/js/hooks/useQueryArg';

/**
 * Opens the dashboard sharing dialog when the page is loaded with the
 * `panel=dashboard-sharing` query argument, and removes the argument.
 *
 * @since 1.194.0
 *
 * @return {void}
 */
export default function useOpenDashboardSharingDialogEffect(): void {
	const [ panel, setPanel ] = useQueryArg( 'panel' );
	const { setValue } = useDispatch( CORE_UI );

	useMount( () => {
		if ( panel === 'dashboard-sharing' ) {
			setValue( SETTINGS_DIALOG, true );
			setPanel( undefined );
		}
	} );
}
