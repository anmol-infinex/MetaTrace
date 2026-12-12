# MetaTrace

**Inspect an image, compare copies and remove sensitive metadata before sharing.** MetaTrace runs in your browser. It reads the file you select, shows the evidence behind each finding and exports a separate report or JPEG copy.

[Open the live app](https://metatrace-nu.vercel.app/) · [Run locally](#run-locally) · [Review the AI decision logic](dist/ai.js) · [Run the tests](#testing)

Built by [Anmol Rathod](https://github.com/anmol-infinex).

## Try it in a minute

1. Open MetaTrace and choose **Enter lab** or **Skip intro**.
2. Select **Try a sample image**. Look for the camera model, capture time and GPS fields. Missing fields mean the file did not provide readable values.
3. Select **Try a two-image case** to compare copies, or **Try an AI declaration test** to inspect a deliberately signed test file. The test demonstrates how a declaration is read. It does not establish how the illustration was created.
4. For your own file, choose, drop or paste an image. Save the report as JSON or use the print dialog to create a PDF.

## Real-world uses

| Situation | What to do | What you can conclude |
| --- | --- | --- |
| Sharing a photo taken at home | Check GPS and device tags, choose **Save without source tags**, then reopen the downloaded JPEG. | You can check which tags remain. Visible addresses, reflections and landmarks still need manual review. |
| Reviewing a photo for a news story | Compare the stated place and time with the embedded coordinates and capture date. Request the original when possible. | A mismatch deserves investigation. A tag can be changed, and a repost may have lost its metadata. |
| Sorting duplicate files in an investigation | Open a batch and compare SHA-256 hashes. Use the pixel view for resized or recompressed copies. | Matching SHA-256 values strongly indicate identical bytes. Different hashes alone do not show what changed. |
| Reviewing an image claimed to be AI-generated | Inspect the C2PA actions, source tags and generator settings. Record any separate watermark check. | You can distinguish an embedded declaration from a software clue or a user-reported result. |
| Reading an incident screenshot | Run **Read English text** and compare the result against the screenshot. | OCR gives searchable text. Verify names, numbers and URLs before using them in a report. |

## How the analysis works

```mermaid
flowchart TD
    A[Select local files] --> B[Read original bytes]
    B --> C[Parse metadata and GPS]
    B --> D[Calculate hashes]
    B --> E[Check embedded C2PA data]
    B --> F[Decode image if supported]
    C --> G[Report]
    D --> G
    E --> G
    F --> H[Optional OCR and pixel comparison]
    H --> G
    F --> I[Optional edited or cleaned JPEG]
```

### Metadata and location

[app.js](dist/app.js) reads the file into an ArrayBuffer. ExifReader extracts available EXIF, IPTC, XMP and format-specific tags. [details.js](dist/details.js) groups device, camera and lens information for the report. The file modification timestamp and camera capture timestamp describe different events.

The map uses coordinates stored in the image. MetaTrace does not identify a location from landmarks or infer it from your current IP address. Coordinates describe what the file records, which may differ from where the picture was taken.

### Fingerprints and pixel comparison

[lab.js](dist/lab.js) implements the comparison and review tools.

- **Exact duplicates.** Each batch entry gets a SHA-256 digest. A repeated digest points to the first matching file. The report also offers SHA-512 and legacy MD5. Prefer SHA-256 or SHA-512 for integrity checks.
- **Visual similarity.** The difference hash (dHash) reduces the image to a 9 × 8 grid and compares the brightness of horizontal neighbors. Those 64 comparisons form a compact fingerprint. Similar-looking images can share a fingerprint.
- **Two-image comparison.** The second image is resized to match the first working image. A pixel counts as different when any red, green or blue channel changes by more than 15 on a 0–255 scale. Misalignment, resizing and compression can all raise the percentage.
- **Error level analysis.** MetaTrace recompresses a working copy as JPEG at 90% quality and visualizes the channel differences. Bright edges and textured areas are common. This view cannot prove manipulation.

### AI provenance and decision logic

[ai.js](dist/ai.js) uses explicit rules. There is no pixel-based AI probability score.

| Evidence | How MetaTrace handles it |
| --- | --- |
| Recognized generator name, diffusion settings or workflow | Reports possible AI involvement. These fields are editable. |
| Digital source type in ordinary metadata | Reports a declaration of AI generation or editing. |
| Generation or editing action in a valid active C2PA manifest | Gives the embedded action priority over ordinary tags. Invalid manifests are excluded. |
| Valid capture action with no conflicting AI clues | Reports a camera capture declaration. Later edits remain possible. |
| No recognized evidence | Returns **Inconclusive**. Missing tags do not establish authenticity. |
| Positive external SynthID result entered by the user | Labels the result as user-reported. A negative result cannot rule out other generators. |

The C2PA reader checks embedded manifest integrity with signer trust verification, online certificate status checks and remote manifest fetching disabled. A valid manifest does not establish the signer's identity or prove the truth of a claim. MetaTrace does not detect invisible SynthID watermarks locally.

## Languages and tools

| Technology | Role |
| --- | --- |
| HTML5 and CSS | [Page structure](dist/index.html), responsive layouts, print styles and visual effects |
| JavaScript | File handling, parsing, decision rules, editing and browser interaction |
| Web Crypto API | SHA-256 and SHA-512 hashing |
| Canvas and JavaScript | Pixel processing, [interactive mask](dist/entrance.js), [Earth animation](dist/orbit.js) and [scan sequence](dist/cinema.js) |
| ExifReader and piexif.js | Metadata reading and writing selected EXIF fields to JPEG copies |
| WebAssembly and Web Workers | Embedded C2PA processing and local English OCR with Tesseract.js |
| Node.js | Running the [automated tests](qa.cjs) |
| Vercel | Static hosting of the [dist](dist/) directory, configured in [vercel.json](vercel.json) |

The application requires no database, API key or image-processing server.

## Privacy and limits

- Core analysis runs locally. The browser downloads the app and its assets from the host. Opening an external map shares the selected coordinates with the map provider. A separate SynthID check requires sharing the image with the external service.
- A batch processes the first **20 images**, with a **60 MiB** limit per image. Preview, OCR and editing depend on browser decoding support. Some HEIC, TIFF and RAW files may provide metadata without a preview.
- Editing requires a browser-readable image up to **40 megapixels**. The editor writes selected fields to a newly encoded JPEG. Transparency becomes white, and re-encoding can change pixels and invalidate original credentials.
- Keep the original file and its hash for evidence. Exported reports can contain coordinates, identifiers and extracted text. Review them before sharing.

## Run locally

Use Git and Python 3 for a simple local server. Python only serves the static files.

```sh
git clone https://github.com/anmol-infinex/MetaTrace.git
cd MetaTrace
python -m http.server 8000 --directory dist
```

On Windows, use `py` in place of `python` if needed. Open [http://localhost:8000](http://localhost:8000). Use localhost or HTTPS so browser security features such as Web Crypto are available.

## Testing

With Node.js installed, run this from the repository root.

```sh
node qa.cjs
```

The 17 automated cases cover the AI classification rules. They do not measure accuracy on a real-world image dataset. For a manual check, run the three built-in demos, export a cleaned copy, reopen it and inspect its metadata.

## Credits

See [third-party notices](dist/licenses.txt) for bundled components and asset credits.
