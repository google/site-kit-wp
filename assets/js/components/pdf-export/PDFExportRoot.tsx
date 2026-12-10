/**
 * PDF export root: hosts the report snackbars and the survey triggers, and
 * mounts the orchestrator while a PDF export runs.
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
import { Fragment, useCallback, useEffect, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { Select, useDispatch, useSelect } from 'googlesitekit-data';
import { PDF_DOWNLOAD_PANEL_OPENED_KEY } from '@/js/components/pdf-export/constants';
import { CORE_PDF } from '@/js/googlesitekit/datastore/pdf/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { PDFExportOrchestratorProps } from './PDFExportOrchestrator';
import PDFExportSurveyTriggers from './PDFExportSurveyTriggers';
import PDFReportSnackbarHost from './PDFReportSnackbarHost';

const PDFExportRoot: FC = () => {
	const isExporting = useSelect(
		( select: Select ) => select( CORE_PDF ).isExporting(),
		[]
	);

	const { setStatus, finishExporting } = useDispatch( CORE_PDF );
	const { setValue } = useDispatch( CORE_UI );

	const [ PDFExportOrchestrator, setPDFExportOrchestrator ] =
		useState< FC< PDFExportOrchestratorProps > | null >( null );

	// `lazy()` would throw a failed load's error while rendering, so the root
	// `ErrorHandler` would replace the page. `lazy()` also keeps that error
	// for every later export.
	useEffect( () => {
		if ( ! isExporting ) {
			return undefined;
		}

		let ignore = false;

		async function loadPDFExportOrchestrator() {
			try {
				const orchestratorModule = await import(
					/* webpackChunkName: "googlesitekit-vendor-lazy-pdf" */
					'./PDFExportOrchestrator'
				);

				if ( ! ignore ) {
					// React calls a function passed to a state setter, so an arrow
					// function returns the component.
					setPDFExportOrchestrator(
						() => orchestratorModule.default
					);
				}
			} catch {
				if ( ! ignore ) {
					setStatus( 'error' );
					finishExporting();
				}
			}
		}

		loadPDFExportOrchestrator();

		return () => {
			ignore = true;
		};
	}, [ isExporting, setStatus, finishExporting ] );

	// Re-opens the side sheet panel (the same panel toggled by the dashboard
	// header's download icon button) so the user can retry the export with
	// their previous selection preserved.
	const openPanel = useCallback( () => {
		setValue( PDF_DOWNLOAD_PANEL_OPENED_KEY, true );
	}, [ setValue ] );

	return (
		<Fragment>
			<PDFReportSnackbarHost onRetry={ openPanel } />
			<PDFExportSurveyTriggers />
			{ isExporting && PDFExportOrchestrator && (
				<PDFExportOrchestrator onComplete={ finishExporting } />
			) }
		</Fragment>
	);
};

export default PDFExportRoot;
