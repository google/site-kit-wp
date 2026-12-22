/**
 * `modules/analytics-4` data store: partial data tests.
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
import { CORE_USER } from '@/js/googlesitekit/datastore/user/constants';
import { MODULE_SLUG_ANALYTICS_4 } from '@/js/modules/analytics-4/constants';
import { getPreviousDate, stringToDate } from '@/js/util';
import {
	createTestRegistry,
	freezeFetch,
	provideModules,
	provideUserAuthentication,
	untilResolved,
	waitForDefaultTimeouts,
} from '@tests/js/utils';
import { properties } from './__fixtures__';
import {
	MODULES_ANALYTICS_4,
	RESOURCE_TYPE_AUDIENCE,
	RESOURCE_TYPE_CUSTOM_DIMENSION,
	RESOURCE_TYPE_PROPERTY,
} from './constants';

const testAudience1 = {
	name: 'properties/12345/audiences/12345',
};

const testAudience2 = {
	name: 'properties/12345/audiences/67890',
};

const testCustomDimension = 'googlesitekit_post_type';

const testAudience1ResourceName = testAudience1.name;
const testAudience2ResourceName = testAudience2.name;

const accountID = '100';
const property = properties[ 0 ];

const testPropertyID = property._id;

const resourceAvailabilityDates = {
	audience: {
		[ testAudience1ResourceName ]: 20201220,
	},
	customDimension: {
		[ testCustomDimension ]: 20201221,
	},
	property: {
		[ testPropertyID ]: 20201218,
	},
};

const sampleReportEndpoint = new RegExp(
	'analytics-4/data/report\\?metrics%5B0%5D%5Bname%5D=totalUsers'
);

const saveResourceDataAvailabilityDate = new RegExp(
	'^/google-site-kit/v1/modules/analytics-4/data/save-resource-data-availability-date'
);

// TODO: use `replaceAll` instead of `replace` across the file when we upgrade our Node version.

describe( 'modules/analytics-4 partial data', () => {
	let registry;

	beforeEach( () => {
		registry = createTestRegistry();

		provideModules( registry, [
			{
				slug: MODULE_SLUG_ANALYTICS_4,
				active: true,
				connected: true,
			},
		] );

		registry.dispatch( MODULES_ANALYTICS_4 ).setSettings( {
			availableCustomDimensions: [ testCustomDimension ],
			propertyID: testPropertyID,
		} );

		registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetAudienceSettings( {
			availableAudiences: [ testAudience1, testAudience2 ],
		} );
	} );

	describe( 'selectors', () => {
		describe( 'getResourceDataAvailabilityDates', () => {
			it( 'uses a resolver to read data from _googlesitekitModulesData', async () => {
				const originalModulesData = global._googlesitekitModulesData;

				global._googlesitekitModulesData = {
					[ MODULE_SLUG_ANALYTICS_4 ]: {
						resourceAvailabilityDates,
					},
				};

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDates()
				).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getModuleData();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDates()
				).toEqual( resourceAvailabilityDates );

				global._googlesitekitModulesData = originalModulesData;
			} );
		} );

		describe( 'getResourceDataAvailabilityDate', () => {
			it( 'returns the date for the resource', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveModuleData( { resourceAvailabilityDates } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toEqual( 20201220 );
			} );

			it( 'uses a resolver to determine the date and if the date is available, saves it to server', async () => {
				fetchMock.postOnce( saveResourceDataAvailabilityDate, {
					body: true,
					status: 200,
				} );

				provideUserAuthentication( registry );
				const referenceDate = registry
					.select( CORE_USER )
					.getReferenceDate();

				const createDate = getPreviousDate( referenceDate, 30 );

				const dataAvailabilityDate = getPreviousDate(
					referenceDate,
					15
				).replace( /-/g, '' );
				const createTime = stringToDate( createDate ).toISOString();

				const mockReport = {
					rows: [
						{
							dimensionValues: [
								{
									value: dataAvailabilityDate,
								},
							],
						},
					],
				};

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetProperties( [ { ...property, createTime } ], {
						accountID,
					} );

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates,
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getPartialDataReportOptions(
						testAudience2ResourceName,
						RESOURCE_TYPE_AUDIENCE
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getPartialDataReportOptions(
					testAudience2ResourceName,
					RESOURCE_TYPE_AUDIENCE
				);

				const reportArgs = registry
					.select( MODULES_ANALYTICS_4 )
					.getPartialDataReportOptions(
						testAudience2ResourceName,
						RESOURCE_TYPE_AUDIENCE
					);

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetReport( mockReport, { options: reportArgs } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testAudience2ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate(
					testAudience2ResourceName,
					RESOURCE_TYPE_AUDIENCE
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testAudience2ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toEqual( Number( dataAvailabilityDate ) );
			} );

			it( 'uses a resolver to determine the date and if the date is not available, returns 0', async () => {
				provideUserAuthentication( registry );
				const referenceDate = registry
					.select( CORE_USER )
					.getReferenceDate();

				const createDate = getPreviousDate( referenceDate, 30 );
				const createTime = stringToDate( createDate ).toISOString();

				const mockReport = {
					rows: [
						{
							dimensionValues: [],
						},
					],
				};

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetProperties( [ { ...property, createTime } ], {
						accountID,
					} );

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveModuleData( { resourceAvailabilityDates } );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getPartialDataReportOptions(
						testAudience2ResourceName,
						RESOURCE_TYPE_AUDIENCE
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getPartialDataReportOptions(
					testAudience2ResourceName,
					RESOURCE_TYPE_AUDIENCE
				);

				const reportArgs = registry
					.select( MODULES_ANALYTICS_4 )
					.getPartialDataReportOptions(
						testAudience2ResourceName,
						RESOURCE_TYPE_AUDIENCE
					);

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetReport( mockReport, { options: reportArgs } );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testAudience2ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBeUndefined();

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate(
					testAudience2ResourceName,
					RESOURCE_TYPE_AUDIENCE
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testAudience2ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toEqual( 0 );
			} );

			describe( 'when no date is stored', () => {
				beforeEach( () => {
					fetchMock.post( saveResourceDataAvailabilityDate, {
						body: true,
						status: 200,
					} );
					provideUserAuthentication( registry );
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.setPropertyCreateTime(
							new Date( 2024, 0, 1 ).getTime()
						);
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.receiveModuleData( {
							resourceAvailabilityDates: {
								audience: {},
								customDimension: {},
								property: {},
							},
						} );
				} );

				it( 'should save the date of the first report row for the property', async () => {
					const options = registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testPropertyID,
							RESOURCE_TYPE_PROPERTY
						);
					expect( options ).toMatchObject( {
						dimensions: [ 'date', 'deviceCategory' ],
						orderby: [ { dimension: { dimensionName: 'date' } } ],
					} );
					registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
						{
							rows: [
								{
									dimensionValues: [
										{ value: '20240115' },
										{ value: 'desktop' },
									],
									metricValues: [ { value: '12' } ],
								},
								{
									dimensionValues: [
										{ value: '20240116' },
										{ value: 'desktop' },
									],
									metricValues: [ { value: '40' } ],
								},
							],
						},
						{ options }
					);

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testPropertyID,
							RESOURCE_TYPE_PROPERTY
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testPropertyID,
						RESOURCE_TYPE_PROPERTY
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testPropertyID,
								RESOURCE_TYPE_PROPERTY
							)
					).toBe( 20240115 );
					expect( fetchMock ).toHaveFetched(
						saveResourceDataAvailabilityDate,
						{
							body: {
								data: {
									resourceSlug: testPropertyID,
									resourceType: 'property',
									date: 20240115,
								},
							},
						}
					);
				} );

				it( 'should save the date of the first report row for a custom dimension', async () => {
					const options = registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					expect( options ).toMatchObject( {
						dimensionFilters: {
							'customEvent:googlesitekit_post_type': {
								filterType: 'emptyFilter',
								notExpression: true,
							},
						},
						orderby: [ { dimension: { dimensionName: 'date' } } ],
					} );
					registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
						{
							rows: [
								{
									dimensionValues: [
										{ value: '20240115' },
										{ value: 'post' },
									],
									metricValues: [ { value: '12' } ],
								},
								{
									dimensionValues: [
										{ value: '20240116' },
										{ value: 'post' },
									],
									metricValues: [ { value: '40' } ],
								},
							],
						},
						{ options }
					);

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testCustomDimension,
						RESOURCE_TYPE_CUSTOM_DIMENSION
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testCustomDimension,
								RESOURCE_TYPE_CUSTOM_DIMENSION
							)
					).toBe( 20240115 );
					expect( fetchMock ).toHaveFetched(
						saveResourceDataAvailabilityDate,
						{
							body: {
								data: {
									resourceSlug: testCustomDimension,
									resourceType: 'customDimension',
									date: 20240115,
								},
							},
						}
					);
				} );

				it( 'should return 0 and not save a date when the custom dimension report has no rows', async () => {
					const options = registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					expect( options ).toMatchObject( {
						dimensionFilters: {
							'customEvent:googlesitekit_post_type': {
								filterType: 'emptyFilter',
								notExpression: true,
							},
						},
						orderby: [ { dimension: { dimensionName: 'date' } } ],
					} );
					registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
						{
							dimensionHeaders: [
								{ name: 'date' },
								{ name: 'customEvent:googlesitekit_post_type' },
							],
							metricHeaders: [
								{ name: 'eventCount', type: 'TYPE_INTEGER' },
							],
							kind: 'analyticsData#runReport',
						},
						{ options }
					);

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testCustomDimension,
						RESOURCE_TYPE_CUSTOM_DIMENSION
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testCustomDimension,
								RESOURCE_TYPE_CUSTOM_DIMENSION
							)
					).toBe( 0 );
					expect( fetchMock ).not.toHaveFetched(
						saveResourceDataAvailabilityDate
					);
				} );

				it( 'should use the date of the first report row for a view-only user and not save it', async () => {
					provideUserAuthentication( registry, {
						authenticated: false,
					} );
					// The settings a view-only user gets have no `propertyID`.
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.setSettings( { propertyID: undefined } );
					const options = registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetReport(
						{
							rows: [
								{
									dimensionValues: [
										{ value: '20240115' },
										{ value: 'post' },
									],
									metricValues: [ { value: '12' } ],
								},
								{
									dimensionValues: [
										{ value: '20240116' },
										{ value: 'post' },
									],
									metricValues: [ { value: '40' } ],
								},
							],
						},
						{ options }
					);

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testCustomDimension,
						RESOURCE_TYPE_CUSTOM_DIMENSION
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testCustomDimension,
								RESOURCE_TYPE_CUSTOM_DIMENSION
							)
					).toBe( 20240115 );
					expect( fetchMock ).not.toHaveFetched(
						saveResourceDataAvailabilityDate
					);
				} );

				it( 'should return no date for a signed-in user when the property creation time is unknown', async () => {
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.setSettings( { propertyCreateTime: 0 } );
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.finishResolution( 'getPropertyCreateTime', [] );

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testCustomDimension,
						RESOURCE_TYPE_CUSTOM_DIMENSION
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testCustomDimension,
								RESOURCE_TYPE_CUSTOM_DIMENSION
							)
					).toBeUndefined();
				} );

				it( 'should return 0 for a view-only user when the property creation time is not stored', async () => {
					provideUserAuthentication( registry, {
						authenticated: false,
					} );
					registry
						.dispatch( MODULES_ANALYTICS_4 )
						.setSettings( { propertyCreateTime: 0 } );

					registry
						.select( MODULES_ANALYTICS_4 )
						.getResourceDataAvailabilityDate(
							testCustomDimension,
							RESOURCE_TYPE_CUSTOM_DIMENSION
						);
					await untilResolved(
						registry,
						MODULES_ANALYTICS_4
					).getResourceDataAvailabilityDate(
						testCustomDimension,
						RESOURCE_TYPE_CUSTOM_DIMENSION
					);

					expect(
						registry
							.select( MODULES_ANALYTICS_4 )
							.getResourceDataAvailabilityDate(
								testCustomDimension,
								RESOURCE_TYPE_CUSTOM_DIMENSION
							)
					).toBe( 0 );
					expect( fetchMock ).not.toHaveFetched(
						saveResourceDataAvailabilityDate
					);
				} );
			} );
		} );

		describe( 'getPartialDataReportOptions', () => {
			beforeEach( () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.setPropertyCreateTime( new Date( 2024, 0, 1 ).getTime() );
				registry.dispatch( CORE_USER ).setReferenceDate( '2024-03-28' );
			} );

			it( 'should ask for the first day with at least one user for the property', () => {
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testPropertyID,
							RESOURCE_TYPE_PROPERTY
						)
				).toEqual( {
					startDate: '2024-01-01',
					endDate: '2024-03-28',
					dimensions: [ 'date', 'deviceCategory' ],
					metrics: [ 'totalUsers' ],
					orderby: [ { dimension: { dimensionName: 'date' } } ],
					limit: 1,
					reportID:
						'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_PROPERTY',
				} );
			} );

			it( 'should ask for the first day with a value other than `(not set)` or empty for a custom dimension', () => {
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							'googlesitekit_form_id',
							RESOURCE_TYPE_CUSTOM_DIMENSION
						)
				).toEqual( {
					startDate: '2024-01-01',
					endDate: '2024-03-28',
					dimensions: [ 'date', 'customEvent:googlesitekit_form_id' ],
					dimensionFilters: {
						'customEvent:googlesitekit_form_id': {
							filterType: 'emptyFilter',
							notExpression: true,
						},
					},
					metrics: [ 'eventCount' ],
					orderby: [ { dimension: { dimensionName: 'date' } } ],
					limit: 1,
					reportID:
						'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_CUSTOM_DIMENSION',
				} );
			} );

			it( 'should ask for the first day with at least one user in the audience', () => {
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.getPartialDataReportOptions(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toEqual( {
					startDate: '2024-01-01',
					endDate: '2024-03-28',
					dimensions: [ 'date', 'audienceResourceName' ],
					dimensionFilters: {
						audienceResourceName:
							'properties/12345/audiences/12345',
					},
					metrics: [ 'totalUsers' ],
					orderby: [ { dimension: { dimensionName: 'date' } } ],
					limit: 1,
					reportID:
						'analytics-4_get-partial-data-report-options_store:selector_RESOURCE_TYPE_AUDIENCE',
				} );
			} );
		} );

		describe( 'isResourcePartialData', () => {
			it( 'requires resourceSlug to be a non-empty string', () => {
				expect( () => {
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData( '', RESOURCE_TYPE_AUDIENCE );
				} ).toThrow( 'resourceSlug must be a non-empty string.' );
			} );

			it( 'requires resourceType to be a valid resource type', () => {
				expect( () => {
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData( 'test', 'invalid' );
				} ).toThrow( 'resourceType must be a valid resource type.' );
			} );

			it( 'returns true if analytics is gathering data', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( true );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( true );
			} );

			it( 'returns true if the resource data is not available', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 0,
						},
						customDimension: {},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( true );
			} );

			it( 'returns false if the resource data availability date is earlier than the start date of selected date range', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const audience1Date = Number( startDate.replace( /-/g, '' ) );
				const audience2Date = Number(
					getPreviousDate( startDate, 1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: audience1Date,
							[ testAudience2ResourceName ]: audience2Date,
						},
						customDimension: {},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( false );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience2ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( false );
			} );

			it( 'returns true if the resource data availability date is later than the start date of selected date range', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const dataAvailabilityDate = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: dataAvailabilityDate,
						},
						customDimension: {},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( true );
			} );

			it( 'dynamically determines if the resource is in partial data based on the selected date range', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const dataAvailabilityDate = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: dataAvailabilityDate,
						},
						customDimension: {},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( true );

				registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isResourcePartialData(
							testAudience1ResourceName,
							RESOURCE_TYPE_AUDIENCE
						)
				).toBe( false );
			} );
		} );

		describe( 'isAudiencePartialData', () => {
			it( 'returns whether the given audience is in partial data', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const dataAvailabilityDate = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: dataAvailabilityDate,
						},
						customDimension: {},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudiencePartialData( testAudience1ResourceName )
				).toBe( true );

				registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudiencePartialData( testAudience1ResourceName )
				).toBe( false );
			} );
		} );

		describe( 'isCustomDimensionPartialData', () => {
			it( 'returns whether the given custom dimension is in partial data', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const dataAvailabilityDate = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {},
						customDimension: {
							[ testCustomDimension ]: dataAvailabilityDate,
						},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isCustomDimensionPartialData( testCustomDimension )
				).toBe( true );

				registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isCustomDimensionPartialData( testCustomDimension )
				).toBe( false );
			} );
		} );

		describe( 'isAudienceTilePartialData', () => {
			// A date the audience started collecting on after the range starts, so the
			// audience alone reads as partial data.
			function providePartialAudience() {
				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: Number(
								getPreviousDate( startDate, -1 ).replace(
									/-/g,
									''
								)
							),
						},
						customDimension: {},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );
			}

			it( 'should return undefined until the audience list loads', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetAudienceSettings( {} );
				providePartialAudience();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBeUndefined();
			} );

			it( 'should return undefined until the audience start date loads', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBeUndefined();
			} );

			it( 'should show the badge once the property, the audience list and the start date have loaded', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				providePartialAudience();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBe( true );
			} );

			it( 'should show no badge for a Site Kit audience', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetAudienceSettings( {
						availableAudiences: [
							{
								...testAudience1,
								audienceType: 'SITE_KIT_AUDIENCE',
							},
						],
					} );
				providePartialAudience();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBe( false );
			} );

			it( 'should show no badge while the property is still collecting data', () => {
				// The property's own badge covers the whole tile.
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( true );
				providePartialAudience();

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBe( false );
			} );
		} );

		describe( 'isAudienceTileTopContentPartialData', () => {
			// The property and the audience both finished collecting before the range
			// starts, so only the custom dimension can raise a badge.
			function provideLoadedTile( customDimensionDate ) {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 20201220,
						},
						customDimension: {
							[ testCustomDimension ]: customDimensionDate,
						},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );
			}

			it( 'should return undefined until the audience badge answers', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBeUndefined();
			} );

			it( 'should return undefined while the audience list loads, even once the property has', () => {
				// The property answers here, so only the unanswered audience badge can
				// hold this one back.
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetAudienceSettings( {} );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {},
						customDimension: {
							[ testCustomDimension ]: 20201221,
						},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isPropertyPartialData( testPropertyID )
				).toBe( false );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBeUndefined();
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBeUndefined();
			} );

			it( 'should show the badge while the post type dimension is still collecting data', () => {
				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				provideLoadedTile(
					Number(
						getPreviousDate( startDate, -1 ).replace( /-/g, '' )
					)
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBe( false );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBe( true );
			} );

			it( 'should show no badge once the post type dimension has finished collecting data', () => {
				provideLoadedTile( 20201221 );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBe( false );
			} );

			it( 'should show no badge while the property is still collecting data', () => {
				// Nothing on the tile is worth a badge of its own until the property it
				// belongs to has caught up.
				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();
				const afterStart = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 20201220,
						},
						// The dimension on its own would raise a badge here.
						customDimension: {
							[ testCustomDimension ]: afterStart,
						},
						property: { [ testPropertyID ]: afterStart },
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isPropertyPartialData( testPropertyID )
				).toBe( true );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBe( false );
			} );

			it( 'should show no badge when no property is connected', () => {
				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.setSettings( { propertyID: '' } );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {},
						// The dimension on its own would raise a badge here.
						customDimension: {
							[ testCustomDimension ]: Number(
								getPreviousDate( startDate, -1 ).replace(
									/-/g,
									''
								)
							),
						},
						property: {},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBe( false );
			} );

			it( 'should show no badge while the audience badge shows one', () => {
				// One badge per tile, and the audience's takes precedence.
				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();
				const afterStart = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: afterStart,
						},
						customDimension: {
							[ testCustomDimension ]: afterStart,
						},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBe( true );
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTileTopContentPartialData(
							testAudience1ResourceName
						)
				).toBe( false );
			} );
		} );

		describe( 'isLoadingAudienceTilePartialData', () => {
			beforeEach( () => {
				// Reading the badges reads the gathering data state, which sends off its
				// own sample report wherever a test leaves that state unknown.
				fetchMock.get( sampleReportEndpoint, { body: {} } );
			} );

			// Every date but the one under test is already in, so each case below is held
			// back by that one date alone.
			function provideDatesExcept( missing ) {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience:
							'audience' === missing
								? {}
								: { [ testAudience1ResourceName ]: 20201220 },
						customDimension:
							'customDimension' === missing
								? {}
								: { [ testCustomDimension ]: 20201221 },
						property:
							'property' === missing
								? {}
								: { [ testPropertyID ]: 20201218 },
					},
				} );
			}

			it( 'should settle for a view-only reader, who is never sent a property ID', () => {
				// What `REST_Modules_Controller` sends a view-only reader: the settings
				// arrive, but `array_intersect_key` has already dropped `propertyID`.
				// `availableAudiences` survives, being a view-only key of its own.
				const freshRegistry = createTestRegistry();
				provideModules( freshRegistry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: true,
						connected: true,
					},
				] );

				const viewOnly = freshRegistry.dispatch( MODULES_ANALYTICS_4 );

				viewOnly.receiveGetSettings( {
					availableCustomDimensions: [ testCustomDimension ],
				} );
				viewOnly.receiveGetAudienceSettings( {
					availableAudiences: [ testAudience1 ],
				} );
				viewOnly.receiveIsGatheringData( false );
				viewOnly.receiveModuleData( {
					resourceAvailabilityDates: {
						audience: { [ testAudience1ResourceName ]: 20201220 },
						customDimension: { [ testCustomDimension ]: 20201221 },
						property: {},
					},
				} );

				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );
			} );

			it( 'should wait until the property ID is known, without looking a date up for it', async () => {
				// Asking before settings load would look a date up for no property at all.
				freezeFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/analytics-4/data/settings'
					)
				);

				const freshRegistry = createTestRegistry();
				provideModules( freshRegistry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: true,
						connected: true,
					},
				] );

				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
				await waitForDefaultTimeouts();

				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.hasStartedResolution(
							'getResourceDataAvailabilityDate',
							[ undefined, 'property' ]
						)
				).toBe( false );
			} );

			it( 'should wait while the gathering data state is unknown', () => {
				// Every other input is settled — the property, the audience list and all
				// three dates — so only the gathering data state can hold this back.
				const freshRegistry = createTestRegistry();
				provideModules( freshRegistry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: true,
						connected: true,
					},
				] );
				freshRegistry.dispatch( MODULES_ANALYTICS_4 ).setSettings( {
					availableCustomDimensions: [ testCustomDimension ],
					propertyID: testPropertyID,
				} );
				freshRegistry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetAudienceSettings( {
						availableAudiences: [ testAudience1, testAudience2 ],
						availableAudiencesLastSyncedAt:
							( Date.now() - 1000 ) / 1000,
					} );
				freshRegistry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveModuleData( {
						resourceAvailabilityDates: {
							audience: {
								[ testAudience1ResourceName ]: 20201220,
							},
							customDimension: {
								[ testCustomDimension ]: 20201221,
							},
							property: { [ testPropertyID ]: 20201218 },
						},
					} );

				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.getOrSyncAvailableAudiences()
				).not.toBeUndefined();
				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBeUndefined();
				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
			} );

			it( 'should wait while the audience list is unknown', () => {
				const freshRegistry = createTestRegistry();
				provideModules( freshRegistry, [
					{
						slug: MODULE_SLUG_ANALYTICS_4,
						active: true,
						connected: true,
					},
				] );
				freshRegistry.dispatch( MODULES_ANALYTICS_4 ).setSettings( {
					availableCustomDimensions: [ testCustomDimension ],
					propertyID: testPropertyID,
				} );
				freshRegistry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				freezeFetch(
					new RegExp(
						'^/google-site-kit/v1/modules/analytics-4/data/audience-settings'
					)
				);
				freshRegistry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveModuleData( {
						resourceAvailabilityDates: {
							audience: {
								[ testAudience1ResourceName ]: 20201220,
							},
							customDimension: {
								[ testCustomDimension ]: 20201221,
							},
							property: { [ testPropertyID ]: 20201218 },
						},
					} );

				// The badge cannot tell a Site Kit audience apart without the list.
				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isAudienceTilePartialData( testAudience1ResourceName )
				).toBeUndefined();
				expect(
					freshRegistry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
			} );

			it( 'should wait on the property date alone', () => {
				provideDatesExcept( 'property' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
			} );

			it( 'should wait on the post type dimension date alone', () => {
				provideDatesExcept( 'customDimension' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
			} );

			it( 'should wait on the audience date alone', () => {
				provideDatesExcept( 'audience' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( true );
			} );

			it( 'should stop waiting once every date is in', () => {
				provideDatesExcept( null );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );
			} );

			it( 'should stop waiting when the date report fails', async () => {
				// A failed lookup is still a finished one. If the tiles waited for the
				// answer this report was going to give, they would wait for good.
				provideUserAuthentication( registry );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				const referenceDate = registry
					.select( CORE_USER )
					.getReferenceDate();
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveGetProperties(
					[
						{
							...property,
							createTime: stringToDate(
								getPreviousDate( referenceDate, 30 )
							).toISOString(),
						},
					],
					{ accountID }
				);
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 20201220,
						},
						customDimension: {},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );

				fetchMock.get(
					new RegExp(
						'^/google-site-kit/v1/modules/analytics-4/data/report'
					),
					{ body: { error: 'Bad request' }, status: 400 }
				);

				registry
					.select( MODULES_ANALYTICS_4 )
					.getResourceDataAvailabilityDate(
						testCustomDimension,
						'customDimension'
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate(
					testCustomDimension,
					'customDimension'
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );

				expect( console ).toHaveErrored();
			} );

			it( 'should stop waiting when the property has no create time', async () => {
				// Without a create time there are no report options, so the lookup ends
				// having set no date at all.
				provideUserAuthentication( registry );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetProperties(
						[ { ...property, createTime: undefined } ],
						{ accountID }
					);
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 20201220,
						},
						customDimension: {
							[ testCustomDimension ]: 20201221,
						},
						property: {},
					},
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getResourceDataAvailabilityDate(
						testPropertyID,
						'property'
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate( testPropertyID, 'property' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );
			} );

			it( 'should stop waiting on an audience that is no longer available', async () => {
				// The lookup returns early for an audience the property no longer lists.
				provideUserAuthentication( registry );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveGetAudienceSettings( {
						availableAudiences: [ testAudience2 ],
					} );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {},
						customDimension: {
							[ testCustomDimension ]: 20201221,
						},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getResourceDataAvailabilityDate(
						testAudience1ResourceName,
						RESOURCE_TYPE_AUDIENCE
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate(
					testAudience1ResourceName,
					RESOURCE_TYPE_AUDIENCE
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );
			} );

			it( 'should stop waiting on a dimension the site has never created', async () => {
				// The lookup returns early for a dimension the site does not have, so a
				// wait on its date would never end.
				provideUserAuthentication( registry );
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );
				registry.dispatch( MODULES_ANALYTICS_4 ).setSettings( {
					availableCustomDimensions: [],
				} );
				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {
							[ testAudience1ResourceName ]: 20201220,
						},
						customDimension: {},
						property: { [ testPropertyID ]: 20201218 },
					},
				} );

				registry
					.select( MODULES_ANALYTICS_4 )
					.getResourceDataAvailabilityDate(
						testCustomDimension,
						'customDimension'
					);

				await untilResolved(
					registry,
					MODULES_ANALYTICS_4
				).getResourceDataAvailabilityDate(
					testCustomDimension,
					'customDimension'
				);

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isCustomDimensionPartialData( testCustomDimension )
				).toBeUndefined();
				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isLoadingAudienceTilePartialData( [
							testAudience1ResourceName,
						] )
				).toBe( false );
			} );
		} );

		describe( 'isPropertyPartialData', () => {
			it( 'returns whether the given property is in partial data', () => {
				registry
					.dispatch( MODULES_ANALYTICS_4 )
					.receiveIsGatheringData( false );

				const { startDate } = registry
					.select( CORE_USER )
					.getDateRangeDates();

				const dataAvailabilityDate = Number(
					getPreviousDate( startDate, -1 ).replace( /-/g, '' )
				);

				registry.dispatch( MODULES_ANALYTICS_4 ).receiveModuleData( {
					resourceAvailabilityDates: {
						audience: {},
						customDimension: {},
						property: {
							[ testPropertyID ]: dataAvailabilityDate,
						},
					},
				} );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isPropertyPartialData( testPropertyID )
				).toBe( true );

				registry.dispatch( CORE_USER ).setDateRange( 'last-14-days' );

				expect(
					registry
						.select( MODULES_ANALYTICS_4 )
						.isPropertyPartialData( testPropertyID )
				).toBe( false );
			} );
		} );
	} );
} );
