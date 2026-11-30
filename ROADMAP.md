# NORTE Secure · revisión técnica
Candidate branch, not production. Do not merge until browser checks pass, a real iPhone smoke test is complete, the historical privacy issue is resolved and Pages uses GitHub Actions.
## Product research
- https://github.com/zamai/open-habit — quick recording, no failure inferred from missing days.
- https://github.com/HabitatHQ/habitat — check-ins and local-first records.
- https://github.com/mbaffour/lifexp — reports, calendar and backup restoration.
- https://github.com/idrisimo/habitgrid — calendar heatmaps and versioned migration.
- https://github.com/vincenzo-afk/Synapse — multi-discipline organization.
## Next iteration
1. Observatory: distinguish missing data from zero; compare recorded weeks and show coverage. Candidate implemented.
2. Decision journal: decisions, alternatives, review dates and outcome; local encrypted only.
3. Discipline timeline: calendar without streak pressure and optional pauses.
4. Weekly review: user chooses topics; never infer adherence from missing data.
5. Versioned backup restore preview and safe rollback. Never store private data or access tokens on GitHub.
## Release gates
Unit tests, Chromium/WebKit, actual iPhone, encrypted migration/restore, offline reload, dependency integrity verification, history cleanup, permission minimization. A passing test run is not a security audit. No automatic release from a development branch.
