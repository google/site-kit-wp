<?php
/**
 * Fixture for Nonce_Verification_RuleTest.
 *
 * Line numbers are asserted in the test, so add new cases at the end.
 */

namespace Google\Site_Kit\PHPStan\Nonce_Verification\Tests\Data;

use Google\Site_Kit\Core\Util\Input;

class Not_Input {
	public function filter( $type, $name ) {
		return null;
	}
}

class Base_Handler {
	protected function check_request() {
		check_admin_referer( 'action' );
	}
}

class Handler extends Base_Handler {

	/** @var Input */
	private $input;

	public function post_without_nonce() {
		return $this->input->filter( INPUT_POST, 'name' );
	}

	public function get_without_nonce() {
		return $this->input->filter( INPUT_GET, 'name' );
	}

	public function filter_input_without_nonce() {
		return filter_input( INPUT_POST, 'name' );
	}

	public function verified_directly() {
		wp_verify_nonce( $this->input->filter( INPUT_GET, 'nonce' ), 'action' );
		return $this->input->filter( INPUT_POST, 'name' );
	}

	public function verified_by_inherited_method() {
		$this->check_request();
		return $this->input->filter( INPUT_POST, 'name' );
	}

	public function verified_two_calls_away() {
		$this->check_twice();
		return $this->input->filter( INPUT_POST, 'name' );
	}

	private function check_twice() {
		$this->check_request();
	}

	public function closure_is_checked_alone() {
		check_ajax_referer( 'action' );
		return function () {
			return $this->input->filter( INPUT_POST, 'name' );
		};
	}

	public function closure_that_verifies() {
		return function () {
			check_ajax_referer( 'action' );
			return $this->input->filter( INPUT_POST, 'name' );
		};
	}

	public function other_input_types( Not_Input $other ) {
		$this->input->filter( INPUT_COOKIE, 'name' );
		$this->input->filter( INPUT_SERVER, 'name' );
		return $other->filter( INPUT_POST, 'name' );
	}

	public function ignored() {
		return $this->input->filter( INPUT_GET, 'name' ); // @phpstan-ignore siteKit.nonceVerification (Read-only.)
	}

	public function verified_by_parent_call() {
		parent::check_request();
		return $this->input->filter( INPUT_POST, 'name' );
	}

	public function verified_by_self_call() {
		self::check_request();
		return $this->input->filter( INPUT_POST, 'name' );
	}

	public function arrow_function_is_checked_alone() {
		check_ajax_referer( 'action' );
		return fn() => $this->input->filter( INPUT_POST, 'name' );
	}

	public function inner_closure_is_checked_alone() {
		return function () {
			check_ajax_referer( 'action' );
			return function () {
				return $this->input->filter( INPUT_POST, 'name' );
			};
		};
	}

	public function closure_check_does_not_cover_method() {
		$check = function () {
			check_ajax_referer( 'action' );
		};
		return $this->input->filter( INPUT_POST, 'name' );
	}
}
