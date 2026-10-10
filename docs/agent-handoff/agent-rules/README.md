# Archived agent-tool guidance

These files preserve durable AutoClaw, Cline, and Claude Code instructions present in the local working copy when this handoff was prepared. They are reference copies, not active tool configuration. Use each tool's current supported installation/initialization flow to restore its live rules and coordination state; do not copy old inboxes, generated task assignments, locks, or databases into a new session.

The project-specific engineering authority remains root `AGENTS.md`, followed by current source code and `DEPLOY.md`. AutoClaw instructions that require inbox checks, consensus, or task assignment only apply if that local coordination system is actually installed and initialized.

Archived files:

- `autoclaw-orientation.md`: AutoClaw operating model and state layout, rewritten to remove session-specific claims.
- `autobuild.md`, `cross-agent-protocol.md`, `cross-agent.md`, `doc-writer.md`, `intelligence.md`, `kdream.md`, `mateam.md`, `orchestrate.md`, `security-auditor.md`: local Cline guidance.
- `claude-cross-agent-protocol.md`: Claude Code coordination guidance.

The tool rules may describe commands/features that depend on a separately installed tool. Verify availability before relying on those commands.
