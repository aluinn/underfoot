# Underfoot

What's beneath you, and what that place looked like in the past. Scroll down to go back in time.

![A core from Bank, London](screenshots/8-share/bank-picture.jpg)

## Run it
Needs Node 20.9 or newer. No keys, no accounts.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Run `npm test` for the tests and `npm run build` for a production build.

## Put it on Vercel
1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Choose **Add New**, then **Project**.
3. Import `underfoot`. If it isn't listed, let Vercel see the repository when GitHub asks.
4. Leave every setting as it is. There are no environment variables.
5. Press **Deploy**, then open the `.vercel.app` address on your phone.

Use the main address, not a preview link: previews can ask for a Vercel sign-in. Every push to `main` deploys again. Camera, motion and location only work over HTTPS, which Vercel gives you; your computer's local address won't do on a phone.

## What's in it
- **Dig:** scroll through the layers to the centre of the Earth.
- **Walk:** a map, a pin to drag, nearby history, and a signal when you cross onto different rock.
- **Look down:** a hole in the ground through your camera. A visualisation; the phone senses nothing.
- **London:** Tube tunnels, buried rivers and the Roman city.
- **Cores:** save a place on your device, or share it as a picture.

## How sure is it?
Every layer says which of these it is.
- **Measured:** a borehole within 150 m, to its drilled depth.
- **Mapped:** a geology map names this rock at the surface.
- **Estimated:** the usual stack or thickness for the area.
- **Illustrative:** the general structure of the Earth.

All scenes are drawings. Sources and licences are in [DATA.md](DATA.md), choices in [DECISIONS.md](DECISIONS.md).

## Privacy
Your position is rounded to about 100 m, then sent through the app's server to public databases. The map tiles come straight from OpenFreeMap, which can see roughly which area you're viewing. The app has no analytics, doesn't log positions and doesn't store where you've been. Cores you save stay in your browser.

## Where things are
- `src/lib/engine`: location in, layers out. `src/lib/server`: the outside services.
- `src/dig`, `src/three`: the descent, rocks and scenes. `src/walk`, `src/look`, `src/share`: the other modes.
- `scripts/capture-fixtures.ts` refreshes saved responses; `scripts/build-london.ts` rebuilds the London file; `scripts/{shoot,edge,places,fps}.ts` check the running app.
