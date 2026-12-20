# Syntax Conventions

JavaScript and TypeScript often allow more than one way to write the same thing. This doc says which
way Site Kit uses, and when an exception applies.

## Regular Expressions

### Paths and URLs

Use `new RegExp()` with a string for a regular expression that matches a path, such as the
endpoint of a `fetchMock` route. The rule covers source files, tests, and Storybook stories. A
full URL counts as a path too, for example `new RegExp( '^https://www\\.googleapis\\.com/auth/' )`.

In a regular expression literal, every `/` of the path needs a backslash, which makes the path hard
to read. In a string, the path reads as it is.

```javascript
// Correct
new RegExp( '^/google-site-kit/v1/core/user/data/nonces' );

// Avoid
/^\/google-site-kit\/v1\/core\/user\/data\/nonces/;
```

### Escaping in the String

- `/` takes no backslash.
- Every other escaped character takes two backslashes. This includes `\?` and `\.`, and also `\d`,
  `\w`, `\s`, and `\b`. JavaScript removes the first backslash when it reads the string, so `RegExp`
  receives the second one.

With only one backslash, the pattern changes: `'dismiss-item\?'` becomes `dismiss-item?`, where `?`
makes the `m` optional. ESLint reports most single backslashes as an unnecessary escape, and its fix
removes the backslash, which keeps the changed pattern. Add a second backslash instead. ESLint does
not report `'\b'`, because a string reads it as a backspace character. The pattern then matches a
backspace instead of a word boundary, so write `'\\b'`.

```javascript
// Correct
new RegExp( '^/google-site-kit/v1/core/user/data/dismiss-item\\?' );

// Avoid
/^\/google-site-kit\/v1\/core\/user\/data\/dismiss-item\?/;
```

### Regular Expressions That Stay Literals

- A regular expression that matches no path stays a literal, such as `/^\d+$/` and `/learn more/i`.
  One that only looks for `/` characters, such as `/^\//` or `/\/+$/`, matches no path either.
- A regular expression that matches a path can stay a literal when its string form would need
  escaped quotation marks. For example, a matcher for an HTML `<script>` tag that accepts both `'`
  and `"` around the `src` value would need a backslash before the quotation mark that encloses the
  string:

```javascript
/<script[^>]*src=['"]https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=(GTM-[0-9A-Z]+)['"]/;
```
