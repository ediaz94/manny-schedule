/* =====================================================================
   Money — shared household budget for Manny & Nicole.

   Nothing about the household's finances is written into this public
   repo. The real numbers arrive one of two ways:
     • the encrypted setup file (money-seed.enc.json), unlocked once with
       a setup code, or
     • live sync from the partner's phone (rooms/{room}/money in Firebase).

   Storage model: every piece of money data is a small record in a
   collection, stamped with `at` (ms). Merging is last-write-wins per
   record, so two phones can edit different things at the same time.
     income/{id}  bills/{id}  debts/{id}  flex/{id}   — the budget
     bal/{debt_ym}   actual balance typed in from a statement
     cash/{ym}       actual savings total typed in
     logs/{id}       a purchase someone logged
     paid/{id_ym}    a bill marked paid for a month
     steps/{n}       a plan step checked off
     todos/{id}      a to-do on the couple's shared list (the Us tab)
     meta/{key}      the plan's projection, step list, pay anchor, what-if model
   ===================================================================== */
window.Money = (function () {
  const KEY = "manny.money.v1";
  const COLS = ["income", "bills", "debts", "flex", "bal", "cash", "logs", "paid", "steps", "todos", "meta"];
  let st = null;

  function blank() { const c = {}; COLS.forEach((k) => (c[k] = {})); return { col: c, prefs: {} }; }
  function load() {
    try { st = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { st = null; }
    if (!st || !st.col) st = blank();
    COLS.forEach((k) => { if (!st.col[k]) st.col[k] = {}; });
    if (!st.prefs) st.prefs = {};
    return st;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function S() { return st || load(); }
  function live(col) { const o = S().col[col] || {}; return Object.keys(o).filter((id) => o[id] && !o[id].del).map((id) => Object.assign({ id: id }, o[id])); }
  function rec(col, id) { const r = (S().col[col] || {})[id]; return r && !r.del ? r : null; }
  function meta(k) { const r = rec("meta", k); return r ? r.v : null; }
  function seeded() { return !!meta("proj"); }

  // write one record locally, then hand it to live sync
  function put(col, id, fields) {
    const r = JSON.parse(JSON.stringify(Object.assign({}, fields, { at: Date.now() })));
    S().col[col][id] = r; save();
    if (window.Sync && Sync.pushMoney) Sync.pushMoney(col, id, r);
    return r;
  }
  function del(col, id) { put(col, id, { del: true }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---- sync helpers (called by js/sync.js) ---------------------------- */
  // merge a remote snapshot in; returns true when something changed here
  function merge(remote) {
    if (!remote) return false;
    let changed = false;
    COLS.forEach((c) => {
      const rc = remote[c]; if (!rc) return;
      Object.keys(rc).forEach((id) => {
        const r = rc[id], l = S().col[c][id];
        if (r && typeof r.at === "number" && (!l || r.at > (l.at || 0))) { S().col[c][id] = r; changed = true; }
      });
    });
    if (changed) save();
    return changed;
  }
  // records we hold that the room doesn't (or holds an older copy of)
  function outbound(remote) {
    const up = {};
    COLS.forEach((c) => {
      const lc = S().col[c], rc = (remote && remote[c]) || {};
      Object.keys(lc).forEach((id) => {
        const l = lc[id], r = rc[id];
        if (l && (!r || (l.at || 0) > (r.at || 0))) up[c + "/" + id] = l;
      });
    });
    return up;
  }

  /* ---- setup: unlock the encrypted seed ------------------------------ */
  function b64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function normCode(code) { return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  async function unlock(code) {
    const res = await fetch("money-seed.enc.json", { cache: "no-store" });
    if (!res.ok) throw new Error("fetch");
    const box = await res.json();
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey("raw", enc.encode(normCode(code)), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(box.salt), iterations: box.iter, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    let plain;
    try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(box.iv) }, key, b64(box.data)); }
    catch (e) { throw new Error("code"); }
    applySeed(JSON.parse(new TextDecoder().decode(plain)), seeded());
  }
  // Is there a newer plan in the setup file than the one on this phone? (the file's `rev` is not secret)
  let fileRev = 0;
  async function checkSeed() {
    try { const res = await fetch("money-seed.enc.json", { cache: "no-store" }); if (res.ok) fileRev = (await res.json()).rev || 1; } catch (e) {}
    return updateReady();
  }
  function updateReady() { return seeded() && fileRev > (meta("seedRev") || 1); }
  // First unlock: seed records carry at:1 so any edit made on either phone wins over them.
  // Plan update (`force`): the new plan replaces the budget and the projection on both phones,
  // so its records are stamped now and travel through live sync like any other edit.
  function applySeed(seed, force) {
    const c = S().col, now = Date.now();
    const add = (col, id, r) => { if (force || !c[col][id]) c[col][id] = JSON.parse(JSON.stringify(Object.assign({}, r, { at: force ? now : 1 }))); };
    const ids = (list) => { const o = {}; list.forEach((r) => (o[r.id] = 1)); return o; };
    if (force) { // budget lines from the old plan that the new plan no longer has
      [["income", seed.income], ["bills", seed.bills], ["debts", seed.debts], ["flex", seed.flex]].forEach((x) => {
        const keep = ids(x[1]);
        Object.keys(c[x[0]]).forEach((id) => { const r = c[x[0]][id]; if (r && !r.del && r.seed && !keep[id]) c[x[0]][id] = { del: true, at: now }; });
      });
      Object.keys(c.steps).forEach((id) => { c.steps[id] = { done: false, at: now }; }); // the step list changed, so start its check-offs over
    }
    seed.income.forEach((r) => add("income", r.id, Object.assign({ seed: 1 }, r)));
    seed.bills.forEach((r) => add("bills", r.id, Object.assign({ seed: 1 }, r)));
    seed.debts.forEach((r, i) => add("debts", r.id, Object.assign({ order: i, seed: 1 }, r)));
    seed.flex.forEach((r) => add("flex", r.id, Object.assign({ seed: 1 }, r)));
    (seed.todos || []).forEach((r) => { if (!c.todos[r.id]) c.todos[r.id] = { t: r.t, who: r.who || "both", due: r.due || null, done: false, at: 1 }; });
    add("meta", "proj", { v: seed.proj });
    add("meta", "steps", { v: seed.steps });
    add("meta", "payAnchor", { v: seed.payAnchor });
    add("meta", "people", { v: seed.people });
    if (seed.model) add("meta", "model", { v: seed.model });
    if (seed.text) add("meta", "text", { v: seed.text });
    if (seed.cal) add("meta", "cal", { v: seed.cal });
    add("meta", "seedRev", { v: seed.rev || 1 });
    save();
    if (window.Sync && Sync.pushMoneyAll) Sync.pushMoneyAll();
  }

  /* ---- dates --------------------------------------------------------- */
  function ymOf(iso) { return iso.slice(0, 7); }
  function thisYM() { return ymOf(DateU.today()); }
  function addYM(ym, n) { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
  function ymLabel(ym, short) {
    const [y, m] = ym.split("-").map(Number);
    const M = short ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return M[m - 1] + " " + y;
  }
  function ymDiff(a, b) { const x = a.split("-").map(Number), y = b.split("-").map(Number); return (y[0] - x[0]) * 12 + (y[1] - x[1]); }
  function daysInMonth(ym) { const [y, m] = ym.split("-").map(Number); return new Date(y, m, 0).getDate(); }
  // biweekly paydays that land in a month, counted from the anchor payday
  function paydays(ym) {
    const anchor = DateU.parse(meta("payAnchor") || "2026-12-11");
    const [y, m] = ym.split("-").map(Number);
    const lo = new Date(y, m - 1, 1), hi = new Date(y, m, 1);
    const step = 14 * 86400000;
    let t = anchor.getTime() + Math.floor((lo - anchor) / step) * step;
    let n = 0, dates = [];
    while (t < hi.getTime()) { if (t >= lo.getTime()) { n++; dates.push(new Date(t)); } t += step; }
    return { n: n, dates: dates };
  }

  /* ---- people / accounts --------------------------------------------- */
  function people() { return meta("people") || { manny: "Manny", nicole: "Nicole" }; }
  function name(acct) { const p = people(); return acct === "both" ? "Both" : (p[acct] || acct); }
  function me() {
    if (S().prefs.me) return S().prefs.me;
    const n = ((Store.get().profile || {}).name || "").toLowerCase();
    return n.indexOf("nicole") >= 0 ? "nicole" : "manny";
  }
  function setMe(a) { S().prefs.me = a; save(); }

  /* ---- debts --------------------------------------------------------- */
  function debts() { return live("debts").sort((a, b) => (a.order || 0) - (b.order || 0)); }
  // latest statement balance typed in, else the starting balance
  function actualBal(id) {
    const rs = live("bal").filter((r) => r.debt === id).sort((a, b) => a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : a.at - b.at);
    if (rs.length) { const r = rs[rs.length - 1]; return { bal: r.bal, ym: r.ym, entered: true }; }
    const d = rec("debts", id);
    return { bal: d ? d.bal : 0, ym: "2026-11", entered: false };
  }
  function projFor(ym) { const p = meta("proj") || {}; return p[ym] || null; }
  function projBal(id, ym) { const p = projFor(ym); return p && p.bal && p.bal[id] != null ? p.bal[id] : null; }
  function planPay(id, ym) { const p = projFor(ym); return p ? ((p.pay || {})[id] || 0) : null; }

  /* ---- a month's money, per account ---------------------------------- */
  // every line that leaves an account in a month: bills, debt payments, everyday budgets
  function lines(ym) {
    const out = [];
    live("bills").forEach((b) => {
      if (b.ends && ym > b.ends) return;
      if (b.starts && ym < b.starts) return;
      if (b.only && ym !== b.only) return;                     // a one-time cost
      if (b.every > 1 && b.starts && ymDiff(b.starts, ym) % b.every !== 0) return; // billed every N months
      out.push({ kind: "bill", id: b.id, name: b.name, acct: b.acct, amt: +b.amt || 0, due: b.due, cat: b.cat, note: b.note, once: !!b.only });
    });
    debts().forEach((d) => {
      const pp = planPay(d.id, ym);
      let amt;
      if (pp != null) amt = pp;
      else amt = actualBal(d.id).bal > 0.5 ? (+d.pmt || 0) : 0;
      if (amt <= 0) return;
      // `amt` is the regular payment; anything the plan adds on top is `extra`
      const reg = Math.min(amt, +d.pmt || 0);
      out.push({ kind: "debt", id: d.id, name: d.name, acct: d.acct, amt: reg, extra: amt - reg, total: amt, due: d.due, cat: "debt", apr: d.apr });
    });
    return out;
  }
  function flexFor(acct) {
    return live("flex").reduce((a, f) => a + (f.acct === acct ? +f.amt : f.acct === "both" ? f.amt / 2 : 0), 0);
  }
  function incomeFor(ym, acct) {
    const pd = paydays(ym).n;
    return live("income").filter((i) => i.acct === acct).reduce((a, i) => a + (i.freq === "biweekly" ? i.amt * pd : +i.amt), 0);
  }
  function account(ym, acct) {
    const ls = lines(ym).filter((l) => l.acct === acct);
    const once = ls.reduce((a, l) => a + (l.once ? l.amt : 0), 0);  // one-time costs are paid from savings
    const fixed = ls.reduce((a, l) => a + (l.once ? 0 : l.amt), 0);
    const extra = ls.reduce((a, l) => a + (l.extra || 0), 0);
    const flex = flexFor(acct);
    const inc = incomeFor(ym, acct);
    // free = after regular bills and everyday budgets; left = after the plan's extra debt payments too
    return { acct: acct, inc: inc, fixed: fixed, once: once, extra: extra, flex: flex, free: inc - fixed - flex, left: inc - fixed - extra - flex, lines: ls };
  }
  function month(ym) {
    const m = account(ym, "manny"), n = account(ym, "nicole");
    const total = m.left + n.left;
    const free = m.free + n.free, extra = m.extra + n.extra;
    const extraOn = m.lines.concat(n.lines).filter((l) => l.extra > 0.5).map((l) => l.name);
    // move just enough to keep the short account at $0, if the other one can cover it
    let transfer = null;
    if (n.left < 0 && m.left > 0) transfer = { from: "manny", to: "nicole", amt: Math.min(-n.left, m.left) };
    else if (m.left < 0 && n.left > 0) transfer = { from: "nicole", to: "manny", amt: Math.min(-m.left, n.left) };
    const p = projFor(ym), prev = projFor(addYM(ym, -1));
    const planSave = p && prev ? p.cash - prev.cash : null;
    const onceList = m.lines.concat(n.lines).filter((l) => l.once);
    return { ym: ym, manny: m, nicole: n, total: total, free: free, extra: extra, extraOn: extraOn, transfer: transfer, paychecks: paydays(ym).n, planSave: planSave, proj: p, once: m.once + n.once, onceList: onceList };
  }

  /* ---- spending logs vs everyday budgets ----------------------------- */
  function logs(ym) { return live("logs").filter((l) => !ym || ymOf(l.date) === ym).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.at - a.at); }
  function addLog(l) { const id = uid(); put("logs", id, Object.assign({ by: me() }, l)); return id; }
  function categories() { return live("flex").map((f) => ({ id: f.id, name: f.name, amt: +f.amt, acct: f.acct })).concat([{ id: "other", name: "Other / not in the plan", amt: 0, acct: "both" }]); }
  function spending(ym) {
    const ls = logs(ym);
    return categories().map((c) => {
      const spent = ls.filter((l) => l.cat === c.id).reduce((a, l) => a + (+l.amt || 0), 0);
      return Object.assign({}, c, { spent: spent, over: c.amt ? spent > c.amt : spent > 0 });
    });
  }

  /* ---- paid check-offs ------------------------------------------------ */
  function isPaid(id, ym) { const r = rec("paid", id + "_" + ym); return !!(r && r.on); }
  function togglePaid(id, ym) { put("paid", id + "_" + ym, { on: !isPaid(id, ym) }); }

  /* ---- plan steps ----------------------------------------------------- */
  function steps() { return (meta("steps") || []).map((s) => Object.assign({}, s, { done: !!(rec("steps", "s" + s.n) || {}).done })); }
  function toggleStep(n) { const r = rec("steps", "s" + n); put("steps", "s" + n, { done: !(r && r.done) }); }
  function nextStep() { return steps().find((s) => !s.done) || null; }

  /* ---- savings -------------------------------------------------------- */
  function actualCash() {
    const rs = live("cash").sort((a, b) => a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : a.at - b.at);
    return rs.length ? rs[rs.length - 1] : null;
  }
  function setCash(ym, amt) { put("cash", ym, { ym: ym, amt: amt }); }
  function setBal(id, ym, bal) { put("bal", id + "_" + ym, { debt: id, ym: ym, bal: bal }); }

  /* ---- "where should we be" ------------------------------------------ */
  // compare what you typed in from statements with where the plan says you'd be that month
  function checkup() {
    const rows = debts().map((d) => {
      const a = actualBal(d.id);
      const pb = a.entered ? projBal(d.id, a.ym) : null;
      return { id: d.id, name: d.name, apr: d.apr, bal: a.bal, ym: a.ym, entered: a.entered, plan: pb, diff: pb == null ? null : a.bal - pb };
    });
    const known = rows.filter((r) => r.diff != null);
    const behind = known.filter((r) => r.diff > 50).reduce((a, r) => a + r.diff, 0);
    const ahead = known.filter((r) => r.diff < -50).reduce((a, r) => a - r.diff, 0);
    const c = actualCash();
    const cashPlan = c ? (projFor(c.ym) || {}).cash : null;
    return { rows: rows, entered: known.length, behind: behind, ahead: ahead, cash: c, cashPlan: cashPlan };
  }

  /* ---- the couple's shared to-do list (shown on the Us tab) ----------- */
  function todos() { return live("todos").sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || ((a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : 0) || (b.at || 0) - (a.at || 0)); }
  function addTodo(t) { const id = uid(); put("todos", id, Object.assign({ done: false, by: me() }, t)); return id; }
  function setTodo(id, fields) { const cur = rec("todos", id); if (cur) put("todos", id, Object.assign({}, cur, fields)); }
  function toggleTodo(id) { const cur = rec("todos", id); if (cur) put("todos", id, Object.assign({}, cur, { done: !cur.done, doneOn: !cur.done ? DateU.today() : null })); }

  /* ---- a month, day by day ------------------------------------------- */
  // everything that moves on each day of a month: paychecks, bills, debt payments, everyday budgets
  function calendar(ym) {
    const dim = daysInMonth(ym), days = [];
    for (let d = 1; d <= dim; d++) days.push({ d: d, iso: ym + "-" + String(d).padStart(2, "0"), items: [] });
    const at = (d) => days[Math.max(1, Math.min(dim, d || 1)) - 1];
    const pd = paydays(ym).dates.map((x) => x.getDate());
    live("income").forEach((i) => {
      if (i.freq === "biweekly") pd.forEach((d) => at(d).items.push({ kind: "in", name: i.name, acct: i.acct, amt: +i.amt }));
      else at(i.day || 15).items.push({ kind: "in", name: i.name, acct: i.acct, amt: +i.amt });
    });
    lines(ym).forEach((l) => {
      at(l.due).items.push({ kind: l.once ? "once" : l.kind, id: l.id, name: l.name, acct: l.acct, amt: -l.amt, noDue: !l.due });
      if (l.extra > 0.5) at(pd[pd.length - 1] || dim).items.push({ kind: "plan", name: "Extra on " + l.name + " (plan)", acct: l.acct, amt: -l.extra });
    });
    const sd = (meta("cal") || {}).spendDays || {};
    ["manny", "nicole"].forEach((a) => {
      const tot = flexFor(a); if (tot <= 0) return;
      const ds = sd[a] && sd[a].length ? sd[a] : [1, 8, 15, 22];
      ds.forEach((d) => at(d).items.push({ kind: "flex", name: "Everyday spending", acct: a, amt: -tot / ds.length }));
    });
    days.forEach((x) => x.items.sort((p, q) => (q.amt > 0) - (p.amt > 0)));
    return { ym: ym, days: days, paydays: pd };
  }

  function saveItem(col, id, fields) { const cur = rec(col, id) || {}; put(col, id || uid(), Object.assign({}, cur, fields)); }

  return {
    load, seeded, unlock, checkSeed, updateReady, merge, outbound, raw: () => S().col, meta,
    model: () => meta("model"), text: () => meta("text") || {}, ymDiff, calendar,
    todos, addTodo, setTodo, toggleTodo, delTodo: (id) => del("todos", id),
    thisYM, addYM, ymLabel, ymOf, daysInMonth, paydays,
    people, name, me, setMe,
    debts, actualBal, projFor, projBal, planPay, rec, live,
    lines, account, month, flexFor,
    logs, addLog, delLog: (id) => del("logs", id), categories, spending,
    isPaid, togglePaid, steps, toggleStep, nextStep,
    actualCash, setCash, setBal, checkup, saveItem, delItem: del
  };
})();
