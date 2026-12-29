# Code Assistant Context - Site Kit by Google

WordPress plugin that connects a site to Google services such as Analytics, AdSense, and Search
Console. The PHP backend lives in `includes/`, and the React frontend lives in `assets/js/`.

## Skills

Project workflows, such as writing issues and implementation briefs, implementing issues and
reviewing pull requests, are skills in `.agents/skills/`. Each tool finds a skill by its
`description` and reads the full instructions only when the skill runs.

These rules apply whether or not a skill runs:

-   Do not commit, push, or open a PR unless asked. The engineer reviews every change before it
    leaves their machine.
-   Do not write to GitHub unless asked: do not create or edit issues, post comments, approve a
    pull request, or change its state. The repository is public, and each write notifies the
    people who follow it.

### Adding a skill

Put the whole procedure in `.agents/skills/<name>/SKILL.md`, with any supporting files next to it,
and add a symlink to it at `.claude/skills/<name>/SKILL.md`. Do not add a separate playbook or
workflow file. Do not add an entry to this file for a new skill either: every tool loads this
file in full in every session, and it already finds skills by their `description`. Add a line here
only for a rule that must hold even when the skill does not run.

## Commands

-   JS tests: `npm run test:js`, or `npm run test:js -- <path>` for one file. Do not use
    `npm run test`, because it starts Jest in watch mode and never exits.
-   PHP tests: `composer test` and `composer test:multisite`. `composer install` provides WordPress
    and its test library. The tests connect by default to the `wordpress_test` database in the E2E
    environment's `mysql` service. Start only that service, because `npm run env:start` also sets
    up WordPress and takes much longer:
    `docker compose -p googlesitekit-e2e -f tests/e2e/bin/local-env/docker-compose.yml up -d --wait mysql`.
    With `--wait`, the command returns once the database accepts connections. To use another
    database, set `WORDPRESS_DB_USER`, `WORDPRESS_DB_PASSWORD`, or `WORDPRESS_DB_HOST`.
-   JS lint: `npm run lint:js:files -- <path>` for the files you changed. `npm run lint` checks the
    whole codebase.
-   PHP lint: `composer lint -- <path>`. PHPStan: `composer analyze`.
-   Visual regression tests run in Docker. `npm run test:visualtest -- --grep "<story label>"`
    compares one story with its reference images, and
    `npm run test:visualapprove -- --grep "<story label>"` writes new ones. To have CI write them
    instead, add the `VRT: Update reference images` label to the PR.

## Conventions

-   Export one React component per file. A small component that only the main component uses may stay
    in the same file, unexported. Move it into its own file once another file needs it, or once it
    needs its own tests or story. Shared, non-component code such as styles, constants, and helpers
    may live in a separate non-component module, for example `pdfStyles.ts`.
-   Capitalize product names, feature names, and other terms as `docs/context/terminology.md` says.
    It is the source of truth, including when a design or an issue writes a term differently.
-   Use American English spelling and the Oxford comma in all user-facing copy and source strings.
