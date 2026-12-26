# SECURITY.md

An agent that adds a feature follows the protections it finds in the code. It cannot see which data is sensitive for this product or which risks the user already takes, so it exposes the first and adds protections against the second. The file is for those two things.

````md
# Security

## Protect

- <Data or action>. <Who must not see it or do it>.

## Trust

- <Who>: <how they get in, and what they are trusted with>.

## Rules

- <What always holds>, through `<file or function that enforces it>`.

## Accepted

- <Risk>, because <reason>. Holds until <condition>.

## Open

- <Choice>: <options>. Ask before choosing.
````

Keep that order, and only the sections with something to say.

## Find what to ask

- Look at who can reach the system, what each one sees, what leaves it and what it stores. Ask which of that would do real harm in the wrong hands, because the code treats a secret and a harmless value the same way.
- Ask about people outside the system too, such as whoever receives a link, a file or an email.
- When the code takes a risk and nothing says why, ask whether it is accepted or pending. Say what could happen, in terms of the product.
- Write a rule that the code already enforces only if an agent could break it without noticing.

## Leave out

- Advice that holds for any project, such as validating input.
- Vulnerabilities found and audit results. Tell the user in your final message, because they are pending work and a public file would show them to anyone.
- Secrets, and where they are kept.
