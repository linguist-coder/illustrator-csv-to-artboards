// CsvToArtboards.jsx  v1.1  (Illustrator, ExtendScript)
// One artboard per CSV row, built from the artwork on the first artboard.
//
// How it works
//   1. Draw the template on artboard 1. In the Layers panel, give each object
//      you want to change the same name as a CSV column (for example "Name").
//   2. Run the script and choose the CSV file (first row = column names).
//   3. For every row, the script copies the artwork of artboard 1 to a new
//      artboard and fills in the named objects:
//        - text frame        -> its text becomes the cell value
//        - path / compound   -> if the cell is a hex color (#RRGGBB), it
//                               becomes the fill color
//      All objects with the same name get the same value.
//   4. Artboard 1 keeps the template. New artboards are named after the
//      first column.
//
// Save the CSV as UTF-8 ("CSV UTF-8" in Excel).
// MIT License. Linguist Coder. https://www.linguist-coder.com/
#target illustrator

(function () {
    var TITLE = "CSV to Artboards";
    var MAX_ARTBOARDS = 1000;
    var GAP = 40; // points between artboards
    var TEST = $.global.CSV2AB_TEST; // used only by the test runner
    function say(m) { if (TEST) TEST.log.push(m); else alert(m, TITLE); }

    if (app.documents.length === 0) {
        say("Open the template document first.");
        return;
    }
    var doc = (TEST && TEST.doc) ? TEST.doc : app.activeDocument;

    // ---------- CSV ----------
    function readText(f) {
        f.encoding = "UTF-8";
        if (!f.open("r")) return null;
        var s = f.read();
        f.close();
        if (s.charCodeAt(0) === 0xFEFF) s = s.substring(1);
        return s;
    }

    // RFC 4180 style: quoted fields, "" inside quotes, commas and line breaks inside quotes.
    function parseCsv(s) {
        var rows = [], row = [], field = "", i = 0, q = false, c;
        while (i < s.length) {
            c = s.charAt(i);
            if (q) {
                if (c === '"') {
                    if (s.charAt(i + 1) === '"') { field += '"'; i += 2; continue; }
                    q = false; i++; continue;
                }
                field += c; i++; continue;
            }
            if (c === '"') { q = true; i++; continue; }
            if (c === ",") { row.push(field); field = ""; i++; continue; }
            if (c === "\r") { i++; continue; }
            if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
            field += c; i++;
        }
        if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
        // drop empty lines after the first one (the first line is always the header)
        var out = rows.length ? [rows[0]] : [];
        for (var r = 1; r < rows.length; r++) {
            if (rows[r].join("").replace(/\s/g, "") !== "") out.push(rows[r]);
        }
        return out;
    }

    function trim(s) { return String(s).replace(/^\s+|\s+$/g, ""); }

    var csvFile = TEST ? TEST.file : File.openDialog("Choose the CSV file", "CSV:*.csv,All files:*.*");
    if (!csvFile) return;
    var text = readText(csvFile);
    if (text === null) { say("Could not read the file."); return; }
    if (text.indexOf("\uFFFD") >= 0) {
        say("The file has characters that are not UTF-8.\nSave it as \"CSV UTF-8\" and run again.");
        return;
    }
    var table = parseCsv(text);
    if (table.length < 2) { say("The CSV needs a header row and at least one data row."); return; }
    var head = [];
    for (var h = 0; h < table[0].length; h++) head.push(trim(table[0][h]));
    var rows = table.slice(1);
    for (var h2 = 0; h2 < head.length; h2++) {
        if (head[h2] === "") {
            say("Column " + (h2 + 1) + " has no name in the first row.\nGive every column a name and run again.");
            return;
        }
        for (var h3 = 0; h3 < h2; h3++) {
            if (head[h3] === head[h2]) {
                say("Two columns are named \"" + head[h2] + "\" (columns " + (h3 + 1) + " and " + (h2 + 1) + ").\nRename one and run again.");
                return;
            }
        }
    }

    // ---------- template ----------
    var abs = doc.artboards;
    if (abs.length > 1) {
        say("This document has " + abs.length + " artboards. Run the script on a document\n" +
            "that has only the template artboard (for example, a copy saved before the last run).");
        return;
    }
    if (abs.length + rows.length > MAX_ARTBOARDS) {
        say("This would need " + (abs.length + rows.length) + " artboards. Illustrator allows " +
              MAX_ARTBOARDS + ".\nSplit the CSV and run again.");
        return;
    }
    var r0 = abs[0].artboardRect; // [left, top, right, bottom]
    var W = r0[2] - r0[0], H = r0[1] - r0[3];

    // Template = every top-level object that touches artboard 1, on any layer,
    // including locked and hidden objects. Locked or hidden layers are opened
    // for the run and put back at the end.
    function touches(b) { // b = [left, top, right, bottom]
        return b[0] < r0[2] && b[2] > r0[0] && b[1] > r0[3] && b[3] < r0[1];
    }
    var tpl = [], others = [], layerState = [];
    function walk(layer) {
        layerState.push([layer, layer.locked, layer.visible]);
        if (!layer.visible) layer.visible = true;
        if (layer.locked) layer.locked = false;
        for (var i = 0; i < layer.pageItems.length; i++) {
            var it = layer.pageItems[i];
            if (it.parent !== layer) continue;
            var b;
            try { b = it.geometricBounds; } catch (e) { continue; }
            if (touches(b)) tpl.push(it); else others.push([it, b]);
        }
        for (var j = 0; j < layer.layers.length; j++) walk(layer.layers[j]);
    }
    function restoreLayers() {
        for (var i = layerState.length - 1; i >= 0; i--) {
            try { layerState[i][0].locked = false; layerState[i][0].visible = layerState[i][2]; layerState[i][0].locked = layerState[i][1]; } catch (e) {}
        }
    }
    for (var L0 = 0; L0 < doc.layers.length; L0++) walk(doc.layers[L0]);
    if (tpl.length === 0) { restoreLayers(); say("Artboard 1 is empty. Draw the template there first."); return; }
    // keep stacking order: bottom-most first
    tpl.reverse();

    // Which column names have at least one object?
    function collectNamed(items, name, out) {
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.name === name) out.push(it);
            if (it.typename === "GroupItem") collectNamed(it.pageItems, name, out);
        }
        return out;
    }
    var unused = [];
    for (var u = 0; u < head.length; u++) {
        if (collectNamed(tpl, head[u], []).length === 0) unused.push(head[u]);
    }
    if (unused.length === head.length) {
        restoreLayers();
        say("No object on artboard 1 has a name that matches a column.\n" +
              "Columns: " + head.join(", ") + "\n\nName the objects in the Layers panel.");
        return;
    }

    // ---------- layout: grid to the right of and below artboard 1 ----------
    var COLS = Math.max(1, Math.ceil(Math.sqrt(rows.length + 1)));
    function slot(n) { // n = 1..rows.length (0 is the template)
        var col = n % COLS, line = Math.floor(n / COLS);
        return [col * (W + GAP), line * (H + GAP)];
    }

    function hexColor(v) {
        var m = /^#?([0-9a-fA-F]{6})$/.exec(trim(v));
        if (!m) return null;
        var hex = m[1];
        if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
            var rr = parseInt(hex.substr(0, 2), 16) / 255, gg = parseInt(hex.substr(2, 2), 16) / 255, bb = parseInt(hex.substr(4, 2), 16) / 255;
            var k = 1 - Math.max(rr, gg, bb), cm = new CMYKColor();
            cm.black = k * 100;
            cm.cyan = k < 1 ? (1 - rr - k) / (1 - k) * 100 : 0;
            cm.magenta = k < 1 ? (1 - gg - k) / (1 - k) * 100 : 0;
            cm.yellow = k < 1 ? (1 - bb - k) / (1 - k) * 100 : 0;
            return cm;
        }
        var c = new RGBColor();
        c.red = parseInt(hex.substr(0, 2), 16);
        c.green = parseInt(hex.substr(2, 2), 16);
        c.blue = parseInt(hex.substr(4, 2), 16);
        return c;
    }

    // A group named after a color column: color its paths, leave text alone.
    function fillGroup(grp, color) {
        for (var g = 0; g < grp.pageItems.length; g++) {
            var c = grp.pageItems[g];
            if (c.typename === "PathItem") { c.filled = true; c.fillColor = color; }
            else if (c.typename === "CompoundPathItem") {
                for (var p = 0; p < c.pathItems.length; p++) { c.pathItems[p].filled = true; c.pathItems[p].fillColor = color; }
            }
            else if (c.typename === "GroupItem") fillGroup(c, color);
        }
    }

    var problems = [];
    function apply(it, value, rowNo, col) {
        if (it.typename === "TextFrame") { it.contents = value; return; }
        var color = hexColor(value);
        if (!color) {
            if (value !== "") problems.push("Row " + rowNo + ", " + col + ": \"" + value + "\" is not a #RRGGBB color.");
            return;
        }
        if (it.typename === "PathItem") { it.filled = true; it.fillColor = color; return; }
        if (it.typename === "CompoundPathItem") {
            for (var p = 0; p < it.pathItems.length; p++) { it.pathItems[p].filled = true; it.pathItems[p].fillColor = color; }
            return;
        }
        if (it.typename === "GroupItem") { fillGroup(it, color); return; }
        problems.push("Row " + rowNo + ", " + col + ": a " + it.typename + " cannot take a value.");
    }

    function safeName(s, n) {
        s = trim(s).replace(/[\\\/:*?"<>|]/g, "_");
        return s === "" ? ("Row " + n) : s;
    }

    // Will the grid fit on the canvas? The canvas is a rectangle and artboard 1
    // is the top-left corner of the grid, so it is enough to try one artboard at
    // the bottom-right corner. If Illustrator refuses it, nothing has changed.
    var lastLine = Math.floor(rows.length / COLS);
    // Artwork already in the space the new artboards will take would end up on them.
    var gR = r0[0] + COLS * (W + GAP) - GAP, gB = r0[1] - (lastLine + 1) * (H + GAP) + GAP;
    for (var o = 0; o < others.length; o++) {
        var ob = others[o][1];
        if (ob[0] < gR && ob[2] > r0[0] && ob[1] > gB && ob[3] < r0[1]) {
            restoreLayers();
            say("There is artwork to the right of or below artboard 1, where the new artboards go.\n" +
                "Nothing was changed. Move that artwork away and run again.");
            return;
        }
    }
    var cornerX = Math.min(COLS - 1, rows.length) * (W + GAP), cornerY = lastLine * (H + GAP);
    try {
        var probe = abs.add([r0[0] + cornerX, r0[1] - cornerY, r0[2] + cornerX, r0[3] - cornerY]);
        probe.remove();
    } catch (eAdd) {
        restoreLayers();
        say("The artboards for " + rows.length + " rows do not fit on the canvas.\n" +
            "Nothing was changed. Use a smaller template, or split the CSV.");
        return;
    }
    var added = [], rowAt = 0;
    try {
    for (var a = 0; a < rows.length; a++) {
        var off0 = slot(a + 1);
        added.push(abs.add([r0[0] + off0[0], r0[1] - off0[1], r0[2] + off0[0], r0[3] - off0[1]]));
    }

    for (var i = 0; i < rows.length; i++) {
        var row = rows[i], n = i + 1;
        var off = slot(n);
        var ab = added[i];
        ab.name = safeName(row[0] === undefined ? "" : row[0], n);
        var copies = [];
        for (var t = 0; t < tpl.length; t++) {
            var d = tpl[t].duplicate();
            d.translate(off[0], -off[1]);
            copies.push(d);
        }
        for (var cI = 0; cI < head.length; cI++) {
            var v = row[cI] === undefined ? "" : row[cI];
            var targets = collectNamed(copies, head[cI], []);
            for (var k = 0; k < targets.length; k++) apply(targets[k], v, n + 1, head[cI]);
        }
        if (row.length !== head.length) {
            problems.push("Row " + (n + 1) + " has " + row.length + " cells; the header has " + head.length + ".");
        }
        rowAt = n;
    }
    } catch (eRun) {
        restoreLayers();
        say("Illustrator stopped with an error after row " + (rowAt + 1) + ":\n" + eRun.message +
            "\n\nThe document is only partly built. Close it without saving and run the script on a fresh copy.");
        return;
    }

    restoreLayers();
    var msg = "Created " + rows.length + " artboard" + (rows.length === 1 ? "" : "s") + ".";
    if (unused.length) msg += "\nColumns with no matching object: " + unused.join(", ");
    if (problems.length) {
        msg += "\n\n" + problems.length + " problem" + (problems.length === 1 ? "" : "s") + ":\n" + problems.slice(0, 10).join("\n");
        if (problems.length > 10) msg += "\n...and " + (problems.length - 10) + " more.";
    }
    say(msg);
})();
