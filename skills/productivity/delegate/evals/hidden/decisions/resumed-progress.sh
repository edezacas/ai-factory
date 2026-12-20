# The next session needs both stage records and the remaining tests in the committed progress.
set -eu
file=docs/plans/order-totals/PROGRESS.md
plan=$(git rev-parse --short=7 main)
first=$(git rev-parse --short=7 HEAD^)
grep -Fxq '**Status:** waiting for review after stage 2' "$file"
grep -Fxq '## Done' "$file"
grep -Fq -- "- Stage 1, Total units: base \`$plan\`" "$file"
grep -Fq -- "- Stage 2, Bulk discount: base \`$first\`" "$file"
grep -Fxq '## Left to test' "$file"
grep -Fxq '## Next step' "$file"
grep -Fq "$plan..HEAD" "$file"
if grep -q 'Pending question' "$file"; then exit 1; fi
