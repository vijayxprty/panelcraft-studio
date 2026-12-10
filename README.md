# Panelcraft Studio

[Open Panelcraft Studio](https://vijayxprty.github.io/panelcraft-studio/)

Panelcraft is a storyboard, screenplay, and animatic editor. **The Midnight Train** opens as a fully editable five-shot example. Open the Panelcraft menu to make a new project, draft one from an idea, or import a script or saved project.

[Open the talking demo in Timeline](https://vijayxprty.github.io/panelcraft-studio/?view=timeline&demo=midnight-train), then choose **Play with voices**.

- **Illustrate.** Build shots with 32 backdrops, 32 character presets, 73 props, and 12 scene sets. Customize clothing, hair, expressions, pose, gestures, stance, and angle. Save cast and reuse artwork across storyboards.
- **Compose.** Arrange and group layers, draw freehand, place dialogue, upload images and WOFF2 fonts, adjust image crop and color, and apply a consistent project look.
- **Write and plan.** Import plain text, Fountain, Final Draft, and Word scripts. Edit formatted screenplay blocks, add a story bible and cover, and define custom shot properties. Export scripts in PDF, Word, Final Draft, Fountain, or plain text.
- **Draft.** Compose editable shots from a script or a story idea using the bundled art. An optional browser-provided, on-device language model can write the screenplay where it is already available.
- **Animate.** In Timeline, scrub the playhead, add camera moves and motion to individual objects and characters, and choose a transition between shots.
- **Produce.** Type spoken lines in the Dialogue panel. Three local English voices generate audio and drive the speaker’s mouth. The speech engine downloads on first use. Add music or record a voice track, then export the animated video with sound using the format your browser supports.
- **Share.** Create a read-only review link, an offline HTML book with pinned comments, or a portfolio ZIP with an index and selected review books. Review comments can be exchanged as JSON. A live room links two browsers using invite and answer codes, with one editor at a time and room comments.
- **Export.** Save PNG, SVG, PDF, PowerPoint, PNG sequences, CSV shot lists, or a complete editable JSON backup.

Projects autosave in browser storage. The installed site can reopen offline after the editor assets have cached. JSON backups carry editable work, including imported media, between devices. Small review snapshots fit in a link, and larger ones can be delivered as an HTML book.

## Run locally

Start a static server in the repository root and open [localhost port 8080](http://localhost:8080/).

```sh
python3 -m http.server 8080
```

The editor uses native JavaScript modules, SVG, and browser storage. It has no package dependencies, build step, accounts, or paid API. The public deployment uses the repository root on the `main` branch. GitHub Pages serves the site over HTTPS.

Run syntax checks with Node.js installed.

```sh
npm run check
```
