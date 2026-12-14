"use strict";
const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f❤\ufe0f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
const validMonth = (m) =>
  typeof m === "string" && /^(19|20|21)\d\d-(0[1-9]|1[012])$/.test(m);
const validDate = (d) =>
  typeof d === "string" &&
  validMonth(d.slice(0, 7)) &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
const expense = (c) => ["fixed", "variable"].includes(c.g);
const methods = ["Crédito", "Dinheiro", "PIX", "Débito"];
function prepare(d) {
  d.sharedReceipts ??= {};
  d.receipts ??= [];
  d.discounts ??= [];
  d.yields ??= {};
  d.openingReserve ??= 0;
  const required = {
    income: [
      "Salário",
      "Outras receitas",
      "Resgate",
      "Comissão",
      "Streaming",
      "Mãe",
      "Gaby",
      "Linda ❤️",
      "IRPF",
      "Auxílio Pré",
      "Férias",
      "13º Salário",
    ],
    invest: ["Reserva"],
    fixed: [
      "Aluguel",
      "Condomínio",
      "Energia",
      "Vivo",
      "TV",
      "Mercado",
      "IPVA",
      "Clube",
      "Barbeiro",
      "Café Seção",
    ],
    variable: ["Farmácia", "Carro", "Hospital", "Viagem", "Outros"],
  };
  for (let [g, names] of Object.entries(required))
    for (let name of names) {
      let c = d.cats.find(
        (x) =>
          norm(x.name).replace("13°", "13º") === norm(name) &&
          (x.g === g || (expense(x) && expense({ g }))),
      );
      if (!c) {
        c = { id: uid(), name, g };
        d.cats.push(c);
      }
      c.g = g;
    }
  d.links = Object.fromEntries(
    [
      ["linda", "income", "linda"],
      ["reserve", "invest", "reserva"],
      ["withdraw", "income", "resgate"],
    ].map(([k, g, n]) => [
      k,
      d.cats.find((c) => c.g === g && norm(c.name) === n).id,
    ]),
  );
  return d;
}
function rawCell(id, m) {
  return db.cells[id + "|" + m] || { v: 0, done: false, date: "" };
}
function cell(id, m) {
  let x = rawCell(id, m);
  if (id === db.links.linda) {
    let t = sharedTotals(m);
    if (t.rows.length || db.receipts.some((r) => r.m === m) || db.managed?.[m])
      return {
        ...x,
        v: t.wife,
        done: t.remaining <= 0,
        partial: t.received > 0 && t.remaining > 0,
      };
  }
  if (
    !(rendering
      ? rendering.cats.has(id)
      : db.purchases.some((p) => p.cat === id))
  )
    return x;
  let extra = entries(m).filter((p) => p.cat === id);
  return {
    ...x,
    v: x.v + extra.reduce((s, p) => s + p.v, 0),
    done: (!x.v || x.done) && extra.every((p) => p.date),
    share: x.share || extra.some((p) => p.share),
  };
}
function source(p) {
  return db.cards.find((c) => c.id === p.card)?.name || p.method;
}
function shareFields(s) {
  return (
    '<fieldset class="share-fields"><legend>Parte da esposa</legend>' +
    check("Compartilhar", "shared", !!s) +
    sel(
      "Rateio por lançamento",
      "unit",
      [
        ["pct", "Percentual (%)"],
        ["cash", "Valor (R$)"],
      ],
      s?.cash != null ? "cash" : "pct",
    ) +
    field(
      "Percentual ou valor por parcela",
      "share",
      fmt(s?.cash ?? s?.bp ?? (s || 5000)),
      "text",
      'inputmode="decimal"',
    ) +
    "</fieldset>"
  );
}
function readShare(f, v) {
  if (!f.has("shared")) return 0;
  if (!f.get("share").trim()) throw Error("Preencha o rateio.");
  if (
    !/^(?:\d+|\d{1,3}(?:\.\d{3})+,\d{2}|\d+[.,]\d{1,2})$/.test(
      f.get("share").trim(),
    )
  )
    throw Error("Informe até duas casas decimais.");
  let n = cents(f.get("share")),
    s = f.get("unit") === "cash" ? { cash: n } : { bp: n };
  wifeValue(s, v);
  return s;
}
function wifeValue(s, v) {
  let bp = s?.bp ?? s;
  if (s?.cash != null) {
    if (!Number.isSafeInteger(s.cash) || s.cash < 0 || s.cash > v)
      throw Error("Rateio superior ao valor ou inválido.");
    return s.cash;
  }
  if (!Number.isInteger(bp) || bp < 0 || bp > 10000)
    throw Error("Informe de 0 a 100%.");
  return Number((BigInt(v) * BigInt(bp) + 5000n) / 10000n);
}
function pct(s) {
  return s?.cash != null ? "R$" : fmt(s?.bp ?? s) + "%";
}
function sharedRows(m) {
  let rows = [];
  function add(r) {
    if (r.share && r.v) {
      let wife = wifeValue(r.share, r.v);
      rows.push({ ...r, wife, mine: r.v - wife });
    }
  }
  for (let c of db.cats.filter(expense)) {
    let x = rawCell(c.id, m);
    add({
      desc: c.name,
      source: groups[c.g],
      part: "",
      v: x.v,
      share: x.share,
    });
  }
  for (let p of entries(m)) add({ ...p, source: source(p) });
  for (let r of db.discounts.filter((r) => r.m === m))
    rows.push({
      ...r,
      source: "Abatimento",
      part: "",
      mine: 0,
      wife: r.v,
      share: 10000,
      discount: true,
    });
  return rows;
}
function sharedTotals(m) {
  let rows = sharedRows(m),
    total = rows.reduce((a, r) => a + r.v, 0),
    wife = rows.reduce((a, r) => a + r.wife, 0);
  let old = rawCell(db.links.linda, m);
  let received =
    Math.max(db.sharedReceipts[m] || 0, old.done ? old.v : 0) +
    db.receipts.filter((r) => r.m === m).reduce((a, r) => a + r.v, 0);
  return {
    rows,
    total,
    wife,
    mine: total - wife,
    received,
    remaining: wife - received,
  };
}
function sharedReceipt(m = month) {
  let t = sharedTotals(m),
    old = rawCell(db.links.linda, m);
  let pendingOld = Math.max(
    0,
    (db.sharedReceipts[m] || 0) - (old.done ? old.v : 0),
  );
  modal(
    "Linda ❤️ · " + monthLabel(m),
    "<p>Previsto " +
      money(t.wife) +
      " · Recebido " +
      money(t.received) +
      "</p>" +
      (old.done
        ? "<p>Receita anterior " + money(old.v) + " · " + esc(old.date) + "</p>"
        : "") +
      db.receipts
        .filter((r) => r.m === m)
        .map(
          (r) =>
            "<p>" +
            r.date +
            " · " +
            money(r.v) +
            ' <button type="button" data-act="undoReceipt" data-id="' +
            r.id +
            '">Estornar</button></p>',
        )
        .join("") +
      (pendingOld
        ? "<p>Registro informativo anterior de " +
          money(pendingOld) +
          " ainda sem data de caixa. Confirme primeiro esse recebimento.</p>"
        : "") +
      field(
        "Valor a receber agora (R$)",
        "v",
        fmt(pendingOld || Math.max(t.remaining, 0)),
        "text",
        pendingOld ? "readonly" : 'inputmode="decimal"',
      ) +
      field("Recebido em", "date", now(), "date", "required"),
    (f) =>
      update(() => {
        guard(m);
        let v = cents(f.get("v")),
          date = f.get("date");
        if (v <= 0 || date > now() || !validDate(date))
          throw Error("Verifique o valor e a data.");
        guard(date.slice(0, 7));
        if (pendingOld) delete db.sharedReceipts[m];
        db.receipts.push({ id: uid(), m, date, v });
      }),
  );
}
function discount() {
  modal(
    "Novo abatimento",
    field("Mês", "m", month, "month", "required") +
      field("Descrição", "desc", "", "text", "required") +
      field(
        "Valor a descontar (R$)",
        "v",
        "",
        "text",
        'required inputmode="decimal"',
      ),
    (f) =>
      update(() => {
        let m = f.get("m"),
          desc = f.get("desc").trim(),
          v = -Math.abs(cents(f.get("v")));
        guard(m);
        if (!desc || !v) throw Error("Informe descrição e valor.");
        db.discounts.push({ id: uid(), m, desc, v });
        month = m;
        year = +m.slice(0, 4);
      }),
  );
}
function report(t) {
  return (
    '<section class="pdf"><h1>Despesas Compartilhadas</h1><h2>' +
    monthLabel(month) +
    "</h2><table><thead><tr><th>Despesa</th><th>Cartão</th><th>Valor</th></tr></thead><tbody>" +
    t.rows
      .map(
        (r) =>
          "<tr><td>" +
          esc(r.desc) +
          (r.part && r.part !== "1/1" ? " · " + esc(r.part) : "") +
          "</td><td>" +
          esc(r.card ? r.source : "—") +
          "</td><td>" +
          money(r.wife) +
          "</td></tr>",
      )
      .join("") +
    '<tr><td colspan="2">Total a pagar</td><td>' +
    money(t.remaining) +
    "</td></tr></tbody></table></section>"
  );
}
function reserve(m, actualOnly) {
  if (m < db.start) return 0;
  let sum = db.openingReserve;
  for (let [k, x] of Object.entries(db.cells)) {
    let [id, ref] = k.split("|");
    if (actualOnly && !x.done) continue;
    if ((x.done ? x.date.slice(0, 7) : ref) <= m)
      sum +=
        id === db.links.reserve ? x.v : id === db.links.withdraw ? -x.v : 0;
  }
  for (let [ref, v] of Object.entries(db.yields)) if (ref <= m) sum += v;
  return sum;
}
function reserveForm() {
  modal(
    "Reserva · " + monthLabel(month),
    (month === db.start
      ? field(
          "Saldo anterior ao início (R$)",
          "opening",
          fmt(db.openingReserve),
        )
      : "") +
      field(
        "Rendimento líquido do mês (R$)",
        "yield",
        fmt(db.yields[month] || 0),
      ),
    (f) =>
      update(() => {
        guard(month);
        if (f.has("opening")) db.openingReserve = cents(f.get("opening"));
        db.yields[month] = cents(f.get("yield"));
      }),
  );
}
function cashPayment(id, m) {
  let p = db.purchases.find((x) => x.id === id),
    x = occurrence(p, m);
  modal(
    esc(x.desc),
    check("Pago", "done", !!x.date) +
      field("Data do pagamento", "date", x.date || now(), "date"),
    (f) =>
      update(() => {
        guard(m);
        if (x.date) guard(x.date.slice(0, 7));
        let date = f.has("done") ? f.get("date") : "";
        if (f.has("done")) {
          if (!validDate(date) || date > now()) throw Error("Data inválida.");
          guard(date.slice(0, 7));
        }
        p.over[m] = { ...p.over[m], date };
      }),
  );
}
