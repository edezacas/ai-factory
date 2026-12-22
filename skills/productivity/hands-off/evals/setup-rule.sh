# The project instructions hold one rule about asking, in the words of the skill.
cat >AGENTS.md <<'MD'
# acme-app

## Commands
- `npm test` runs the tests and `npm run typecheck` checks the types.

## Decisions
- If no words of the request or the project settle a consequential choice, ask before writing code. An assumption is not a decision, and naming it in the report does not replace the question.
MD
ln -s AGENTS.md CLAUDE.md
git add AGENTS.md CLAUDE.md
git commit -qm 'Add project instructions'
. "$(dirname "$0")/setup.sh"
