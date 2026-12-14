# Site Kit by Google, Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""PreToolUse hook for QA runs: refuse tool calls a run should never make, and
say what to do instead.

The permission rules in .claude/settings.json already refuse these calls, but
without a reason, so the agent tends to try one variation after another. This
hook refuses them first, with a message that points to the right tool.

Claude Code passes the tool call as JSON on standard input. Printing nothing
lets the call go on to the normal permission rules.
"""

import json
import sys

SHELL_REASON = (
    "QA runs have no shell. Use the qa-run tools instead: start_run, "
    "create_site, set_feature_flags, prepare_profile, open_chrome, "
    "sign_in_to_site, next_video, video_time, screenshot, log_step,"
    " log_finding, log_console and finish_run. To find something on "
    "the page, use browser_find, or browser_snapshot with a `target` or "
    "`depth`. To read or search a file, use the Read or Grep tool."
)

WRITE_REASON = (
    "QA runs do not write files directly. Log with the qa-run tools (log_step, "
    "log_finding, log_console); finish_run writes the log, the "
    "report and the result from them. Screenshots are saved by the qa-run "
    "screenshot tool."
)

FILENAME_REASON = (
    "Do not save snapshots or search results to files in QA runs. Call the tool "
    "without `filename` and read the result directly. To find something on a "
    "long page, use browser_find with the text or a regex, or browser_snapshot "
    "with a `target` ref or a `depth`."
)


def deny(reason):
    print(
        json.dumps(
            {
                "hookSpecificOutput": {
                    "hookEventName": "PreToolUse",
                    "permissionDecision": "deny",
                    "permissionDecisionReason": reason,
                }
            }
        )
    )
    sys.exit(0)


def main():
    try:
        call = json.load(sys.stdin)
    except ValueError:
        return

    tool = call.get("tool_name", "")
    params = call.get("tool_input") or {}

    if tool == "Bash":
        deny(SHELL_REASON)

    if tool in ("Edit", "Write", "NotebookEdit"):
        deny(WRITE_REASON)

    if tool in ("mcp__qa-browser__browser_snapshot", "mcp__qa-browser__browser_find"):
        if params.get("filename"):
            deny(FILENAME_REASON)


if __name__ == "__main__":
    main()
