/* =====================================================================
   MoneyModel — the month-by-month plan engine behind "What if".

   This file holds NO household numbers. Every amount, name and date
   comes from the `model` record in the encrypted setup file (or from
   live sync). The engine only knows the rules:
     • every month: income − fixed lines − regular debt payments
     • extra money goes to debt only when cash is above a safety floor
       and isn't needed in the next 12 months, highest priority first
     • once the priority debts are gone, everything left is saved
   ===================================================================== */
(function (root) {
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function ymAdd(ym, n) { const p = ym.split("-").map(Number); const t = p[0] * 12 + (p[1] - 1) + n; return Math.floor(t / 12) + "-" + String((t % 12) + 1).padStart(2, "0"); }
  function ymDiff(a, b) { const x = a.split("-").map(Number), y = b.split("-").map(Number); return (y[0] - x[0]) * 12 + (y[1] - x[1]); }
  function label(ym) { const p = ym.split("-").map(Number); return MON[p[1] - 1] + " " + p[0]; }
  // biweekly paydays that land in a month, counted from the anchor payday
  function paydays(ym, anchorISO) {
    const a = anchorISO.split("-").map(Number), p = ym.split("-").map(Number), day = 864e5;
    let d = Date.UTC(a[0], a[1] - 1, a[2]), n = 0;
    const lo = Date.UTC(p[0], p[1] - 1, 1), hi = Date.UTC(p[0], p[1], 1);
    while (d > lo) d -= 14 * day;
    while (d < lo) d += 14 * day;
    while (d < hi) { n++; d += 14 * day; }
    return n;
  }

  // is a fixed line charged this month?
  function lineOn(l, ym, ov) {
    if (l.g && ov.groupsOff && ov.groupsOff[l.g]) return false;
    if (l.only) {
      if (ov.yearly && ov.yearly[l.k]) return ym >= l.only && ym.slice(5) === l.only.slice(5);
      return ym === l.only;
    }
    if (l.from && ym < l.from) return false;
    if (l.to && ym > l.to) return false;
    if (l.every && l.from && ymDiff(l.from, ym) % l.every !== 0) return false;
    return true;
  }
  function lineAmt(l, ov) { return ov.lines && ov.lines[l.k] != null ? +ov.lines[l.k] : +l.amt; }

  function run(cfg, ov) {
    ov = ov || {};
    const N = cfg.months || 85;
    const D = cfg.debts.map((d) => ({ id: d.id, name: d.name, bal: +d.bal, apr: (+d.apr || 0) / 100, pmt: +d.pmt, promo: d.promo || null }));
    const byId = {}; D.forEach((d) => (byId[d.id] = d));
    const O1 = cfg.order1 || [], O2 = cfg.order2 || [];
    const ymOf = (i) => ymAdd(cfg.start, i);
    const aprOf = (d, ym) => (d.promo && ym >= d.promo.from ? d.promo.apr / 100 : d.apr);
    const fixedOut = (ym) => cfg.lines.reduce((s, l) => s + (lineOn(l, ym, ov) ? lineAmt(l, ov) : 0), 0);
    const income = (ym) => paydays(ym, cfg.payAnchor) * cfg.payday + (cfg.side || 0) + (ov.extra && ym >= ov.extra.from ? +ov.extra.amt : 0);
    // the most cash the next 12 months would need if only regular payments are made
    function need(i) {
      const b = {}; D.forEach((d) => (b[d.id] = d.bal));
      let cum = 0, worst = 0;
      for (let j = i + 1; j <= Math.min(N - 1, i + 12); j++) {
        const ym = ymOf(j); let out = fixedOut(ym);
        D.forEach((d) => { if (b[d.id] <= 0.005) return; b[d.id] += b[d.id] * aprOf(d, ym) / 12; const p = Math.min(b[d.id], d.pmt); b[d.id] -= p; out += p; });
        cum += income(ym) - out; if (cum < worst) worst = cum;
      }
      return -worst;
    }
    let cash = +cfg.cash0, interest = 0, minCash = 1e12, minAt = "";
    const rows = [], ev = {};
    const done = (ids) => ids.every((k) => byId[k].bal < 1);
    for (let i = 0; i < N; i++) {
      const ym = ymOf(i), notes = [];
      const inc = income(ym); let out = fixedOut(ym); const paid = {};
      D.forEach((d) => {
        paid[d.id] = 0; if (d.bal <= 0.005) return;
        const it = d.bal * aprOf(d, ym) / 12; interest += it; d.bal += it;
        const p = Math.min(d.bal, d.pmt); d.bal -= p; out += p; paid[d.id] += p;
      });
      cash += inc - out;
      const net = inc - out;
      cfg.lines.forEach((l) => { if (l.mark && lineOn(l, ym, ov) && lineAmt(l, ov) > 0 && (ym === l.only || ym === l.from || (l.only && ov.yearly && ov.yearly[l.k]))) notes.push(l.mark); if (l.endMark && ym === l.to) notes.push(l.endMark); });
      let extra = 0;
      if (ym >= (cfg.holdUntil || "") && cash > 0) {
        const cardsDone = done(O1), hiDone = cardsDone && done(O2);
        if (!hiDone) {
          let avail = cash - (cardsDone ? cfg.floor2 : cfg.floor1) - need(i);
          (cardsDone ? O2 : O1).forEach((k) => {
            if (avail <= 1) return; const d = byId[k], t = Math.min(avail, d.bal); if (t <= 0) return;
            d.bal -= t; paid[k] += t; cash -= t; avail -= t; extra += t;
          });
        }
      }
      if (cash < minCash) { minCash = cash; minAt = ym; }
      if (cash < -0.5 && ev.broke === undefined) { ev.broke = ym; notes.push("Savings runs out"); }
      D.forEach((d) => { if (d.bal < 1 && ev["off_" + d.id] === undefined && paid[d.id] > 0) { ev["off_" + d.id] = ym; d.bal = 0; notes.push(d.name + " paid off"); } });
      if (done(O1) && ev.cards === undefined) { ev.cards = ym; notes.push("Every card is at $0"); }
      if (done(O1.concat(O2)) && ev.hiDone === undefined) { ev.hiDone = ym; notes.push("All high-rate debt gone. Now save"); }
      const e3 = +cfg.ef3 || 0, hs = +cfg.house || 0;
      [["ef3", e3, "3-month emergency fund"], ["house", e3 + hs, "House fund reached"], ["ef6", e3 * 2 + hs, "6-month emergency fund"]].forEach((x) => {
        if (ev.hiDone !== undefined && ev[x[0]] === undefined && cash >= x[1]) { ev[x[0]] = ym; notes.push(x[2]); }
      });
      const bal = {}; let owe = 0; D.forEach((d) => { bal[d.id] = Math.max(0, Math.round(d.bal)); owe += Math.max(0, d.bal); });
      rows.push({ i: i, ym: ym, lab: label(ym), p: paydays(ym, cfg.payAnchor), inc: inc, out: out, net: net, extra: extra, cash: cash, paid: paid, owe: owe, bal: bal, notes: notes });
    }
    return { rows: rows, ev: ev, interest: interest, minCash: minCash, minAt: minAt };
  }

  const api = { run: run, label: label, ymAdd: ymAdd, ymDiff: ymDiff, paydays: paydays, lineOn: lineOn };
  root.MoneyModel = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
