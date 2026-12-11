/**
 * Internal dependencies
 */
import { fail, siteSecrets } from '../lib/config.js';
import { findValue, parseJSON } from '../lib/instawp.js';
import { throwIfCancelled } from '../lib/process.js';
import { siteContext } from '../lib/site.js';
import { NO_INPUT, addStep, requireRun, save, state } from './utils.js';

const STEP = 'Create the test site';

/**
 * Creates the InstaWP site.
 *
 * @since n.e.x.t
 *
 * @param {Object}      context             What the steps share.
 * @param {Function}    context.instawp     Runs the InstaWP CLI.
 * @param {string}      context.siteName    The InstaWP site name.
 * @param {AbortSignal} context.signal      Cancels the step.
 * @param {Function}    context.progress    Reports progress to the client.
 * @param {Function}    context.failWithLog Throws, pointing to the CLI's log.
 * @return {Promise<string>} The site's address, without a trailing slash.
 */
async function createSite( {
	instawp,
	siteName,
	signal,
	progress,
	failWithLog,
} ) {
	progress(
		`Creating the InstaWP site ${ siteName }. This takes a minute or two.`
	);

	const created = await instawp(
		[ 'create', '--name', siteName, '--temporary', '--json' ],
		{ signal }
	);
	throwIfCancelled( signal );
	if ( created.code !== 0 ) {
		failWithLog( 'Creating the InstaWP site failed.' );
	}

	let url = findValue( parseJSON( created.stdout ), [
		'url',
		'wp_url',
		'site_url',
	] );
	if ( ! url ) {
		failWithLog( "The InstaWP CLI did not return the site's address." );
	}
	if ( ! /^https?:\/\//.test( url ) ) {
		url = `https://${ url }`;
	}
	return url.replace( /\/+$/, '' );
}

/**
 * Installs and activates Site Kit and the Site Kit Tester on the site.
 *
 * @since n.e.x.t
 *
 * @param {Object} context   What the steps share, as for createSite().
 * @param {string} pluginURL The Site Kit zip's address.
 * @param {string} testerURL The Site Kit Tester zip's address.
 */
async function installPlugins( context, pluginURL, testerURL ) {
	const { instawp, siteName, signal, progress, failWithLog } = context;
	progress( 'Installing Site Kit and the Site Kit Tester.' );
	for ( const [ label, zip ] of [
		[ 'Site Kit', pluginURL ],
		[ 'the Site Kit Tester', testerURL ],
	] ) {
		const installed = await instawp(
			[
				'wp',
				siteName,
				'plugin',
				'install',
				zip,
				'--activate',
				'--force',
			],
			{ signal }
		);
		throwIfCancelled( signal );
		if ( installed.code !== 0 ) {
			failWithLog(
				`Installing ${ label } failed. Check its download address in the extension's settings or SITE_KIT_QA_*_ZIP_URL.`
			);
		}
	}
}

/**
 * Sets the site to expire at the end of tomorrow, so test sites do not
 * linger. InstaWP takes a date, not a time.
 *
 * @since n.e.x.t
 *
 * @param {Object} context What the site tools share.
 * @return {Promise<string>} A line for the agent: the expiry date, or why it was not set.
 */
async function expireTomorrow( context ) {
	const { instawp, siteName, signal } = context;
	const tomorrow = new Date( Date.now() + 24 * 60 * 60 * 1000 );
	const day = [
		tomorrow.getFullYear(),
		String( tomorrow.getMonth() + 1 ).padStart( 2, '0' ),
		String( tomorrow.getDate() ).padStart( 2, '0' ),
	].join( '-' );
	const result = await instawp(
		[ 'sites', 'update', siteName, '--expires', day ],
		{ signal }
	);
	throwIfCancelled( signal );
	return result.code === 0
		? `The site expires at the end of ${ day }.`
		: "Setting the site's expiry date failed, so it lasts as long as InstaWP keeps temporary sites.";
}

/**
 * Creates the site and installs the plugins. Throws on failure or
 * cancellation; the caller records the step.
 *
 * @since n.e.x.t
 *
 * @param {Object}      current          The current run.
 * @param {Object}      options          Options.
 * @param {AbortSignal} options.signal   Cancels the creation.
 * @param {Function}    options.progress Reports progress to the client.
 * @return {Promise<Object>} The site's address, InstaWP name and expiry: { url, siteName, expiry }.
 */
async function createAndInstall( current, { signal, progress } ) {
	const { pluginURL, testerURL } = siteSecrets();
	const context = siteContext( current, { signal, progress } );
	const url = await createSite( context );
	await installPlugins( context, pluginURL, testerURL );
	const expiry = await expireTomorrow( context );
	return { url, siteName: context.siteName, expiry };
}

/**
 * Creates the run's site with Site Kit and the Tester, recording the step.
 *
 * @since n.e.x.t
 *
 * @param {Object}      input                    The tool's input (none).
 * @param {Object}      [options]                Options.
 * @param {Function}    [options.reportProgress] Reports progress to the client.
 * @param {AbortSignal} [options.signal]         Cancels the creation.
 * @return {Promise<string>} A summary of the site, for the agent.
 */
async function run( input, { reportProgress = () => {}, signal } = {} ) {
	const current = requireRun();
	if ( current.site ) {
		fail( `This run already has a site: ${ current.site.url }` );
	}
	if ( state.siteCreation ) {
		fail(
			'The site is already being created. Wait for that call to finish.'
		);
	}

	// Cancelled by the client (signal) or by finish_run (controller).
	const controller = new AbortController();
	signal?.addEventListener( 'abort', () => controller.abort(), {
		once: true,
	} );

	const creation = createAndInstall( current, {
		signal: controller.signal,
		progress: reportProgress,
	} );
	state.siteCreation = {
		run: current,
		controller,
		done: creation.catch( () => {} ),
	};

	try {
		const { url, siteName, expiry } = await creation;
		current.site = { url, name: siteName };
		if ( ! current.finished ) {
			addStep( current, STEP, 'Passed', `InstaWP site ${ siteName }` );
			save( current );
		}

		return [
			`Site: ${ url }`,
			`InstaWP site name: ${ siteName }`,
			'Site Kit and the Site Kit Tester are installed and active.',
			expiry,
			'Next: set_feature_flags if the journey needs flags, then open Chrome.',
		].join( '\n' );
	} catch ( error ) {
		const message = controller.signal.aborted
			? 'Creating the site was cancelled.'
			: error.message;
		if ( ! current.finished ) {
			addStep( current, STEP, 'Blocked', message );
			save( current );
		}
		return fail(
			`${ message }\nThe run is Blocked: call finish_run with result Blocked. Do not try to fix it.`
		);
	} finally {
		state.siteCreation = null;
	}
}

export default {
	name: 'create_site',
	description:
		"Create the run's InstaWP test site with Site Kit and the Site Kit Tester installed and active. Takes a few minutes. A run has one site.",
	inputSchema: NO_INPUT,
	run,
};
