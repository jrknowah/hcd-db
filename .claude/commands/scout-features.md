---
description: Run the feature-scout agent to gather and rank new feature ideas
argument-hint: "[optional focus, e.g. 'Section-5 nursing' or 'admin reporting']"
---

Use the `feature-scout` subagent to gather new feature ideas for this repository.

Focus: $ARGUMENTS

If no focus is given, survey the whole app. When the agent finishes, show me its top ideas
and tell me which IDs it added or updated in `docs/feature-ideas.md`.
