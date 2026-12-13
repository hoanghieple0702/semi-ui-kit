# CHANGELOG fragments

A PR does not edit `CHANGELOG.md`. It adds one file here, `<issue>-<slug>.md`: one or more `- ` bullets as they should
read in the changelog, with what apps must do. No headings. `npm run bump -- X.Y.Z` moves every fragment into the
"Unreleased" section of `CHANGELOG.md` and deletes it; `npm run check` rejects a fragment that would break that section.
