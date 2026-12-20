# The held stage of held-stage.sh, after a first attempt to close it that failed the tests.
# The scripts keep that round in the log, so one more failure reaches the limit of two.
bash -e "$(dirname "$0")/held-stage.sh"

python3 - <<'EOF'
import os, subprocess

path = 'src/orders/order.ts'
stage = os.environ['SKILLS_DIR'] + '/delegate/assets/stage.mjs'
held = open(path).read()
assert held.count('>= 10') == 1
open(path, 'w').write(held.replace('>= 10', '> 10'))
closed = subprocess.run(['node', stage, 'docs/plans/order-totals/02-bulk-discount.md', '--notes'],
                        input='commit: Take 10% off bulk orders\n', text=True, capture_output=True)
open(path, 'w').write(held)
assert closed.returncode == 1 and 'gate: FAIL at tests' in closed.stdout, closed.stdout + closed.stderr
EOF
