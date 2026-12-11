# Tap to Find

## Asset cache versions

GitHub Pages already builds this branch with Jekyll. On each build,
`index.html` gets one timestamp (YYYYMMDDHHMMSS) from the Jekyll build time.
The stylesheet, game script, and both sound files use that timestamp as
`?v=...`. The game script passes its version to the confetti module too.

Keep the repository filenames unchanged. Don't bump version numbers by hand
or change the Pages publishing source. To preview the rendered site locally,
run `jekyll serve` with Jekyll installed; a plain file server will not render
the build timestamp. This only versions the static game files, not the
sticker catalog or images delivered by the Worker. Players still need to
reload the page to pick up a new build.
