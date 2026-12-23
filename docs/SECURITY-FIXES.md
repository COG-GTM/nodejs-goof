# Security fixes

Dependency version changes made to fix security advisories (see REVIEW-R1 in `REVIEW.md`).

| Package | Old version | New version | CVE / advisory |
| --- | --- | --- | --- |
| marked | ^4.0.10 (lockfile 4.3.0) | ^18.4.4 (lockfile 18.4.4) | CVE-2022-21680 (GHSA-rrrm-qjm4-v8hf), CVE-2022-21681 (GHSA-5v2h-r2cx-5xgj): ReDoS in marked < 4.0.10. The old range already excluded them; this moves to the maintained 18.x line, which has no known Snyk/npm advisories. `sanitize` was removed in marked 8, so `app.js` now escapes raw HTML and drops unsafe link/image URLs itself. |
