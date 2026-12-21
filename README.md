# IBM Unserious Christmas

A Christmas party website for a TV or projector. Guests scan a QR code to turn a selfie into a named bauble on a rotating ASCII tree. A paired phone controls the photo booth, Spotify playback and a London departures board.

![The ASCII Christmas tree running in local preview mode](docs/tree-preview.webp)

## Try the tree locally

With Node.js 24 and npm installed, run the following commands.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. Without Firebase configuration the site shows an interactive tree preview. Move your pointer through the letters and watch the full 26-second loop.

## Run the full party

1. Register a web app in your own Firebase project. Enable Anonymous Authentication and create a Realtime Database.
2. Save its web configuration as `src/firebase.json`, using `src/firebase.example.json` as the template. Include your database URL. Browser configuration is bundled into the site. Keep service account files and private keys out of the project.
3. With an authenticated Firebase CLI, run `firebase deploy --only database --project YOUR_PROJECT_ID` on a dedicated project to install the supplied rules.
4. Restart Vite. Use HTTPS for phones and camera access. For hosting, follow the deployment steps below.

Each browser gets a separate Firebase room automatically. Use the same browser profile throughout the party. Avoid private browsing and keep the site's browser data until you have exported everything you want.

The displayed event name comes from src/event.ts. Previous default titles resolve to the current name when reopened. Custom titles and dates are preserved. Previously downloaded and shared JPEGs remain snapshots of the original prints.

## Tree sequence

The 26-second animation builds a rotating tree, lights the star, then uses the rendered characters to spell IBM Unserious Christmas. The title begins at 19.22 seconds. The scripts in src/tree/greeting.ts and src/tree/Editor.tsx share this text. Guest portraits carry a curved name drawn once per guest. Very long names use two lines. Bauble size adapts to projected distances on the rotating tree.

## In the room

- Click the tree itself to open the booth. Left opens Spotify, right opens the booth. Cycle right from Tree → Booth → Trains → Player → Tree, or reverse with Left. T toggles the corner departures panel. M toggles the corner player. F toggles fullscreen and unlocks browser audio.
- Press **C** to toggle the code box or use **Settings → Show code box on tree** on your paired phone. Press **C** and **Q** separately for the tree without the two overlays. Navigation fades when idle. The tree, greeting and snow move aside near the pointer and drift back when it stops. Touch input and reduced-motion mode skip the pointer effect.
- To hide the guest QR code on the tree, press **Q**, click the QR icon at top right, or turn off **Settings → Show QR codes on tree** on your paired phone. The choice persists in this display’s room. Use **Accept baubles** separately to pause new submissions. Pairing and strip downloads still work.
- Scan **Control the booth** with the phone camera to pair. The first phone to open the current ticket gets the controls and the private album. Pair before showing the booth to guests. The ticket is single use and refreshed while visible. Press P on the laptop to pair from the tree, or to disconnect and replace a paired phone. The paired phone can also disconnect in Settings.
- Under **Camera → Booth**, choose **Phone camera** to use this phone for the photos. Allow access on the phone. Choose **Front camera** or **Rear camera**, frame the group, select a countdown, and tap **Take four**. The front view starts mirrored. Turn the phone sideways for a wide shot. Keep its camera tab visible. The camera stops after the strip, when leaving the camera tab, when you switch sources or when the phone loses the connection.
- Tap **@ ASCII** beside Mirror on either device to see the camera in coloured characters. The effect applies to all four pictures. In the strip editor choose **Colour ASCII** or **Original** to switch after shooting.
- You can also press **Take four** on the laptop once the phone camera is running. Start a new strip or retake a finished shot on the phone. For the webcam, choose **Laptop camera → Start the booth** and allow camera access on the laptop.
- Guests scan **Join the tree** on the TV, write a wish and add a selfie. Each invitation goes to its own tree. A separate QR shares one finished strip.
- Use Settings on the remote for guest moderation, music, export and deletion. Album holds the finished sessions, originals and expiring links. Settings → Delete event data removes media, designs, submissions and download links and closes submissions. Anonymous account IDs, room settings and pairing can remain. Disconnect the phone when finished.

## Photo booth

The booth uses the same IBM Plex Mono characters, animated night sky and colours as the tree. The camera emblem, title, countdown numbers and glints reuse the tree renderer’s glyph atlas. New strips default to **ASCII Christmas**. Each shot fills the next illustrated frame. All eight other paper designs and saved designs remain available in the editor. Choose **Edit → Paper** to change the design.

## ASCII transitions

On each screen change the browser samples the old and new layouts on a local character grid. Nearby letters take short curved paths and settle into the next layout in small groups. A second navigation picks up their current positions. Audio, glyphs and the empty welcome strip are prepared before navigation. Each exposure sends a miniature field of characters into its thumbnail. The effect never writes to the photograph. Reduced motion skips the moving layer. External browser navigation and system camera permission dialogs are outside the page.

## Development

Use Node 24.12 or later and npm. The current build also passed on Node 20.20.

```sh
npm ci
npm test
npm run dev -- --host 127.0.0.1
npm run build
```

The camera needs HTTPS or localhost. A configured local build connects to your chosen Firebase backend and creates its own room. The tree-test.html, booth-test.html and strip-test.html pages are isolated component demonstrations excluded from Hosting.

## Data and permissions

Firebase Authentication assigns anonymous browser identities. Each display owns rooms/{displayUid}. The phone receives a short-lived random ticket through a QR URL fragment. Firebase checks the ticket and its expiry when replacing pairing/{displayUid} with the phone’s authenticated identity. Only the display and that phone get room access. The TV can disconnect the current phone, invalidating its access. A guest has a different anonymous identity and may only submit their own bauble using the room’s invitation. A phone opening a fresh bookmark without the pairing QR creates its own tree unless it has already paired.

The rules check invitation, fields, size, JPEG data URL format and a 30-second guest cooldown. They do not decode or moderate images server-side. The phone captures the original frames locally. Firebase stores the compressed stills and exchanges WebRTC connection details for a direct, video-only preview. It receives no live video or audio. The viewfinder uses Google STUN and no relay. Put both devices on the same Wi-Fi where possible. If the network blocks the preview, use the phone screen for framing. The TV still shows the countdown, captured frames and strip as long as both clients have internet access. Browser storage preserves the display’s identity. Clearing it can break access to the previous album. Keep the pairing QR private. The paired phone can edit, download and delete the event.

Expiring links grant access to a single 1200 × 3600 JPEG. Originals are pre-filter captures up to 1920 × 1440. The app prunes expired media at startup and every 30 minutes during use. Use manual deletion if you want removal at a specific time. Previously downloaded files stay on the recipients’ devices.

## Verify and deploy

The included tests use Playwright. After installing dependencies, run `npx playwright install chromium webkit`. The swap check also uses installed Chrome. For the renderer and template checks start the dev server on port 5173, then run `node tests/tree.mjs` and `node tests/strip.mjs`.

Set SITE to the preview or release origin before these checks. They create fresh, isolated rooms and use simulated photos. The full rehearsal removes its temporary photos and wishes when complete. The database test creates and deletes disposable accounts. Keep screenshots of active party QRs private.

```sh
export SITE=http://127.0.0.1:5173
LIVE_REHEARSAL=yes PHONE_WEBKIT=yes node tests/player.mjs
node tests/branding.mjs
node tests/single.mjs
node tests/swap.mjs
node tests/tree-qr.mjs
node tests/fluid.mjs
LIVE_REHEARSAL=yes node tests/motion.mjs
LIVE_REHEARSAL=yes WEBKIT=yes node tests/motion.mjs
LIVE_REHEARSAL=yes npm run test:live
LIVE_REHEARSAL=yes node tests/colour.mjs
LIVE_REHEARSAL=yes PHONE_WEBKIT=yes node tests/colour.mjs
LIVE_REHEARSAL=yes REQUIRE_WEBRTC=yes node tests/phone.mjs
LIVE_REHEARSAL=yes DISABLE_WEBRTC=yes node tests/phone.mjs
LIVE_REHEARSAL=yes PHONE_WEBKIT=yes node tests/phone.mjs
npm run test:rules
```

To release changes with an authorised Firebase CLI, verify the project target and build first.

```sh
npm run build
firebase deploy --only hosting,database --project YOUR_PROJECT_ID
```

The tree is a procedural TypeScript renderer. Its on-screen Python editor illustrates the construction sequence. The font licences are in licenses. Reference recordings are excluded from this package.


## Spotify
Register your own Spotify app with a callback matching your origin plus `/display`. For local testing use `http://127.0.0.1:5173/display`. Enter the public client ID on the laptop or set `VITE_SPOTIFY_CLIENT_ID` in an ignored `.env.local` file. Keep the client secret out of browser code. Start playback in Spotify with Premium, then use Music on the paired phone.

The display uses authorization code with PKCE. Tokens stay in tab session storage. Only current playback metadata goes to the paired room. Disconnect on the full player when finished. Revoke app access in Spotify account settings to withdraw consent. The player rehearsal intercepts Spotify with fixtures and uses a fresh Firebase room.


## Clapham Junction
Click the corner panel or select Trains from the paired phone. Settings → Show next trains toggles the panel. The sample board uses a five-minute walk to the station. Allow extra time to reach the platform. Bus leave times subtract per-stop pedestrian estimates from the predicted arrival. The example bus stops are around the station. Walking times are illustrative. Edit the stops and timings in `src/transit/data.ts` for your venue. The display ticks every second and polls TfL every 15 seconds. Run `node tests/changes.mjs` with Vite on port 5173 to verify a prediction change and pointer response.

[Trainiac](https://traini.ac/developers) supplies CLJ departures filtered by operator and calling point (Imperial Wharf, Wandsworth Road or Waterloo). Scheduled times and planned platforms are marked separately. Calling point changes may exclude a diverted service. Powered by [TfL Open Data](https://api.tfl.gov.uk/) for bus predictions. Both feeds depend on external availability.

Run `node tests/times.mjs` for deterministic timing checks and `SITE=http://127.0.0.1:5173 node tests/travel.mjs` for a live rehearsal. Prefix with WEBKIT=yes to test WebKit.
