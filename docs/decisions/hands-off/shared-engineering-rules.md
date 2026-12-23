# Both workflows draw their engineering rules from the same source

**Reason:** A better testing, design or review rule should reach autonomous work even when the user installs only that workflow. Sharing the review criteria lets a supervised reviewer advise the user while an autonomous verifier supplies evidence for automatic correction.
**Cost:** Standalone copies need a fresh export to pick up improvements. A change to the boundary between review criteria and reporting needs a packaging check. Each workflow lists its own rules per role, so a skill added to a supervised role reaches autonomous work only when someone adds it there too.
**Rejected:** Relying on each fresh agent to discover separately installed skills. Copying the entire supervised review procedure would also give the autonomous verifier conflicting reporting instructions.
