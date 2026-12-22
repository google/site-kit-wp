/**
 * External dependencies
 */
const path = require( 'path' );

module.exports = {
	testEnvironment: '<rootDir>/config/playwright-environment.ts',
	setupFilesAfterEnv: [
		'<rootDir>/config/screenshots.js',
		'<rootDir>/config/bootstrap.js',
		'<rootDir>/config/wordpress-debug-log',
		'@wordpress/jest-console',
	],
	testMatch: [
		'<rootDir>/**/*.test.js',
		'<rootDir>/specs/**/__tests__/**/*.js',
		'<rootDir>/specs/**/?(*.)(spec|test).js',
		'<rootDir>/specs/**/test/*.js',
	],
	transform: {
		'^.+\\.[jt]sx?$': path.join( __dirname, 'babel-transform' ),
	},
	moduleNameMapper: {
		'^@/(.*)$': '<rootDir>/../../assets/$1',
	},
	// Exclude these packages from transformation ignore patterns because they use ESM syntax
	// that needs to be transformed by Babel for Jest to process correctly. `parse5` and its
	// `entities` dependency are loaded through `jsdom`.
	transformIgnorePatterns: [ '/node_modules/(?!(uuid|parse5|entities)/)' ],
	testPathIgnorePatterns: [ '.git', 'node_modules' ],
	verbose: true,
};
