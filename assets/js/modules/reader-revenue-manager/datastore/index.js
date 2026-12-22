/**
 * `modules/reader-revenue-manager` data store.
 *
 * Site Kit by Google, Copyright 2024 Google LLC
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
import { combineStores } from 'googlesitekit-data';
import baseModuleStore from './base';
import { MODULES_READER_REVENUE_MANAGER } from './constants';
import ctas from './ctas';
import expressSetup from './express-setup';
import publications from './publications';
import service from './service';
import surveyQuestionCatalog from './survey-question-catalog';
import termsOfService from './terms-of-service';
import userSettings from './user-settings';
import viewOnSite from './view-on-site';

const store = combineStores(
	baseModuleStore,
	ctas,
	expressSetup,
	publications,
	service,
	surveyQuestionCatalog,
	termsOfService,
	userSettings,
	viewOnSite
);

export const initialState = store.initialState;
export const actions = store.actions;
export const controls = store.controls;
export const reducer = store.reducer;
export const resolvers = store.resolvers;
export const selectors = store.selectors;

export function registerStore( registry ) {
	registry.registerStore( MODULES_READER_REVENUE_MANAGER, store );
}

export default store;
