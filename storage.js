"use strict";
function dataMonths(d) {
  return [
    ...Object.keys(d.cells).map((k) => k.split("|")[1]),
    ...d.purchases.map((p) => p.start),
    ...Object.keys(d.payments).map((k) => k.split("|")[1]),
    ...d.discounts.map((r) => r.m),
    ...d.receipts.map((r) => r.m),
    ...Object.keys(d.sharedReceipts),
    ...Object.keys(d.yields),
    ...Object.keys(d.closed),
  ];
}
function firstData(d) {
  return dataMonths(d).sort()[0] || "9999-12";
}
function sharedMonths() {
  return Object.keys(db.cells)
    .filter((k) => k.startsWith(db.links.linda + "|"))
    .map((k) => k.split("|")[1])
    .filter((m) => sharedRows(m).length);
}
function validate(d) {
  const map = (x) => x && typeof x === "object" && !Array.isArray(x);
  const amount = (x) => Number.isSafeInteger(x) && Math.abs(x) <= 1e14;
  const name = (x) => typeof x === "string" && x.trim();
  function requireData(ok, label) {
    if (!ok) throw Error("Dados inválidos em " + label + ".");
  }
  requireData(
    map(d) && d.version === 2 && validMonth(d.start) && amount(d.initial),
    "versão, início ou saldo (esperado backup v2)",
  );
  for (let k of [
    "cats",
    "cards",
    "assets",
    "purchases",
    "receipts",
    "discounts",
  ]) {
    if (["receipts", "discounts"].includes(k) && d[k] === undefined) d[k] = [];
    let ids = new Set();
    requireData(Array.isArray(d[k]), k);
    for (let x of d[k]) {
      requireData(
        map(x) &&
          typeof x.id === "string" &&
          /^[\w-]+$/.test(x.id) &&
          !ids.has(x.id),
        k + " (identificador)",
      );
      ids.add(x.id);
    }
  }
  for (let k of ["cells", "payments", "closed"]) requireData(map(d[k]), k);
  for (let c of d.cats)
    requireData(name(c.name) && Object.hasOwn(groups, c.g), "categoria");
  for (let c of d.cards) requireData(name(c.name), "cartão");
  for (let a of d.assets)
    requireData(
      name(a.name) &&
        amount(a.balance) &&
        amount(a.capital) &&
        validDate(a.date) &&
        Array.isArray(a.history) &&
        a.history.every(
          (h) => amount(h.balance) && amount(h.capital) && validDate(h.date),
        ),
      "investimento",
    );
  prepare(d);
  const ref = (m) => validMonth(m) && m >= d.start;
  const date = (x) => validDate(x) && ref(x.slice(0, 7));
  for (let k of ["cells", "payments"])
    for (let [key, x] of Object.entries(d[k])) {
      let [id, m] = key.split("|");
      requireData(
        map(x) &&
          key === id + "|" + m &&
          ref(m) &&
          d[k === "cells" ? "cats" : "cards"].some((c) => c.id === id) &&
          typeof x.done === "boolean" &&
          (!x.done || date(x.date)) &&
          (!x.due || validDate(x.due)),
        key,
      );
      if (k === "cells") {
        requireData(amount(x.v) && x.v >= 0, key);
        wifeValue(x.share ?? 0, x.v);
      }
    }
  for (let p of d.purchases) {
    p.over ??= {};
    requireData(
      map(p.over) &&
        name(p.desc) &&
        ref(p.start) &&
        (!p.end || (ref(p.end) && p.end >= p.start)) &&
        ["one", "part", "rec"].includes(p.kind) &&
        amount(p.value) &&
        p.value > 0 &&
        Number.isInteger(p.n) &&
        p.n >= 1 &&
        p.n <= 600 &&
        Number.isInteger(p.first ?? 1) &&
        (p.first ?? 1) >= 1 &&
        (p.first ?? 1) <= p.n &&
        (!p.label ||
          (typeof p.label === "string" &&
            /^\d{1,3}(\/\d{1,3})?$/.test(p.label))),
      "lançamento",
    );
    requireData(
      p.cat
        ? !p.card &&
            methods.slice(1).includes(p.method) &&
            d.cats.some((c) => expense(c) && c.id === p.cat)
        : d.cards.some((c) => c.id === p.card),
      "origem da compra",
    );
    let min = Math.floor(p.value / p.n);
    wifeValue(p.share ?? 0, min + (p.first === p.n ? p.value % p.n : 0));
    for (let [m, o] of Object.entries(p.over)) {
      requireData(
        ref(m) &&
          map(o) &&
          (!o.date || (p.cat && date(o.date) && occurrence(p, m))) &&
          (o.v === undefined || (amount(o.v) && o.v > 0)) &&
          (!o.desc || name(o.desc)),
        "alteração de parcela",
      );
      wifeValue(o.share ?? p.share ?? 0, o.v ?? occurrence(p, m)?.v ?? p.value);
    }
  }
  for (let k of ["closed", "sharedReceipts", "yields", "managed"]) {
    if (k === "managed" && d[k] === undefined) continue;
    requireData(map(d[k]), k);
    for (let [m, v] of Object.entries(d[k]))
      requireData(
        ref(m) &&
          (["closed", "managed"].includes(k)
            ? typeof v === "boolean"
            : amount(v)),
        k,
      );
  }
  requireData(amount(d.openingReserve), "reserva");
  for (let r of d.receipts)
    requireData(
      ref(r.m) && date(r.date) && amount(r.v) && r.v > 0,
      "recebimento",
    );
  for (let r of d.discounts)
    requireData(
      ref(r.m) && name(r.desc) && amount(r.v) && r.v < 0,
      "abatimento",
    );
  return d;
}
function replaceData(d, excelConfirmed = false) {
  validate(d);
  if (
    !excelConfirmed &&
    !confirm(
      "Substituir integralmente TODOS os registros deste dispositivo? Início " +
        monthLabel(d.start) +
        ", " +
        Object.keys(d.cells).length +
        " valores e " +
        d.purchases.length +
        " compras. Guarde um backup antes de prosseguir.",
    )
  )
    return false;
  let raw = JSON.stringify(d),
    prev = localStorage.getItem(key),
    m = firstData(d);
  if (m === "9999-12") m = d.start;
  let state = { db, month, year, page, filterMonth, filterCard, blocked };
  try {
    if (prev !== null && !blocked)
      localStorage.setItem(key + "-previous", prev);
    db = d;
    month = m;
    year = +m.slice(0, 4);
    page = "overview";
    filterMonth = filterCard = "";
    blocked = true;
    render();
    localStorage.setItem(key, raw);
    blocked = false;
  } catch (e) {
    ({ db, month, year, page, filterMonth, filterCard, blocked } = state);
    render();
    throw Error(
      "Falha ao importar. Dados anteriores preservados. Confira o espaço disponível. " +
        e.message,
    );
  }
  try {
    localStorage.setItem(key + "-month", m);
  } catch {}
  $("notice").textContent = "Importação concluída · " + monthLabel(m);
  return true;
}
function restoreBackup(raw) {
  try {
    if (!raw) throw Error("Nenhum backup disponível.");
    return replaceData(JSON.parse(raw.replace(/^\uFEFF/, "").trim()));
  } catch (e) {
    alert(
      "Falha ao restaurar. " +
        (e instanceof SyntaxError ? "JSON inválido ou incompleto." : e.message),
    );
    return false;
  }
}
