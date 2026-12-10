<?php
/**
 * Class NoCurrentTimeInExactAssertionSniff
 *
 * @package Google\Site_Kit\PHPCS\Sniffs\PHPUnit
 */

namespace Google\Site_Kit\PHPCS\Sniffs\PHPUnit;

use PHP_CodeSniffer\Sniffs\Sniff;
use PHP_CodeSniffer\Files\File;
use PHPCSUtils\BackCompat\BCTokens;
use PHPCSUtils\Tokens\Collections;
use PHPCSUtils\Utils\PassedParameters;
use PHPCSUtils\Utils\TextStrings;

/**
 * Class NoCurrentTimeInExactAssertionSniff
 *
 * Ensures that the expected value of an exact PHPUnit assertion does not read the current time.
 *
 * A test that reads the current time once for the actual value and again for the expected
 * value fails at random when the clock moves to the next second between the two calls.
 */
class NoCurrentTimeInExactAssertionSniff implements Sniff {

	/**
	 * Exact assertion methods whose expected value is checked, in lowercase.
	 *
	 * @var array
	 */
	protected $assertion_methods = array(
		'assertequals',
		'assertsame',
		'assertnotequals',
		'assertnotsame',
	);

	/**
	 * Functions that read the current time, mapped to the name of their timestamp parameter.
	 *
	 * A function mapped to `false` always reads the current time. The others read it only
	 * when the call does not pass a timestamp.
	 *
	 * @var array
	 */
	protected $time_functions = array(
		'time'         => false,
		'microtime'    => false,
		'current_time' => false,
		'date'         => 'timestamp',
		'gmdate'       => 'timestamp',
		'strtotime'    => 'baseTimestamp',
	);

	/**
	 * Returns an array of tokens this sniff wants to listen for.
	 *
	 * @return array Token types to listen for.
	 */
	public function register() {
		return array( T_STRING );
	}

	/**
	 * Processes this sniff, when one of its tokens is encountered.
	 *
	 * @param File $phpcs_file The file being scanned.
	 * @param int  $stack_ptr  The position of the current token in the stack.
	 *
	 * @return void Errors are emitted on the file directly.
	 */
	public function process( File $phpcs_file, $stack_ptr ) {
		$tokens        = $phpcs_file->getTokens();
		$function_name = strtolower( $tokens[ $stack_ptr ]['content'] );

		if ( ! isset( $this->time_functions[ $function_name ] ) || empty( $tokens[ $stack_ptr ]['nested_parenthesis'] ) ) {
			return;
		}

		if ( ! $this->is_global_function_call( $phpcs_file, $stack_ptr ) || ! $this->reads_current_time( $phpcs_file, $stack_ptr, $function_name ) ) {
			return;
		}

		$assertion_ptr = $this->find_enclosing_assertion( $phpcs_file, $stack_ptr );
		if ( false === $assertion_ptr ) {
			return;
		}

		// Only the expected value is checked.
		$expected = PassedParameters::getParameter( $phpcs_file, $assertion_ptr, 1, 'expected' );
		if ( false === $expected || $stack_ptr < $expected['start'] || $stack_ptr > $expected['end'] ) {
			return;
		}

		$phpcs_file->addError(
			'Do not call %s() in the expected value of "%s", because the time can change between calls. Capture the time once in a variable and reuse it, or assert that the value is within a range.',
			$stack_ptr,
			'CurrentTimeInExactAssertion',
			array( $function_name, $tokens[ $assertion_ptr ]['content'] )
		);
	}

	/**
	 * Finds the exact assertion call that encloses a token, starting from the innermost call.
	 *
	 * @param File $phpcs_file The file being scanned.
	 * @param int  $ptr        The position of the token.
	 * @return int|false The position of the assertion name token, or false if there is none.
	 */
	private function find_enclosing_assertion( File $phpcs_file, $ptr ) {
		$tokens = $phpcs_file->getTokens();

		foreach ( array_reverse( array_keys( $tokens[ $ptr ]['nested_parenthesis'] ) ) as $open_parenthesis ) {
			$name_ptr = $phpcs_file->findPrevious( BCTokens::emptyTokens(), $open_parenthesis - 1, null, true );

			if ( false !== $name_ptr && T_STRING === $tokens[ $name_ptr ]['code'] && in_array( strtolower( $tokens[ $name_ptr ]['content'] ), $this->assertion_methods, true ) ) {
				return $name_ptr;
			}
		}

		return false;
	}

	/**
	 * Checks whether a call to one of the time functions reads the current time.
	 *
	 * @param File   $phpcs_file    The file being scanned.
	 * @param int    $ptr           The position of the function name token.
	 * @param string $function_name The lowercase function name.
	 * @return bool True if the call reads the current time, false otherwise.
	 */
	private function reads_current_time( File $phpcs_file, $ptr, $function_name ) {
		$timestamp_param = $this->time_functions[ $function_name ];

		if ( false === $timestamp_param ) {
			return true;
		}

		// With a timestamp argument, date(), gmdate() and strtotime() use the given timestamp.
		if ( false !== PassedParameters::getParameter( $phpcs_file, $ptr, 2, $timestamp_param ) ) {
			return false;
		}

		if ( 'strtotime' !== $function_name ) {
			return true;
		}

		// An absolute date such as '2024-01-01' does not depend on the current time.
		$datetime = PassedParameters::getParameter( $phpcs_file, $ptr, 1, 'datetime' );
		if ( false === $datetime ) {
			return true;
		}

		$tokens = $phpcs_file->getTokens();
		$first  = $phpcs_file->findNext( BCTokens::emptyTokens(), $datetime['start'], $datetime['end'] + 1, true );
		$last   = $phpcs_file->findPrevious( BCTokens::emptyTokens(), $datetime['end'], $datetime['start'] - 1, true );

		if ( $first === $last && T_CONSTANT_ENCAPSED_STRING === $tokens[ $first ]['code'] ) {
			return ! preg_match( '/^\d{4}-\d{2}-\d{2}/', TextStrings::stripQuotes( $tokens[ $first ]['content'] ) );
		}

		return true;
	}

	/**
	 * Checks whether a T_STRING token is a call to a global function.
	 *
	 * Method calls, static calls, declarations, instantiations and calls with a namespace
	 * prefix other than a single leading backslash are not global function calls.
	 *
	 * @param File $phpcs_file The file being scanned.
	 * @param int  $ptr        The position of the T_STRING token.
	 * @return bool True if the token is a global function call, false otherwise.
	 */
	private function is_global_function_call( File $phpcs_file, $ptr ) {
		$tokens = $phpcs_file->getTokens();

		$next = $phpcs_file->findNext( BCTokens::emptyTokens(), $ptr + 1, null, true );
		if ( false === $next || T_OPEN_PARENTHESIS !== $tokens[ $next ]['code'] ) {
			return false;
		}

		$prev = $phpcs_file->findPrevious( BCTokens::emptyTokens(), $ptr - 1, null, true );
		if ( isset( Collections::objectOperators()[ $tokens[ $prev ]['code'] ] ) || in_array( $tokens[ $prev ]['code'], array( T_FUNCTION, T_NEW ), true ) ) {
			return false;
		}

		if ( T_NS_SEPARATOR === $tokens[ $prev ]['code'] ) {
			// A leading backslash is allowed, but a namespace prefix such as Foo\time() is not.
			$before = $phpcs_file->findPrevious( BCTokens::emptyTokens(), $prev - 1, null, true );
			return ! in_array( $tokens[ $before ]['code'], array( T_STRING, T_NAMESPACE ), true );
		}

		return true;
	}
}
