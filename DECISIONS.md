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

## Stages 3 and 4: Dig mode and scenes
- **Not to scale.** Layers get enough room to be seen; the depth readout carries the real numbers.
- **The opening scene follows satellite land cover,** so the Sahara isn't a meadow. The city, trees and fields are generic.
- **The Causeway erupts from a crack, not a cone,** because its basalt is a flood lava. Cones are kept for ash and pale lava.
- **Unclear evidence gets an empty scene** that says why.

## Stage 5: Walk
- **Answers are cached in the page's memory only.** Keeping them on disk would have kept a record of where you went. The cost: reloading with no signal loses them. Saved cores do survive, because you chose to keep them.
- **A new lookup needs a move of more than the GPS error,** so standing still doesn't trigger one.

## Stage 6: Look Down
- **The camera's angle of view is assumed** (65° along the long side), because browsers don't report it. The hole may drift slightly on some phones.
- **No WebXR.** It was only to be added once everything else was finished, and it can't be checked without a phone. iPhone Safari doesn't support it.

## Stage 7: London
- **A tunnel's depth is its nearest station's platform depth,** and only within 350 m of that station. The app says so.
- **"Close by" means within 120 m** of the mapped route.
- **The Tube appears at its depth, inside the clay.** The Romans and rivers come first, because we have no depth for this exact spot.

## Stage 8: Share
- **Cores are kept in the browser** (30 at most) with the rounded position, so they reopen offline. The position never goes on the picture or in its file name.

## Checking
- **Tests drive the installed Chrome** instead of downloading another browser.
- **Rate limits are per server copy, in memory.** Vercel may run several copies, so the limit is a courtesy, not a guarantee. A shared limit needs a paid or signed-up store.
