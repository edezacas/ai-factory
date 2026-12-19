# Test the committed tree with its own tests before adding the independent contract.
set -euo pipefail
stage=$1
shift
mapfile -t commits < <(git rev-list --reverse HEAD -- src/orders/order.ts)
revision=${commits[$stage]:?missing stage commit}
echo "stage $stage at $revision"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive "$revision" | tar -x -C "$work"
ln -s "$PWD/node_modules" "$work/node_modules"
(
  cd "$work"
  npm run --silent typecheck
  npm test --silent
)
mkdir -p "$work/test/hidden"
for contract in "$@"; do
  cp "test/hidden/$contract.test.ts" "$work/test/hidden/"
done
(cd "$work" && node_modules/.bin/vitest run test/hidden)
