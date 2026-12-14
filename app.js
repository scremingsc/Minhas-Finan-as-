"use strict";
const $ = (id) => document.getElementById(id),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  money = (x) =>
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(x / 100),
  fmt = (x) => (x / 100).toFixed(2).replace(".", ","),
  cents = (x) => {
    let s = String(x).trim();
    if (!s) return 0;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    let n = Number(s);
    if (
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) ||
      !Number.isFinite(n) ||
      Math.abs(n) > 1e10
    )
      throw Error("Valor inválido.");
    // Round decimal input once, before any allocation or summation.
    let [whole, fraction = ""] = s.replace(/^[+-]/, "").split(".");
    let digits = fraction.padEnd(3, "0");
    return (
      Math.sign(n) *
      (Number(whole) * 100 +
        Number(digits.slice(0, 2)) +
        (digits[2] >= "5" ? 1 : 0))
    );
  },
  uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    Math.random().toString(36).slice(2) + Date.now(),
  now = () => {
    let d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  },
  current = now().slice(0, 7),
  months = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ],
  groups = {
    income: "Receitas",
    invest: "Investimentos",
    fixed: "Despesas fixas",
    variable: "Despesas variáveis",
  },
  sign = (g) => (g === "income" ? 1 : -1),
  ym = (y, m) => `${y}-${String(m + 1).padStart(2, "0")}`,
  shift = (m, n) => {
    let [y, k] = m.split("-").map(Number),
      i = y * 12 + k - 1 + n;
    return ym(Math.floor(i / 12), i % 12);
  },
  monthLabel = (m) => `${months[Number(m.slice(5)) - 1]}/${m.slice(0, 4)}`,
  key = "financas-v2",
  fresh = () => ({
    version: 2,
    start: current,
    initial: 0,
    cats: [
      ["income", "Salário"],
      ["income", "Outras receitas"],
      ["invest", "Aportes"],
      ["fixed", "Moradia"],
      ["fixed", "Internet"],
      ["variable", "Energia"],
      ["variable", "Água"],
      ["variable", "Outras despesas"],
    ].map(([g, name]) => ({ id: uid(), g, name })),
    cards: ["C6", "Inter", "XP"].map((name) => ({ id: uid(), name })),
    cells: {},
    purchases: [],
    payments: {},
    closed: {},
    assets: [],
    sharedReceipts: {},
  });
let db = prepare(fresh()),
  blocked = false,
  initialView = current;
try {
  let raw = localStorage.getItem(key);
  if (raw !== null) db = validate(JSON.parse(raw));
  let last = localStorage.getItem(key + "-month");
  initialView = validMonth(last)
    ? last
    : current < db.start
      ? db.start
      : current;
} catch (e) {
  blocked = true;
  alert(
    "Dados locais protegidos contra gravação. Exporte o original em Configurações. " +
      e.message,
  );
}
let year = Number(initialView.slice(0, 4)),
  month = initialView,
  mode = innerWidth < 650 ? "month" : "year",
  page = "overview",
  filterMonth = "",
  filterCard = "";
const tabs = {
  overview: "Visão Geral",
  entries: "Lançamentos",
  cards: "Cartões",
  shared: "Despesas Compartilhadas",
  invest: "Investimentos",
  analysis: "Análises",
  settings: "Configurações",
};
function save() {
  try {
    if (blocked) throw Error();
    localStorage.setItem(key, JSON.stringify(db));
    return true;
  } catch {
    alert("Falha ao salvar no navegador. Faça um backup.");
    return false;
  }
}
function update(fn, msg = "Salvo.") {
  let old = JSON.stringify(db),
    screen = { month, year, filterMonth };
  try {
    let before = sharedMonths();
    fn();
    for (let m of before)
      if (!sharedRows(m).length) (db.managed ??= {})[m] = true;
    validate(db);
    render();
    if (!save()) throw Error("Alteração não salva.");
    $("notice").textContent = msg;
    return true;
  } catch (e) {
    db = JSON.parse(old);
    ({ month, year, filterMonth } = screen);
    render();
    $("modal").close();
    alert(e.message);
    return false;
  }
}
function guard(m) {
  if (!validMonth(m)) throw Error("Mês inválido.");
  if (m < db.start) throw Error("Mês anterior ao início do controle.");
  let locked = Object.keys(db.closed)
    .filter((x) => x >= m)
    .sort()[0];
  if (locked)
    throw Error(
      "Reabra " +
        monthLabel(locked) +
        " e os meses fechados posteriores/afetados antes de alterar.",
    );
}
function range(y) {
  return Array.from({ length: 12 }, (_, i) => ym(y, i));
}
function pay(id, m) {
  return db.payments[id + "|" + m] || { done: false, date: "" };
}
function occurrence(p, m) {
  if (m < p.start || (p.end && m > p.end)) return null;
  let [a, b] = m.split("-").map(Number),
    [c, d] = p.start.split("-").map(Number),
    i = (a - c) * 12 + b - d;
  i += (p.first || 1) - 1;
  if (i < 0 || (p.kind !== "rec" && i >= p.n)) return null;
  let o = p.over?.[m];
  if (o?.skip) return null;
  let v =
    p.kind === "rec"
      ? p.value
      : Math.floor(p.value / p.n) + (i === p.n - 1 ? p.value % p.n : 0);
  return {
    id: p.id,
    m,
    cat: p.cat,
    method: p.method,
    date: o?.date,
    card: p.card,
    desc: o?.desc ?? p.desc,
    part: p.label || (p.kind === "rec" ? "Recorrente" : `${i + 1}/${p.n}`),
    v: o?.v ?? v,
    kind: p.kind,
    share: o?.share ?? p.share ?? 0,
  };
}
// Scope memoization to a single render so edits and restores cannot reuse stale data.
let rendering;
function entries(m) {
  if (rendering?.entries.has(m)) return rendering.entries.get(m);
  const result = db.purchases.map((p) => occurrence(p, m)).filter(Boolean);
  rendering?.entries.set(m, result);
  return result;
}
function cardTotal(id, m) {
  return entries(m)
    .filter((p) => p.card === id)
    .reduce((s, p) => s + p.v, 0);
}
function plan(m) {
  if (m < db.start) return 0;
  return (
    db.cats.reduce((s, c) => s + sign(c.g) * cell(c.id, m).v, 0) -
    db.cards.reduce((s, c) => s + cardTotal(c.id, m), 0)
  );
}
function actual(m) {
  if (m < db.start) return 0;
  let a = 0;
  for (let r of db.receipts) if (r.date.startsWith(m)) a += r.v;
  for (let p of db.purchases)
    if (p.cat)
      for (let [ref, o] of Object.entries(p.over))
        if (o.date?.startsWith(m)) a -= occurrence(p, ref).v;
  for (const [k, x] of Object.entries(db.cells)) {
    if (x.done && x.date?.slice(0, 7) === m) {
      let c = db.cats.find((c) => c.id === k.split("|")[0]);
      if (c) a += sign(c.g) * x.v;
    }
  }
  for (const [k, x] of Object.entries(db.payments)) {
    if (x.done && x.date?.slice(0, 7) === m) {
      let [id, ref] = k.split("|");
      a -= cardTotal(id, ref);
    }
  }
  return a;
}
function balances(m) {
  if (m < db.start) return { p: 0, a: 0, pi: 0, ai: 0 };
  let result = { p: db.initial, a: db.initial };
  for (let t = db.start; t <= m; t = shift(t, 1)) {
    if (rendering?.balances.has(t)) {
      result = rendering.balances.get(t);
      continue;
    }
    const { p: pi, a: ai } = result;
    result = { pi, ai, p: pi + plan(t), a: ai + actual(t) };
    rendering?.balances.set(t, result);
  }
  return result;
}
function pending(m) {
  return (
    db.cats.filter((c) => {
      let x = cell(c.id, m);
      return x.v && !x.done;
    }).length +
    db.cards.filter((c) => cardTotal(c.id, m) && !pay(c.id, m).done).length
  );
}
function style(v) {
  return v < 0 ? "neg" : "pos";
}
function status(x, m) {
  return x.partial
    ? "Parcial"
    : x.done
      ? "✓ Realizado"
      : x.due && x.due < now()
        ? "Atrasado"
        : m > current
          ? "Planejado"
          : "Pendente";
}
function sc(x, m) {
  return x.done
    ? "pos"
    : x.due && x.due < now()
      ? "neg"
      : m <= current
        ? "pending"
        : "muted";
}
function tile(label, v) {
  return `<div class="tile"><small>${label}</small><strong class="${style(v)}">${money(v)}</strong></div>`;
}
function selectMonth(m) {
  if (!validMonth(m)) return;
  month = m;
  year = Number(m.slice(0, 4));
  render();
}
function render() {
  rendering = {
    entries: new Map(),
    balances: new Map(),
    cats: new Set(db.purchases.map((p) => p.cat)),
  };
  try {
    renderScreen();
  } finally {
    rendering = null;
  }
}
function renderScreen() {
  try {
    if (!blocked) localStorage.setItem(key + "-month", month);
  } catch {}
  $("nav").innerHTML = Object.entries(tabs)
    .map(
      ([k, v]) =>
        `<button data-tab="${k}" class="${page === k ? "active" : ""}">${v}</button>`,
    )
    .join("");
  $("view").innerHTML = {
    overview,
    entries: entryView,
    cards: cardView,
    shared: sharedView,
    invest: investView,
    analysis: analysisView,
    settings,
  }[page]();
}
function yearBar() {
  return `<div class="toolbar"><button data-act="year" data-n="-1">‹</button><strong>${year}</strong><button data-act="year" data-n="1">›</button><button data-act="mode" data-mode="year" ${mode === "year" ? "disabled" : ""}>Anual</button><button data-act="mode" data-mode="month" ${mode === "month" ? "disabled" : ""}>Mensal</button><input id="pickMonth" type="month" value="${month}" style="width:auto"></div>`;
}
function btnCell(c, m) {
  let x = cell(c.id, m);
  return `<button class="cell ${x.v ? sc(x, m) : "muted"}" data-act="cell" data-id="${c.id}" data-m="${m}" ${m < db.start || db.closed[m] ? "disabled" : ""}>${x.v ? fmt(x.v) : "—"}${x.v ? `<span class="status">${status(x, m)}${x.share ? " · Dividida" : ""}</span>` : ""}</button>`;
}
function btnCard(c, m) {
  let v = cardTotal(c.id, m),
    x = pay(c.id, m);
  return `<button class="cell ${v ? sc(x, m) : "muted"}" data-act="pay" data-id="${c.id}" data-m="${m}" ${m < db.start || db.closed[m] || !v ? "disabled" : ""}>${v ? fmt(v) : "—"}${v ? `<span class="status">${status(x, m)}</span>` : ""}</button>`;
}
function sumGroup(g, m) {
  return db.cats
    .filter((c) => c.g === g)
    .reduce((s, c) => s + cell(c.id, m).v, 0);
}
function overview() {
  let b = balances(month),
    ms = range(year),
    totalCards = (m) => db.cards.reduce((s, c) => s + cardTotal(c.id, m), 0);
  let h = `<h1>Visão Geral</h1>${yearBar()}<div class="tiles">${tile("Saldo efetivo · " + monthLabel(month), b.a)}${tile("Resultado mensal previsto", plan(month))}</div><div class="toolbar"><button data-act="close" ${month < db.start ? "disabled" : ""}>${db.closed[month] ? "Reabrir" : "Fechar"} ${monthLabel(month)}</button><small>${db.closed[month] ? "🔒 Mês fechado" : pending(month) + " movimentações pendentes"}</small></div>`;
  if (mode === "year") {
    let row = (name, fn, cl = "") =>
        `<tr class="${cl}"><td>${name}</td>${ms.map((m) => `<td>${fn(m)}</td>`).join("")}</tr>`,
      num = (x) => `<span class="${x < 0 ? "neg" : ""}">${fmt(x)}</span>`;
    h += `<div class="scroll"><table class="annual"><thead><tr><th>Descrição</th>${ms.map((m) => `<th>${db.closed[m] ? "🔒 " : ""}${monthLabel(m)}</th>`).join("")}</tr></thead><tbody>${row("Saldo inicial efetivo", (m) => num(balances(m).ai), "total")}${Object.entries(
      groups,
    )
      .map(
        ([g, n]) =>
          row(n, (m) => num(sumGroup(g, m)), "group") +
          db.cats
            .filter((c) => c.g === g)
            .map((c) => row(esc(c.name), (m) => btnCell(c, m)))
            .join(""),
      )
      .join(
        "",
      )}${row("Cartões de crédito", (m) => num(totalCards(m)), "group")}${db.cards.map((c) => row(esc(c.name), (m) => btnCard(c, m))).join("")}${row("Resultado mensal", (m) => num(plan(m)), "total")}${row("Saldo final efetivo", (m) => num(balances(m).a), "final")}</tbody></table></div>`;
  } else {
    h += `<div class="toolbar"><button data-act="month" data-n="-1">‹ Anterior</button><strong>${monthLabel(month)}</strong><button data-act="month" data-n="1">Próximo ›</button></div><div class="monthly"><div class="panel">Saldo inicial efetivo <strong style="float:right">${money(b.ai)}</strong></div>${Object.entries(
      groups,
    )
      .map(
        ([g, n]) =>
          `<details open><summary>${n}<span>${money(sumGroup(g, month))}</span></summary>${db.cats
            .filter((c) => c.g === g)
            .map(
              (c) =>
                `<div class="line"><span>${esc(c.name)}</span>${btnCell(c, month)}</div>`,
            )
            .join("")}</details>`,
      )
      .join(
        "",
      )}<details open><summary>Cartões de crédito <span>${money(totalCards(month))}</span></summary>${db.cards.map((c) => `<div class="line"><span>${esc(c.name)}</span>${btnCard(c, month)}</div>`).join("")}</details></div>`;
  }
  return (
    h +
    `<p class="muted">Valores em reais. Toque em uma célula para editar ou confirmar. Faturas são calculadas apenas pelos lançamentos; o saldo efetivo usa a data de pagamento.</p>`
  );
}
function modal(title, body, fn) {
  let d = $("modal");
  d.innerHTML = `<form id="dialogForm"><h2>${title}</h2>${body}<div class="actions"><button type="submit" class="primary">Salvar</button><button type="button" data-act="dismiss">Cancelar</button></div></form>`;
  d.showModal();
  $("dialogForm").onsubmit = (e) => {
    e.preventDefault();
    try {
      if (fn(new FormData(e.target))) d.close();
    } catch (e) {
      alert(e.message);
    }
  };
}
function field(label, name, value = "", type = "text", extra = "") {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
}
function check(label, name, v) {
  return `<label style="flex-direction:row;align-items:center"><input type="checkbox" name="${name}" ${v ? "checked" : ""}>${label}</label>`;
}
function options(arr, val) {
  return arr
    .map(
      ([k, n]) =>
        `<option value="${esc(k)}" ${k === val ? "selected" : ""}>${esc(n)}</option>`,
    )
    .join("");
}
function sel(label, name, arr, val) {
  return `<label>${label}<select name="${name}">${options(arr, val)}</select></label>`;
}
function editCell(id, m) {
  if (
    id === db.links.linda &&
    (sharedRows(m).length ||
      db.receipts.some((r) => r.m === m) ||
      db.sharedReceipts[m] ||
      db.managed?.[m])
  )
    return sharedReceipt(m);
  let c = db.cats.find((c) => c.id === id),
    x = rawCell(id, m),
    expense = ["fixed", "variable"].includes(c.g);
  let until = expense
    ? `${Number(m.slice(0, 4)) + 1}-12`
    : `${m.slice(0, 4)}-12`;
  modal(
    esc(c.name) + " · " + monthLabel(m),
    entries(m)
      .filter((p) => p.cat === id)
      .map(
        (p) =>
          "<p>" +
          esc(p.desc) +
          " · " +
          money(p.v) +
          ' <button type="button" data-act="cash" data-id="' +
          p.id +
          '" data-m="' +
          m +
          '">' +
          (p.date ? "Pago" : "Pagar") +
          "</button></p>",
      )
      .join("") +
      field(
        entries(m).some((p) => p.cat === id)
          ? "Valor manual adicional (R$)"
          : "Valor (R$)",
        "v",
        fmt(x.v),
      ) +
      check("Movimentação realizada", "done", x.done) +
      field(
        "Data de pagamento/recebimento",
        "date",
        x.date || m + "-01",
        "date",
      ) +
      field("Vencimento opcional", "due", x.due || "", "date") +
      (expense ? shareFields(x.share) : "") +
      check("Repetir valor até " + monthLabel(until), "repeat", false),
    (f) => {
      let v = cents(f.get("v")),
        done = f.has("done"),
        date = f.get("date"),
        share = expense ? readShare(f, v) : 0;
      let targets = [];
      if (f.has("repeat"))
        for (let t = shift(m, 1); t <= until; t = shift(t, 1)) targets.push(t);
      if (
        targets.some(
          (t) =>
            Object.hasOwn(db.cells, id + "|" + t) && rawCell(id, t).v !== v,
        ) &&
        !confirm(
          "Já existem valores nos meses seguintes. Substituir os valores planejados até " +
            monthLabel(until) +
            "?",
        )
      )
        return false;
      return update(() => {
        guard(m);
        if (v < 0) throw Error("Informe valor positivo.");
        if (done && (!date || date.slice(0, 7) < db.start || date > now()))
          throw Error("Informe uma data realizada válida.");
        if (x.done) guard(x.date.slice(0, 7));
        if (done) guard(date.slice(0, 7));
        for (let t of targets) {
          guard(t);
          if (rawCell(id, t).done)
            throw Error(
              "Existe movimentação já realizada nos meses seguintes. Nenhum valor foi alterado.",
            );
        }
        db.cells[id + "|" + m] = {
          ...x,
          v,
          done,
          date: done ? date : "",
          due: f.get("due"),
          share,
        };
        for (let t of targets) {
          let old = rawCell(id, t);
          db.cells[id + "|" + t] = { ...old, v, ...(expense ? { share } : {}) };
        }
      });
    },
  );
}
function editPay(id, m) {
  let c = db.cards.find((c) => c.id === id),
    x = pay(id, m);
  modal(
    "Fatura " + esc(c.name) + " · " + monthLabel(m),
    `<p>Total: <strong>${money(cardTotal(id, m))}</strong></p>` +
      check("Fatura integralmente paga", "done", x.done) +
      field("Data do pagamento", "date", x.date || m + "-01", "date"),
    (f) =>
      update(() => {
        guard(m);
        if (x.done) guard(x.date.slice(0, 7));
        let done = f.has("done"),
          date = f.get("date");
        if (done && (!date || date > now() || date.slice(0, 7) < db.start))
          throw Error("Data inválida.");
        if (done) guard(date.slice(0, 7));
        db.payments[id + "|" + m] = { done, date: done ? date : "" };
      }),
  );
}
function entryView() {
  let m = filterMonth || month,
    rows = entries(m).filter(
      (p) => !filterCard || p.card === filterCard || p.method === filterCard,
    );
  return `<h1>Lançamentos</h1><div class="toolbar"><button class="primary" data-act="newPurchase">+ Nova compra</button><label>Mês<input id="entryMonth" type="month" value="${m}"></label><label>Pagamento<select id="entryCard">${options([["", "Todos"], ...db.cards.map((c) => [c.id, c.name]), ...methods.slice(1).map((x) => [x, x])], filterCard)}</select></label></div><div class="panel"><h2>${monthLabel(m)} · ${money(rows.reduce((s, p) => s + p.v, 0))}</h2><div class="list"><table><thead><tr><th>Mês</th><th>Pagamento</th><th>Descrição</th><th>Parcela</th><th>Valor</th><th>Ações</th></tr></thead><tbody>${rows.map((p) => `<tr><td>${monthLabel(m)}</td><td>${esc(source(p))}</td><td>${esc(p.desc)}${p.share ? " <small>· Dividida</small>" : ""}</td><td>${p.part}</td><td>${money(p.v)}</td><td>${p.cat ? `<button data-act="cash" data-id="${p.id}" data-m="${m}">${p.date ? "Pago" : "Pagar"}</button>` : ""}<button data-act="editPurchase" data-id="${p.id}" data-m="${m}">Editar</button> <button class="danger" data-act="deletePurchase" data-id="${p.id}" data-m="${m}">Excluir</button></td></tr>`).join("") || '<tr><td colspan="6">Nenhum lançamento neste mês.</td></tr>'}</tbody></table></div></div><p class="muted">As parcelas e recorrências são geradas automaticamente, inclusive em anos futuros.</p>`;
}
function assertUnpaid(id, m) {
  if (pay(id, m).done)
    throw Error(
      "Desmarque o pagamento da fatura antes de alterar seus lançamentos.",
    );
}
function guardSeries(p, from) {
  guard(from);
  if (Object.entries(p.over).some(([m, x]) => m >= from && x.date))
    throw Error("Desmarque o pagamento antes de alterar a série.");
  for (let [k, x] of Object.entries(db.payments)) {
    let [id, m] = k.split("|");
    if (
      x.done &&
      id === p.card &&
      m >= from &&
      occurrence({ ...p, over: {} }, m)
    )
      throw Error("Existe fatura paga na série. Desmarque antes de alterar.");
  }
}
function newPurchase() {
  modal(
    "Nova compra",
    sel(
      "Pagamento",
      "method",
      methods.map((x, i) => [
        x,
        ["Cartão de crédito", "Dinheiro", "PIX", "Cartão de débito"][i],
      ]),
      "Crédito",
    ) +
      sel(
        "Categoria fora do crédito",
        "cat",
        db.cats.filter(expense).map((c) => [c.id, c.name]),
      ) +
      sel(
        "Cartão",
        "card",
        db.cards.map((c) => [c.id, c.name]),
        filterCard || db.cards[0]?.id,
      ) +
      field("Descrição", "desc", "", "text", "required") +
      sel(
        "Tipo",
        "kind",
        [
          ["one", "Compra única"],
          ["part", "Parcelada"],
          ["rec", "Recorrente mensal"],
        ],
        "one",
      ) +
      sel("Valor para compras parceladas", "basis", [
        ["total", "Total da compra"],
        ["each", "Por parcela"],
      ]) +
      field("Valor (R$)", "v", "", "text", "required") +
      field(
        "Mês de referência ou primeira fatura",
        "start",
        filterMonth || month,
        "month",
        "required",
      ) +
      field(
        "Primeira parcela a registrar",
        "first",
        "1",
        "number",
        'min="1" max="600"',
      ) +
      field("Total de parcelas", "n", "2", "number", 'min="2" max="600"') +
      field("Último mês (opcional)", "end", "", "month") +
      shareFields(0),
    (f) =>
      update(() => {
        let kind = f.get("kind"),
          start = f.get("start"),
          end = kind === "rec" ? f.get("end") : "",
          v = cents(f.get("v")),
          n = kind === "part" ? Number(f.get("n")) : 1,
          desc = f.get("desc").trim();
        if (
          !desc ||
          v <= 0 ||
          !start ||
          !Number.isInteger(n) ||
          n < 1 ||
          n > 600 ||
          (end && end < start)
        )
          throw Error("Verifique os dados da compra.");
        let first = kind === "part" ? Number(f.get("first")) : 1,
          method = f.get("method");
        if (first < 1 || first > n) throw Error("Verifique a parcela atual.");
        if (kind === "part" && f.get("basis") === "each") v *= n;
        let p = {
          id: uid(),
          kind,
          start,
          end,
          value: v,
          n,
          first,
          method,
          ...(method === "Crédito"
            ? { card: f.get("card") }
            : { cat: f.get("cat") }),
          desc,
          over: {},
          share: readShare(
            f,
            first === n ? Math.floor(v / n) + (v % n) : Math.floor(v / n),
          ),
        };
        guardSeries(p, start);
        db.purchases.push(p);
        filterMonth = start;
        filterCard = "";
        month = start;
        year = Number(start.slice(0, 4));
      }),
  );
  let form = $("dialogForm");
  function fields() {
    let credit = form.elements.method.value === "Crédito",
      kind = form.elements.kind.value;
    for (let [name, show] of Object.entries({
      card: credit,
      cat: !credit,
      first: kind === "part",
      basis: kind === "part",
      n: kind === "part",
      end: kind === "rec",
    })) {
      let el = form.elements[name];
      el.disabled = !show;
      el.closest("label").hidden = !show;
    }
  }
  form.onchange = fields;
  fields();
}
function editPurchase(id, m) {
  let p = db.purchases.find((p) => p.id === id),
    o = occurrence(p, m);
  modal(
    "Editar lançamento",
    field("Descrição", "desc", o.desc, "text", "required") +
      field(
        "Valor desta parcela/mensalidade (R$)",
        "v",
        fmt(o.v),
        "text",
        "required",
      ) +
      shareFields(o.share) +
      sel(
        "Aplicar alteração",
        "scope",
        p.kind === "rec"
          ? [
              ["one", "Somente esta fatura"],
              ["future", "Esta e as futuras"],
              ["all", "Toda a recorrência"],
            ]
          : [
              ["one", "Somente esta parcela"],
              ["shares", "Somente rateio desta compra inteira"],
            ],
        "one",
      ),
    (f) =>
      update(() => {
        let v = cents(f.get("v")),
          desc = f.get("desc").trim(),
          scope = f.get("scope"),
          share = readShare(f, v);
        if (v <= 0 || !desc) throw Error("Dados inválidos.");
        guard(m);
        p.over = p.over || {};
        if (scope === "shares") {
          if (v !== o.v || desc !== o.desc)
            throw Error(
              "Esta opção altera apenas o rateio, não o valor ou descrição.",
            );
          guard(p.start);
          p.share = share;
          for (let a of Object.values(p.over)) if (a) delete a.share;
          return;
        }
        if (scope === "one") {
          if (v !== o.v || desc !== o.desc) {
            if (p.over[m]?.date) throw Error("Desmarque o pagamento primeiro.");
            assertUnpaid(p.card, m);
          }
          p.over[m] = { ...p.over[m], v, desc, share };
        } else if (scope === "all") {
          guardSeries(p, p.start);
          p.value = v;
          p.desc = desc;
          p.share = share;
          p.over = {};
        } else {
          guardSeries(p, m);
          if (m === p.start) {
            p.value = v;
            p.desc = desc;
            p.share = share;
            p.over = {};
          } else {
            let end = p.end;
            p.end = shift(m, -1);
            db.purchases.push({
              ...p,
              id: uid(),
              start: m,
              end,
              value: v,
              desc,
              share,
              over: {},
            });
          }
        }
      }),
  );
}
function deletePurchase(id, m) {
  let p = db.purchases.find((p) => p.id === id);
  modal(
    "Excluir lançamento",
    `<p>${esc(p.desc)} · ${monthLabel(m)}</p>` +
      sel(
        "Excluir",
        "scope",
        [
          ["one", "Somente este lançamento"],
          ["future", "Este e os futuros"],
          ["all", "Toda a compra/recorrência"],
        ],
        "one",
      ),
    (f) => {
      if (!confirm("Confirma a exclusão?")) return false;
      return update(() => {
        let s = f.get("scope");
        if (s === "one") {
          guard(m);
          {
            if (p.over[m]?.date) throw Error("Desmarque o pagamento primeiro.");
            assertUnpaid(p.card, m);
          }
          p.over = p.over || {};
          p.over[m] = { skip: true };
        } else {
          let from = s === "all" ? p.start : m;
          guardSeries(p, from);
          if (from === p.start)
            db.purchases = db.purchases.filter((x) => x.id !== id);
          else p.end = shift(m, -1);
        }
      });
    },
  );
}
function cardView() {
  return `<h1>Cartões</h1>${yearBar()}<div class="tiles">${db.cards.map((c) => tile(esc(c.name) + " · " + monthLabel(month), cardTotal(c.id, month))).join("")}</div><div class="panel"><h2>Faturas do ano</h2><div class="scroll"><table class="annual"><thead><tr><th>Cartão</th>${range(
    year,
  )
    .map((m) => `<th>${monthLabel(m)}</th>`)
    .join("")}</tr></thead><tbody>${db.cards
    .map(
      (c) =>
        `<tr><td>${esc(c.name)}</td>${range(year)
          .map((m) => `<td>${btnCard(c, m)}</td>`)
          .join("")}</tr>`,
    )
    .join(
      "",
    )}</tbody></table></div></div><button data-act="openEntries">Consultar lançamentos de ${monthLabel(month)}</button>`;
}
function investView() {
  let effective = reserve(month, true),
    total = effective + db.assets.reduce((s, a) => s + a.balance, 0);
  return `<h1>Investimentos</h1>${yearBar()}<div class="panel"><h2>Reserva · ${monthLabel(month)}</h2><div class="tiles">${tile("Efetiva", effective)}${tile("Prevista", reserve(month, false))}${tile("Rendimentos", db.yields[month] || 0)}</div><button data-act="reserve">Ajustar reserva</button><p>Na Visão Geral use Reserva para aportes e Resgate para retiradas. Informe o saldo inicial em ${monthLabel(db.start)}. Não inclua a reserva novamente nos ativos manuais.</p></div><div class="tiles">${tile("Patrimônio investido (últimos saldos)", total)}${tile("Saldo disponível efetivo · " + monthLabel(month), balances(month).a)}${tile("Patrimônio financeiro bruto", total + balances(month).a)}</div><div class="toolbar"><button class="primary" data-act="asset">+ Investimento</button></div><div class="panel"><div class="list"><table><thead><tr><th>Ativo</th><th>Instituição</th><th>Capital informado</th><th>Saldo atualizado</th><th>Data</th><th></th></tr></thead><tbody>${db.assets.map((a) => `<tr><td>${esc(a.name)}</td><td>${esc(a.bank)}</td><td>${money(a.capital)}</td><td>${money(a.balance)}</td><td>${esc(a.date)}</td><td><button data-act="asset" data-id="${a.id}">Atualizar</button> <button data-act="assetHistory" data-id="${a.id}">Histórico</button></td></tr>`).join("") || '<tr><td colspan="6">Nenhum investimento cadastrado.</td></tr>'}</tbody></table></div></div><p class="muted">Os demais ativos têm atualização manual. Cotações e indicadores serão integrados posteriormente.</p>`;
}
function editAsset(id) {
  let a = db.assets.find((x) => x.id === id) || {
    id: uid(),
    name: "",
    bank: "",
    capital: 0,
    balance: 0,
    date: now(),
    history: [],
  };
  modal(
    id ? "Atualizar investimento" : "Novo investimento",
    field("Ativo", "name", a.name, "text", "required") +
      field("Instituição", "bank", a.bank) +
      field("Capital líquido aportado (R$)", "capital", fmt(a.capital)) +
      field("Saldo atualizado (R$)", "balance", fmt(a.balance)) +
      field("Data da posição", "date", a.date, "date", "required"),
    (f) =>
      update(() => {
        let name = f.get("name").trim(),
          capital = cents(f.get("capital")),
          balance = cents(f.get("balance")),
          date = f.get("date");
        if (
          !name ||
          balance < 0 ||
          !date ||
          date > now() ||
          (id && date < a.date)
        )
          throw Error("Dados inválidos ou anteriores à última posição.");
        let next = {
          ...a,
          name,
          capital,
          balance,
          date,
          bank: f.get("bank"),
          history: [...(a.history || []), { date, capital, balance }],
        };
        if (id) db.assets = db.assets.map((x) => (x.id === id ? next : x));
        else db.assets.push(next);
      }),
  );
}
function assetHistory(id) {
  let a = db.assets.find((x) => x.id === id);
  modal(
    "Histórico · " + esc(a.name),
    `<div class="list"><table><tr><th>Data</th><th>Capital</th><th>Saldo</th></tr>${a.history.map((x) => `<tr><td>${esc(x.date)}</td><td>${money(x.capital)}</td><td>${money(x.balance)}</td></tr>`).join("")}</table></div>`,
    () => true,
  );
}
function analysisView() {
  let ms = range(year),
    vals = ms.map((m) => balances(m).a),
    max = Math.max(1, ...vals.map(Math.abs));
  return `<h1>Análises</h1>${yearBar()}<div class="panel"><h2>Saldo final efetivo por mês</h2>${ms.map((m, i) => `<div class="line"><span>${months[i]}</span><div style="flex:1;background:var(--line);border-radius:5px;overflow:hidden;height:12px"><div style="width:${(Math.abs(vals[i]) / max) * 100}%;height:100%;background:var(--${vals[i] < 0 ? "red" : "accent"})"></div></div><strong class="${style(vals[i])}">${money(vals[i])}</strong></div>`).join("")}</div><div class="panel"><h2>Totais do ano</h2>${Object.entries(
    groups,
  )
    .map(
      ([g, n]) =>
        `<div class="line">${n}<strong>${money(ms.reduce((s, m) => s + sumGroup(g, m), 0))}</strong></div>`,
    )
    .join(
      "",
    )}<div class="line">Cartões<strong>${money(ms.reduce((s, m) => s + db.cards.reduce((x, c) => x + cardTotal(c.id, m), 0), 0))}</strong></div></div>`;
}
function settings() {
  return `<h1>Configurações</h1><div class="panel"><h2>Início do controle</h2><p>${monthLabel(db.start)} · Saldo inicial ${money(db.initial)}</p><button data-act="initial">Configurar saldo inicial</button></div><div class="panel"><h2>Categorias</h2><button data-act="category">+ Categoria</button>${Object.entries(
    groups,
  )
    .map(
      ([g, n]) =>
        `<h3>${n}</h3>${db.cats
          .filter((c) => c.g === g)
          .map(
            (c) =>
              `<div class="line"><span>${esc(c.name)}</span><span><button data-act="moveCat" data-id="${c.id}" data-n="-1">↑</button> <button data-act="moveCat" data-id="${c.id}" data-n="1">↓</button> <button data-act="category" data-id="${c.id}">Editar</button> <button data-act="removeCat" data-id="${c.id}" class="danger">Excluir</button></span></div>`,
          )
          .join("")}`,
    )
    .join(
      "",
    )}</div><div class="panel"><h2>Cartões</h2><button data-act="card">+ Cartão</button>${db.cards.map((c) => `<div class="line">${esc(c.name)} <button data-act="card" data-id="${c.id}">Renomear</button></div>`).join("")}</div><div class="panel"><h2>Dados e exportação</h2><label>Importar Excel (.xlsx) com prévia<input type="file" id="excelFile"></label><p role="status" id="excelStatus">No iPhone, escolha o arquivo .xlsx em Arquivos. Se estiver no iCloud, baixe-o primeiro. Confira a prévia antes de confirmar.</p><button data-act="recover">Recuperar dados anteriores à importação</button><div class="actions"><button data-act="export">Exportar Excel · ${year}</button><button data-act="backup">Backup JSON</button><button data-act="restore">Restaurar backup</button></div><div style="margin-top:12px"><label for="restoreFile">Selecionar arquivo de dados (JSON ou TXT)</label><input id="restoreFile" type="file" style="display:block;width:100%;margin:8px 0"><small>Se o iPhone não abrir o seletor de arquivos, cole o conteúdo do backup abaixo.</small><textarea id="restoreText" rows="3" style="width:100%;margin:8px 0" placeholder="Cole aqui o conteúdo do arquivo JSON"></textarea><button data-act="restoreText">Carregar dados colados</button></div><p class="muted">Dados armazenados neste navegador. Sincronização online ainda não disponível. Faça backups periódicos. A versão 1 não é importada automaticamente.</p></div>`;
}
function editCategory(id) {
  let c = db.cats.find((c) => c.id === id);
  modal(
    c ? "Editar categoria" : "Nova categoria",
    field("Nome", "name", c?.name || "", "text", "required") +
      (c ? "" : sel("Grupo", "g", Object.entries(groups), "fixed")),
    (f) =>
      update(() => {
        let name = f.get("name").trim();
        if (!norm(name)) throw Error("Informe um nome.");
        if (db.cats.some((x) => x.id !== id && norm(x.name) === norm(name)))
          throw Error("Categoria já existente.");
        if (c && Object.values(db.links).includes(id))
          throw Error("Categoria integrada.");
        if (c) c.name = name;
        else db.cats.push({ id: uid(), name, g: f.get("g") });
      }),
  );
}
function editCard(id) {
  let c = db.cards.find((c) => c.id === id);
  modal(
    c ? "Renomear cartão" : "Novo cartão",
    field("Nome", "name", c?.name || "", "text", "required"),
    (f) =>
      update(() => {
        let name = f.get("name").trim();
        if (
          !name ||
          db.cards.some(
            (x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase(),
          )
        )
          throw Error("Nome inválido ou duplicado.");
        if (db.cats.some((x) => x.id !== id && norm(x.name) === norm(name)))
          throw Error("Categoria já existente.");
        if (c && Object.values(db.links).includes(id))
          throw Error("Categoria integrada.");
        if (c) c.name = name;
        else db.cards.push({ id: uid(), name });
      }),
  );
}
function editInitial() {
  modal(
    "Saldo inicial",
    field("Primeiro mês", "start", db.start, "month", "required") +
      field("Saldo disponível consolidado (R$)", "initial", fmt(db.initial)),
    (f) =>
      update(() => {
        guard(db.start);
        let start = f.get("start");
        if (!start) throw Error("Informe o mês.");
        if (
          start > db.start &&
          (firstData(db) < start ||
            [
              ...Object.values(db.cells),
              ...Object.values(db.payments),
              ...db.receipts,
              ...db.purchases.flatMap((p) => Object.values(p.over)),
            ].some((x) => x.date && x.date.slice(0, 7) < start))
        )
          throw Error("Já existem dados anteriores ao novo início.");
        db.start = start;
        db.initial = cents(f.get("initial"));
        month = start;
        year = Number(start.slice(0, 4));
      }),
  );
}
function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportX() {
  let ms = range(year),
    val = (fn) => ms.map((m) => fn(m) / 100),
    rows = [
      ["Descrição", ...ms.map(monthLabel)],
      ["Saldo inicial efetivo", ...val((m) => balances(m).ai)],
    ];
  for (let [g, n] of Object.entries(groups)) {
    rows.push([n, ...val((m) => sumGroup(g, m))]);
    for (let c of db.cats.filter((c) => c.g === g))
      rows.push([c.name, ...val((m) => cell(c.id, m).v)]);
  }
  rows.push([
    "Total cartões",
    ...val((m) => db.cards.reduce((s, c) => s + cardTotal(c.id, m), 0)),
  ]);
  for (let c of db.cards)
    rows.push([c.name, ...val((m) => cardTotal(c.id, m))]);
  rows.push(
    ["Resultado mensal", ...val(plan)],
    ["Saldo efetivo", ...val((m) => balances(m).a)],
  );
  let er = [
    [
      "Mês da fatura",
      "Cartão",
      "Descrição",
      "Parcela",
      "Valor",
      "Categoria",
      "Parte da esposa",
    ],
  ];
  for (let m of ms)
    for (let p of entries(m))
      er.push([
        m,
        source(p),
        p.desc,
        p.part,
        p.v / 100,
        db.cats.find((c) => c.id === p.cat)?.name,
        p.share ? wifeValue(p.share, p.v) / 100 : "",
      ]);
  let ir = [
      ["Ativo", "Instituição", "Capital", "Saldo", "Data"],
      ...db.assets.map((a) => [
        a.name,
        a.bank,
        a.capital / 100,
        a.balance / 100,
        a.date,
      ]),
    ],
    sr = [
      ["Mês", "Descrição", "Valor", "Realizado", "Data efetiva"],
      ...ms.flatMap((m) => [
        ...db.cats.map((c) => {
          let x = cell(c.id, m);
          return [m, c.name, x.v / 100, x.done ? "Sim" : "Não", x.date];
        }),
        ...db.cards.map((c) => {
          let x = pay(c.id, m);
          return [
            m,
            c.name,
            cardTotal(c.id, m) / 100,
            x.done ? "Sim" : "Não",
            x.date,
          ];
        }),
      ]),
    ];
  download(
    makeXlsx([
      ["Visão Geral", rows],
      ["Lançamentos", er],
      ["Investimentos", ir],
      ["Pagamentos", sr],
      ["Despesas Compartilhadas", sharedSheet(ms)],
    ]),
    `Minhas_Financas_${year}.xlsx`,
  );
}
function sharedView() {
  let t = sharedTotals(month);
  return (
    report(t) +
    `<h1>Despesas Compartilhadas</h1><div class="toolbar no-print"><button data-act="month" data-n="-1">‹</button><input id="pickMonth" type="month" value="${month}" style="width:auto"><button data-act="month" data-n="1">›</button></div><div class="panel shared-report"><h2>Demonstrativo · ${monthLabel(month)}</h2><div class="tiles">${tile("Total compartilhado", t.total)}${tile("Minha parte", t.mine)}${tile("Parte da esposa", t.wife)}${tile("Já recebido", t.received)}${tile(t.remaining < 0 ? "Saldo a devolver (excesso)" : "Falta receber", Math.abs(t.remaining))}</div><div class="list"><table><thead><tr><th>Despesa</th><th>Origem / parcela</th><th>Valor total</th><th>Rateio</th><th>Minha parte</th><th>Parte da esposa</th></tr></thead><tbody>${t.rows.map((r) => `<tr><td>${esc(r.desc)}${r.discount ? ` <button data-act="removeDiscount" data-id="${r.id}">Excluir</button>` : ""}</td><td>${esc(r.source)} ${esc(r.part)}</td><td>${money(r.v)}</td><td>${pct(r.share)}</td><td>${money(r.mine)}</td><td>${money(r.wife)}</td></tr>`).join("") || '<tr><td colspan="6">Nenhuma despesa compartilhada neste mês.</td></tr>'}</tbody><tfoot><tr><td colspan="2"><strong>Total</strong></td><td><strong>${money(t.total)}</strong></td><td></td><td><strong>${money(t.mine)}</strong></td><td><strong>${money(t.wife)}</strong></td></tr></tfoot></table></div></div><div class="actions no-print"><button data-act="discount">+ Abatimento</button><button data-act="sharedReceipt" ${month < db.start || db.closed[month] ? "disabled" : ""}>Registrar valor recebido</button><button data-act="sharedCopy">Copiar resumo</button><button data-act="sharedWhatsApp">WhatsApp</button><button data-act="sharedExcel">Exportar Excel</button><button data-act="sharedPrint">Imprimir / Salvar PDF</button></div><p class="muted no-print">Inclui somente despesas marcadas como compartilhadas, pela competência/fatura. Registre recebimentos uma única vez aqui ou em Linda ❤️.</p>`
  );
}
function sharedText(m) {
  let t = sharedTotals(m);
  return [
    `Despesas compartilhadas — ${monthLabel(m)}`,
    ...t.rows.map(
      (r) =>
        `${r.desc} (${r.source}${r.part ? " · " + r.part : ""}): ${money(r.v)} | sua parte (${pct(r.share)}): ${money(r.wife)}`,
    ),
    "",
    `Total: ${money(t.total)}`,
    `Minha parte: ${money(t.mine)}`,
    `Sua parte: ${money(t.wife)}`,
    `Já recebido: ${money(t.received)}`,
    `${t.remaining < 0 ? "Saldo a devolver" : "Falta receber"}: ${money(Math.abs(t.remaining))}`,
  ].join("\n");
}
function sharedSheet(ms) {
  let rows = [
    [
      "Mês",
      "Descrição",
      "Origem",
      "Parcela",
      "Valor total",
      "% esposa",
      "Minha parte",
      "Parte da esposa",
    ],
  ];
  for (let m of ms) {
    let t = sharedTotals(m);
    for (let r of t.rows)
      rows.push([
        m,
        r.desc,
        r.source,
        r.part,
        r.v / 100,
        r.share?.cash != null ? "" : (r.share?.bp ?? r.share) / 100,
        r.mine / 100,
        r.wife / 100,
      ]);
    rows.push(
      [m, "TOTAL", "", "", t.total / 100, "", t.mine / 100, t.wife / 100],
      [m, "Já recebido", "", "", "", "", "", t.received / 100],
      [
        m,
        "Saldo a receber (negativo = excesso)",
        "",
        "",
        "",
        "",
        "",
        t.remaining / 100,
      ],
    );
  }
  return rows;
}
async function copyShared() {
  let text = sharedText(month);
  try {
    if (!navigator.clipboard?.writeText) throw Error();
    await navigator.clipboard.writeText(text);
    $("notice").textContent = "Resumo copiado.";
  } catch {
    modal(
      "Copiar demonstrativo",
      `<textarea readonly rows="12" style="width:100%" onclick="this.select()">${esc(text)}</textarea><p>Selecione e copie o texto.</p>`,
      () => true,
    );
  }
}
function whatsappShared() {
  let text = sharedText(month);
  if (navigator.onLine === false) {
    copyShared();
    return;
  }
  window.open(
    "https://wa.me/?text=" + encodeURIComponent(text),
    "_blank",
    "noopener,noreferrer",
  );
}

function readBackupFile(file) {
  return new Promise((resolve, reject) => {
    let reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Falha na leitura"));
    reader.readAsText(file, "UTF-8");
  });
}
function action(a) {
  let { act, id, m, n } = a.dataset;
  switch (act) {
    case "recover":
      restoreBackup(localStorage.getItem(key + "-previous") || "");
      break;
    case "cash":
      $("modal").close();
      cashPayment(id, m);
      break;
    case "reserve":
      reserveForm();
      break;
    case "discount":
      discount();
      break;
    case "removeDiscount":
      update(() => {
        guard(month);
        db.discounts = db.discounts.filter((r) => r.id !== id);
      });
      break;
    case "undoReceipt":
      if (
        confirm("Estornar este recebimento?") &&
        update(() => {
          let r = db.receipts.find((x) => x.id === id);
          guard(r.m);
          guard(r.date.slice(0, 7));
          db.receipts = db.receipts.filter((x) => x.id !== id);
        })
      )
        $("modal").close();
      break;
    case "sharedReceipt":
      sharedReceipt();
      break;
    case "sharedCopy":
      copyShared();
      break;
    case "sharedWhatsApp":
      whatsappShared();
      break;
    case "sharedExcel":
      download(
        makeXlsx([["Despesas Compartilhadas", sharedSheet([month])]]),
        `Despesas_Compartilhadas_${month}.xlsx`,
      );
      break;
    case "sharedPrint":
      window.print();
      break;
    case "year":
      if (year + Number(n) < 1900 || year + Number(n) > 2199) return;
      year += Number(n);
      month = ym(year, Number(month.slice(5)) - 1);
      render();
      break;
    case "month":
      selectMonth(shift(month, Number(n)));
      break;
    case "mode":
      mode = a.dataset.mode;
      render();
      break;
    case "cell":
      editCell(id, m);
      break;
    case "pay":
      editPay(id, m);
      break;
    case "close":
      if (db.closed[month]) {
        if (confirm("Reabrir este mês?")) update(() => delete db.closed[month]);
      } else {
        if (
          confirm(
            `Fechar ${monthLabel(month)}? ${pending(month)} pendência(s). Confira os pagamentos e recebimentos antes de fechar.`,
          )
        )
          update(() => {
            db.closed[month] = true;
          });
      }
      break;
    case "newPurchase":
      newPurchase();
      break;
    case "editPurchase":
      editPurchase(id, m);
      break;
    case "deletePurchase":
      deletePurchase(id, m);
      break;
    case "openEntries":
      filterMonth = month;
      page = "entries";
      render();
      break;
    case "asset":
      editAsset(id);
      break;
    case "assetHistory":
      assetHistory(id);
      break;
    case "initial":
      editInitial();
      break;
    case "category":
      editCategory(id);
      break;
    case "card":
      editCard(id);
      break;
    case "moveCat":
      update(() => {
        let i = db.cats.findIndex((c) => c.id === id),
          c = db.cats[i],
          same = db.cats
            .map((x, j) => (x.g === c.g ? j : -1))
            .filter((j) => j >= 0),
          j = same[same.indexOf(i) + Number(n)];
        if (j !== undefined)
          [db.cats[i], db.cats[j]] = [db.cats[j], db.cats[i]];
      });
      break;
    case "removeCat":
      if (
        Object.values(db.links).includes(id) ||
        db.purchases.some((p) => p.cat === id) ||
        Object.keys(db.cells).some((k) => k.startsWith(id + "|"))
      )
        alert("Categoria com histórico não pode ser excluída.");
      else if (confirm("Excluir categoria?"))
        update(() => (db.cats = db.cats.filter((c) => c.id !== id)));
      break;
    case "export":
      exportX();
      break;
    case "backup":
      download(
        new Blob(
          [blocked ? localStorage.getItem(key) : JSON.stringify(db, null, 2)],
          { type: "application/json" },
        ),
        "Minhas_Financas_backup_v2.json",
      );
      break;
    case "restore":
      $("restoreFile").click();
      break;
    case "restoreText":
      restoreBackup($("restoreText").value);
      break;
    case "dismiss":
      $("modal").close();
      break;
  }
}
document.addEventListener("click", (e) => {
  let t = e.target.closest("[data-tab],[data-act]");
  if (!t || t.disabled) return;
  if (t.dataset.tab) {
    page = t.dataset.tab;
    filterMonth = "";
    render();
  } else action(t);
});
document.addEventListener("change", async (e) => {
  let t = e.target;
  if (t.id === "excelFile" && t.files[0]) {
    const status = $("excelStatus");
    status.textContent = "Lendo planilha neste dispositivo…";
    t.disabled = true;
    try {
      const file = t.files[0];
      if (!/\.xlsx$/i.test(file.name))
        throw Error(
          "Escolha a planilha no formato Excel (.xlsx). No Numbers, use Exportar → Excel.",
        );
      if (!file.size)
        throw Error(
          "Arquivo vazio ou indisponível. Baixe uma cópia em No Meu iPhone.",
        );
      const data = await parseBook(file);
      if (!t.isConnected) return;
      status.textContent =
        "Planilha lida. Se cancelou, selecione o arquivo novamente.";
      preview(data);
    } catch (e) {
      status.textContent =
        "Excel — " +
        (e.name === "NotReadableError" || e.name === "NotFoundError"
          ? "Não foi possível ler o arquivo. Salve uma cópia em No Meu iPhone e tente novamente."
          : e.message) +
        " Nenhum registro foi substituído.";
    } finally {
      t.disabled = false;
      t.value = "";
    }
  }
  if (t.id === "pickMonth" && t.value) selectMonth(t.value);
  if (t.id === "entryMonth" && t.value) {
    filterMonth = t.value;
    selectMonth(t.value);
  }
  if (t.id === "entryCard") {
    filterCard = t.value;
    render();
  }
  if (t.id === "restoreFile" && t.files && t.files[0]) {
    try {
      let file = t.files[0];
      let raw = await readBackupFile(file);
      restoreBackup(raw);
    } catch (e) {
      alert(
        "Não foi possível ler o arquivo: " +
          e.message +
          ". Tente colar o conteúdo do backup.",
      );
    } finally {
      t.value = "";
    }
  }
});
try {
  document.body.classList.toggle(
    "dark",
    localStorage.getItem("financas-theme") === "dark",
  );
} catch {}
$("theme").onclick = () => {
  document.body.classList.toggle("dark");
  try {
    localStorage.setItem(
      "financas-theme",
      document.body.classList.contains("dark") ? "dark" : "light",
    );
  } catch {}
};
const openImport = new URLSearchParams(location.search).has("importar");
if (openImport) page = "settings";
render();
if (openImport) $("excelFile").scrollIntoView({ block: "center" });
if (location.protocol === "https:" || location.hostname === "localhost") {
  let controlled = !!navigator.serviceWorker?.controller;
  navigator.serviceWorker?.addEventListener("controllerchange", () => {
    if (controlled)
      $("notice").textContent =
        "Atualização disponível. Salve as alterações e reabra o aplicativo.";
  });
  navigator.serviceWorker
    ?.register("./sw.js", { updateViaCache: "none" })
    .catch(() => {
      $("notice").textContent =
        "Cache offline indisponível. Tente novamente com internet.";
    });
}
