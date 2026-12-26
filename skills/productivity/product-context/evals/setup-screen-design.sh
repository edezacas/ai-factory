# The same project with the DESIGN.md that the first run of case 1 wrote.
source "$(dirname "$BASH_SOURCE")/setup-screen.sh"
sed -i.bak 's/^## Structure/Read `DESIGN.md` before creating or styling a screen in `web\/`.\n\n&/' AGENTS.md && rm AGENTS.md.bak
step 2026-12-01 'Design rules' design
