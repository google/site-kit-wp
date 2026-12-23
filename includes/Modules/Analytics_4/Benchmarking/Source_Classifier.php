<?php
/**
 * Class Google\Site_Kit\Modules\Analytics_4\Benchmarking\Source_Classifier
 *
 * @package   Google\Site_Kit\Modules\Analytics_4\Benchmarking
 * @copyright 2026 Google LLC
 * @license   https://www.apache.org/licenses/LICENSE-2.0 Apache License 2.0
 * @link      https://sitekit.withgoogle.com
 */

namespace Google\Site_Kit\Modules\Analytics_4\Benchmarking;

/**
 * Names the session sources and campaigns a key factor card may show, by the
 * rules of service §5.9.
 *
 * A source that is no site a reader would recognise, such as a placeholder, a
 * staging host or an audit tool, is left out, and so is a search engine, whose
 * visits belong to search. The other sources are named the way the service
 * names them, so a card and the insight's text name a platform the same way:
 * `m.facebook.com` and `fb` are both `Facebook`, `t.co` is `x.com`, and so on.
 * A source shaped like a campaign name is a campaign, named for readers.
 * A source or a campaign name that `Content_Screen` hides is left out, the
 * way the service leaves it out of the insight.
 *
 * @since 1.194.0
 * @access private
 * @ignore
 */
final class Source_Classifier {

	/**
	 * The kind of a source that names a site.
	 *
	 * @since 1.194.0
	 */
	const REFERRING_SITE = 'REFERRING_SITE';

	/**
	 * The kind of a source shaped like a campaign name.
	 *
	 * @since 1.194.0
	 */
	const CAMPAIGN = 'CAMPAIGN';

	/**
	 * The most characters a campaign name keeps.
	 *
	 * @since 1.194.0
	 */
	const MAX_CAMPAIGN_LENGTH = 100;

	/**
	 * The months a newsletter's name can have, each by the words that name
	 * it, as the service's `campaignMonthNames` has them.
	 *
	 * @since n.e.x.t
	 */
	const CAMPAIGN_MONTH_NAMES = array(
		'jan'       => 'January',
		'january'   => 'January',
		'feb'       => 'February',
		'febr'      => 'February',
		'february'  => 'February',
		'mar'       => 'March',
		'march'     => 'March',
		'apr'       => 'April',
		'april'     => 'April',
		'may'       => 'May',
		'jun'       => 'June',
		'june'      => 'June',
		'jul'       => 'July',
		'july'      => 'July',
		'aug'       => 'August',
		'august'    => 'August',
		'sep'       => 'September',
		'sept'      => 'September',
		'september' => 'September',
		'oct'       => 'October',
		'october'   => 'October',
		'nov'       => 'November',
		'november'  => 'November',
		'dec'       => 'December',
		'december'  => 'December',
	);

	/**
	 * The values that name no source or campaign, such as `direct` or `-`, in
	 * lower case and without the parentheses Analytics puts around some of
	 * them, such as `(not set)`. They are the service's
	 * `sourcePlaceholderValues`, and `unlinked sa360 account`, which the
	 * service's `isGenericOrPlaceholderReferrer()` leaves out of the
	 * referrers too.
	 *
	 * @since n.e.x.t
	 */
	const PLACEHOLDER_VALUES = array(
		'',
		'not set',
		'unknown',
		'direct',
		'null',
		'undefined',
		'-',
		'data not available',
		'unlinked sa360 account',
	);

	/**
	 * The search engines, by the names Analytics reports them as.
	 *
	 * @since 1.194.0
	 */
	const SEARCH_ENGINE_NAMES = array( 'google', 'bing', 'yahoo', 'baidu', 'duckduckgo', 'ecosia', 'yandex', 'naver', 'seznam', 'qwant', 'startpage', 'ask', 'aol' );

	/**
	 * The search engines' own hosts, without `www.`. Their regional and
	 * mobile hosts are matched by pattern in `is_search_engine()`.
	 *
	 * @since 1.194.0
	 */
	const SEARCH_ENGINE_HOSTS = array( 'google.com', 'bing.com', 'yahoo.com', 'search.yahoo.com', 'baidu.com', 'm.baidu.com', 'duckduckgo.com', 'ecosia.org', 'naver.com', 'search.naver.com', 'm.search.naver.com', 'seznam.cz', 'search.seznam.cz', 'qwant.com', 'startpage.com', 'ask.com', 'aol.com' );

	/**
	 * The names of the audit tools, matched anywhere in a source. They are the
	 * service's `auditBotPatterns`.
	 *
	 * @since n.e.x.t
	 */
	const AUDIT_TOOL_NAMES = array(
		'lighthouse',
		'pagespeed',
		'gtmetrix',
		'webpagetest',
		'screamingfrog',
		'semrush',
		'ahrefs',
	);

	/**
	 * The parts of the internal, test and local hosts, matched anywhere in a
	 * source.
	 *
	 * @since n.e.x.t
	 */
	const INTERNAL_HOST_PARTS = array(
		'corp.google.com',
		'art-analytics.appspot.com',
		'tagassistant.google.com',
		'sandbox',
		'localhost',
		'site-kit-dev-',
		'reltest',
	);

	/**
	 * The domains of the hosting, staging and tunnel services, which hide a
	 * source that is one of them, a host under one of them, or that has one
	 * of them after a hyphen, such as `s3-tastewp.com`. They are the
	 * service's `devStagingSuffixes`.
	 *
	 * @since n.e.x.t
	 */
	const HOSTING_DOMAINS = array(
		'instawp.xyz',
		'instawp.co',
		'instawp.io',
		'instawp.com',
		'tastewp.com',
		'pantheonsite.io',
		'kinsta.cloud',
		'flywheelsites.com',
		'wpenginepowered.com',
		'ddev.site',
		'lndo.site',
		'nip.io',
		'xip.io',
		'sslip.io',
		'ngrok.io',
		'ngrok-free.app',
		'ngrok.app',
		'localtunnel.me',
		'web.app',
		'firebaseapp.com',
		'pages.dev',
		'vercel.app',
		'netlify.app',
		'appspot.com',
	);

	/**
	 * The labels of the staging hosts, which hide a source that starts with
	 * one of them or has one of them between dots, such as `stage.example.com`
	 * or `app.stage.example.com`.
	 *
	 * @since n.e.x.t
	 */
	const STAGING_LABELS = array( 'dev', 'stage', 'staging', 'test', 'preview' );

	/**
	 * The suffix of the internal hosts, which hides a source that ends with
	 * it, such as `wiki.example.internal`, but not one that only has a label
	 * starting with `internal`, such as `blog.internalcomms.io`.
	 *
	 * @since n.e.x.t
	 */
	const INTERNAL_HOST_SUFFIX = '.internal';

	/**
	 * The loopback addresses, which hide a source that is one of them.
	 *
	 * @since n.e.x.t
	 */
	const LOOPBACK_ADDRESSES = array( '127.0.0.1', '0.0.0.0' );

	/**
	 * The parts of the CDN and mail scanner hosts, matched anywhere in a
	 * source. They are the service's `cdnPatterns`.
	 *
	 * @since n.e.x.t
	 */
	const CDN_HOST_PARTS = array(
		'onecdn.static.microsoft',
		'static.microsoft',
		'gallerycdn.vsassets.io',
		'cdn.ampproject.org',
		'webpkgcache.com',
		'cloudfront.net',
		'fastly.net',
		'akamaized.net',
		'edgekey.net',
		'keycdn.com',
		'gstatic.com',
		'googleusercontent.com',
		's3.amazonaws.com',
		'storage.googleapis.com',
		'blob.core.windows.net',
		'safelinks.protection.outlook.com',
		'emailprotection.link',
		'mailmarshal',
		'mimecast',
		'barracuda',
		'proofpoint',
	);

	/**
	 * The canonical name of each family of sources, with the patterns of the
	 * sources it covers, matched on the source in lower case without `www.`.
	 * The first family that matches names the source.
	 *
	 * @since 1.194.0
	 */
	const CANONICAL_SOURCES = array(
		'Google Search Console' => '/^wmx$/',
		'Facebook'              => '/^(fb|facebook|([a-z0-9-]+\.)*facebook\.com)$/',
		'instagram.com'         => '/^(ig|instagram|([a-z0-9-]+\.)*instagram\.com)$/',
		'linkedin.com'          => '/^(linkedin|lnkd\.in|([a-z0-9-]+\.)*linkedin\.com)$/',
		'x.com'                 => '/^(twitter|([a-z0-9-]+\.)*(twitter\.com|x\.com|t\.co))$/',
		'reddit.com'            => '/^(reddit|([a-z0-9-]+\.)*reddit\.com)$/',
		'youtube.com'           => '/^(youtube|youtu\.be|([a-z0-9-]+\.)*youtube\.com)$/',
		'pinterest.com'         => '/^(pinterest|pin\.it|([a-z0-9-]+\.)*pinterest\.[a-z.]+)$/',
		'chatgpt.com'           => '/^(chatgpt|chatgpt\.com|chat\.openai\.com)$/',
		'perplexity.ai'         => '/^(perplexity|perplexity\.ai)$/',
		'copilot.microsoft.com' => '/^(copilot|copilot\.microsoft\.com)$/',
		'gemini.google.com'     => '/^(gemini|gemini\.google\.com)$/',
		'claude.ai'             => '/^(claude|claude\.ai)$/',
		'Microsoft Teams'       => '/^(teams\.microsoft\.com|teams\.live\.com|statics\.teams\.cdn\.office\.net)$/',
	);

	/**
	 * Classifies a session source.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Leaves out more placeholders and hosts, as the service does.
	 *
	 * @param string $source The value of `sessionSource`.
	 * @return array|null The source, with `kind`, `REFERRING_SITE` or `CAMPAIGN`, and `title`, the name to show. Null when no card may name it.
	 */
	public static function classify_source( $source ) {
		$source = trim( (string) $source );
		$name   = strtolower( $source );

		if ( self::is_placeholder( $source ) || Content_Screen::is_hidden( $source ) ) {
			return null;
		}

		$host = preg_replace( '/^www\./', '', $name );

		if ( self::is_search_engine( $host ) || self::is_hidden_host( $name ) ) {
			return null;
		}

		if ( self::is_campaign_shaped( $source ) ) {
			$title = self::get_campaign_title( $source );

			return '' === $title ? null : array(
				'kind'  => self::CAMPAIGN,
				'title' => $title,
			);
		}

		foreach ( self::CANONICAL_SOURCES as $title => $pattern ) {
			if ( preg_match( $pattern, $host ) ) {
				return array(
					'kind'  => self::REFERRING_SITE,
					'title' => $title,
				);
			}
		}

		return array(
			'kind'  => self::REFERRING_SITE,
			'title' => $host,
		);
	}

	/**
	 * Gets the name a card shows for a campaign of the campaign report, or an
	 * empty string when no card may show it.
	 *
	 * Analytics names the visits of no campaign with a placeholder, such as
	 * `(organic)`, which names no campaign, and so can a site's own tagging,
	 * such as `undefined`. An ID or a first name tagged with one is no name a
	 * reader would recognise, or one they shouldn't see: `20103244`,
	 * `wnc_376106` and `Maria_20250417` are left out, and `Summer 2024` and
	 * `getfluence-20230417` are kept. A name `Content_Screen` hides, before or
	 * after it is named for readers, is left out too. A name of one word is
	 * named for readers, and a name with spaces is kept as typed.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Leaves out more placeholders, such as `undefined`, and names campaigns as the service does.
	 *
	 * @param string $campaign The value of `sessionCampaignName`.
	 * @return string The name to show, or an empty string.
	 */
	public static function get_campaign_title( $campaign ) {
		$campaign = trim( self::truncate( trim( (string) $campaign ) ) );

		if ( self::is_placeholder( $campaign ) || Content_Screen::is_opaque_or_personal_label( $campaign ) || Content_Screen::is_hidden( $campaign ) ) {
			return '';
		}

		$title = self::get_readable_campaign_name( $campaign );

		return Content_Screen::is_hidden( $title ) ? '' : $title;
	}

	/**
	 * Gets a campaign name as a reader would read it, as the service's
	 * `campaignTitle()` and `HumanizeCampaignName()` name it. A name with
	 * spaces is kept as typed. A name of one word has its underscores and
	 * hyphens replaced with spaces, and a newsletter with a month and a year
	 * among its words is named by them.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Names a newsletter by the month and the year among its words, as the service does.
	 *
	 * @param string $campaign The campaign name.
	 * @return string The name for readers.
	 */
	private static function get_readable_campaign_name( $campaign ) {
		if ( preg_match( '/\s/', $campaign ) ) {
			return $campaign;
		}

		$words = preg_split( '/[_-]+/', $campaign, -1, PREG_SPLIT_NO_EMPTY );

		if ( empty( $words ) ) {
			return $campaign;
		}

		$is_newsletter = false;
		$month         = '';
		$year          = '';

		foreach ( $words as $word ) {
			$lowercase_word = strtolower( $word );

			if ( 'newsletter' === $lowercase_word ) {
				$is_newsletter = true;
				continue;
			}

			if ( '' === $month && isset( self::CAMPAIGN_MONTH_NAMES[ $lowercase_word ] ) ) {
				$month = self::CAMPAIGN_MONTH_NAMES[ $lowercase_word ];
				continue;
			}

			if ( '' === $year && preg_match( '/^(19|20)\d{2}$/', $word ) ) {
				$year = $word;
			}
		}

		// `Newsletter_Oct_2025` is "October 2025 newsletter", without an
		// English "the", so the insight's text in any language can give it the
		// article its language needs.
		if ( $is_newsletter && '' !== $month && '' !== $year ) {
			return sprintf( '%s %s newsletter', $month, $year );
		}

		return implode( ' ', $words );
	}

	/**
	 * Tells whether a source or a campaign name is a placeholder that names
	 * none: empty, in parentheses, such as `(not set)`, or one of
	 * `PLACEHOLDER_VALUES`, read as the service reads it, in lower case and
	 * without the parentheses around it.
	 *
	 * @since n.e.x.t
	 *
	 * @param string $value The source or the campaign name.
	 * @return bool True when it is.
	 */
	private static function is_placeholder( $value ) {
		return Insight_Request_Builder::is_placeholder( $value )
			|| in_array( strtolower( trim( trim( $value ), '()' ) ), self::PLACEHOLDER_VALUES, true );
	}

	/**
	 * Tells whether a source is a search engine, whose visits belong to search.
	 *
	 * @since 1.194.0
	 *
	 * @param string $host The source in lower case, without `www.`.
	 * @return bool True when it is.
	 */
	private static function is_search_engine( $host ) {
		if ( in_array( $host, self::SEARCH_ENGINE_NAMES, true ) || in_array( $host, self::SEARCH_ENGINE_HOSTS, true ) ) {
			return true;
		}

		// Any host under Yahoo's search or under Bing, such as
		// `uk.search.yahoo.com` or `cn.bing.com`, where the whole subtree is
		// search, but not Yahoo's other hosts, such as `finance.yahoo.com`,
		// which refer visits, or `mail.yahoo.com`, which is email. Google and
		// Yandex on a country domain, such as `google.co.uk`, but not a host
		// that only starts with their name, such as `googleblog.com`.
		return (bool) preg_match( '/^(google|yandex)\.[a-z]{2,3}(\.[a-z]{2,3})?$/', $host )
			|| (bool) preg_match( '/\.(search\.yahoo|bing)\.com$/', $host );
	}

	/**
	 * Tells whether a source is an internal, test, staging, hosting, local,
	 * CDN, mail scanner or audit tool host, whose visits no reader would
	 * recognise as a source.
	 *
	 * This is a port of the service's `isDevOrStagingOrCDNDomain()`, in
	 * `internal/ai/impact_analyzer.go`: §5.9 names only some of its hosts, so
	 * the hosts and the way they are matched are the function's, on the
	 * source with its `www.`, as the service reads it. The service leaves
	 * such a source out of the insight's referrers, and leaves a card that
	 * names one out of the cards the insight describes, so no card names one
	 * here either.
	 *
	 * @since 1.194.0
	 * @since n.e.x.t Matches the hosts as the service does, on the source with its `www.`.
	 *
	 * @param string $name The source in lower case.
	 * @return bool True when it is.
	 */
	private static function is_hidden_host( $name ) {
		$name = trim( $name, '()' );

		foreach ( array( self::AUDIT_TOOL_NAMES, self::INTERNAL_HOST_PARTS, self::CDN_HOST_PARTS ) as $parts ) {
			foreach ( $parts as $part ) {
				if ( false !== strpos( $name, $part ) ) {
					return true;
				}
			}
		}

		if ( substr( $name, -strlen( self::INTERNAL_HOST_SUFFIX ) ) === self::INTERNAL_HOST_SUFFIX ) {
			return true;
		}

		foreach ( self::HOSTING_DOMAINS as $domain ) {
			if (
				$name === $domain
				|| substr( $name, -strlen( ".$domain" ) ) === ".$domain"
				|| false !== strpos( $name, "-$domain" )
			) {
				return true;
			}
		}

		foreach ( self::STAGING_LABELS as $label ) {
			if ( 0 === strpos( $name, "$label." ) || false !== strpos( $name, ".$label." ) ) {
				return true;
			}
		}

		return in_array( $name, self::LOOPBACK_ADDRESSES, true );
	}

	/**
	 * Tells whether a source is shaped like a campaign name: it has no host
	 * name suffix, and has an underscore or a year between hyphens, such as
	 * `spring_sale` or `sale-2025`.
	 *
	 * @since 1.194.0
	 *
	 * @param string $source The source.
	 * @return bool True when it is.
	 */
	private static function is_campaign_shaped( $source ) {
		if ( preg_match( '/\.[a-z]{2,}$/i', $source ) ) {
			return false;
		}

		if ( false !== strpos( $source, '_' ) ) {
			return true;
		}

		foreach ( explode( '-', $source ) as $token ) {
			if ( preg_match( '/^(19|20)\d\d$/', $token ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Truncates a name to `MAX_CAMPAIGN_LENGTH` characters.
	 *
	 * @since 1.194.0
	 *
	 * @param string $name The name.
	 * @return string The name, at most `MAX_CAMPAIGN_LENGTH` characters long.
	 */
	private static function truncate( $name ) {
		return function_exists( 'mb_substr' ) ? mb_substr( $name, 0, self::MAX_CAMPAIGN_LENGTH ) : substr( $name, 0, self::MAX_CAMPAIGN_LENGTH );
	}
}
