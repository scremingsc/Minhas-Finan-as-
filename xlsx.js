// Minimal OOXML writer, using uncompressed ZIP entries. No network dependencies.
function makeXlsx(sheets) {
  const enc = new TextEncoder(),
    xml = (s) =>
      String(s ?? "")
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
        .replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&apos;",
            })[c],
        ),
    head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    pkg = "http://schemas.openxmlformats.org/package/2006/relationships",
    files = {};
  files["[Content_Types].xml"] =
    head +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`;
  files["_rels/.rels"] =
    head +
    `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files["xl/workbook.xml"] =
    head +
    `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map(([n], i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
  files["xl/_rels/workbook.xml.rels"] =
    head +
    `<Relationships xmlns="${pkg}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`;
  files["xl/styles.xml"] =
    head +
    `<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12483F"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  sheets.forEach(([n, rows], i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] =
      head +
      `<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((_, j) => `<col min="${j + 1}" max="${j + 1}" width="${j === 0 ? 35 : 22}" customWidth="1"/>`).join("")}</cols><sheetData>${rows
        .map(
          (r, k) =>
            `<row r="${k + 1}">${r
              .map((v, j) => {
                let a = String.fromCharCode(65 + j) + (k + 1);
                return typeof v === "number"
                  ? `<c r="${a}" s="2"><v>${v}</v></c>`
                  : `<c r="${a}" s="${k === 0 ? 1 : 0}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
              })
              .join("")}</row>`,
        )
        .join(
          "",
        )}</sheetData><autoFilter ref="A1:${String.fromCharCode(64 + rows[0].length)}${rows.length}"/></worksheet>`;
  });
  let parts = [],
    central = [],
    offset = 0;
  const crc = (b) => {
    let c = 0xffffffff;
    for (let x of b) {
      c ^= x;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  function header(n) {
    let a = new Uint8Array(n),
      d = new DataView(a.buffer);
    return [
      a,
      (i, v) => d.setUint16(i, v, true),
      (i, v) => d.setUint32(i, v, true),
    ];
  }
  for (let [path, value] of Object.entries(files)) {
    let n = enc.encode(path),
      b = enc.encode(value),
      c = crc(b),
      [h, s, l] = header(30);
    l(0, 0x04034b50);
    s(4, 20);
    l(14, c);
    l(18, b.length);
    l(22, b.length);
    s(26, n.length);
    parts.push(h, n, b);
    let [z, t, u] = header(46);
    u(0, 0x02014b50);
    t(4, 20);
    t(6, 20);
    u(16, c);
    u(20, b.length);
    u(24, b.length);
    t(28, n.length);
    u(42, offset);
    central.push(z, n);
    offset += h.length + n.length + b.length;
  }
  let [end, s, l] = header(22);
  l(0, 0x06054b50);
  s(8, Object.keys(files).length);
  s(10, Object.keys(files).length);
  l(
    12,
    central.reduce((a, b) => a + b.length, 0),
  );
  l(16, offset);
  return new Blob([...parts, ...central, end], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
