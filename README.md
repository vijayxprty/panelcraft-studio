# Panelcraft Studio

[Open Panelcraft Studio](https://vijayxprty.github.io/panelcraft-studio/)

Panelcraft is a visual storyboard editor. **The Midnight Train** opens as an editable five-shot example. Use the Panelcraft button in the header to make a new storyboard, open a saved project, or import a JSON backup.

- Build shots with 32 illustrated locations, 32 character presets, 55 props, and 12 scene sets. The artwork is bundled with the editor.
- Pose human characters, change their expressions and colors, and save customized characters to a project's cast.
- Compose each shot with editable layers, transforms, opacity, layer ordering, dialogue balloons, shapes, freehand drawing, and raster image uploads.
- Group shots into scenes. Reorder them in the board or filmstrip, write action and dialogue in Script, and edit camera settings and timing in Shot list.
- Import plain text or Fountain-style scripts. Scene headings start scenes, and paragraphs become shots. The import keeps the original text in each shot's Action field.
- Play a timed preview or export a PNG, SVG, storyboard PDF, PNG sequence, CSV shot list, or JSON backup. Browsers with MediaRecorder and canvas capture can also export a silent animatic video.

Projects autosave in the current browser's storage. A JSON backup carries the entire editable project, including uploaded images, between browsers or devices.

## Run locally

From the repository root, start a static server and open [localhost port 8080](http://localhost:8080/).

```sh
python3 -m http.server 8080
```

The editor uses native JavaScript modules and inline SVG. It has no package dependencies, external APIs, build step, or accounts. GitHub Pages serves the repository root on the `main` branch.

Run the syntax check with Node.js installed.

```sh
npm run check
```
