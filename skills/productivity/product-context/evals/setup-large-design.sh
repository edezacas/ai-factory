# The same client with the DESIGN.md that the first run of case 5 wrote, never one picked by hand.
source "$(dirname "$BASH_SOURCE")/setup-large.sh"
sed -i.bak 's/^## Structure/Read `DESIGN.md` before creating or styling a screen in `web\/`.\n\n&/' AGENTS.md && rm AGENTS.md.bak
cp "$evals/large-design.md" DESIGN.md
git add -A
GIT_AUTHOR_DATE=2026-12-03T10:00:00 GIT_COMMITTER_DATE=2026-12-03T10:00:00 git commit -q -m 'Design rules'
