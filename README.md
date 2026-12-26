<div align="center">
  <img src="assets/brand/banner.png" alt="Pi Digit Finder — Find any sequence. See exactly where it appears." width="100%">
</div>

<p align="center">
  <strong>Search a local file of pi digits and see the first match in context.</strong>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#using-the-app">Using the app</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#privacy">Privacy</a>
</p>

## Features

- Search for a digit sequence in a local plain-text file, including collections around 100 million digits.
- Read the file as a stream instead of loading the entire file into memory.
- Detect matches that cross chunk boundaries and return the first occurrence.
- Remove an opening `3.` (or `3,`) from the position count. Decimal positions start at `1`.
- Review up to 10,000 digits on either side of the match in a full-screen, labeled overview.
- Watch a soft golden spiral trace each step before fading into the digit overview.
- Copy the exact position or sequence, and return to search without reloading the page.
- Keep the selected file on your device. The app has no upload or server component.

## Getting started

No build step, framework, or dependency installation is required. Serve the repository root over HTTP:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in a modern browser. Browsers generally restrict local file access from pages opened directly with `file://`, so use a local server.

## Using the app

1. Choose a plain-text file containing the digits of pi. A file may begin with `3.` or `3,`; that leading integer part and separator are excluded from decimal positions.
2. Enter the digit sequence you want to find.
3. Select **Find in pi**. Progress is shown while the file is scanned; you can cancel a search at any time.
4. Review the first match, its one-based position after the decimal point, and the surrounding digit overview. Use **Back to sequence** or press `Escape` to start again.

Use digits, spaces, and line breaks in the file. Other characters produce a clear input error. The file is searched as text; this app does not download or bundle a pi digit dataset.

## How it works

The browser reads the selected file in chunks, normalizes whitespace, and retains only the overlap needed to detect a match between consecutive chunks. Once a match is found, it keeps a small context window around the match and stops reading. The context view labels the first digit of each line and highlights the sequence after a brief zoom.

Positions are one-based and count digits after the decimal point. The leading `3.` (or `3,`) is not counted.

## Privacy

The selected file is read locally by your browser. This static app does not send the file or search sequence to a server, and it does not use analytics or cookies.

## Branding

The repository banner and logo are PNG exports from the editable [Pi Digit Finder Kit in Canva](https://canva.link/42tzlpzqwlybak4). `assets/brand/favicon.svg` is a repository-made vector adaptation of the kit's pi-and-magnifier motif, not a Canva export. See [BRANDING.md](BRANDING.md) for asset details.

<p align="center">
  <img src="assets/brand/logo.png" alt="Pi Digit Finder logo" width="320">
</p>

## Development

Run the focused search tests with Node.js 20 or newer:

```sh
npm test
```

The app is plain HTML, CSS, and JavaScript. No build or package installation is needed.

## License

The app's source code is available under the MIT License. See [LICENSE](LICENSE). Canva-exported artwork is provided as project branding and remains subject to applicable Canva content terms.
