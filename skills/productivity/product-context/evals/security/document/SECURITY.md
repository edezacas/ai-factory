# Security

## Protect

- Prices. Each customer negotiates its own, so nobody outside that customer sees a price or a total.
- Orders of one customer from every other customer.

## Trust

- Customer: signed in with a session. Everyone in a customer sees all its orders.
- Anyone with a link: unknown, often a warehouse or a carrier that also works for competitors.
- Back office: staff on the internal network, trusted.

## Rules

- A token is stored only through `hashToken` in `src/security/tokens.ts`.
- Something of another customer answers 404, never 403.

## Accepted

- Links sent outside do not expire, because customers print them on delivery notes. Holds until a customer asks for an expiry.
- The API does not limit requests. The gateway in front of it does.

## Open

- How long orders are kept. Ask before deleting any.
