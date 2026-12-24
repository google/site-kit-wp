/**
 * Reader Revenue Manager feature discovery utilities.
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
import type { Registry, Select } from 'googlesitekit-data';
import { CORE_SITE } from '@/js/googlesitekit/datastore/site/constants';
import { CORE_MODULES } from '@/js/googlesitekit/modules/datastore/constants';
import {
	EXPRESS_SETUP_ADDITIONAL_SCOPES,
	EXPRESS_SETUP_SCOPES,
} from '@/js/modules/reader-revenue-manager/components/setup/SetupMainExpress/constants';
import { MODULE_SLUG_READER_REVENUE_MANAGER } from '@/js/modules/reader-revenue-manager/constants';
import {
	type ExpressSetupCTAType,
	MODULES_READER_REVENUE_MANAGER,
} from '@/js/modules/reader-revenue-manager/datastore/constants';
import { CTA_STATES } from '@/js/modules/reader-revenue-manager/datastore/cta-types';
import type { ConfiguredCTA } from '@/js/modules/reader-revenue-manager/datastore/types';
import { getLocale } from '@/js/util';
import { EXPRESS_SETUP_CTA_TO_SUPPORT_URL_ARGS } from './constants';

export type LastActionedExpressSetups = Record< string, number | null >;

export interface ExpressSetupReauthOptions {
	additionalScopes: string[];
	redirectQueryArgs: Record< string, string >;
}

/**
 * Creates the `resolveRequirements` callback of an express setup feature's
 * incomplete setup reminder.
 *
 * Resolving the setup URL also resolves the user's authentication, which its
 * granted scopes come from.
 *
 * @since n.e.x.t
 *
 * @param ctaType Express setup CTA type.
 * @return The `resolveRequirements` callback.
 */
export function createResolveReminderRequirements(
	ctaType: ExpressSetupCTAType
) {
	return async ( { select, resolveSelect }: Registry ) => {
		await resolveSelect( CORE_MODULES ).getModules();

		const isModuleActive = select( CORE_MODULES ).isModuleActive(
			MODULE_SLUG_READER_REVENUE_MANAGER
		);

		if ( ! isModuleActive ) {
			return;
		}

		const reauthOptions = getExpressSetupReauthOptions( ctaType );

		await Promise.all( [
			resolveSelect( MODULES_READER_REVENUE_MANAGER ).getAdminReauthURL(
				reauthOptions
			),
			resolveSelect( MODULES_READER_REVENUE_MANAGER ).getSettings(),
			resolveSelect( MODULES_READER_REVENUE_MANAGER ).getUserSettings(),
		] );
	};
}

/**
 * Gets the CTA ID of the user's unfinished express setup for a CTA.
 *
 * @since n.e.x.t
 *
 * @param lastActionedExpressSetups The user's `lastActionedExpressSetups`.
 * @param ctaType                   Express setup CTA type.
 * @return The CTA ID from the user's `<cta>:<ctaID>` entry, or `undefined` when there is only a `<cta>:new` entry or none.
 */
export function getExpressSetupCTAID(
	lastActionedExpressSetups: LastActionedExpressSetups | undefined,
	ctaType: ExpressSetupCTAType
): string | undefined {
	const prefix = `${ ctaType }:`;

	const key = Object.keys( lastActionedExpressSetups || {} ).find(
		( entryKey ) =>
			entryKey.startsWith( prefix ) && entryKey !== `${ prefix }new`
	);

	return key?.slice( prefix.length );
}

/**
 * Gets the URL of the Google support page that documents an express setup's
 * CTA.
 *
 * In English, the URL opens the CTA's section of the page. Other languages
 * open the page at its top, as the section's anchor text is only in English.
 *
 * @since n.e.x.t
 *
 * @param select  Data store select function.
 * @param ctaType Express setup CTA type.
 * @return The documentation URL.
 */
export function getExpressSetupDocumentationURL(
	select: Select,
	ctaType: ExpressSetupCTAType
): string {
	const { path, hash } = EXPRESS_SETUP_CTA_TO_SUPPORT_URL_ARGS[ ctaType ];

	const isEnglish = getLocale().startsWith( 'en' );

	return select( CORE_SITE ).getGoogleSupportURL( {
		path,
		hash: isEnglish ? hash : undefined,
	} );
}

/**
 * Gets the admin reauthentication options that open an express setup.
 *
 * @since n.e.x.t
 *
 * @param ctaType   Express setup CTA type.
 * @param ctaID     Optional. The ID of the CTA for the setup to open.
 * @param queryArgs Optional. Additional query arguments for the setup screen's URL.
 * @return Options for `getAdminReauthURL()`.
 */
export function getExpressSetupReauthOptions(
	ctaType: ExpressSetupCTAType,
	ctaID?: string,
	queryArgs: Record< string, string > = {}
): ExpressSetupReauthOptions {
	return {
		additionalScopes: [
			...EXPRESS_SETUP_SCOPES,
			...EXPRESS_SETUP_ADDITIONAL_SCOPES[ ctaType ],
		],
		redirectQueryArgs: {
			...queryArgs,
			cta: ctaType,
			expressSetup: 'true',
			...( ctaID ? { ctaID } : {} ),
		},
	};
}

/**
 * Gets the URL that resumes the user's unfinished express setup.
 *
 * When the user's unfinished setup created a CTA, such as a survey draft, the
 * URL carries its ID, so the setup opens that CTA.
 *
 * @since n.e.x.t
 *
 * @param select    Data store select function.
 * @param ctaType   Express setup CTA type.
 * @param queryArgs Optional. Additional query arguments for the setup screen's URL.
 * @return The resume URL, or `undefined` while loading.
 */
export function getExpressSetupResumeURL(
	select: Select,
	ctaType: ExpressSetupCTAType,
	queryArgs?: Record< string, string >
): string | undefined {
	const lastActionedExpressSetups = getLastActionedExpressSetups( select );

	if ( lastActionedExpressSetups === undefined ) {
		return undefined;
	}

	const ctaID = getExpressSetupCTAID( lastActionedExpressSetups, ctaType );
	const reauthOptions = getExpressSetupReauthOptions(
		ctaType,
		ctaID,
		queryArgs
	);

	return select( MODULES_READER_REVENUE_MANAGER ).getAdminReauthURL(
		reauthOptions
	);
}

/**
 * Gets the URL that opens an express setup.
 *
 * `getAdminReauthURL()` leaves out the scopes the user has already granted, so
 * the user is sent through Google's permission screen only for those missing.
 *
 * @since n.e.x.t
 *
 * @param select    Data store select function.
 * @param ctaType   Express setup CTA type.
 * @param queryArgs Optional. Additional query arguments for the setup screen's URL.
 * @return The setup URL, or `undefined` while loading.
 */
export function getExpressSetupURL(
	select: Select,
	ctaType: ExpressSetupCTAType,
	queryArgs?: Record< string, string >
): string | undefined {
	const reauthOptions = getExpressSetupReauthOptions(
		ctaType,
		undefined,
		queryArgs
	);

	return select( MODULES_READER_REVENUE_MANAGER ).getAdminReauthURL(
		reauthOptions
	);
}

/**
 * Gets the user's `lastActionedExpressSetups`, without loading user settings
 * while Reader Revenue Manager is inactive.
 *
 * @since n.e.x.t
 *
 * @param select Data store select function.
 * @return The user's entries, an empty object when the module is inactive, or `undefined` while loading.
 */
export function getLastActionedExpressSetups(
	select: Select
): LastActionedExpressSetups | undefined {
	const isModuleActive = select( CORE_MODULES ).isModuleActive(
		MODULE_SLUG_READER_REVENUE_MANAGER
	);

	if ( isModuleActive === undefined ) {
		return undefined;
	}

	if ( ! isModuleActive ) {
		return {};
	}

	const userSettings = select(
		MODULES_READER_REVENUE_MANAGER
	).getUserSettings() as
		| { lastActionedExpressSetups?: LastActionedExpressSetups }
		| undefined;

	return userSettings && ( userSettings.lastActionedExpressSetups || {} );
}

/**
 * Determines whether the publication already has a CTA of an express setup's
 * type, so the setup is done.
 *
 * A draft that the user's own unfinished setup created doesn't count: the
 * user resumes the setup to finish it. Any other CTA of the type counts,
 * including a draft created in Publisher Center or by another user.
 *
 * @since n.e.x.t
 *
 * @param select  Data store select function.
 * @param ctaType Express setup CTA type.
 * @return Whether the publication has a CTA of the type, or `undefined` while module data loads.
 */
export function isExpressSetupEnabled(
	select: Select,
	ctaType: ExpressSetupCTAType
): boolean | undefined {
	const isModuleActive = select( CORE_MODULES ).isModuleActive(
		MODULE_SLUG_READER_REVENUE_MANAGER
	);

	if ( isModuleActive !== true ) {
		return isModuleActive;
	}

	const configuredCTAs = select(
		MODULES_READER_REVENUE_MANAGER
	).getConfiguredCTAs() as Record< string, ConfiguredCTA > | undefined;

	if ( configuredCTAs === undefined ) {
		return undefined;
	}

	const ctasOfType = Object.entries( configuredCTAs ).filter(
		( [ , { type } ] ) => type === ctaType
	);

	if ( ! ctasOfType.length ) {
		return false;
	}

	// User settings are needed only to tell whether a draft is the user's own.
	if (
		ctasOfType.some( ( [ , { state } ] ) => state !== CTA_STATES.DRAFT )
	) {
		return true;
	}

	const lastActionedExpressSetups = getLastActionedExpressSetups( select );

	if ( lastActionedExpressSetups === undefined ) {
		return undefined;
	}

	return ctasOfType.some(
		( [ ctaID ] ) =>
			! ( `${ ctaType }:${ ctaID }` in lastActionedExpressSetups )
	);
}

/**
 * Determines whether the user has an unfinished express setup for a CTA.
 *
 * The setup is in progress while the user's `lastActionedExpressSetups` has
 * an entry for the CTA, keyed either `<cta>:new` or `<cta>:<ctaID>`.
 *
 * @since n.e.x.t
 *
 * @param select  Data store select function.
 * @param ctaType Express setup CTA type.
 * @return Whether the setup is in progress, or `undefined` while module or user settings load.
 */
export function isExpressSetupInProgress(
	select: Select,
	ctaType: ExpressSetupCTAType
): boolean | undefined {
	const lastActionedExpressSetups = getLastActionedExpressSetups( select );

	if ( lastActionedExpressSetups === undefined ) {
		return undefined;
	}

	return Object.keys( lastActionedExpressSetups ).some( ( key ) =>
		key.startsWith( `${ ctaType }:` )
	);
}
