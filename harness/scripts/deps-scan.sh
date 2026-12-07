#!/usr/bin/env bash
# Scans the lock files for known vulnerabilities with osv-scanner and fails by severity
# (decision 0025). Part of the gate `make deps`.
#
# Usage: deps-scan.sh [--root <dir>] [--config <file>] [--input <osv.json>]
#
# Reads `deps_fail_severity` of harness/config.yml: low, medium (default when the key is missing),
# high or critical. A finding with a CVSS score at or above that level blocks; a lower one is
# printed as a note. A finding without a score blocks. Levels by CVSS: low below 4.0, medium from
# 4.0, high from 7.0, critical from 9.0.
# One line per finding: blockierend|Hinweis, id, level and score, package@version, the fixed
# versions of the advisory, the lock file.
# --input reads the JSON of `osv-scanner scan source --format json` instead of running it (tests).
# osv-scanner older than 2.7.0 fails the gate: older versions read only part of a pnpm lock file
# of version 9. A score of 0 or below counts as no score.
# Exit 0: no blocking finding, or no lock file. Exit 1: a blocking finding, a scan error, output
# without a list of results, or osv-scanner older than 2.7.0.
# Exit 2: usage or config error.
set -euo pipefail

usage() { awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"; }

ROOT=$(cd "$(dirname "$0")/../.." && pwd)
CONFIG=""
INPUT=""

need() { if [ $# -lt 2 ] || [ "${2#--}" != "$2" ]; then echo "$1 needs a value" >&2; usage >&2; exit 2; fi; }

while [ $# -gt 0 ]; do
  case "$1" in
    --root) need "$@"; ROOT=$(cd "$2" && pwd); shift 2 ;;
    --config) need "$@"; CONFIG="$2"; shift 2 ;;
    --input) need "$@"; INPUT="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done

[ -n "$CONFIG" ] || CONFIG="$ROOT/harness/config.yml"
command -v jq >/dev/null 2>&1 || { echo "deps-scan: jq is required" >&2; exit 1; }

level=$(awk '$1 == "deps_fail_severity:" { v=$2; gsub(/"/, "", v); print v; exit }' "$CONFIG" 2>/dev/null || true)
level=${level:-medium}
case "$level" in
  low) min=0 ;;
  medium) min=4 ;;
  high) min=7 ;;
  critical) min=9 ;;
  *) echo "deps-scan: deps_fail_severity in $CONFIG is '$level'; allowed: low, medium, high, critical" >&2; exit 2 ;;
esac

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

if [ -n "$INPUT" ]; then
  cp "$INPUT" "$TMP/osv.json"
else
  command -v osv-scanner >/dev/null 2>&1 || { echo "deps-scan: osv-scanner is required" >&2; exit 1; }
  version=$(osv-scanner --version 2>/dev/null | awk '/^osv-scanner version:/ { print $3; exit }')
  major=${version%%.*}
  rest=${version#*.}
  minor=${rest%%.*}
  if ! [[ "$major" =~ ^[0-9]+$ && "$minor" =~ ^[0-9]+$ ]] || [ "$major" -lt 2 ] || { [ "$major" -eq 2 ] && [ "$minor" -lt 7 ]; }; then
    echo "deps-scan: osv-scanner ${version:-unbekannt} ist älter als 2.7.0 und liest pnpm-Lockfiles der Version 9 nur teilweise. OSV_VERSION in .github/actions/setup/action.yml anheben (decision 0025)." >&2
    exit 1
  fi
  code=0
  osv-scanner scan source --recursive --format json "$ROOT" > "$TMP/osv.json" 2> "$TMP/osv.err" || code=$?
  if [ "$code" -eq 128 ] && grep -qs "No package sources found" "$TMP/osv.err" "$TMP/osv.json"; then
    echo "make deps: no lock files in the repository, nothing to scan"
    exit 0
  fi
  if [ "$code" -ne 0 ] && [ "$code" -ne 1 ]; then
    cat "$TMP/osv.err" >&2
    echo "deps-scan: osv-scanner ended with exit code $code" >&2
    exit 1
  fi
fi

if ! jq -e '.results | type == "array"' "$TMP/osv.json" >/dev/null 2>&1; then
  [ -n "$INPUT" ] || cat "$TMP/osv.err" >&2
  echo "deps-scan: the output of osv-scanner has no list of results" >&2
  exit 1
fi

jq -r --argjson min "$min" --arg root "$ROOT/" '
  def lvl(s): if s == null then "unbekannt"
    elif s >= 9 then "critical" elif s >= 7 then "high" elif s >= 4 then "medium" else "low" end;
  (.results // [])[] as $r
  | ($r.packages // [])[] as $p
  | ($p.groups // [])[] as $g
  | ($g.max_severity // "" | tonumber? // null | if . != null and . <= 0 then null else . end) as $s
  | ([($p.vulnerabilities // [])[] | select(.id as $i | $g.ids | index($i))
      | (.affected // [])[] | select((.package.name // $p.package.name) == $p.package.name)
      | (.ranges // [])[] | (.events // [])[] | .fixed // empty] | unique
      | sort_by(split(".") | map(tonumber? // 0))) as $fixed
  | [ (if $s == null or $s >= $min then "blockierend" else "Hinweis" end),
      $g.ids[0],
      (lvl($s) + (if $s == null then "" else " " + ($s | tostring) end)),
      "\($p.package.name)@\($p.package.version)",
      (if ($fixed | length) > 0 then "behoben in " + ($fixed | join(", ")) else "keine korrigierte Version" end),
      ($r.source.path // "" | if startswith($root) then .[($root | length):] else . end) ]
  | @tsv
' "$TMP/osv.json" | sort -u > "$TMP/findings"

[ -s "$TMP/findings" ] || exit 0

echo "deps: Schwachstellen in Abhängigkeiten (blockierend ab deps_fail_severity: $level, decision 0025)"
sort "$TMP/findings" | sed 's/^/  /'
if grep -q '^blockierend' "$TMP/findings"; then
  echo "deps: blockierend. Korrigierte Version jünger als minimumReleaseAge: harness/quality-gates.md, Abschnitt 'Security fix younger than the release age'."
  exit 1
fi
exit 0
