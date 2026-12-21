# Independent tasks can run in parallel when their writes are isolated

**Reason:** Independent changes can progress while another task runs or waits for a decision. A single owner of integration can check the combined result even when the workers finish out of order.
**Cost:** An isolated task can pass its checks and still break another task when combined. Integration needs its own checks and recovery.
