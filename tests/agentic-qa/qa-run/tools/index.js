/**
 * The qa-run tools, in the order a run uses them. Each tool's file exports its
 * name, description, input schema and run function; shared state and helpers
 * are in utils.js.
 */

/**
 * Internal dependencies
 */
import createSite from './create-site.js';
import finishRun from './finish-run.js';
import logConsole from './log-console.js';
import logFinding from './log-finding.js';
import logStep from './log-step.js';
import nextVideo from './next-video.js';
import openChrome from './open-chrome.js';
import prepareProfile from './prepare-profile.js';
import screenshot from './screenshot.js';
import setFeatureFlags from './set-feature-flags.js';
import signInToSite from './sign-in-to-site.js';
import startRun from './start-run.js';
import videoTime from './video-time.js';

export const TOOLS = [
	startRun,
	createSite,
	setFeatureFlags,
	prepareProfile,
	openChrome,
	signInToSite,
	nextVideo,
	videoTime,
	screenshot,
	logStep,
	logFinding,
	logConsole,
	finishRun,
];
