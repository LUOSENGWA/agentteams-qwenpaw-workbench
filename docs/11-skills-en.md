# Skill Center & MCP

A unified surface for team skills (Manage tab → Team Management → "Skill Center", three collapsible sections). Note: the plugin's former "Host skills" tab was removed in 0.5.0-beta.14.16 (host Agent skill management is a QwenPaw core feature, managed in the host console; this plugin does not duplicate it).

## The three Skill Center sections

### ① Skill catalog (read-only)

The Controller-side skill list (`GET /api/v1/skills`) — which skills are available in the cluster.
**Depends on the upstream skill endpoint merging**: until then a 404 placeholder card shows (expected, not a fault).

### ② Worker × skill assignment matrix

Rows = Workers, columns = skills, checkbox = assign/revoke.

- Assigned state is **pre-populated** (you see the real state on open, not an empty form)
- Saving goes through the skills field of `PUT /workers` (**merge semantics** — only the skills field changes, no other Worker config is touched)
- **Permissions**: L1 can write; L2 is limited to its own team; rejections (403/404) show the reason explicitly, never silent

### ③ MCP Servers matrix

MCP Server list and assignment: **name / url / transport edited inline**, writable by L1.

## Host skills (moved out of the plugin)

"Host skills" = **this machine's own QwenPaw instance SkillPool** (the host Agent's skills), not the Workers' team skills. The tab was removed from the plugin in **0.5.0-beta.14.16** (the host skill system is a QwenPaw core feature managed in the host console; this plugin keeps only the team-side "Skill Center" and no longer provides a host-side entry).

## Common situations

- The matrix opens empty: the Worker has no skills assigned (or L2 and the Worker is outside your team scope)
- A save is rejected: the hint carries the 403/404 reason (insufficient permission / Controller version doesn't support it)
- The skill catalog shows a placeholder card: it lights up automatically once the upstream endpoint merges — no plugin upgrade needed
