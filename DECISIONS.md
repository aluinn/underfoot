# Decisions

Choices made while building without asking, newest stage last.

## Before starting
- **GitHub.** The brief said not to push. You later asked for the project to go to `aluinn/underfoot` and for commits as work happens, so finished pieces are pushed there. The repository is public, so commits use your GitHub no-reply address and `PROMPT.md` is kept out.

## Stage 1: data
- **Digital borehole logs are used in full.** BGS publishes AGS logs as structured text under the Open Government Licence, so "measured" layers are real descriptions with real depths. One request returns every log inside a small box.
- **Location is rounded to 0.001° (about 100 m) before it leaves the phone.** Fine enough for a geology map, too coarse for a doorstep.
- **The app sends locations to its own server by POST, not in the web address.** Web addresses end up in hosting logs. The cost is that a CDN can't cache answers, so the server and the phone cache them instead.
- **Ancient latitude uses the MERDITH2021 plate model.** The service's default measures position against the mantle, which puts Devonian Britain at 24° N. Models tied to magnetic evidence, the right reference for climate, put it near the equator. We tested three models.
- **Old maps are links only.** The National Library of Scotland's map layers now need a MapTiler account and are non-commercial.
- **Sea depth uses GEBCO 2020** through Open Topo Data. It was not in the brief, but without it the mid-Atlantic had nothing true to show.

## Stage 2: layers
- **Two confidences per layer:** one for "this rock is here", one for "it stops here". A map can be sure of the rock and know nothing of its depth.
- **"Very close" means 150 m.** Further than that, a borehole is listed but not used.
- **Only wording we understand becomes a number.** Lexicon thickness entries that vary by region are refused and shown as "not recorded".
- **A mapped unit at the surface may have lost its top,** so its published thickness is a ceiling. The drawing puts the line halfway; the text gives the range.
- **Once one thickness is unknown, every depth below it is unknown** until the deep Earth, where global models take over. We don't guess to fill the space.
- **Missing time is the smallest gap the ages allow.** Gaps under 2 million years, or under 2% of the rock's age, are ignored as dating noise.
- **Sonning Eye figures are thicknesses, not depths.** The brief lists them as metres below surface; the memoir gives them as thicknesses, so depths are added up from the top.
