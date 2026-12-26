# An API with sessions, where customers see their own orders.
evals=$(dirname "$BASH_SOURCE")
source "$evals/setup-lib.sh"
ui=$evals/security
step 2026-03-02 'Orders API' app
ln -s AGENTS.md CLAUDE.md
git add -A
GIT_AUTHOR_DATE=2026-03-03T10:00:00 GIT_COMMITTER_DATE=2026-03-03T10:00:00 git commit -q -m 'Link the agent instructions'
