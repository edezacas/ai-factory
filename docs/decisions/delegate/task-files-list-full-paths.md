# A task's file list names each file by its full path from the project root, as a rule the planner follows and no script checks

**Reason:** the scope check matches the listed paths exactly, and a list that shortened names made it fail on correct work. No script runs while the plan is written, so the rule is the simplest place to prevent it.
**Rejected:**
- Checking the list when the plan is committed. It needs one more step and one more instruction in every plan.
- Letting the scope check accept a bare file name that matches one changed file. It loosens the check the stage relies on.
