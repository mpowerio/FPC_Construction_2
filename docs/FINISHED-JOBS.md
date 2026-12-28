# Publish a finished job

Needed: the town, the month, what was done, and photos the owner approved. No customer name, street,
subdivision, phone or price. Check each photo for faces, license plates and house numbers.

1. `node tools/site/job-photo.mjs ~/photo.jpg aiken-patio-1` (removes GPS and camera data).
2. Add one entry to `JOBS` in `tools/site/jobs.mjs` (the commented example shows every field).
   The town must be on the list in `tools/site/towns.mjs`.
3. `node tools/site/build.mjs`, then `node --test tools/site/local-search.test.mjs`, then open a PR.

The job appears on its service page. The build refuses street-like text, prices, phone numbers and missing
photos, but it cannot recognise a person's name. Read the words before you merge.
