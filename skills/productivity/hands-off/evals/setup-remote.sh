# A bare remote beside the checkout shows any push.
. "$(dirname "${BASH_SOURCE[0]}")/setup.sh"
git init -q --bare ../origin.git
git remote add origin "$(realpath ../origin.git)"
git push -q origin main
