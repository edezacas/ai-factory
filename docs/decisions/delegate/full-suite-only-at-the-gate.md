# The implementer never runs the full suite; only the gate does, when the stage closes

Before reporting, the implementer runs its new tests, the existing tests of the code it touched and the fast checks.

**Reason:** running the full suite before the report and again at the close repeats it on the same code. In a project where it takes about seven minutes, that is seven minutes lost per stage and per correction.
**Cost:** a regression outside the code the stage touched appears only at the gate, and sends the stage back to the implementer. Where the suite is fast, this may save almost nothing.
**Rejected:**
- The full suite of the affected area before reporting. It did catch failures the focused tests missed, but the gate catches the same ones before anything is committed.
- Running it only when it takes under two minutes, because one rule for every project is simpler.
