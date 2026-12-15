/**
 * PDFExportRoot component tests.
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
import { Registry } from 'googlesitekit-data';
import { CORE_PDF } from '@/js/googlesitekit/datastore/pdf/constants';
import { CORE_UI } from '@/js/googlesitekit/datastore/ui/constants';
import { DAY_IN_SECONDS } from '@/js/util';
import { surveyTriggerEndpoint } from '@tests/js/mock-survey-endpoints';
import {
	act,
	createTestRegistry,
	fireEvent,
	render,
	waitFor,
} from '@tests/js/test-utils';
import {
	PDF_DOWNLOAD_PANEL_OPENED_KEY,
	PDF_EXPORT_DOWNLOADED_ITEM_SLUG,
	PDF_EXPORT_DOWNLOADED_SURVEY_TRIGGER_ID,
	PDF_EXPORT_PANEL_OPENED_ITEM_SLUG,
} from './constants';
import { PDFExportOrchestratorProps } from './PDFExportOrchestrator';
import PDFExportRoot from './PDFExportRoot';
import { expectSurveyTriggerFetch, setupSurveyTriggerTest } from './test-utils';

const mockLoadPDFExportOrchestrator = jest.fn();

// A throw from the factory rejects the `import()` of the orchestrator, as a
// failed load of its code does.
jest.mock( './PDFExportOrchestrator', () => mockLoadPDFExportOrchestrator() );

describe( 'PDFExportRoot', () => {
	let registry: Registry;

	beforeEach( () => {
		// Jest keeps the module the orchestrator's mock factory returns, so
		// `jest.resetModules()` makes each test's `import()` call the factory again.
		// `mockReset()` clears the recorded calls, and any `mockReturnValueOnce()` or
		// `mockImplementationOnce()` value an earlier test didn't use.
		jest.resetModules();
		mockLoadPDFExportOrchestrator.mockReset();
		registry = createTestRegistry();
	} );

	/**
	 * Starts an export, and unmounts the root before the `import()` of the
	 * orchestrator finishes.
	 *
	 * @since n.e.x.t
	 *
	 * @return {Promise} Resolves once that `import()` calls the mock's factory.
	 */
	async function unmountWhileTheOrchestratorLoads() {
		const { unmount, waitForRegistry } = render( <PDFExportRoot />, {
			registry,
		} );
		await waitForRegistry();

		act( () => {
			registry.dispatch( CORE_PDF ).startExporting();
		} );
		unmount();

		await waitFor( () =>
			expect( mockLoadPDFExportOrchestrator ).toHaveBeenCalledTimes( 1 )
		);
	}

	it( 'should send the survey trigger for a user who downloaded a PDF report', async () => {
		setupSurveyTriggerTest( registry, [
			PDF_EXPORT_PANEL_OPENED_ITEM_SLUG,
			PDF_EXPORT_DOWNLOADED_ITEM_SLUG,
		] );

		render( <PDFExportRoot />, { registry } );

		await expectSurveyTriggerFetch(
			PDF_EXPORT_DOWNLOADED_SURVEY_TRIGGER_ID,
			DAY_IN_SECONDS
		);

		expect( fetchMock ).toHaveFetchedTimes( 1, surveyTriggerEndpoint );
	} );

	it( 'should show the error snackbar when the PDF report code fails to load', async () => {
		setupSurveyTriggerTest( registry );
		mockLoadPDFExportOrchestrator.mockImplementationOnce( () => {
			throw new Error( 'Loading chunk 397 failed.' );
		} );

		const { getByRole, getByText, waitForRegistry } = render(
			<PDFExportRoot />,
			{ registry }
		);
		await waitForRegistry();

		act( () => {
			registry.dispatch( CORE_PDF ).startExporting();
		} );

		await waitFor( () =>
			expect( registry.select( CORE_PDF ).getStatus() ).toBe( 'error' )
		);

		expect( registry.select( CORE_PDF ).isExporting() ).toBe( false );
		expect(
			getByText( 'There was a problem generating your report' )
		).toBeInTheDocument();
		expect( getByRole( 'button', { name: 'Retry' } ) ).toBeInTheDocument();
	} );

	it( 'should reopen the panel with the previous selection on Retry, then export again', async () => {
		setupSurveyTriggerTest( registry );
		registry.dispatch( CORE_PDF ).setSelection( {
			contextSlugs: [ 'mainDashboardContent' ],
			widgetSlugs: [],
		} );
		mockLoadPDFExportOrchestrator
			.mockImplementationOnce( () => {
				throw new Error( 'Loading chunk 397 failed.' );
			} )
			.mockReturnValueOnce( {
				__esModule: true,
				default: function MockPDFExportOrchestrator( {
					onComplete,
				}: PDFExportOrchestratorProps ) {
					return (
						<button onClick={ onComplete }>
							Finish the export
						</button>
					);
				},
			} );

		const { findByRole, queryByRole, waitForRegistry } = render(
			<PDFExportRoot />,
			{ registry }
		);
		await waitForRegistry();

		act( () => {
			registry.dispatch( CORE_PDF ).startExporting();
		} );

		fireEvent.click( await findByRole( 'button', { name: 'Retry' } ) );

		expect(
			registry.select( CORE_UI ).getValue( PDF_DOWNLOAD_PANEL_OPENED_KEY )
		).toBe( true );
		expect( registry.select( CORE_PDF ).getSelection() ).toEqual( {
			contextSlugs: [ 'mainDashboardContent' ],
			widgetSlugs: [],
		} );

		act( () => {
			registry.dispatch( CORE_PDF ).startExporting();
		} );

		fireEvent.click(
			await findByRole( 'button', { name: 'Finish the export' } )
		);

		expect( registry.select( CORE_PDF ).isExporting() ).toBe( false );
		expect(
			queryByRole( 'button', { name: 'Finish the export' } )
		).not.toBeInTheDocument();
	} );

	it( 'should not set the error status or finish the export when the PDF report code fails to load after the root unmounts', async () => {
		setupSurveyTriggerTest( registry );
		mockLoadPDFExportOrchestrator.mockImplementationOnce( () => {
			throw new Error( 'Loading chunk 397 failed.' );
		} );

		await unmountWhileTheOrchestratorLoads();

		expect( registry.select( CORE_PDF ).getStatus() ).toBe( 'idle' );
		expect( registry.select( CORE_PDF ).isExporting() ).toBe( true );
	} );

	it( 'should not set state when the PDF report code loads after the root unmounts', async () => {
		setupSurveyTriggerTest( registry );
		mockLoadPDFExportOrchestrator.mockReturnValueOnce( {
			__esModule: true,
			default: () => null,
		} );

		await unmountWhileTheOrchestratorLoads();

		// Fails if the root sets its state after it unmounts. React logs such
		// a call as an error.
		expect( console ).not.toHaveErrored();
	} );
} );
