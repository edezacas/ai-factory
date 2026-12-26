# The documents were right once. Then the filters and the primary colour changed.
source "$(dirname "$BASH_SOURCE")/setup-ui.sh"
sed -i.bak 's/^## Structure/Read `agent_docs\/ui.md` before changing a screen.\n\n&/' AGENTS.md && rm AGENTS.md.bak
step 2026-10-06 'Document the interface' docs
step 2026-11-12 'List filters as fields' fields
sed -i.bak 's/#1f6f5c/#17594a/' web/styles/tokens.css && rm web/styles/tokens.css.bak
step 2026-11-20 'Darker primary for contrast' fields
