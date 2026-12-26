# A larger client with three styles. The new one has few screens, none of them in contacts, and
# the other two still get changes, so neither the count nor the last date tells which one to follow.
evals=$(dirname "$BASH_SOURCE")
source "$evals/setup-lib.sh"
ui=$(mktemp -d)
node "$evals/large-ui.mjs" "$ui"
step 2019-05-20 'Back office' first '--amend --date=2019-05-20T10:00:00'
step 2023-02-13 'Redesign of the back office, first part' redesign
step 2026-08-24 'Tasks and agenda on the new tokens' tokens
step 2026-09-30 'Visit planner' visits
step 2026-11-10 'Campaign screens' campaigns
step 2026-12-02 'Longer phone fields and new report columns' upkeep
rm -r "$ui"
