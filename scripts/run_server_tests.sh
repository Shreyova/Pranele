#!/usr/bin/env bash
# Run Kamra's server tests, one module at a time, from the bench folder:
#
#   apps/kamra/scripts/run_server_tests.sh SITE [PART] [PARTS]
#
# Every test_*.py file under kamra/ that holds a test is found here, so a new
# file runs without being added to any list. CI splits them over PARTS jobs.
# A file whose tests don't run (no TestCase class, a failed import) fails.
set -uo pipefail
site=${1:?usage: run_server_tests.sh SITE [PART] [PARTS]}
part=${2:-1} parts=${3:-1}
app=$(cd "$(dirname "$0")/.." && pwd)

mapfile -t modules < <(cd "$app" && grep -rlE '^\s*(async )?def test_' --include='test_*.py' \
	--exclude-dir=scripts kamra | LC_ALL=C sort | sed 's/\.py$//; s#/#.#g')
[ "${#modules[@]}" -gt 0 ] || { echo "No test files found"; exit 1; }

out=$(mktemp) failed=() ran=0
trap 'rm -f "$out"' EXIT
for i in "${!modules[@]}"; do
	[ $((i % parts + 1)) -eq "$part" ] || continue
	m=${modules[$i]} ran=$((ran + 1))
	echo "::group::$m"
	bench --site "$site" run-tests --module "$m" 2>&1 | tee "$out"
	echo "::endgroup::"
	# known bugs are pinned as expected failures and a few tests skip by
	# design, so OK may carry those counts. A module with both unit and
	# integration tests prints two results: one OK must not hide a FAILED.
	if grep -qE '^FAILED' "$out" ||
		! grep -qE '^OK( \(((expected failures|skipped)=[0-9]+(, )?)+\))?$' "$out"; then
		failed+=("$m")
		echo "::error::$m failed"
	fi
done

echo "$ran test files run, ${#failed[@]} failed"
[ "${#failed[@]}" -eq 0 ] || { printf '  %s\n' "${failed[@]}"; exit 1; }
[ "$ran" -gt 0 ]
