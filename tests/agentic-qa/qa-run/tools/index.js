/**
 * The qa-run tools, in the order a run uses them. Each tool's file exports its
 * name, description, input schema and run function; shared state and helpers
 * are in utils.js.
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
