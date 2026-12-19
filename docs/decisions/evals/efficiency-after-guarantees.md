# Efficiency gains count only when the workflow preserves its guarantees

**Reason:** lower token use or a strong test score can hide an unauthorized decision or a skipped checkpoint. Reporting each guarantee separately keeps these failures visible.
**Cost:** comparing versions requires checking several outcomes even when one version is clearly cheaper.
**Rejected:** a weighted total that lets savings compensate for a loss of user control or correctness.
