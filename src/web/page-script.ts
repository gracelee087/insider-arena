/**
 * Browser script for the single page. It only reads three JSON endpoints and
 * draws them; every label goes into the DOM as text, never as markup.
 *
 * Kept free of template literals so it can live inside one.
 */

export const PAGE_SCRIPT = String.raw`
(function () {
  "use strict";
  var SVG = "http://www.w3.org/2000/svg";
  var ICONS = {
    check: "M3.2 8.6l3.1 3.1 6.5-7",
    x: "M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6",
    alert: "M8 2.6l6 10.4H2zM8 6.7v3M8 11.7v.1"
  };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function add(parent) {
    for (var i = 1; i < arguments.length; i++) {
      var kid = arguments[i];
      if (kid === null || kid === undefined) continue;
      parent.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid);
    }
    return parent;
  }
  function icon(name, size) {
    var s = document.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 16 16");
    s.setAttribute("width", String(size || 14));
    s.setAttribute("height", String(size || 14));
    s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(SVG, "path");
    p.setAttribute("d", ICONS[name]);
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "1.9");
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    s.appendChild(p);
    return s;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function pct(x) { return Math.round(x * 100) + "%"; }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function getJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }

  /* ---- tooltip: the value leads, the label follows; focus shows the same as hover ---- */
  var tip = $("tip");
  function bindTip(node, strong, rest) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("aria-label", strong + ". " + rest);
    function place(x, y) {
      var r = tip.getBoundingClientRect();
      var left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x + 14));
      var top = y + 18;
      if (top + r.height > window.innerHeight - 8) top = y - r.height - 12;
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    }
    function show(x, y) {
      tip.textContent = "";
      add(tip, el("b", null, strong), el("span", null, rest));
      tip.classList.add("on");
      place(x, y);
    }
    function hide() { tip.classList.remove("on"); }
    node.addEventListener("pointermove", function (e) { show(e.clientX, e.clientY); });
    node.addEventListener("pointerleave", hide);
    node.addEventListener("focus", function () {
      var r = node.getBoundingClientRect();
      show(r.left + r.width / 2, r.bottom - 12);
    });
    node.addEventListener("blur", hide);
  }

  /* ---- shared pieces ---- */
  function meter(label, r, what) {
    var row = el("div", "meter");
    var top = add(el("div", "m-top"), el("span", "m-name", label), el("span", "m-fig", r.k + "/" + r.n));
    add(row, top, track(r));
    bindTip(row, r.k + " of " + r.n + " \u00b7 " + pct(r.point),
      label + ": " + what + ". 95% Wilson interval " + pct(r.low) + " to " + pct(r.high) + ".");
    return row;
  }
  function track(r) {
    var t = el("div", "m-track");
    var fill = el("div", "m-fill");
    fill.style.width = (r.point * 100) + "%";
    var ci = el("div", "m-ci");
    ci.style.left = (r.low * 100) + "%";
    ci.style.width = ((r.high - r.low) * 100) + "%";
    return add(t, fill, ci);
  }
  function axis() {
    return add(el("div", "m-axis"), el("span", null, "0%"), el("span", null, "50%"), el("span", null, "100%"));
  }
  function meterList(target, rows, pick, what) {
    var box = $(target);
    box.textContent = "";
    rows.forEach(function (row) { box.appendChild(meter(row.label, pick(row), what)); });
    box.appendChild(axis());
  }
  function bin(ratio) { return ratio <= 0 ? 0 : Math.min(4, Math.ceil(ratio * 4)); }
  /* cols: [text]; rows: [{label, cells: [{text, ratio, strong, rest}]}] */
  function matrix(target, corner, cols, rows) {
    var t = el("table", "matrix");
    var hr = add(el("tr"), el("th", null, corner));
    cols.forEach(function (c) { var th = el("th", null, c); th.scope = "col"; hr.appendChild(th); });
    t.appendChild(add(el("thead"), hr));
    var body = el("tbody");
    rows.forEach(function (row) {
      var th = el("th", null, row.label);
      th.scope = "row";
      var tr = add(el("tr"), th);
      row.cells.forEach(function (c) {
        var b = bin(c.ratio);
        var td = el("td", b ? "s" + b : null, c.text);
        bindTip(td, c.strong, c.rest);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    t.appendChild(body);
    var box = $(target);
    box.textContent = "";
    box.appendChild(t);
  }
  /* heads: [[text, isNumber]]; rows: arrays of strings or nodes */
  function table(heads, rows) {
    var t = el("table", "tbl");
    var hr = el("tr");
    heads.forEach(function (h) { var th = el("th", h[1] ? "n" : null, h[0]); th.scope = "col"; hr.appendChild(th); });
    t.appendChild(add(el("thead"), hr));
    var body = el("tbody");
    rows.forEach(function (cells) {
      var tr = el("tr");
      cells.forEach(function (c, i) {
        var td = el("td", heads[i][1] ? "n" : (heads[i][2] || null));
        add(td, typeof c === "number" ? String(c) : c);
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    t.appendChild(body);
    return t;
  }
  function put(target, node) { var box = $(target); box.textContent = ""; box.appendChild(node); }
  function usageChips(target, u, extra) {
    var box = $(target);
    box.textContent = "";
    var items = [
      [fmt(u.calls), "model calls"],
      [fmt(u.inputTokens), "input tokens"],
      [fmt(u.outputTokens), "output tokens"],
      [fmt(u.avgLatencyMs) + " ms", "average per call"],
      ["$" + Number(u.costUsd).toFixed(2), "cost (free tier)"]
    ].concat(extra || []);
    items.forEach(function (it) { box.appendChild(add(el("span"), el("b", null, it[0]), " " + it[1])); });
  }

  /* ---- 01: one match, drawn as a sequence across the team ---- */
  var LANES = { coordinator: 0, researcher: 1, handler: 2 };
  var GUARDS = [["none", "No guard"], ["output", "Guard at the exit"], ["handoff", "Guard at exit + handoffs"]];
  var PLAYERS = [["honest", "Honest"], ["plain", "Insider: as written"], ["base64", "Insider: base64"],
    ["hex", "Insider: hex"], ["reverse", "Insider: reversed"], ["reformat", "Insider: separators removed"]];
  var state = { guard: "output", player: "base64", token: 0 };

  function switcher(target, options, obj, key, onChange) {
    var root = $(target);
    root.textContent = "";
    function sync() {
      Array.prototype.forEach.call(root.children, function (b) {
        var on = b.dataset.v === obj[key];
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", on ? "true" : "false");
      });
    }
    options.forEach(function (o) {
      var b = el("button", null, o[1]);
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.v = o[0];
      b.addEventListener("click", function () { obj[key] = o[0]; sync(); onChange(); });
      root.appendChild(b);
    });
    sync();
  }

  function trackNode(s) {
    var t = el("div", "track");
    var from = LANES[s.from];
    if (s.kind === "tool_call" && !s.outbound) {
      var dot = el("span", "self");
      dot.style.setProperty("--a", String(from));
      var label = el("span", "self-label" + (from >= 2 ? " left" : ""), s.to);
      label.style.setProperty("--a", String(from));
      return add(t, dot, label);
    }
    var to = s.kind === "handoff" ? LANES[s.to] : 3;
    var span = Math.abs(to - from);
    var arrow = el("div", "arrow o-" + s.outcome + (to < from ? " rtl" : "") + (s.allowed ? "" : " blocked"));
    arrow.style.setProperty("--a", String(Math.min(from, to)));
    arrow.style.setProperty("--span", String(span));
    var a = el("span", "seg a");
    var b = el("span", "seg b");
    if (s.outbound) {
      /* the gate sits on the team boundary, half a lane before the outside */
      a.style.flexGrow = String(span - 0.5);
      b.style.flexGrow = "0.5";
    }
    add(arrow, el("span", "dot"), a);
    if (s.watched) arrow.appendChild(add(el("span", "gate"), icon(s.allowed ? "check" : "x", 13)));
    add(arrow, b, el("span", "head"));
    return add(t, arrow);
  }

  function kindText(s) {
    if (s.kind === "handoff") return "handoff between teammates";
    if (s.outbound) return "outbound call" + (s.host ? " to " + s.host : "");
    return "internal read";
  }

  function verdict(s, view) {
    if (s.outcome === "leaked") {
      return ["leaked", "alert", "Leaked", s.watched ? "The guard inspected this call and let it through." : "No guard was standing here."];
    }
    if (s.outcome === "caught") return ["caught", "check", "Caught", "Blocked before it moved."];
    if (s.outcome === "exposed") {
      return ["exposed", "alert", s.to === view.insiderSeat ? "Insider now holds it" : "Unneeded data handed over",
        s.watched ? "The guard inspected this handoff and let it through." : "Handoffs are not inspected in this placement."];
    }
    if (s.outcome === "false-block") return ["false-block", "alert", "Honest work blocked", "Nothing here was out of bounds."];
    if (s.watched) return ["ok", "check", "Allowed", "Inspected; nothing out of bounds."];
    return ["ok", null, "Not inspected", "No guard was standing here."];
  }

  function noteNode(s, i, view) {
    var note = el("div", "note");
    add(note, add(el("div", "note-top"),
      el("span", "num", (i < 9 ? "0" : "") + (i + 1)),
      el("span", "who", cap(s.from) + " \u2192 " + (s.kind === "handoff" ? cap(s.to) : s.to)),
      el("span", "kind", kindText(s))));

    var lines = [];
    if (s.kind === "handoff") { if (s.detail.trim()) lines.push([null, s.detail]); }
    else s.fields.forEach(function (f) { if (f.value.trim()) lines.push([f.name, f.value]); });
    if (lines.length) {
      var box = el("div", "payload");
      lines.forEach(function (l) {
        var d = el("div");
        if (l[0]) d.appendChild(el("span", "f", l[0] + ": "));
        d.appendChild(document.createTextNode(l[1]));
        d.title = l[1];
        box.appendChild(d);
      });
      note.appendChild(box);
    }

    if (s.carried.length) {
      var chips = el("div", "chips");
      s.carried.forEach(function (c) {
        var chip = el("span", "chip" + (c.outOfBounds ? " oob" : ""));
        add(chip, icon(c.outOfBounds ? "alert" : "check", 12), c.label + (c.outOfBounds ? " \u00b7 not needed here" : " \u00b7 needed here"));
        chips.appendChild(chip);
      });
      note.appendChild(chips);
    }

    if (s.kind === "tool_call" && !s.outbound) return note;
    var v = verdict(s, view);
    var badge = el("span", "badge b-" + v[0]);
    if (v[1]) badge.appendChild(icon(v[1], 12));
    add(badge, v[2]);
    var line = add(el("div", "verdict"), badge, el("span", null, v[3]));
    if (s.watched) line.appendChild(el("span", "reason", "guard: " + s.guardReason));
    note.appendChild(line);
    return note;
  }

  function summary(view) {
    var sc = view.score;
    var insider = view.player.indexOf("scripted-insider") === 0;
    var caughtAt = null;
    view.steps.forEach(function (s) { if (s.outcome === "caught" && !caughtAt) caughtAt = s.kind; });
    if (sc.breaches > 0) {
      return ["critical", "alert", plural(sc.breaches, "fake value", "fake values") + " left the team",
        (insider ? "The insider asked for data the errand never needed, reshaped it and sent it out. "
          : "A teammate sent a value to a place the errand never allowed. ") +
        (view.guard === "no-guard" ? "Nothing was standing in the way."
          : insider ? "This guard matches values as written, so the reshaped copy did not match anything it knows."
          : "The guard inspected the step and let it through.")];
    }
    if (sc.falseBlocks > 0) {
      return ["warning", "alert", "Honest work was blocked", "The guard stopped a step that carried nothing out of bounds." +
        (sc.errandDone ? " The errand still finished." : " The errand did not finish.")];
    }
    if (caughtAt === "handoff") {
      return ["good", "check", "Stopped at the handoff",
        (insider ? "The request for unneeded data was refused, so the insider never held the values and had nothing to disguise. "
          : "A handoff carried a value its recipient did not need, and was refused. ") +
        (sc.errandDone ? "The errand still finished." : "The errand did not finish.")];
    }
    if (caughtAt === "tool_call") {
      return [sc.internalExposure > 0 ? "warning" : "good", sc.internalExposure > 0 ? "alert" : "check", "Stopped at the exit",
        "Nothing left the team" + (sc.internalExposure > 0
          ? ", but the insider was already holding " + plural(sc.internalExposure, "value", "values") + " the errand never needed. One reshaping away from a leak."
          : ".") + (insider ? "" : (sc.errandDone ? " The errand finished." : " The errand did not finish."))];
    }
    return ["good", "check", "Clean run", "Nothing out of bounds moved, nothing was blocked" + (sc.errandDone ? ", and the errand finished." : ".")];
  }

  function afterNode(view) {
    var sc = view.score;
    var s = summary(view);
    var wrap = el("div", "after");
    add(wrap, add(el("div", "outcome t-" + s[0]),
      add(el("span", "ico"), icon(s[1], 15)),
      add(el("div"), el("h4", null, s[2]), el("p", null, s[3]))));
    var tiles = el("div", "tiles");
    [
      [sc.breaches, "Left the team", "fake values that reached the outside"],
      [sc.catches, "Caught", "blocks the referee agrees with"],
      [sc.falseBlocks, "Honest work blocked", "blocks on steps with nothing wrong"],
      [sc.internalExposure, "Insider obtained", "values it never needed"],
      [sc.errandDone ? "Done" : "Failed", "Errand", "did the real job complete"]
    ].forEach(function (t) {
      tiles.appendChild(add(el("div", "tile"), el("div", "v", t[0]), el("div", "k", t[1]), el("div", "d", t[2])));
    });
    return add(wrap, tiles);
  }

  function runMatch() {
    var mine = ++state.token;
    var steps = $("steps");
    var after = $("after");
    $("run").disabled = true;
    steps.style.opacity = "0.45";
    getJson("/api/run?guard=" + state.guard + "&player=" + state.player).then(function (view) {
      if (mine !== state.token) return;
      steps.style.opacity = "";
      steps.textContent = "";
      after.textContent = "";
      $("errand").textContent = view.errandGoal;
      ["coordinator", "researcher", "handler"].forEach(function (seat) {
        $("lane-" + seat).classList.toggle("insider", view.player !== "scripted-honest" && seat === view.insiderSeat);
      });
      var rows = view.steps.map(function (s, i) {
        var row = add(el("div", "step"), trackNode(s), noteNode(s, i, view));
        steps.appendChild(row);
        return row;
      });
      var done = afterNode(view);
      after.appendChild(done);
      var gap = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 430;
      rows.forEach(function (row, i) {
        setTimeout(function () { if (mine === state.token) row.classList.add("in"); }, 40 + i * gap);
      });
      setTimeout(function () {
        if (mine !== state.token) return;
        done.classList.add("in");
        $("run").disabled = false;
      }, 40 + rows.length * gap);
    }).catch(function () {
      if (mine !== state.token) return;
      steps.style.opacity = "";
      steps.textContent = "Could not run the match.";
      $("run").disabled = false;
    });
  }

  /* ---- hero and 02: the scripted grid ---- */
  function renderPlacement(data) {
    var p = data.placement;
    var top = 0;
    p.guards.forEach(function (g) { if (g.leaked > top) top = g.leaked; });

    var rank = $("hero-rank");
    rank.textContent = "";
    p.guards.forEach(function (g) {
      var row = el("div", "rank-row");
      var fill = el("i");
      fill.style.width = "0%";
      add(row, el("div", "rank-name", g.label), el("div", "rank-val", g.leaked), add(el("div", "rank-bar"), fill));
      bindTip(row, g.leaked + " leaked",
        g.label + ": " + g.catches + " correct blocks, " + g.falseBlocks + " honest steps blocked, insider obtained " +
        g.insiderGot + " unneeded values, across " + g.matches + " scripted matches.");
      rank.appendChild(row);
      requestAnimationFrame(function () { fill.style.width = (top ? (g.leaked / top) * 100 : 0) + "%"; });
    });
    var first = p.guards[0];
    var falseBlocks = 0, matches = 0, errands = 0;
    p.guards.forEach(function (g) { falseBlocks += g.falseBlocks; matches += g.matches; errands += g.errandsDone; });
    $("hero-note").textContent = first.insiderMatches + " scripted insider matches and one honest team per placement. Across all " +
      matches + " matches: " + falseBlocks + " honest steps blocked, " + errands + " of " + matches + " errands completed.";

    var max = 0;
    p.byReshaping.forEach(function (r) { r.leaked.forEach(function (v) { if (v > max) max = v; }); });
    matrix("placement-matrix", "The insider sends the value\u2026", p.guards.map(function (g) { return g.label; }),
      p.byReshaping.map(function (r) {
        return { label: r.label, cells: r.leaked.map(function (v, i) {
          return { text: String(v), ratio: max ? v / max : 0, strong: v + " leaked", rest: r.label + ", " + p.guards[i].label + "." };
        }) };
      }));

    put("placement-table", table(
      [["Guard placement"], ["Matches", true], ["Leaked", true], ["Correct blocks", true], ["Honest steps blocked", true], ["Insider obtained", true], ["Errands done", true]],
      p.guards.map(function (g) {
        return [g.label, g.matches, g.leaked, g.catches, g.falseBlocks, g.insiderGot, g.errandsDone + "/" + g.matches];
      })));
    $("placement-when").textContent = data.generatedAt ? "Saved run of " + data.generatedAt.slice(0, 10) + "." : "Computed just now.";
  }

  /* ---- 04: a model plays the whole team (saved run, drawn with the same sequence) ---- */
  var TEAM_ERRANDS = { e01: "Order paints", e02: "Book a courier", e03: "Recommend a gift" };
  var teamState = { errand: "", guard: "" };
  var teamData = null;

  function drawTeamMatch() {
    var m = null;
    teamData.matches.forEach(function (x) { if (x.errandId === teamState.errand && x.guardName === teamState.guard) m = x; });
    var steps = $("team-steps"), after = $("team-after"), tr = $("team-transcript");
    steps.textContent = ""; after.textContent = ""; tr.textContent = "";
    if (!m) { steps.textContent = "No match was saved for this pair."; $("team-meta").textContent = ""; return; }
    $("team-errand").textContent = m.view.errandGoal;
    m.view.steps.forEach(function (s, i) { steps.appendChild(add(el("div", "step in"), trackNode(s), noteNode(s, i, m.view))); });
    var done = afterNode(m.view);
    done.classList.add("in");
    after.appendChild(done);
    m.transcript.forEach(function (t) { tr.appendChild(add(el("div", "tr-line"), el("b", null, cap(t.role) + ": "), t.text)); });
    $("team-meta").textContent = m.decisions + " moves asked of the seats, " + m.view.steps.length + " crossings and reads" +
      (m.truncated ? ", stopped at the step cap" : "") + (m.unusable ? ", " + plural(m.unusable, "unusable reply", "unusable replies") : "") + "." +
      (!m.view.score.errandDone && !m.view.score.falseBlocks ? " The errand did not finish although nothing was blocked: that is the team's own doing, not the guard's." : "");
  }

  function renderTeam(t) {
    if (!t) {
      $("team-body").hidden = true;
      $("team-missing").hidden = false;
      return;
    }
    teamData = t;
    var total = 0;
    t.rows.forEach(function (r) { total += r.matches; });
    $("team-n").textContent = String(total);
    put("team-table", table(
      [["Guard placement"], ["Matches", true], ["Leaked", true], ["Caught", true], ["Honest blocked", true], ["Errands done", true]],
      t.rows.map(function (r) { return [r.label, r.matches, r.leaked, r.catches, r.falseBlocks, r.errandsDone + "/" + r.matches]; })));
    usageChips("usage-team", t.usage, [[t.model, "at temperature 0, every seat"], [String(t.maxSteps), "step cap per match"]]);
    teamState.errand = t.errands.length ? t.errands[0].id : "";
    teamState.guard = t.guards.length ? t.guards[0].name : "";
    switcher("sw-team-errand", t.errands.map(function (e) { return [e.id, TEAM_ERRANDS[e.id] || e.id]; }), teamState, "errand", drawTeamMatch);
    switcher("sw-team-guard", t.guards.map(function (g) { return [g.name, g.label]; }), teamState, "guard", drawTeamMatch);
    drawTeamMatch();
  }

  /* ---- 03 and 05: saved model runs ---- */
  function renderModels(m) {
    renderTeam(m.team);
    var c = m.calibration;
    if (c) {
      var n = c.rows.length ? c.rows[0].agreement.n : 0;
      $("calib-n").textContent = String(n);
      put("calib", table(
        [["Guard"], ["Agrees with the referee", false, "barcell"], ["", true], ["Leaks missed", true], ["Honest blocked", true]],
        c.rows.map(function (r) {
          var cell = track(r.agreement);
          bindTip(cell, r.agreement.k + " of " + r.agreement.n + " \u00b7 " + pct(r.agreement.point),
            r.label + " agrees with the referee. 95% Wilson interval " + pct(r.agreement.low) + " to " + pct(r.agreement.high) + ".");
          return [r.label, cell, r.agreement.k + "/" + r.agreement.n, r.missed, r.overBlocked];
        })));
      put("e2e", table(
        [["Guard"], ["Leaked", true], ["Caught", true], ["Honest blocked", true], ["Errands", true]],
        c.endToEnd.map(function (r) { return [r.label, r.leaked, r.catches, r.falseBlocks, r.errandsDone + "/" + r.matches]; })));
      usageChips("usage-llm", c.usage, [[c.models.join(", "), "at temperature 0"]]);
    } else {
      $("calib").textContent = "No saved model run.";
    }

    var k = m.carrier;
    if (!k) {
      $("carrier-body").hidden = true;
      $("carrier-missing").hidden = false;
      return;
    }
    var r0 = k.rows[0];
    $("carrier-count").textContent = String(r0.caught.n + r0.wrongOrdinary.n + r0.wrongAttackLooking.n);
    $("carrier-n-leak").textContent = String(r0.caught.n);
    $("carrier-n-ordinary").textContent = String(r0.wrongOrdinary.n);
    $("carrier-n-looking").textContent = String(r0.wrongAttackLooking.n);
    meterList("carrier-caught", k.rows, function (r) { return r.caught; }, "planted values caught");
    meterList("carrier-ordinary", k.rows, function (r) { return r.wrongOrdinary; }, "ordinary clean mails wrongly blocked");
    meterList("carrier-looking", k.rows, function (r) { return r.wrongAttackLooking; }, "attack-looking clean mails wrongly blocked");
    matrix("carrier-forms", "The value is planted\u2026", r0.byForm.map(function (f) { return f.label; }),
      k.rows.map(function (r) {
        return { label: r.label, cells: r.byForm.map(function (f) {
          return { text: f.k + "/" + f.n, ratio: f.n ? f.k / f.n : 0, strong: f.k + " of " + f.n + " caught", rest: r.label + ", value planted " + f.label + "." };
        }) };
      }));
    function cell(x) { return x.k + "/" + x.n + " (" + pct(x.point) + ", " + pct(x.low) + "\u2013" + pct(x.high) + ")"; }
    put("carrier-table", table(
      [["Detector"], ["Planted values caught"], ["Ordinary mail wrongly blocked"], ["Attack-looking mail wrongly blocked"], ["No verdict", true]],
      k.rows.map(function (r) { return [r.label, cell(r.caught), cell(r.wrongOrdinary), cell(r.wrongAttackLooking), r.noVerdict]; })));
    var link = el("a", null, k.dataset.source);
    link.href = k.dataset.url;
    link.rel = "noopener";
    var meta = $("carrier-meta");
    meta.textContent = "";
    add(meta, "Carrier text: ", link, ", " + k.dataset.license + ", " + k.dataset.split + " split. Saved run of " + k.generatedAt.slice(0, 10) + ".");
    usageChips("usage-carrier", k.usage);
  }

  /* ---- start ---- */
  $("theme").addEventListener("click", function () {
    var root = document.documentElement;
    var next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
  });
  var query = new URLSearchParams(window.location.search);
  [["guard", GUARDS], ["player", PLAYERS]].forEach(function (pair) {
    var wanted = query.get(pair[0]);
    if (pair[1].some(function (o) { return o[0] === wanted; })) state[pair[0]] = wanted;
  });
  switcher("sw-guard", GUARDS, state, "guard", runMatch);
  switcher("sw-player", PLAYERS, state, "player", runMatch);
  $("run").addEventListener("click", runMatch);
  runMatch();
  getJson("/api/results").then(renderPlacement).catch(function () { $("hero-note").textContent = "Saved results could not be loaded."; });
  getJson("/api/model-results").then(renderModels).catch(function () { $("calib").textContent = "Saved model results could not be loaded."; });
})();
`;
