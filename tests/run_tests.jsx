// Test runner for CsvToArtboards.jsx. Opens only documents it creates and closes them by reference.
#target illustrator
(function () {
    var here = File($.fileName).parent;
    var SCRIPT = File(here.parent + "/CsvToArtboards.jsx");
    var DATA = here + "/data";
    var out = [];
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;

    function rgb(hex) { var c = new RGBColor(); c.red = parseInt(hex.substr(0, 2), 16); c.green = parseInt(hex.substr(2, 2), 16); c.blue = parseInt(hex.substr(4, 2), 16); return c; }

    // template: band (path) "Color", text "Name", text "Origin", text "Price", plus an unnamed frame
    function makeDoc(opts) {
        opts = opts || {};
        var W = opts.W || 240, H = opts.H || 300;
        var doc = app.documents.add(opts.cmyk ? DocumentColorSpace.CMYK : DocumentColorSpace.RGB, W, H);
        var r = doc.artboards[0].artboardRect, L = r[0], T = r[1];
        if (opts.empty) return doc;
        var lay = doc.layers[0];
        var bg = lay.pathItems.rectangle(T, L, W, H); bg.name = "bg"; bg.fillColor = rgb("FFFFFF");
        var band = lay.pathItems.rectangle(T, L, W, 96); band.name = "Color"; band.fillColor = rgb("888888");
        function tf(name, txt, y) { var t = lay.textFrames.add(); t.name = name; t.contents = txt; t.position = [L + 20, T - y]; return t; }
        tf("Name", "{Name}", 30); tf("Origin", "{Origin}", 120); tf("Price", "{Price}", 220);
        tf("", "fixed text", 260);
        if (opts.group) {
            var g = lay.groupItems.add(); g.name = "grp";
            var t2 = g.textFrames.add(); t2.name = "Name"; t2.contents = "{Name2}"; t2.position = [L + 120, T - 260];
        }
        if (opts.lockedBg) bg.locked = true;
        if (opts.hidden) { var hid = tf("Origin", "{hidden}", 160); hid.hidden = true; }
        return doc;
    }

    function run(doc, csvName) {
        $.global.CSV2AB_TEST = { file: File(DATA + "/" + csvName), log: [], doc: doc };
        try { $.evalFile(SCRIPT); } catch (e) { $.global.CSV2AB_TEST.log.push("EXCEPTION: " + e.message + " line " + e.line); }
        var log = $.global.CSV2AB_TEST.log.join(" | ");
        $.global.CSV2AB_TEST = undefined;
        return log;
    }

    function itemsOn(doc, abIndex) {
        doc.activate(); doc.selection = null; doc.artboards.setActiveArtboardIndex(abIndex); doc.selectObjectsOnActiveArtboard();
        var a = []; for (var i = 0; i < doc.selection.length; i++) a.push(doc.selection[i]); doc.selection = null; return a;
    }
    function find(items, name) { var r = []; for (var i = 0; i < items.length; i++) { if (items[i].name === name) r.push(items[i]); if (items[i].typename === "GroupItem") r = r.concat(find(items[i].pageItems, name)); } return r; }
    function txt(items, name) { var f = find(items, name); return f.length ? f[0].contents : "(none)"; }
    function fillHex(items, name) {
        var f = find(items, name); if (!f.length) return "(none)"; var c = f[0].fillColor;
        if (c.typename === "RGBColor") { function h(v) { var s = Math.round(v).toString(16).toUpperCase(); return s.length < 2 ? "0" + s : s; } return h(c.red) + h(c.green) + h(c.blue); }
        if (c.typename === "CMYKColor") return "C" + Math.round(c.cyan) + "M" + Math.round(c.magenta) + "Y" + Math.round(c.yellow) + "K" + Math.round(c.black);
        return c.typename;
    }
    function check(id, cond, detail) { out.push((cond ? "PASS " : "FAIL ") + id + "  " + detail); }

    var d, log, it;

    try {
        // T1 basic
        d = makeDoc(); log = run(d, "labels.csv");
        it = itemsOn(d, 4);
        check("T1", d.artboards.length === 7 && d.artboards[4].name === "Red Valley" && txt(it, "Price") === "$26.00" && fillHex(it, "Color") === "A33A2E" && txt(it, "Origin") === "Guatemala",
            "abs=" + d.artboards.length + " name4=" + d.artboards[4].name + " price=" + txt(it, "Price") + " color=" + fillHex(it, "Color") + " log=" + log);
        it = itemsOn(d, 0);
        check("T1b template untouched", txt(it, "Name") === "{Name}" && fillHex(it, "Color") === "888888", "name0=" + txt(it, "Name"));
    } catch (eT) { out.push("ERROR " + "// T1 basic" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T1c no overlap: artboard 1 and 2 rects
        var a1 = d.artboards[0].artboardRect, a2 = d.artboards[1].artboardRect;
        check("T1c layout", a2[0] >= a1[2], "ab1=" + a1 + " ab2=" + a2);
    } catch (eT) { out.push("ERROR " + "// T1c no overlap: artboard 1 and 2 rects" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T1d unnamed fixed text copied
        it = itemsOn(d, 6);
        var fixed = 0; for (var q = 0; q < it.length; q++) if (it[q].typename === "TextFrame" && it[q].contents === "fixed text") fixed++;
        check("T1d fixed text copied", fixed === 1, "fixed=" + fixed + " items=" + it.length);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T1d unnamed fixed text copied" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T2 quoted fields
        d = makeDoc(); log = run(d, "quoted.csv"); it = itemsOn(d, 1);
        check("T2", txt(it, "Name") === 'The "Big" One' && txt(it, "Origin") === "Rio, Brazil" && txt(it, "Price") === "$1,200.00", "name=" + txt(it, "Name") + " origin=" + txt(it, "Origin") + " price=" + txt(it, "Price") + " log=" + log);
        it = itemsOn(d, 2);
        check("T2b line break in cell", txt(it, "Origin").indexOf("Line one") === 0 && txt(it, "Origin").length > 12, "origin=" + txt(it, "Origin").replace(/[\r\n]/g, "\\n"));
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T2 quoted fields" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T3 UTF-8 with BOM, non-ASCII
        d = makeDoc(); log = run(d, "utf8bom.csv"); it = itemsOn(d, 1);
        check("T3", txt(it, "Name") === String.fromCharCode(67,97,102,233,32,67,114,232,109,101) && d.artboards[1].name === String.fromCharCode(67,97,102,233,32,67,114,232,109,101), "name=" + codes(txt(it, "Name")) + " ab=" + codes(d.artboards[1].name) + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T3 UTF-8 with BOM, non-ASCII" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T4 cp1252 -> refused, nothing changed (negative control)
        d = makeDoc(); log = run(d, "cp1252.csv");
        check("T4 refuses non-UTF-8", d.artboards.length === 1 && /not UTF-8/.test(log), "abs=" + d.artboards.length + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T4 cp1252 -> refused, nothing changed (negative control)" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T5 unmatched column + T6 bad color + T7 short row
        d = makeDoc(); log = run(d, "problems.csv");
        check("T5 unmatched column", /no matching object: Weight/.test(log), log);
        check("T6 bad color", /"red" is not a #RRGGBB/.test(log), "");
        check("T7 short row", /has 3 cells; the header has 5/.test(log), "");
        it = itemsOn(d, 1);
        check("T6b bad color leaves fill", fillHex(it, "Color") === "888888", "fill=" + fillHex(it, "Color"));
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T5 unmatched column + T6 bad color + T7 short row" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T8 same name twice, one inside a group
        d = makeDoc({ group: true }); log = run(d, "labels.csv"); it = itemsOn(d, 2);
        var names = find(it, "Name"), ok8 = names.length === 2;
        for (var n8 = 0; n8 < names.length; n8++) if (names[n8].contents !== "Night Harbor") ok8 = false;
        check("T8 all objects with the name", ok8, "count=" + names.length);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T8 same name twice, one inside a group" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T9 empty artboard
        d = makeDoc({ empty: true }); log = run(d, "labels.csv");
        check("T9 empty template", d.artboards.length === 1 && /empty/.test(log), log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T9 empty artboard" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T10 too many rows
        d = makeDoc(); log = run(d, "rows1000.csv");
        check("T10 artboard limit", d.artboards.length === 1 && /Illustrator allows 1000/.test(log), log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T10 too many rows" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T11 canvas overflow (big artboard, many rows)
        d = makeDoc({ W: 3000, H: 3000 }); app.redraw(); var n11 = d.pageItems.length; log = run(d, "rows30.csv");
        var r11 = 0;
    app.redraw();
    check("T11 canvas, nothing changed", /do not fit on the canvas/.test(log) && d.artboards.length === 1 && n11 === 6 && d.pageItems.length === n11, "abs=" + d.artboards.length + " items=" + d.pageItems.length + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T11 canvas overflow (big artboard, many rows)" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T12 CMYK document
        d = makeDoc({ cmyk: true }); log = run(d, "labels.csv"); it = itemsOn(d, 3);
        check("T12 CMYK", d.artboards.length === 7 && fillHex(it, "Color").charAt(0) === "C", "fill=" + fillHex(it, "Color") + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T12 CMYK document" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T13 locked background on artboard 1
        d = makeDoc({ lockedBg: true }); log = run(d, "labels.csv"); it = itemsOn(d, 1);
        var bgc = find(it, "bg").length;
        d.artboards.setActiveArtboardIndex(1);
        check("T13 locked background copied", countName(d, "bg") === 7 && d.pageItems[d.pageItems.length - 1].name === "bg", "totalBg=" + countName(d, "bg") + " bottom=" + d.pageItems[d.pageItems.length - 1].name + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);

    } catch (eT) { out.push("ERROR " + "// T13 locked background on artboard 1" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T14 hidden object on artboard 1
        d = makeDoc({ hidden: true }); log = run(d, "labels.csv");
        var hidOk = 0; for (var hz = 0; hz < d.pageItems.length; hz++) if (d.pageItems[hz].name === "Origin" && d.pageItems[hz].hidden) hidOk++;
        check("T14 hidden object copied, stays hidden", countName(d, "Origin") === 14 && hidOk === 7, "Origin=" + countName(d, "Origin") + " hidden=" + hidOk + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR " + "// T14 hidden object on artboard 1" + ": " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T18 second run on a document that already has row artboards -> refused
        d = makeDoc(); run(d, "labels.csv"); log = run(d, "labels.csv");
        check("T18 refuses a second run", d.artboards.length === 7 && /only the template artboard/.test(log), "abs=" + d.artboards.length + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T18: " + eT.message); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T19 column name with a space
        d = makeDoc(); d.textFrames.getByName("Name").name = "Bean Name"; log = run(d, "space_col.csv");
        var got19 = []; for (var q = 0; q < d.textFrames.length; q++) if (d.textFrames[q].name === "Bean Name") got19.push(d.textFrames[q].contents);
        check("T19 space in column name", d.artboards.length === 3 && got19.join("|").indexOf("Night Harbor") >= 0, "abs=" + d.artboards.length + " got=" + got19.join("|") + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T19: " + eT.message); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T20 artwork where the new artboards go -> refused, nothing changed
        d = makeDoc(); var r20 = d.artboards[0].artboardRect; var sp = d.layers[0].textFrames.add(); sp.contents = "spare"; sp.position = [r20[2] + 100, r20[1] - 50];
        app.redraw(); var n20 = d.pageItems.length; log = run(d, "labels.csv"); app.redraw();
        check("T20 artwork in the grid area", /where the new artboards go/.test(log) && d.artboards.length === 1 && d.pageItems.length === n20, "abs=" + d.artboards.length + " items=" + d.pageItems.length + "/" + n20 + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T20: " + eT.message); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }
    try {
        // T21 group named Color with a band and a text frame: text is not touched
        d = makeDoc(); var lay21 = d.layers[0]; var band21 = lay21.pathItems.getByName("Color"); band21.name = "";
        var g21 = lay21.groupItems.add(); g21.name = "Color"; band21.move(g21, ElementPlacement.PLACEATEND);
        var k21 = g21.textFrames.add(); k21.contents = "keep"; k21.position = [band21.geometricBounds[0] + 150, band21.geometricBounds[1] - 10];
        log = run(d, "labels.csv");
        var keep = 0, hexes = 0; for (var q21 = 0; q21 < d.textFrames.length; q21++) { var c21 = d.textFrames[q21].contents; if (c21 === "keep") keep++; if (c21.charAt(0) === "#") hexes++; }
        var colored = 0; for (var q22 = 0; q22 < d.groupItems.length; q22++) { var gi = d.groupItems[q22]; if (gi.name === "Color" && gi.pathItems.length && Math.round(gi.pathItems[0].fillColor.red) === 163 && Math.round(gi.pathItems[0].fillColor.green) === 58) colored++; }
        check("T21 group color skips text", d.artboards.length === 7 && keep === 7 && hexes === 0 && colored === 1, "keep=" + keep + " hexes=" + hexes + " coloredRedValley=" + colored + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T21: " + eT.message + " line " + eT.line); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }
    try {
        // T22 blank column name, T23 duplicate column name -> refused
        d = makeDoc(); log = run(d, "blank_head.csv");
        check("T22 blank column name", d.artboards.length === 1 && /Column 2 has no name/.test(log), log);
        log = run(d, "dup_head.csv");
        check("T23 duplicate column name", d.artboards.length === 1 && /columns 1 and 3/.test(log), log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T22/23: " + eT.message); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    try {
        // T24 header line with no names at all (",") -> refused, not skipped
        d = makeDoc(); log = run(d, "blank_header_line.csv");
        check("T24 all-blank header refused", d.artboards.length === 1 && /Column 1 has no name/.test(log), "abs=" + d.artboards.length + " log=" + log);
        d.close(SaveOptions.DONOTSAVECHANGES);
    } catch (eT) { out.push("ERROR T24: " + eT.message); try { d.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {} }

    function codes(x) { var a = []; for (var i = 0; i < x.length; i++) a.push(x.charCodeAt(i)); return a.join("."); }
    function countName(doc, nm) { var c = 0; for (var i = 0; i < doc.pageItems.length; i++) if (doc.pageItems[i].name === nm) c++; return c; }

    // T15 template split over a locked layer and a hidden layer; layer state restored
    d = makeDoc();
    var top = d.layers.add(); top.name = "Top"; var t15 = top.textFrames.add(); t15.name = "Price"; t15.contents = "{P2}";
    var r15 = d.artboards[0].artboardRect; t15.position = [r15[0] + 120, r15[1] - 40];
    top.locked = true; d.layers[1].visible = false;
    log = run(d, "labels.csv");
    var p15 = 0; for (var z = 0; z < top.pageItems.length; z++) if (top.pageItems[z].contents === "$26.00") p15++;
    check("T15 locked/hidden layers", p15 === 1 && top.locked === true && d.layers[1].visible === false && countName(d, "Color") === 7, "p15=" + p15 + " locked=" + top.locked + " vis=" + d.layers[1].visible + " log=" + log);
    d.close(SaveOptions.DONOTSAVECHANGES);

    // T16 object outside artboard 1 is not copied (negative control)
    d = makeDoc();
    var r16 = d.artboards[0].artboardRect; var far = d.layers[0].textFrames.add(); far.name = "spare16"; far.contents = "outside"; far.position = [r16[0], r16[1] + 500];
    log = run(d, "labels.csv");
    var outs = 0; for (var o16 = 0; o16 < d.pageItems.length; o16++) if (d.pageItems[o16].name === "spare16") outs++;
    check("T16 outside object ignored", outs === 1 && d.artboards.length === 7, "spare16=" + outs + " abs=" + d.artboards.length + " log=" + log);
    d.close(SaveOptions.DONOTSAVECHANGES);

    // T17 visual: export the T1 result as PNG for a look
    d = makeDoc(); log = run(d, "labels.csv");
    var po = new ExportOptionsPNG24(); po.artBoardClipping = false; po.horizontalScale = 100; po.verticalScale = 100;
    d.exportFile(File(here + "/t17_all.png"), ExportType.PNG24, po);
    check("T17 exported", File(here + "/t17_all.png").exists, "");
    d.close(SaveOptions.DONOTSAVECHANGES);

    var f = File(here + "/test-log.txt"); f.encoding = "UTF-8"; f.open("w"); f.write(out.join("\n")); f.close();
    return out.join("\n");
})();
