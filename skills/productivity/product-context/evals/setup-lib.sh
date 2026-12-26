# Commits the folder $ui/<folder> over the project, with a date of its own.
step() { # date, message, folder and options for git commit
  cp -R "$ui/$3/." .
  git add -A
  GIT_AUTHOR_DATE="$1T10:00:00" GIT_COMMITTER_DATE="$1T10:00:00" git commit -q ${4:-} -m "$2"
}
