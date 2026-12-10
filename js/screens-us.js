/* =====================================================================
   SCREENS (us) — married life: how long we've been married, and the
   to-do list we share.

   The to-dos are records in the shared store (Money.todos), so they ride
   the same live sync as the budget: add or check one off on either phone
   and the other sees it within seconds.
   ===================================================================== */
window.Screens = window.Screens || {};
window.Us = (function () {
  const MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function weddingDate() { try { return Phases.eventDate(); } catch (e) { return null; } }
  // years / months / days since the wedding, the way people say it
  function married(today) {
    const wd = weddingDate(); today = today || DateU.today();
    if (!wd) return null;
    const days = DateU.daysBetween(wd, today);
    if (days < 0) return { days: days, wd: wd };
    const a = DateU.parse(wd), b = DateU.parse(today);
    let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
    if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    const part = (n, w) => n + " " + w + (n === 1 ? "" : "s");
    const parts = []; if (y) parts.push(part(y, "year")); if (m) parts.push(part(m, "month")); if (d || !parts.length) parts.push(part(d, "day"));
    return { days: days, y: y, m: m, d: d, text: parts.join(", "), wd: wd, weeks: Math.floor(days / 7) };
  }
  // the next thing worth celebrating
  function nextMilestone(today) {
    const mr = married(today); if (!mr || mr.days < 0) return null;
    today = today || DateU.today();
    const out = [];
    [50, 100, 200, 500, 1000, 2000].forEach((n) => { if (n > mr.days) out.push({ date: DateU.addDays(mr.wd, n), label: n.toLocaleString() + " days married" }); });
    const w = DateU.parse(mr.wd);
    const half = new Date(w.getFullYear(), w.getMonth() + 6, w.getDate());
    if (DateU.iso(half) > today) out.push({ date: DateU.iso(half), label: "Six months married" });
    for (let n = 1; n <= 60; n++) {
      const ann = DateU.iso(new Date(w.getFullYear() + n, w.getMonth(), w.getDate()));
      if (ann > today) { out.push({ date: ann, label: n === 1 ? "First anniversary" : n + "-year anniversary" }); break; }
    }
    out.sort((p, q) => (p.date < q.date ? -1 : 1));
    const nx = out[0]; if (!nx) return null;
    nx.inDays = DateU.daysBetween(today, nx.date);
    return nx;
  }
  function fmtDate(iso) { const d = DateU.parse(iso); return MONL[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(); }
  function todos() { return window.Money ? Money.todos() : []; }
  function openTodos() { return todos().filter((t) => !t.done); }
  function overdue(today) { today = today || DateU.today(); return openTodos().filter((t) => t.due && t.due < today); }
  function dueSoon(today) { today = today || DateU.today(); return openTodos().filter((t) => t.due && t.due >= today && DateU.daysBetween(today, t.due) <= 2); }
  // the card at the top of Today and Us
  function card(today, link) {
    const mr = married(today); if (!mr || mr.days < 0) return "";
    const p = Store.get().profile, nx = nextMilestone(today);
    const tag = link ? "a" : "div";
    return '<' + tag + ' class="phase wed us"' + (link ? ' href="#/us"' : "") + '>' +
      '<div class="label">Married ' + UI.esc(fmtDate(mr.wd)) + '</div>' +
      '<div class="pname">' + UI.esc(mr.text) + (p.partner ? " with " + UI.esc(p.partner) : "") + '</div>' +
      '<div class="count"><b class="tabnum">' + mr.days.toLocaleString() + '</b><span>days married' +
        (nx ? '<br>' + UI.esc(nx.label) + (nx.inDays === 0 ? " is today 🎉" : " in " + nx.inDays + " day" + (nx.inDays === 1 ? "" : "s")) : "") + '</span></div></' + tag + '>';
  }
  return { married, nextMilestone, todos, openTodos, overdue, dueSoon, card, fmtDate };
})();

(function (S) {
  const esc = UI.esc;
  const nm = (a) => (window.Money ? Money.name(a) : a);
  function whoOpts(sel) {
    return ["both", "manny", "nicole"].map((a) => '<option value="' + a + '"' + (a === sel ? " selected" : "") + '>' + esc(a === "both" ? "Both of us" : nm(a)) + '</option>').join("");
  }

  S.us = function () {
    const today = DateU.today();
    const list = Us.todos(), open = list.filter((t) => !t.done), done = list.filter((t) => t.done);
    const f = App.ui.tdFilter || "open", who = App.ui.tdWho || "all";
    let shown = (f === "open" ? open : f === "done" ? done : list).filter((t) => who === "all" || t.who === who || t.who === "both");
    if (f === "done") shown = shown.slice().sort((a, b) => (b.at || 0) - (a.at || 0));
    const rows = shown.map((t) => {
      const late = !t.done && t.due && t.due < today;
      const soon = !t.done && t.due && !late && DateU.daysBetween(today, t.due) <= 3;
      return '<div class="task ' + (t.done ? "done" : "") + '">' +
        '<button class="task-check" data-act="usToggle" data-id="' + esc(t.id) + '" aria-label="' + (t.done ? "Mark not done: " : "Mark done: ") + esc(t.t) + '">' + (t.done ? "✓" : "○") + '</button>' +
        '<div class="task-b" data-act="usEdit" data-id="' + esc(t.id) + '" role="button">' +
          '<div class="t">' + esc(t.t) + '</div>' + (t.note ? '<div class="d">' + esc(t.note) + '</div>' : "") +
          '<div class="task-m">' +
            (t.due ? '<span class="pill due' + (late ? " od" : soon ? " soon" : "") + '">📅 ' + esc(DateU.fmtShort(t.due)) + (late ? " · late" : "") + '</span>' : "") +
            '<span class="pill who">' + esc(t.who === "both" ? "Both" : nm(t.who)) + '</span></div>' +
        '</div></div>';
    }).join("");
    const syncOn = window.Sync && Sync.enabled();
    const partner = Store.get().profile.partner || "your partner";
    const mr = Us.married(today);
    return '<div class="screen"><div class="topbar"><h1>Us</h1></div><div class="wrap">' +
      (mr && mr.days >= 0 ? Us.card(today, false) : "") +
      (mr && mr.days >= 0 ? '<div class="stats">' +
        '<div class="stat"><b class="tabnum">' + mr.weeks.toLocaleString() + '</b><span>weeks married</span></div>' +
        '<div class="stat"><b class="tabnum">' + open.length + '</b><span>to-dos open</span></div>' +
        '<div class="stat"><b class="tabnum">' + done.length + '</b><span>done together</span></div></div>' : "") +
      '<div class="sec-h">Our to-dos</div>' +
      (syncOn ? "" : '<a class="nudge tap" href="#/settings"><span>🔗</span><p>Turn on live sync in Settings so this list is the same on both phones.</p><span class="nchev">›</span></a>') +
      '<button class="btn btn-primary big" data-act="usAdd">➕ Add a to-do</button>' +
      '<div class="filters">' +
        UI.segmented([{ v: "open", t: "Open" }, { v: "done", t: "Done" }, { v: "all", t: "All" }], f, "usFilter") +
        UI.segmented([{ v: "all", t: "Everyone" }, { v: "manny", t: nm("manny") }, { v: "nicole", t: nm("nicole") }], who, "usWho") +
      '</div>' +
      (rows || '<div class="empty">' + (f === "done" ? "Nothing checked off yet." : list.length ? "Nothing open here. 🎉" : "Nothing on the list yet. Add the first thing you and " + esc(partner) + " need to get done.") + '</div>') +
      (rows ? '<p class="muted taskhint">Tap the circle to check it off · tap a to-do to change it.</p>' : "") +
      '</div></div>';
  };

  function val(id) { return ((document.getElementById(id) || {}).value || "").trim(); }
  function form(t) {
    return '<label class="rfield"><span>What needs doing?</span><input id="td_t" class="sel" value="' + esc(t.t || "") + '" placeholder="Call the landlord, book the flights…" autocomplete="off"></label>' +
      '<div class="m-2"><label class="rfield"><span>Who</span><select id="td_who" class="sel">' + whoOpts(t.who || "both") + '</select></label>' +
      '<label class="rfield"><span>Due (optional)</span><input id="td_due" type="date" class="sel" value="' + esc(t.due || "") + '"></label></div>' +
      '<label class="rfield"><span>Note (optional)</span><input id="td_note" class="sel" value="' + esc(t.note || "") + '" autocomplete="off"></label>';
  }
  window.UsActs = {
    usFilter(el) { App.ui.tdFilter = el.dataset.v; App.render(); },
    usWho(el) { App.ui.tdWho = el.dataset.v; App.render(); },
    usToggle(el) {
      const t = Money.rec("todos", el.dataset.id); if (!t) return;
      Money.toggleTodo(el.dataset.id); App.render();
      if (!t.done) UI.toast("Done ✓");
    },
    usAdd() {
      UI.sheet("Add a to-do", form({ who: App.ui.tdWho && App.ui.tdWho !== "all" ? App.ui.tdWho : "both" }) + '<button class="btn btn-primary big" id="td_save">Add</button>', (body, close) => {
        setTimeout(() => { const a = document.getElementById("td_t"); if (a) a.focus(); }, 250);
        body.querySelector("#td_save").onclick = () => {
          const t = val("td_t"); if (!t) return UI.toast("Type what needs doing");
          Money.addTodo({ t: t, who: val("td_who") || "both", due: val("td_due") || null, note: val("td_note") });
          close(); App.ui.tdFilter = "open"; App.render(); UI.toast("Added");
        };
      });
    },
    usEdit(el) {
      const id = el.dataset.id, t = Money.rec("todos", id); if (!t) return;
      UI.sheet("Edit to-do", form(t) + '<button class="btn btn-primary big" id="td_save">Save</button><button class="btn btn-ghost big danger" id="td_del">Delete</button>', (body, close) => {
        body.querySelector("#td_save").onclick = () => {
          const tt = val("td_t"); if (!tt) return UI.toast("Type what needs doing");
          Money.setTodo(id, { t: tt, who: val("td_who") || "both", due: val("td_due") || null, note: val("td_note") });
          close(); App.render(); UI.toast("Saved");
        };
        body.querySelector("#td_del").onclick = () => { Money.delTodo(id); close(); App.render(); UI.toast("Deleted"); };
      });
    },
    goUs() { App.closeSheets(); location.hash = "#/us"; }
  };
})(window.Screens);
