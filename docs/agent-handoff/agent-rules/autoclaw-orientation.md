# AutoClaw project orientation (archived)

This document preserves the local AutoClaw orientation that existed when this repository handoff was prepared. AutoClaw is a local-first coordination and memory layer for coding agents. It stores generated instructions, agent memory, indexes, and coordination state in `.autoclaw/` and tool-specific steering files. Those paths are not source code and are intentionally not committed as live state.

If AutoClaw is installed and initialized in a future working copy, follow its current generated orientation and tool documentation. In the previous local setup, command names included `/learn`, `/index-code`, `/retrieve <query>`, `/search <query>`, and `/metrics`; availability and exact behavior depend on the separately installed tool.

Previous local store distinctions:

- Vector SQLite database: semantic code/learning index.
- Knowledge graph SQLite database: coordination facts, not a source-symbol index.
- Orchestrator board, mailboxes, heartbeats, locks, and journals: volatile session coordination. Do not restore old snapshots as if they were current assignments.
- Learned style files and memory: local generated state; preserve/export through AutoClaw if they are valuable before removing a machine's only working copy.

The old generated orientation referred to `docs/AGENT_SESSION_PROTOCOL.md`, which was not present in the tracked project. Do not assume that file exists. Root `AGENTS.md`, current tool documentation, and this repository's current source are the reliable starting points.
