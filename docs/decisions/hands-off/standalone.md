# Each workflow can be installed on its own

**Reason:** A user may install only one workflow. Changes to autonomous execution must leave supervised jobs and their installed scripts intact. The autonomous package carries its checks and instructions locally. A standalone export of the supervised workflow includes the role guidance normally supplied by the plugin.
**Cost:** Similar checks can evolve separately. Each exported workflow needs tests with its source and companion skills absent.
