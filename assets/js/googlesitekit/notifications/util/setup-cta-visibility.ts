/**
 * Setup CTA visibility helper.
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
 * Internal dependencies
 */
import { Registry, Select } from 'googlesitekit-data';
import { isFeatureIncompleteSetupReminderKey } from '@/js/googlesitekit/datastore/feature-discovery/utils';
import {
	CORE_USER,
	INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG,
} from '@/js/googlesitekit/datastore/user/constants';
import {
	ACTIVATE_ANALYTICS_NOTIFICATION,
	NOTIFICATION_GROUPS,
} from '@/js/googlesitekit/notifications/constants';
import { CORE_NOTIFICATIONS } from '@/js/googlesitekit/notifications/datastore/constants';

/**
 * Determines whether a setup notification is first in the header queue.
 *
 * The setup notifications are the "Set up Analytics" banner and the
 * incomplete-setup reminders. Nothing else from the setup CTAs or the setup
 * modals is shown alongside them.
 *
 * @since n.e.x.t
 *
 * @param {Function} select      Data store select function.
 * @param {string}   viewContext Current view context.
 * @return {boolean} True when a setup notification is first in the header queue, false otherwise.
 */
export function isSetupHeaderNotificationFirst(
	select: Select,
	viewContext: string
): boolean {
	const queuedHeaderNotifications = select(
		CORE_NOTIFICATIONS
	).getQueuedNotifications( viewContext, NOTIFICATION_GROUPS.DEFAULT );

	const firstHeaderNotificationID =
		queuedHeaderNotifications?.[ 0 ]?.id || '';

	return (
		firstHeaderNotificationID === ACTIVATE_ANALYTICS_NOTIFICATION ||
		isFeatureIncompleteSetupReminderKey( firstHeaderNotificationID )
	);
}

/**
 * Determines whether the setup CTAs and feature introduction overlays should be hidden.
 *
 * They stay hidden on the first dashboard landing so they don't stack on top of the
 * setup notifications that are already competing for the user's attention there.
 * They also wait while a setup modal, such as the Welcome modal or the Feature
 * Discovery Hub callout, is queued, and while the setup modals queue is still
 * resolving: it reads as empty while it fills.
 *
 * @since 1.187.0
 * @since n.e.x.t Hides the setup CTAs while a setup modal is queued or the setup modals queue is resolving.
 *
 * @param {Function} select      Data store select function.
 * @param {string}   viewContext Current view context.
 * @return {boolean} True when the setup CTAs should be hidden, false otherwise.
 */
export function shouldHideSetupCTAs(
	select: Select,
	viewContext: string
): boolean {
	const initialSetupNotificationTimeoutDismissed = select(
		CORE_USER
	).isItemDismissed( INITIAL_SETUP_NOTIFICATION_TIMEOUT_SLUG );

	const setupModalsQueueArgs = [
		viewContext,
		NOTIFICATION_GROUPS.SETUP_MODALS,
	];
	const queuedSetupModals = select(
		CORE_NOTIFICATIONS
	).getQueuedNotifications( ...setupModalsQueueArgs );
	const hasSetupModalsQueueResolved = select(
		CORE_NOTIFICATIONS
	).hasFinishedResolution( 'getQueuedNotifications', setupModalsQueueArgs );

	return (
		initialSetupNotificationTimeoutDismissed ||
		isSetupHeaderNotificationFirst( select, viewContext ) ||
		queuedSetupModals?.length > 0 ||
		! hasSetupModalsQueueResolved
	);
}

/**
 * Builds a `checkRequirements` callback that keeps a notification out of the
 * queue while the setup CTAs are hidden.
 *
 * Only notifications in the `SETUP_CTAS` group can use it. It waits for the
 * `DEFAULT` and `SETUP_MODALS` queues to resolve, so a notification in either
 * of those groups would leave its queue waiting on itself, and it would never
 * resolve.
 *
 * @since 1.187.0
 * @since n.e.x.t Also waits for the setup modals queue.
 *
 * @return {Function} Callback resolving to `true` when the setup CTAs are shown.
 */
export function requireSetupCTAsNotHidden() {
	return async (
		{ select, resolveSelect }: Registry,
		viewContext: string
	): Promise< boolean > => {
		// The selectors `shouldHideSetupCTAs()` reads report `undefined` until
		// they resolve, which would otherwise read as "nothing to hide" and let
		// the overlay through on the very load it is meant to stay off.
		await Promise.all( [
			resolveSelect( CORE_USER ).getDismissedItems(),
			resolveSelect( CORE_NOTIFICATIONS ).getQueuedNotifications(
				viewContext,
				NOTIFICATION_GROUPS.DEFAULT
			),
			resolveSelect( CORE_NOTIFICATIONS ).getQueuedNotifications(
				viewContext,
				NOTIFICATION_GROUPS.SETUP_MODALS
			),
		] );

		return ! shouldHideSetupCTAs( select as Select, viewContext );
	};
}

/**
 * Builds a `checkRequirements` callback that keeps a notification out of the
 * queue while a setup notification is first in the header queue.
 *
 * Only notifications in the `SETUP_CTAS` and `SETUP_MODALS` groups can use it.
 * It waits for the `DEFAULT` queue to resolve, so a notification in the
 * `DEFAULT` group would leave that queue waiting on itself, and it would never
 * resolve.
 *
 * @since n.e.x.t
 *
 * @return {Function} Callback resolving to `true` when no setup notification is first in the header queue.
 */
export function requireNoSetupHeaderNotification() {
	return async (
		{ select, resolveSelect }: Registry,
		viewContext: string
	): Promise< boolean > => {
		await resolveSelect( CORE_NOTIFICATIONS ).getQueuedNotifications(
			viewContext,
			NOTIFICATION_GROUPS.DEFAULT
		);

		return ! isSetupHeaderNotificationFirst(
			select as Select,
			viewContext
		);
	};
}
