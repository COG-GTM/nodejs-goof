# Review rules for nodejs-goof

## REVIEW-R1: security fixes must be logged
Any pull request that changes a dependency version in `package.json` must also add an entry to `docs/SECURITY-FIXES.md` listing the package, the old version, the new version and the CVE or advisory it fixes. If a PR changes a dependency version without that entry, report it as a bug and cite "REVIEW-R1" in the finding.
