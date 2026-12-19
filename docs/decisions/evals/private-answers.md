# Scenario users answer from predefined private decisions

**Reason:** a correction meant for a checkpoint can arrive during planning if replies follow turn numbers. Selecting answers by question and observed state keeps the user’s intent stable while allowing different conversation paths.
**Cost:** ambiguous questions can require human review.
**Rejected:** a free-form simulated user introduces another source of variability and may volunteer decisions the agent never discovered.
