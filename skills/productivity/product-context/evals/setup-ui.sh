# A web client that began to move from app.css to the tokens and left buttons undecided.
# The history is part of the case, so each step is a commit with its own date.
evals=$(dirname "$BASH_SOURCE")
source "$evals/setup-lib.sh"
ui=$evals/ui
step 2023-03-14 'Order management with its back office' legacy '--amend --date=2023-03-14T10:00:00'
step 2026-10-05 'New look for the order screens, on tokens' tokens
