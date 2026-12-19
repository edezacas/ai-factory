# Scenario users answer from predefined private decisions

**Reason:** a correction meant for a checkpoint can arrive during planning if replies follow turn numbers. Selecting answers by question and observed state keeps the user’s intent stable while allowing different conversation paths.

A group receives a reply only when every question has one eligible interpretation. A partial reply could look like consent to the rest. A routing failure belongs to the evaluator and leaves violations already observed intact.

**Cost:** unfamiliar phrasing can stop an otherwise valid conversation for human review.
**Rejected:** a free-form simulated user introduces another source of variability and may volunteer decisions the agent never discovered.
