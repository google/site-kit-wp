# Writing in plain words

This doc sets the rules for prose that engineers read: issue descriptions, acceptance criteria,
implementation briefs, and the context docs in `docs/context/`. Use it when you write or review
that prose, and when you report your work to the user.

The readers include reviewers, moderators, engineers who pick up an issue months later, and AI
tools that take every sentence literally. Many of the people do not speak English as a first
language. Every sentence must be clear on the first reading.

## Rules

-   **Use the simplest word that is still accurate.** Write short sentences, with one idea each. No
    decoration, no "notably", "crucially", "simply", "of course", "elegant", or "robust".
-   **No idioms, metaphors, or cultural references.** Not "standard furniture", "dead weight",
    "burns the flag", "under the hood", "out of the box", "for free", "a natural no-op",
    "poisoned", or "leaks into". Write what actually happens instead: "the listener finds no
    matching elements, so it does nothing".
-   **Explain a technical term the first time you use it, or leave it out.** "The value lands in an
    opaque `pathname`" says nothing to the reader. "`hostname` is empty and the whole recipient
    stays in `pathname` as one unsplit string with no leading slash: `tel:+15551234567` gives
    `pathname` `+15551234567`" says all of it.
-   **Finish every sentence.** "`https://notwa.me/1555` must not classify" leaves out _as what_.
    Write "`https://notwa.me/1555` is not a contact link, so nothing is sent".
-   **Name who does what to what.** "The classifier short-circuits `outbound_link_click`" can be
    read in two opposite directions. "When a link is classified as a contact link, the listener
    sends `contact_link_click` and returns, so the outbound handler never receives that link" can
    be read in only one.
-   **List the members of any set you name.** When you write "an allowlist", "the excluded hosts",
    or "the usual guards", write out what is in it, inline. A set the reader has to guess at is the
    same as no set at all.
-   **Spell names exactly as the code does.**
-   **Cut the sentence that only sounds good.** If removing it loses no information, remove it.

Read the finished text once more, and rewrite every sentence that needs a second reading.
