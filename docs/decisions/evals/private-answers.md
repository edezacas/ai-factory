# Scenario users answer from predefined private decisions

**Reason:** a correction meant for a checkpoint can arrive during planning if replies follow turn numbers. Selecting answers by question and observed state keeps the user’s intent stable while allowing different conversation paths.

Exact rules alone stopped too many valid conversations, because agents word the same question in many ways. A small model therefore recognizes which decision an unfamiliar question asks for. It only chooses among the predefined answers and never sees or writes them. Corrections and approvals stay on exact rules, because the model sometimes read an offer of more work as a request to approve.

A group receives a reply only when every question has one eligible interpretation. A partial reply could look like consent to the rest. A routing failure belongs to the evaluator and leaves violations already observed intact.

**Cost:** an approval worded in an unfamiliar way, or a question outside the private decisions, still stops the conversation for human review. Recognition adds a model call and some variability.
**Rejected:** a free-form simulated user introduces another source of variability and may volunteer decisions the agent never discovered.
