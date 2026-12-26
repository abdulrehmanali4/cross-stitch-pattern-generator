# Cross Stitch Pattern Generator

Stitch Studio converts a PNG, JPEG or WebP image into an editable full-cross chart, a thread key and a printable PDF. All processing runs in the browser.

## Try a pattern

Open `index.html` in a modern browser with the `src` and `vendor` folders intact. Select **Try the flower sample**. A 48 × 48 chart appears. Select a thread, choose **Paint** or **Erase**, edit a stitch, then undo the change.

To convert your own art, choose an image and adjust the longest side (16–300 stitches), palette limit (2–32 colors), sampling and background. Choose **Convert image**. A transparent background preserves internal white areas. Edge removal works well for motifs on uniform paper. Re-conversion replaces manual edits.

- The dimensions depend on the fabric count and how many threads each stitch covers. A 70-stitch width on 14-count Aida over one measures 5 inches before margins.
- Select the classic PDF booklet or the detailed chart pack. Choose A4 or Letter, and color, monochrome or both. Use a short Latin-script title for the built-in PDF fonts.
- Download a stitched PNG, a thread-count CSV or a finished mockup. Motion export depends on the browser's MediaRecorder codecs.
- Save a `.stitch.json` file to continue editing. It contains the grid, palette and settings. Keep the original image separately. Reopened projects default to a stitched PDF cover.

## Limitations and provenance

The 454 DMC reference entries provide approximate RGB matches. Verify thread availability and colors against physical samples. Only full crosses are represented. Fractional stitches, beads and backstitch are outside the file format. The displayed texture is a digital preview.

`src/studio.js` handles CIELAB matching, editing and detailed PDF output. `src/booklet.js` handles compact pages and callouts. `src/artwork.js` renders fabric and thread previews. The thread dataset in `src/threads.js` and the PDF library in `vendor/` have separate notices in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). Keep these notices with the files.

## Browser tests

The app runs directly in the browser. To run the optional automated tests, use Python 3.10 or newer in a virtual environment. Run these commands from this repository's root.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python -m unittest discover -s tests -v
```

The first setup downloads test dependencies. Alternatively, set `CHROMIUM_BIN` to an existing Chromium executable and skip the browser download. Tests open the local page with networking disabled.

## Review status

This is a local review copy. The project owner has not yet chosen a distribution license for the project code. Third-party notices retain their own terms.
