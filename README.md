# Illustrator CSV to Artboards

An ExtendScript for Adobe Illustrator that makes one artboard per CSV row from the artwork on artboard 1. Objects named after a CSV column get the cell value: text objects get it as their text, and paths or compound paths get it as their fill when the cell is a hex color such as `#C8742B`. In my test, Illustrator's Variables panel imported the color column as text and offered no way to set a fill from it, and it shows one row at a time on the same artboard.

- Written guide: https://www.linguist-coder.com/2026/11/illustrator-csv-to-artboards.html
- Video: https://youtu.be/XYZWR6kJewk

## Install

Download `CsvToArtboards.jsx` from the [latest release](https://github.com/linguist-coder/illustrator-csv-to-artboards/releases/latest). Run it with File > Scripts > Other Script, or copy it into Illustrator's Scripts folder so it appears under File > Scripts.

## Use

1. Draw the template on artboard 1. In the Layers panel, give each object that changes the same name as a CSV column. Names must match exactly, including case.
2. Save the CSV as UTF-8 with commas between columns (in Excel: File > Save As > CSV UTF-8 (Comma delimited)). The first row holds the column names. The first column names the new artboards.
3. Open a copy of the document that has only the template artboard, with free space to the right of and below artboard 1.
4. Run the script and choose the CSV. The new artboards are laid out in a grid next to artboard 1, which keeps the template.

- One Edit > Undo takes the whole run back.
- If you name a group, every path inside it gets the color and text inside it is left alone.
- A blank color cell keeps the template color. A blank or missing text cell clears that text object.
- In a CMYK document, hex colors are converted with a plain formula, not a color profile. Check the colors before printing.
- The script does not resize text. Check that the longest values fit.
- To print, save as Adobe PDF with Use Artboards and a range that starts at 2, so the template is skipped.

The script refuses to run, and changes nothing, when the document already has more than one artboard, when other artwork is where the new artboards would go, or when the CSV has a blank or duplicate column name. Up to 999 rows per run.

`example/coffee.csv` is the six-row file used in the guide.

## Tested with

Adobe Illustrator 30.8.2 on Windows. [tests/run_tests.jsx](tests/run_tests.jsx) builds its own documents, runs the script on the CSV files in `tests/data`, and closes the documents without saving. The results of the 29 checks are in [tests/test-log.txt](tests/test-log.txt). Not tested on macOS or other Illustrator versions.

## Custom scripts

Need a script for your own Illustrator or InDesign task? See [Work with me](https://www.linguist-coder.com/work-with-me.html).

## License

MIT. See [LICENSE](LICENSE).
