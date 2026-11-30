#!/usr/bin/env bash
#
# Cut a short clip of the run video around each logged finding.
#
# Usage: ./tools/cut-clips.sh runs/<run-id>
#
# Reads runs/<run-id>/clips.tsv, one finding per line:
#   <seconds since the video started><TAB><clip-slug>
# and writes runs/<run-id>/clips/<clip-slug>.webm for each line, cut from
# runs/<run-id>/journey.webm. Playwright can only record WebM, so the clips are
# WebM too. They play in Chrome, Safari and Firefox, but not in QuickTime.
#
# CLIP_BEFORE and CLIP_AFTER (seconds, defaults 10 and 5) set how much video
# to keep either side of each offset.

set -euo pipefail

RUN_DIR="${1:?Usage: $0 runs/<run-id>}"
RUN_DIR="${RUN_DIR%/}"
VIDEO="$RUN_DIR/journey.webm"
LIST="$RUN_DIR/clips.tsv"
BEFORE="${CLIP_BEFORE:-10}"
AFTER="${CLIP_AFTER:-5}"

if [[ ! -f "$VIDEO" ]]; then
	echo "No video found at $VIDEO" >&2
	exit 1
fi

if [[ ! "$BEFORE" =~ ^[0-9]+$ || ! "$AFTER" =~ ^[0-9]+$ ]]; then
	echo "CLIP_BEFORE and CLIP_AFTER must be whole numbers of seconds" >&2
	exit 1
fi

# Read the numbers as decimal, so a leading zero is not taken as octal.
BEFORE=$(( 10#$BEFORE ))
AFTER=$(( 10#$AFTER ))

if [[ ! -s "$LIST" ]]; then
	echo "No clips listed in $LIST; nothing to cut."
	exit 0
fi

mkdir -p "$RUN_DIR/clips"

while IFS=$'\t' read -r offset slug || [[ -n "$offset" ]]; do
	[[ -z "$offset" || "$offset" == \#* ]] && continue

	if [[ ! "$offset" =~ ^[0-9]+$ || ! "$slug" =~ ^[a-z0-9-]+$ ]]; then
		echo "Skipping malformed line: $offset $slug" >&2
		continue
	fi

	offset=$(( 10#$offset ))
	start=$(( offset > BEFORE ? offset - BEFORE : 0 ))
	out="$RUN_DIR/clips/$slug.webm"

	# Re-encode rather than copy, so each clip starts exactly at its offset
	# instead of at the nearest keyframe.
	ffmpeg -nostdin -loglevel error -y \
		-ss "$start" -i "$VIDEO" -t "$(( BEFORE + AFTER ))" \
		-c:v libvpx -deadline realtime -cpu-used 8 -crf 10 -b:v 2M -an "$out"

	echo "Wrote $out"
done < "$LIST"
