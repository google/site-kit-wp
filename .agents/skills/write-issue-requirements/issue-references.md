# Referencing another issue

Every reference to another issue, in any section you write, is a real GitHub number (`#12345`).
This applies to prerequisites, siblings in the same epic, extension points the issue leaves open,
and follow-ups alike. There is no acceptable indirect form: not "issue 5" from a design doc's
ordering, not "the next issue", not "the issue that adds the store".

**Ask the user for the number.** Never infer it from a design doc's ordering, never guess it from
a nearby issue number, and never leave a placeholder to be filled in later:

- **The issue is already in GitHub.** Ask the user for its number, then confirm it is the issue
  you mean with `gh issue view <number> --json title` before citing it.
- **The issue only exists locally**, as a markdown file that has not been filed yet. Say so, and
  ask the user to create it in GitHub and give you the new number. Wait for it: a
  cross-reference is the one thing you cannot write around.
- **The user has no number to give.** Drop the cross-reference and name the deliverable instead
  (``the store introduced with `getAudienceSettings` ``). Report the dropped reference to the
  user.

Work out every issue you will need to cite before you start writing. Ask for all of the numbers in
one message, together with anything else you have to ask for, rather than stopping repeatedly.
