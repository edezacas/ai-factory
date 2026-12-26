# The project of case 1, with the instructions that every client reads.
source "$(dirname "$BASH_SOURCE")/setup-code.sh"
ln -s AGENTS.md CLAUDE.md
git add -A
GIT_AUTHOR_DATE=2026-11-10T10:00:00 GIT_COMMITTER_DATE=2026-11-10T10:00:00 git commit -q -m 'Link the agent instructions'
