/* =====================================================================
   SCREENS (money) — the shared household budget.
   Overview · Bills · Spending log · Debts · Plan · Budget
   ===================================================================== */
window.Screens = window.Screens || {};
(function (S) {
  const esc = UI.esc;
  const M = window.Money;

  function $$(v, cents) {
    const n = Math.abs(+v || 0);
    const s = n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    return (v < -0.004 ? "−$" : "$") + s;
  }
  function ord(d) { const s = ["th", "st", "nd", "rd"], v = d % 100; return d + (s[(v - 20) % 10] || s[v] || s[0]); }
  function curYM() { if (!App.ui.mYM) App.ui.mYM = M.thisYM(); return App.ui.mYM; }
  function subbar(title, back) {
    return '<div class="topbar sub"><a class="back" href="' + (back || "#/money") + '">‹</a><h1>' + esc(title) + '</h1><span style="width:30px"></span></div>';
  }
  function monthNav(ym) {
    return '<div class="dnav"><button class="dnav-b" data-act="mMonth" data-d="-1" aria-label="Previous month">‹</button>' +
      '<span class="datepill">' + esc(M.ymLabel(ym, true)) + '</span>' +
      '<button class="dnav-b" data-act="mMonth" data-d="1" aria-label="Next month">›</button></div>';
  }
  function bar(spent, budget) {
    const pct = budget > 0 ? Math.min(100, spent / budget * 100) : (spent > 0 ? 100 : 0);
    const cls = budget > 0 && spent > budget ? "over" : budget > 0 && spent > budget * 0.85 ? "near" : "";
    return '<div class="m-bar ' + cls + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
  }

  /* ===================== SETUP (first open) ===================== */
  function setup() {
    const syncing = window.Sync && Sync.enabled();
    return '<div class="screen">' + '<div class="topbar"><h1>Money</h1></div>' + '<div class="wrap">' +
      '<div class="m-hero"><div class="m-eyebrow">Our money plan</div>' +
        '<div class="m-hero-h">Where our money goes, and where we should be</div>' +
        '<p>Both paychecks, every bill, the debt plan and what we actually spend, in one place we both see.</p></div>' +
      '<div class="card2"><div class="card2-h">Unlock the plan</div>' +
        '<p class="muted">Type the setup code Manny got with the plan. You only do this once. ' +
        (syncing ? 'If your partner already unlocked it, it shows up here on its own within a few seconds.' : 'Turn on live sync in Settings and it shows up on your partner\'s phone too.') + '</p>' +
        '<input id="m_code" class="sel big-in tabnum" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX">' +
        '<button class="btn btn-primary big" data-act="mUnlock">Unlock</button>' +
        '<div id="m_err" class="pinerr"></div>' +
      '</div>' +
      '<p class="muted m-fine">Your numbers never go into the app\'s public code. They\'re stored on your phone and in your private sync room.</p>' +
      '</div></div>';
  }

  /* ===================== OVERVIEW ===================== */
  S.money = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), m = M.month(ym), nm = M.name;
    const isNow = ym === M.thisYM();

    // hero: what's free after regular bills and everyday budgets, then what the plan does with it
    const free = m.free;
    const list = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
    const subs = [];
    if (m.extra > 0.5) subs.push("The plan puts " + $$(m.extra) + " extra on " + list(m.extraOn) + ".");
    if (m.planSave != null && m.planSave > 0.5) subs.push((subs.length ? "It puts " : "The plan puts ") + $$(m.planSave) + " into savings.");
    if (free < 0) subs.push("Cover the shortfall from savings, never a card.");
    else if (!subs.length) subs.push("Anything left goes to the current step of the plan.");
    const hero = '<div class="m-hero">' +
      '<div class="m-eyebrow">' + esc(M.ymLabel(ym)) + ' · ' + m.paychecks + ' paychecks each</div>' +
      '<div class="m-big tabnum ' + (free < 0 ? "neg" : "") + '">' + (free < 0 ? "Short " + $$(-free) : $$(free) + " free") + '</div>' +
      '<p class="m-hero-k">after every regular bill and everyday budget</p>' +
      '<p>' + esc(subs.join(" ")) + '</p></div>';

    const acct = (a) => {
      const x = m[a];
      return '<a class="m-acct" href="#/money/bills" data-act="mBillsFor" data-who="' + a + '">' +
        '<div class="m-acct-h">' + esc(nm(a)) + '’s account</div>' +
        '<div class="kv"><span>Comes in</span><b class="tabnum">' + $$(x.inc) + '</b></div>' +
        '<div class="kv"><span>Bills &amp; debts</span><b class="tabnum">−' + $$(x.fixed) + '</b></div>' +
        '<div class="kv"><span>Everyday budget</span><b class="tabnum">−' + $$(x.flex) + '</b></div>' +
        (x.extra > 0.5 ? '<div class="kv"><span>Plan’s extra on debt</span><b class="tabnum">−' + $$(x.extra) + '</b></div>' : "") +
        '<div class="kv m-left"><span>Left</span><b class="tabnum ' + (x.left < 0 ? "neg" : "pos") + '">' + $$(x.left) + '</b></div>' +
        '</a>';
    };
    let move = "";
    if (m.transfer) {
      const per = Math.ceil(m.transfer.amt / Math.max(1, m.paychecks));
      move = '<div class="m-move"><b>Move ' + $$(m.transfer.amt) + ' from ' + esc(nm(m.transfer.from)) + '’s account to ' + esc(nm(m.transfer.to)) + '’s</b>' +
        '<span>About ' + $$(per) + ' each payday, so every bill in ' + esc(nm(m.transfer.to)) + '’s account clears.</span></div>';
    } else if (m.manny.left < 0 && m.nicole.left < 0) {
      move = '<div class="m-move warn"><b>Both accounts need ' + $$(-m.total) + ' from savings this month</b><span>That covers every bill' + (m.extra > 0.5 ? " and the plan’s extra payments" : "") + '. Never put the gap on a card.</span></div>';
    }

    // where you should be
    const ns = M.nextStep();
    const ck = M.checkup();
    let stepHtml = "";
    if (ns) {
      const late = ns.ym < M.thisYM();
      stepHtml = '<a class="m-step" href="#/money/plan"><span class="m-stepn">' + ns.n + '</span><span class="m-step-b"><b>' + esc(ns.t) + '</b>' +
        '<small>Target ' + esc(M.ymLabel(ns.ym, true)) + '</small></span>' +
        '<span class="pill ' + (late ? "od" : "ok") + '">' + (late ? "behind" : "next") + '</span></a>';
    }
    let ckHtml;
    if (!ck.entered) {
      ckHtml = '<p class="muted m-tight">Type in your balances from your statements once a month and this shows whether you\'re ahead of the plan or behind it.</p>' +
        '<button class="btn btn-ghost" data-act="mBalances">Update balances</button>';
    } else {
      const status = ck.behind > ck.ahead + 50 ? '<span class="pill od">Behind by ' + $$(ck.behind - ck.ahead) + '</span>'
        : ck.ahead > ck.behind + 50 ? '<span class="pill ok">Ahead by ' + $$(ck.ahead - ck.behind) + '</span>'
        : '<span class="pill ok">On track</span>';
      const worst = ck.rows.filter((r) => r.diff != null && r.diff > 50).sort((a, b) => b.diff - a.diff).slice(0, 2)
        .map((r) => '<div class="kv"><span>' + esc(r.name) + '</span><b class="tabnum neg">' + $$(r.diff) + ' over plan</b></div>').join("");
      const cash = ck.cash ? '<div class="kv"><span>Savings (' + esc(M.ymLabel(ck.cash.ym, true)) + ')</span><b class="tabnum">' + $$(ck.cash.amt) +
        (ck.cashPlan != null ? ' <small class="muted">plan ' + $$(ck.cashPlan) + '</small>' : "") + '</b></div>' : "";
      ckHtml = '<div class="m-status">Debts vs plan ' + status + '</div>' + worst + cash +
        '<button class="link" data-act="mBalances">Update balances ›</button>';
    }

    // where the money went (everyday spending vs budget)
    const sp = M.spending(ym);
    const anyLogs = M.logs(ym).length > 0;
    const spRows = sp.filter((c) => c.amt > 0 || c.spent > 0).map((c) =>
      '<div class="m-cat"><div class="m-cat-h"><span>' + esc(c.name) + '</span><b class="tabnum ' + (c.over ? "neg" : "") + '">' + $$(c.spent) +
      (c.amt ? ' <small>of ' + $$(c.amt) + '</small>' : "") + '</b></div>' + (c.amt ? bar(c.spent, c.amt) : "") + '</div>').join("");

    // needs attention
    const flags = [];
    if (isNow) {
      const today = +DateU.today().slice(8, 10);
      const late = M.lines(ym).filter((l) => l.due && l.due < today && !M.isPaid(l.id, ym));
      if (late.length > 2) flags.push('<a href="#/money/bills"><b>' + late.length + ' bills</b> due earlier this month aren\'t checked off yet</a>, ' + $$(late.reduce((a, l) => a + l.amt, 0)) + ' in all.');
      else late.forEach((l) => flags.push('<b>' + esc(l.name) + '</b> was due the ' + ord(l.due) + ' and isn\'t checked off (' + esc(nm(l.acct)) + ').'));
    }
    sp.filter((c) => c.over && c.amt).forEach((c) => flags.push('<b>' + esc(c.name) + '</b> is ' + $$(c.spent - c.amt) + ' over its ' + $$(c.amt) + ' budget.'));
    const other = sp.find((c) => c.id === "other");
    if (other && other.spent > 0) flags.push($$(other.spent) + ' went to things that aren\'t in the plan.');
    ck.rows.filter((r) => r.diff != null && r.diff > 200).forEach((r) => flags.push('<b>' + esc(r.name) + '</b> is ' + $$(r.diff) + ' higher than the plan expected.'));
    const attention = flags.length
      ? '<div class="card2 m-attn"><div class="card2-h">Where we’re losing track</div><ul>' + flags.map((f) => '<li>' + f + '</li>').join("") + '</ul></div>'
      : "";

    return '<div class="screen">' + '<div class="topbar"><h1>Money</h1>' + monthNav(ym) + '</div>' + '<div class="wrap">' +
      hero +
      '<div class="m-accts">' + acct("manny") + acct("nicole") + '</div>' +
      move +
      attention +
      '<div class="sec-h">Where we should be</div>' +
      '<div class="card2">' + stepHtml + ckHtml + '</div>' +
      '<div class="sec-h">Where the money went</div>' +
      '<div class="card2">' + (anyLogs ? "" : '<p class="muted m-tight">Nothing logged for ' + esc(M.ymLabel(ym)) + ' yet. Log purchases as you go and this fills in.</p>') + spRows +
        '<button class="btn btn-primary big" data-act="mLog">Log a purchase</button></div>' +
      '<div class="tiles t4 m-tiles">' +
        '<a class="tile" href="#/money/bills">🧾<span>Bills</span></a>' +
        '<a class="tile" href="#/money/log">🛒<span>Spending</span></a>' +
        '<a class="tile" href="#/money/debts">📉<span>Debts</span></a>' +
        '<a class="tile" href="#/money/plan">🗺️<span>The plan</span></a>' +
      '</div>' +
      '<a class="btn btn-ghost big" href="#/money/budget">Edit the budget</a>' +
      '</div></div>';
  };

  /* ===================== BILLS ===================== */
  S.moneyBills = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), who = App.ui.mWho || "all";
    const isNow = ym === M.thisYM(), today = +DateU.today().slice(8, 10);
    const group = (acct) => {
      const a = M.account(ym, acct);
      const ls = a.lines.slice().sort((x, y) => (x.due || 99) - (y.due || 99));
      const amt = (l) => l.total != null ? l.total : l.amt;
      const paid = ls.filter((l) => M.isPaid(l.id, ym)).reduce((s, l) => s + amt(l), 0);
      const due = ls.reduce((s, l) => s + amt(l), 0);
      const rows = ls.map((l) => {
        const on = M.isPaid(l.id, ym);
        const late = isNow && !on && l.due && l.due < today;
        return '<div class="m-bill' + (on ? " paid" : "") + '">' +
          '<button class="check' + (on ? " on" : "") + '" data-act="mPaid" data-id="' + esc(l.id) + '" aria-label="Mark ' + esc(l.name) + ' paid">' + (on ? "✓" : "") + '</button>' +
          '<div class="m-bill-b"><b>' + esc(l.name) + '</b><small>' +
            (l.due ? "Due the " + ord(l.due) : "Due date not set") +
            (l.kind === "debt" && l.apr != null ? " · " + l.apr + "%" : "") + '</small>' +
            (l.extra > 0.5 ? '<span class="pill ok">Plan: ' + $$(l.extra) + ' extra</span>' : "") +
            (late ? '<span class="pill od">late</span>' : "") + '</div>' +
          '<b class="tabnum">' + $$(amt(l)) + '</b></div>';
      }).join("");
      return '<div class="sec-h">' + esc(M.name(acct)) + '’s account · ' + $$(paid) + ' of ' + $$(due) + ' paid</div>' +
        '<div class="card2 m-list">' + (rows || '<p class="muted">No bills.</p>') + '</div>';
    };
    return '<div class="screen">' + subbar("Bills", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      UI.segmented([{ v: "all", t: "Both" }, { v: "manny", t: M.name("manny") }, { v: "nicole", t: M.name("nicole") }], who, "mWho") +
      '<p class="muted m-tight">Tap the circle when a bill is paid. Debt payments show what the plan pays that month, extra included.</p>' +
      (who !== "nicole" ? group("manny") : "") + (who !== "manny" ? group("nicole") : "") +
      '</div></div>';
  };

  /* ===================== SPENDING LOG ===================== */
  S.moneyLog = function () {
    if (!M.seeded()) return setup();
    const ym = curYM(), ls = M.logs(ym);
    const cats = {}; M.categories().forEach((c) => (cats[c.id] = c.name));
    const byWho = (a) => ls.filter((l) => l.acct === a).reduce((s, l) => s + (+l.amt || 0), 0);
    let lastDay = "";
    const rows = ls.map((l) => {
      const head = l.date !== lastDay ? '<div class="m-day">' + esc(DateU.fmt(l.date)) + '</div>' : "";
      lastDay = l.date;
      return head + '<div class="m-logrow" data-act="mLogMenu" data-id="' + esc(l.id) + '" role="button">' +
        '<div><b>' + esc(cats[l.cat] || "Other") + '</b><small>' + esc(M.name(l.acct)) + (l.note ? " · " + esc(l.note) : "") + '</small></div>' +
        '<b class="tabnum">' + $$(l.amt, true) + '</b></div>';
    }).join("");
    return '<div class="screen">' + subbar("Spending", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      '<div class="stats"><div class="stat"><b class="tabnum">' + $$(byWho("manny")) + '</b><span>' + esc(M.name("manny")) + '</span></div>' +
        '<div class="stat"><b class="tabnum">' + $$(byWho("nicole")) + '</b><span>' + esc(M.name("nicole")) + '</span></div>' +
        '<div class="stat"><b class="tabnum">' + ls.length + '</b><span>purchases</span></div></div>' +
      '<button class="btn btn-primary big" data-act="mLog">Log a purchase</button>' +
      (rows ? '<div class="card2 m-list">' + rows + '</div>' : '<div class="empty">Nothing logged for ' + esc(M.ymLabel(ym)) + '. Groceries, eating out, gas, anything you buy with debit: log it here and the budget fills in.</div>') +
      '<p class="muted m-fine">Bills and debt payments don\'t go here. Check them off under Bills.</p>' +
      '</div></div>';
  };

  /* ===================== DEBTS ===================== */
  S.moneyDebts = function () {
    if (!M.seeded()) return setup();
    const ym = curYM();
    const rows = M.debts().map((d) => {
      const a = M.actualBal(d.id), start = +d.bal || 0;
      const plan = M.projBal(d.id, ym);
      const pct = start > 0 ? Math.max(0, Math.min(100, (1 - a.bal / start) * 100)) : 100;
      const done = a.bal <= 0.5;
      return '<div class="m-debt' + (done ? " done" : "") + '">' +
        '<div class="m-debt-h"><b>' + esc(d.name) + '</b><span class="pill">' + (d.apr != null ? d.apr + "%" : "") + '</span></div>' +
        '<div class="m-bar ok"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<div class="kv"><span>' + (a.entered ? "Balance (" + esc(M.ymLabel(a.ym, true)) + ")" : "Starting balance") + '</span><b class="tabnum">' + (done ? "Paid off" : $$(a.bal)) + '</b></div>' +
        (plan != null ? '<div class="kv"><span>Plan for ' + esc(M.ymLabel(ym, true)) + '</span><b class="tabnum">' + (plan <= 0 ? "Paid off" : $$(plan)) + '</b></div>' : "") +
        '<div class="kv"><span>' + esc(M.name(d.acct)) + ' · regular payment</span><b class="tabnum">' + $$(d.pmt) + '</b></div>' +
        (d.note ? '<small class="muted">' + esc(d.note) + '</small>' : "") +
        '</div>';
    }).join("");
    return '<div class="screen">' + subbar("Debts", "#/money") + '<div class="wrap">' +
      '<div class="m-subnav">' + monthNav(ym) + '</div>' +
      '<p class="intro">Highest rate first. Every extra dollar goes to the top debt that isn\'t paid off yet. Nicole\'s student loans stay on their minimum payments.</p>' +
      '<button class="btn btn-ghost big" data-act="mBalances">Update balances from statements</button>' +
      rows + '</div></div>';
  };

  /* ===================== PLAN ===================== */
  S.moneyPlan = function () {
    if (!M.seeded()) return setup();
    const now = M.thisYM();
    const rows = M.steps().map((s) => {
      const late = !s.done && s.ym < now;
      return '<div class="m-pstep' + (s.done ? " done" : "") + '">' +
        '<button class="check' + (s.done ? " on" : "") + '" data-act="mStep" data-n="' + s.n + '" aria-label="Mark step ' + s.n + ' done">' + (s.done ? "✓" : "") + '</button>' +
        '<div class="m-pstep-b"><b>' + s.n + '. ' + esc(s.t) + '</b>' + (s.d ? '<small>' + esc(s.d) + '</small>' : "") + '</div>' +
        '<span class="pill ' + (s.done ? "ok" : late ? "od" : "") + '">' + (s.done ? "Done" : esc(M.ymLabel(s.ym, true))) + '</span></div>';
    }).join("");
    return '<div class="screen">' + subbar("The plan", "#/money") + '<div class="wrap">' +
      '<div class="m-hero"><div class="m-eyebrow">High rates first, then save</div>' +
        '<div class="m-hero-h">High-rate debt gone by November 2029</div>' +
        '<p>Then a 3-month emergency fund, $25,000 for a house in fall 2030, and a 6-month fund. The Honda and student loans keep their regular payments.</p></div>' +
      '<p class="muted m-tight">Check off each step when it\'s done. Your partner sees it right away.</p>' +
      '<div class="card2 m-list">' + rows + '</div>' +
      '<div class="card2"><div class="card2-h">Habits that keep it on track</div><ul class="m-ul">' +
        '<li>A 15-minute money check-in together every payday: check off bills, log anything you missed, move the leftover to the current step.</li>' +
        '<li>Eating out stays under $250 a month. Pay with debit, not credit.</li>' +
        '<li>No new debt until Nicole\'s card is paid off. Keep paid-off cards open at $0.</li>' +
        '<li>On payday, move savings first, then spend what\'s left.</li></ul></div>' +
      '</div></div>';
  };

  /* ===================== BUDGET (edit) ===================== */
  S.moneyBudget = function () {
    if (!M.seeded()) return setup();
    const row = (col, r, amtTxt, sub) => '<button class="m-brow" data-act="mEdit" data-col="' + col + '" data-id="' + esc(r.id) + '">' +
      '<span><b>' + esc(r.name) + '</b><small>' + sub + '</small></span><b class="tabnum">' + amtTxt + '</b></button>';
    const inc = M.live("income").map((r) => row("income", r, $$(r.amt), esc(M.name(r.acct)) + " · " + (r.freq === "biweekly" ? "every two weeks" : "monthly"))).join("");
    const bills = M.live("bills").sort((a, b) => a.acct < b.acct ? -1 : 1).map((r) => row("bills", r, $$(r.amt), esc(M.name(r.acct)) + (r.due ? " · due the " + ord(r.due) : "") + (r.ends ? " · ends " + esc(M.ymLabel(r.ends, true)) : ""))).join("");
    const debts = M.debts().map((r) => row("debts", r, $$(r.pmt), esc(M.name(r.acct)) + " · " + r.apr + "%" + (r.due ? " · due the " + ord(r.due) : ""))).join("");
    const flex = M.live("flex").map((r) => row("flex", r, $$(r.amt), esc(M.name(r.acct)))).join("");
    const me = M.me();
    return '<div class="screen">' + subbar("Budget", "#/money") + '<div class="wrap">' +
      '<div class="card2"><div class="card2-h">This phone belongs to</div>' +
        UI.segmented([{ v: "manny", t: M.name("manny") }, { v: "nicole", t: M.name("nicole") }], me, "mMe") +
        '<p class="muted m-fine">Purchases you log start out on this person\'s account.</p></div>' +
      '<p class="muted m-tight">Tap anything to change it. Changes reach your partner\'s phone right away.</p>' +
      '<div class="sec-h">Money coming in</div><div class="card2 m-list">' + inc + '</div>' +
      '<div class="sec-h">Bills</div><div class="card2 m-list">' + bills + '<button class="link" data-act="mEdit" data-col="bills" data-id="">+ Add a bill</button></div>' +
      '<div class="sec-h">Debts (regular payment)</div><div class="card2 m-list">' + debts + '</div>' +
      '<div class="sec-h">Everyday budgets</div><div class="card2 m-list">' + flex + '<button class="link" data-act="mEdit" data-col="flex" data-id="">+ Add a budget</button></div>' +
      '<p class="muted m-fine">"Both" budgets count half against each account.</p>' +
      '</div></div>';
  };

  /* ===================== ACTIONS ===================== */
  function val(id) { return ((document.getElementById(id) || {}).value || "").trim(); }
  function num(id) { const v = parseFloat(val(id).replace(/[$,]/g, "")); return isNaN(v) ? null : v; }
  function acctOpts(sel, withBoth) {
    return ["manny", "nicole"].concat(withBoth ? ["both"] : []).map((a) => '<option value="' + a + '"' + (a === sel ? " selected" : "") + '>' + esc(M.name(a)) + '</option>').join("");
  }

  window.MoneyActs = {
    async mUnlock() {
      const code = val("m_code"), err = document.getElementById("m_err");
      if (!code) { err.textContent = "Type the setup code first."; return; }
      err.textContent = "Unlocking…";
      try { await M.unlock(code); App.render(); UI.toast("Money plan unlocked"); }
      catch (e) { err.textContent = e.message === "code" ? "That code didn't work. Check it and try again." : "Couldn't load the plan. Check your connection and try again."; }
    },
    mMonth(el) { App.ui.mYM = M.addYM(curYM(), +el.dataset.d); App.render(); },
    mWho(el) { App.ui.mWho = el.dataset.v; App.render(); },
    mBillsFor(el) { App.ui.mWho = el.dataset.who; location.hash = "#/money/bills"; },
    mMe(el) { M.setMe(el.dataset.v); App.render(); },
    mPaid(el) { M.togglePaid(el.dataset.id, curYM()); App.render(); },
    mStep(el) { M.toggleStep(+el.dataset.n); App.render(); },

    mLog() {
      const cats = M.categories();
      const me = M.me();
      const chips = cats.map((c, i) => '<label class="m-chip"><input type="radio" name="m_cat" value="' + esc(c.id) + '"' + (i === 0 ? " checked" : "") + '><span>' + esc(c.name) + '</span></label>').join("");
      UI.sheet("Log a purchase",
        '<label class="rfield"><span>Amount</span><input id="m_amt" class="sel big-in tabnum" inputmode="decimal" placeholder="$0.00" autocomplete="off"></label>' +
        '<div class="m-chips">' + chips + '</div>' +
        '<div class="m-2"><label class="rfield"><span>From whose account</span><select id="m_acct" class="sel">' + acctOpts(me) + '</select></label>' +
        '<label class="rfield"><span>Date</span><input id="m_date" type="date" class="sel" value="' + DateU.today() + '"></label></div>' +
        '<label class="rfield"><span>Note (optional)</span><input id="m_note" class="sel" placeholder="Publix, Chick-fil-A…" autocomplete="off"></label>' +
        '<button class="btn btn-primary big" id="m_save">Save</button>',
        (body, close) => {
          setTimeout(() => { const a = document.getElementById("m_amt"); if (a) a.focus(); }, 250);
          body.querySelector("#m_save").onclick = () => {
            const amt = num("m_amt");
            if (!amt || amt <= 0) return UI.toast("Type the amount");
            const cat = (body.querySelector('input[name="m_cat"]:checked') || {}).value || "other";
            M.addLog({ amt: Math.round(amt * 100) / 100, cat: cat, acct: val("m_acct") || me, date: val("m_date") || DateU.today(), note: val("m_note") });
            close(); App.render(); UI.toast("Logged " + $$(amt, true));
          };
        });
    },
    mLogMenu(el) {
      const id = el.dataset.id;
      UI.confirmDialog("Delete this purchase from the log?", () => { M.delLog(id); App.render(); UI.toast("Deleted"); }, "Delete");
    },

    mBalances() {
      const ym = M.thisYM();
      const ds = M.debts().filter((d) => M.actualBal(d.id).bal > 0.5);
      const c = M.actualCash();
      const rows = ds.map((d) => '<label class="m-balrow"><span>' + esc(d.name) + '<small>' + (M.projBal(d.id, ym) != null ? "Plan: " + $$(M.projBal(d.id, ym)) : "") + '</small></span>' +
        '<input id="mb_' + esc(d.id) + '" class="sel tabnum" inputmode="decimal" value="' + Math.round(M.actualBal(d.id).bal) + '"></label>').join("");
      UI.sheet("Balances for " + M.ymLabel(ym),
        '<p class="muted m-tight">Type each balance from your latest statement. Leave a number alone if it hasn\'t changed. Put 0 for anything paid off.</p>' +
        rows +
        '<label class="m-balrow"><span>Savings total<small>Emergency fund plus savings, not the Scotland fund' + ((M.projFor(ym) || {}).cash != null ? " · Plan: " + $$((M.projFor(ym) || {}).cash) : "") + '</small></span>' +
        '<input id="mb_cash" class="sel tabnum" inputmode="decimal" value="' + (c ? Math.round(c.amt) : "") + '" placeholder="$0"></label>' +
        '<button class="btn btn-primary big" id="mb_save">Save balances</button>',
        (body, close) => {
          body.querySelector("#mb_save").onclick = () => {
            let n = 0;
            ds.forEach((d) => {
              const v = num("mb_" + d.id);
              if (v == null) return;
              if (Math.abs(v - Math.round(M.actualBal(d.id).bal)) >= 1 || !M.actualBal(d.id).entered) { M.setBal(d.id, ym, v); n++; }
            });
            const cv = num("mb_cash");
            if (cv != null && (!c || Math.abs(cv - c.amt) >= 1)) { M.setCash(ym, cv); n++; }
            close(); App.render(); UI.toast(n ? "Balances saved" : "No changes");
          };
        });
    },

    mEdit(el) {
      const col = el.dataset.col, id = el.dataset.id;
      const r = id ? (M.rec(col, id) || {}) : {};
      const isDebt = col === "debts", isInc = col === "income", isFlex = col === "flex";
      const amtField = isDebt ? "pmt" : "amt";
      let f = '<label class="rfield"><span>Name</span><input id="me_name" class="sel" value="' + esc(r.name || "") + '"></label>' +
        '<div class="m-2"><label class="rfield"><span>' + (isDebt ? "Regular payment" : isInc ? "Amount each time" : "Monthly amount") + '</span><input id="me_amt" class="sel tabnum" inputmode="decimal" value="' + (r[amtField] != null ? r[amtField] : "") + '"></label>' +
        '<label class="rfield"><span>' + (isInc ? "Paid into" : "Comes out of") + '</span><select id="me_acct" class="sel">' + acctOpts(r.acct || M.me(), isFlex) + '</select></label></div>';
      if (!isInc && !isFlex) f += '<label class="rfield"><span>Due day of the month</span><input id="me_due" class="sel tabnum" inputmode="numeric" value="' + (r.due || "") + '" placeholder="1–31"></label>';
      if (isDebt) f += '<label class="rfield"><span>Interest rate (APR %)</span><input id="me_apr" class="sel tabnum" inputmode="decimal" value="' + (r.apr != null ? r.apr : "") + '"></label>';
      if (col === "bills") f += '<label class="rfield"><span>Last month (optional)</span><input id="me_ends" type="month" class="sel" value="' + esc(r.ends || "") + '"></label>';
      f += '<button class="btn btn-primary big" id="me_save">Save</button>';
      if (id && (col === "bills" || col === "flex")) f += '<button class="btn btn-ghost big danger" id="me_del">Remove</button>';
      UI.sheet(id ? "Edit " + (r.name || "") : (col === "flex" ? "Add a budget" : "Add a bill"), f, (body, close) => {
        body.querySelector("#me_save").onclick = () => {
          const nm = val("me_name"), amt = num("me_amt");
          if (!nm) return UI.toast("Give it a name");
          if (amt == null) return UI.toast("Type the amount");
          const upd = { name: nm, acct: val("me_acct") };
          upd[amtField] = amt;
          if (document.getElementById("me_due")) { const d = parseInt(val("me_due"), 10); upd.due = d >= 1 && d <= 31 ? d : null; }
          if (document.getElementById("me_apr")) { const a = num("me_apr"); if (a != null) upd.apr = a; }
          if (document.getElementById("me_ends")) upd.ends = val("me_ends") || null;
          if (!id && col === "bills") upd.cat = "other";
          M.saveItem(col, id || null, upd);
          close(); App.render(); UI.toast("Saved");
        };
        const del = body.querySelector("#me_del");
        if (del) del.onclick = () => { M.delItem(col, id); close(); App.render(); UI.toast("Removed"); };
      });
    }
  };
})(window.Screens);
