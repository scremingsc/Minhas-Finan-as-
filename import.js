"use strict";
// Read only workbook relationships and worksheet data. Never evaluate formulas.
async function workbook(file) {
  if (file.size > 25000000) throw Error("Arquivo acima de 25 MB.");
  let bytes = new Uint8Array(await file.arrayBuffer()),
    view = new DataView(bytes.buffer);
  const short = (i) => view.getUint16(i, true),
    long = (i) => view.getUint32(i, true),
    decode = (b) => new TextDecoder().decode(b);
  let end = bytes.length - 22,
    files = new Map(),
    budget = 64000000;
  while (end >= 0 && long(end) !== 0x06054b50) end--;
  if (end < 0) throw Error("Selecione um arquivo .xlsx sem senha.");
  let i = long(end + 16);
  for (let n = short(end + 10); n--; ) {
    if (long(i) !== 0x02014b50) throw Error("Índice XLSX inválido.");
    let path = decode(bytes.subarray(i + 46, i + 46 + short(i + 28))),
      p = long(i + 42);
    let start = p + 30 + short(p + 26) + short(p + 28);
    files.set(path, {
      start,
      size: long(i + 20),
      method: short(i + 10),
      length: long(i + 24),
    });
    i += 46 + short(i + 28) + short(i + 30) + short(i + 32);
  }
  async function xml(path) {
    let info = files.get(path);
    if (!info) throw Error("Falta " + path);
    let { start, size, method, length } = info;
    if ((budget -= length) < 0) throw Error("Planilha muito grande.");
    let data = bytes.subarray(start, start + size);
    if (method === 8) {
      let stream;
      try {
        stream = new DecompressionStream("deflate-raw");
      } catch {
        throw Error("Atualize o Safari para abrir XLSX compactado.");
      }
      let reader = new Blob([data]).stream().pipeThrough(stream).getReader(),
        out = new Uint8Array(length),
        pos = 0;
      while (true) {
        let { done, value } = await reader.read();
        if (done) break;
        out.set(value, pos);
        pos += value.length;
      }
      data = out.subarray(0, pos);
    }
    if (data.length !== length || ![0, 8].includes(method))
      throw Error("Compactação não suportada.");
    let doc = new DOMParser().parseFromString(decode(data), "application/xml");
    if (doc.querySelector("parsererror") || doc.doctype)
      throw Error("XML inválido.");
    return doc;
  }
  const nodes = (el, tag) => Array.from(el.getElementsByTagNameNS("*", tag));
  const str = (el) =>
    nodes(el, "t")
      .map((t) => t.textContent)
      .join("");
  let book = await xml("xl/workbook.xml"),
    rels = nodes(await xml("xl/_rels/workbook.xml.rels"), "Relationship");
  let strings = files.has("xl/sharedStrings.xml")
    ? nodes(await xml("xl/sharedStrings.xml"), "si").map(str)
    : [];
  let sheets = [];
  for (let sh of nodes(book, "sheet")) {
    let name = norm(sh.getAttribute("name"));
    if (!/visao geral|lancamento|compartilhad/.test(name)) continue;
    let id = sh.getAttributeNS(
      "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "id",
    );
    let path =
      rels.find((r) => r.getAttribute("Id") === id)?.getAttribute("Target") ||
      "";
    let rows = nodes(
      await xml(path.startsWith("/") ? path.slice(1) : "xl/" + path),
      "row",
    ).map((row) => {
      let a = [];
      for (let c of nodes(row, "c")) {
        let col = 0;
        for (let l of c.getAttribute("r").match(/^[A-Z]+/)[0])
          col = col * 26 + l.charCodeAt(0) - 64;
        if (col > 16384) throw Error("Coluna inválida.");
        let t = c.getAttribute("t"),
          v = nodes(c, "v")[0]?.textContent;
        if (t === "e" || (nodes(c, "f").length && !v))
          throw Error(
            "Recalcule e salve a planilha no Excel. Célula " +
              c.getAttribute("r"),
          );
        a[col - 1] =
          t === "inlineStr"
            ? str(c)
            : t === "s"
              ? strings[+v]
              : !v
                ? ""
                : !t || t === "n"
                  ? Number(v)
                  : v;
      }
      return a;
    });
    sheets.push({ name, rows });
  }
  return sheets;
}
function excelMonth(v, y) {
  if (typeof v === "number" && v > 20000 && v < 100000)
    return new Date((Math.floor(v) - 25569) * 86400000)
      .toISOString()
      .slice(0, 7);
  let s = norm(v),
    a = s.match(/^(20\d\d)[\/-](\d{1,2})(?:[\/-]\d\d.*)?$/);
  if (a) return ym(+a[1], +a[2] - 1);
  a = s.match(
    /^(?:\d{1,2}[\.\/-])?(\d{1,2}|[a-z]+)\.?(?:[ \/-]+(\d{4}|\d{2}))?$/,
  );
  if (!a) return "";
  let n =
    Number(a[1]) || months.findIndex((m) => norm(m) === a[1].slice(0, 3)) + 1;
  let year = a[2] ? +a[2] + (a[2].length === 2 ? 2000 : 0) : y;
  return year && n >= 1 && n <= 12 ? ym(year, n - 1) : "";
}
function br(v) {
  if (typeof v === "number") return cents(v);
  let s = String(v ?? "")
    .replace(/R\$|\s/gi, "")
    .replace(/^\((.*)\)$/, "-$1");
  if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replaceAll(".", "");
  return s === "-" ? 0 : cents(s);
}
function parseRows(sheets, fileName = "") {
  let d = prepare(fresh()),
    shared = [],
    yearHint = fileName.match(/20\d{2}/)?.[0];
  let skip =
    /^(?:sub\s*total|total|saldo|resultado|ja recebido|cartoes|faturas|receitas totais|despesas totais)\b/;
  function category(name, g) {
    let c = d.cats.find(
      (x) =>
        norm(x.name) === norm(name) &&
        (!g || x.g === g || (expense(x) && expense({ g }))),
    );
    if (!c) {
      if (!g) throw Error("Grupo desconhecido para " + name);
      c = { id: uid(), name, g };
      d.cats.push(c);
    }
    return c;
  }
  function cardName(s) {
    return norm(s).match(/\b(c6|inter|xp)\b/)?.[1];
  }
  for (let { name, rows } of sheets) {
    let y = name.match(/20\d{2}/)?.[0] || yearHint;
    if (name.includes("visao geral")) {
      let cols = [],
        g,
        found = false;
      for (let row of rows) {
        let i = row.findIndex((x) => norm(x)),
          label = String(row[i] ?? "").trim(),
          n = norm(label);
        if (!n) continue;
        if (/^20\d\d$/.test(n)) {
          y = n;
          continue;
        }
        let dates = row.map((x) => excelMonth(x, y));
        if (
          !cols.length &&
          dates.some(Boolean) &&
          !dates.some(
            (m, j) =>
              m &&
              (typeof row[j] === "string" ||
                row[j] > 20000 ||
                dates.filter(Boolean).length > 1),
          )
        )
          continue;
        if (
          dates.some(Boolean) &&
          (!cols.length ||
            (typeof row[dates.findIndex(Boolean)] === "string" &&
              /^(descricao|mes|categoria|jan)/.test(n)))
        ) {
          cols = dates;
          found = true;
          continue;
        }
        if (!cols.length) continue;
        if (
          /^(receitas|entradas|investimentos|despesas fixas|fixas|despesas variaveis|variaveis|cartoes)(:|$)/.test(
            n,
          )
        ) {
          g = /receitas|entradas/.test(n)
            ? "income"
            : n.includes("invest")
              ? "invest"
              : n.includes("fixas")
                ? "fixed"
                : n.includes("variaveis")
                  ? "variable"
                  : "cards";
          continue;
        }
        if (/^saldo inicial/.test(n)) {
          let j = cols.findIndex((m, j) => m && norm(row[j]));
          if (j >= 0) d.initial = br(row[j]);
          continue;
        }
        if (/^total cartoes/.test(n)) g = "cards";
        if (
          skip.test(n) ||
          cardName(n) ||
          g === "cards" ||
          n === "despesas" ||
          /^(?:despesas|receitas|investimentos)\s*[-(]?total/.test(n)
        )
          continue;
        cols.forEach((m, j) => {
          if (!m || !norm(row[j])) return;
          let value = br(row[j]);
          if (value < 0 && norm(label) === "linda") return;
          let v = Math.abs(value);
          if (!v) return;
          let c = category(label, g),
            k = c.id + "|" + m;
          if (d.cells[k])
            throw Error("Categoria repetida em " + m + ": " + label);
          d.cells[k] = { v, done: false, date: "" };
        });
      }
      if (!found)
        throw Error(
          "Meses não identificados na Visão Geral. Use Jan/2027 ou informe o ano no nome do arquivo.",
        );
      continue;
    }
    let h,
      detail = name.includes("compartilhad");
    for (let row of rows) {
      let names = row.map(norm),
        find = (re) => names.findIndex((s) => re.test(s));
      if (
        find(/mes|fatura|^data/) >= 0 &&
        find(/descri|^compra$|^despesa$/) >= 0
      ) {
        h = {
          m: find(/mes|fatura|^data/),
          card: find(/cartao|origem/),
          desc: find(/descri|^compra$|^despesa$/),
          part: find(/^(?!valor).*parcela/),
          v:
            find(/^valor (?:da )?parcela/) >= 0
              ? find(/^valor (?:da )?parcela/)
              : find(/^valor(?! esposa| compartilhado)|^r\$/),
          total: find(/^valor total (?:da )?compra/),
          wife: find(/parte da esposa|valor esposa|valor compartilhado/),
          pct: find(/%|percentual/),
          flag: find(/^compartilhad/),
          cat: find(/^categoria/),
        };
        if (h.v < 0) throw Error("Coluna de valor ausente em " + name);
        continue;
      }
      if (!h) continue;
      let desc = String(row[h.desc] ?? "").trim();
      if (skip.test(norm(desc)) || skip.test(norm(row[h.m]))) continue;
      if (!desc) {
        if (norm(row[h.v]) && br(row[h.v]))
          throw Error("Descrição ausente em " + name);
        continue;
      }
      let m = excelMonth(row[h.m], y),
        v = br(row[h.v]),
        origin = row[h.card];
      if (!v) continue;
      if (!validMonth(m)) throw Error("Mês não reconhecido em " + desc);
      let share = 0;
      if (!detail && v < 0)
        throw Error("Valor negativo fora da aba compartilhada em " + desc);
      if (norm(row[h.wife])) share = { cash: br(row[h.wife]) };
      else if (norm(row[h.pct])) {
        let raw = row[h.pct],
          n = Number(String(raw).replace("%", "").replace(",", "."));
        share = {
          bp: Math.round(
            n * (n <= 1 && !String(raw).includes("%") ? 10000 : 100),
          ),
        };
      } else if (["sim", "x", "true", "1"].includes(norm(row[h.flag])))
        share = { bp: 5000 };
      if (detail) {
        if (v < 0) d.discounts.push({ id: uid(), m, desc, v });
        else shared.push({ m, desc, v, share, origin });
        continue;
      }
      let method = methods.slice(1).find((x) => norm(origin).includes(norm(x))),
        card = d.cards.find((c) => norm(c.name) === cardName(origin));
      if (!method && !card) throw Error("Cartão não identificado em " + desc);
      let label = norm(row[h.part]).replace(/\s*(de|\/)\s*/, "/");
      if (
        label === "recorrente" ||
        label === "única" ||
        label === "unica" ||
        label === "-" ||
        label === "a vista"
      )
        label = "";
      if (label.includes("/")) {
        let [i, n] = label.split("/").map(Number);
        if (!i || !n || i > n) throw Error("Parcela inválida em " + desc);
        if (h.v === h.total)
          v = Math.floor(Math.abs(v) / n) + (i === n ? Math.abs(v) % n : 0);
      }
      d.purchases.push({
        id: uid(),
        kind: "one",
        start: m,
        n: 1,
        label,
        value: Math.abs(v),
        desc,
        share,
        over: {},
        ...(method
          ? {
              method,
              cat: category(String(row[h.cat] || "Outros"), "variable").id,
            }
          : { card: card.id }),
      });
    }
    if (!h) throw Error("Cabeçalho não identificado em " + name);
  }
  // The overview is consolidated. Subtract separately listed cash purchases once.
  let sums = new Map();
  for (let p of d.purchases.filter((p) => p.cat)) {
    let k = p.cat + "|" + p.start;
    sums.set(k, (sums.get(k) || 0) + p.value);
  }
  for (let [k, v] of sums)
    if (d.cells[k]) {
      if (d.cells[k].v < v)
        throw Error("Lançamentos acima do consolidado de " + k.split("|")[1]);
      d.cells[k].v -= v;
    }
  // Match the manual amount after removing separately itemized purchases.
  for (let r of shared) {
    let candidates = d.purchases.filter(
      (p) =>
        p.start === r.m &&
        norm(p.desc) === norm(r.desc) &&
        p.value === r.v &&
        (!cardName(r.origin) ||
          p.card ===
            d.cards.find((c) => norm(c.name) === cardName(r.origin)).id),
    );
    let c = d.cats.find((c) => expense(c) && norm(c.name) === norm(r.desc)),
      x = d.cells[c?.id + "|" + r.m];
    let item =
      candidates.length === 1
        ? candidates[0]
        : !candidates.length && x?.v === r.v
          ? x
          : null;
    if (!item || !r.share)
      throw Error("Confira o rateio de " + r.desc + " em " + r.m);
    item.share = r.share;
  }
  d.start = firstData(d);
  if (!validMonth(d.start)) throw Error("Nenhum registro reconhecido.");
  return validate(d);
}
async function parseBook(file) {
  return parseRows(await workbook(file), file.name);
}
function preview(d) {
  let lines = [],
    income = 0,
    out = 0,
    cards = 0;
  function add(m, n, v) {
    lines.push([m, n, v]);
  }
  for (let [k, x] of Object.entries(d.cells)) {
    let [id, m] = k.split("|"),
      c = d.cats.find((c) => c.id === id);
    if (id === d.links.linda) continue;
    if (c.g === "income") income += x.v;
    else out += x.v;
    add(
      m,
      c.name + (x.share ? " · esposa " + money(wifeValue(x.share, x.v)) : ""),
      x.v,
    );
  }
  for (let p of d.purchases) {
    if (p.card) cards += p.value;
    else out += p.value;
    add(
      p.start,
      (d.cards.find((c) => c.id === p.card)?.name || p.method) +
        " · " +
        p.desc +
        " " +
        p.label +
        (p.share ? " · esposa " + money(wifeValue(p.share, p.value)) : ""),
      p.value,
    );
  }
  for (let r of d.discounts) add(r.m, r.desc, r.v);
  for (let m of new Set(dataMonths(d))) {
    let total = 0,
      has = false;
    for (let [k, x] of Object.entries(d.cells))
      if (k.endsWith("|" + m) && x.share) {
        has = true;
        total += wifeValue(x.share, x.v);
      }
    for (let p of d.purchases)
      if (p.start === m && p.share) {
        has = true;
        total += wifeValue(p.share, p.value);
      }
    for (let r of d.discounts)
      if (r.m === m) {
        has = true;
        total += r.v;
      }
    let v = has ? total : d.cells[d.links.linda + "|" + m]?.v;
    if (v !== undefined) {
      income += v;
      add(m, "Linda ❤️", v);
    }
  }
  modal(
    "Prévia do Excel",
    "<p>Prévia sem alterações. " +
      Object.keys(d.cells).length +
      " valores e " +
      d.purchases.length +
      " lançamentos. Primeiro mês " +
      monthLabel(d.start) +
      ".</p><p>Saldo inicial " +
      money(d.initial) +
      "<br>Receitas " +
      money(income) +
      "<br>Saídas sem crédito " +
      money(out) +
      "<br>Cartões " +
      money(cards) +
      '</p><p>Confira os registros. Cada linha de compra representa uma parcela. Todos entram pendentes.</p><div class="list" style="max-height:40vh"><table>' +
      lines
        .sort()
        .map(
          ([m, n, v]) =>
            "<tr><td>" +
            m +
            "</td><td>" +
            esc(n) +
            "</td><td>" +
            money(v) +
            "</td></tr>",
        )
        .join("") +
      '</table></div><p>Guarde um backup antes de continuar.</p><label style="flex-direction:row"><input type="checkbox" name="replace" required>Confirmo a substituição de todos os registros locais pelos desta planilha.</label><p role="alert" class="neg" id="importError"></p>',
    (f) => {
      if (!f.has("replace")) return false;
      try {
        const saved = replaceData(d, true);
        if (saved) window.scrollTo(0, 0);
        return saved;
      } catch (err) {
        $("importError").textContent = err.message;
        return false;
      }
    },
  );
  $("dialogForm").querySelector("button[type=submit]").textContent =
    "Substituir todos os registros";
}
