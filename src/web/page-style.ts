/**
 * Styles for the single page. One series hue, one sequential ramp and a fixed
 * status palette; light and dark values are chosen separately, not flipped.
 */

export const PAGE_STYLE = String.raw`
:root {
  color-scheme: light;
  --page: #f9f9f9; --surface: #ffffff; --surface-2: #f3f4f6;
  --ink: #191919; --ink-2: #666666; --ink-3: #8f8f8f;
  --grid: #e7e7e7; --axis: #c2c2c2; --border: rgba(11,11,11,.10);
  --series: #257de0; --on-series: #ffffff;
  --good: #0aac23; --warning: #fbb315; --serious: #f18a59; --critical: #dc3c3d;
  --seq-1: #84b9f3; --seq-2: #519ced; --seq-3: #257de0; --seq-4: #1757ac;
  --seq-1-ink: #0b0b0b; --seq-2-ink: #0b0b0b; --seq-3-ink: #ffffff; --seq-4-ink: #ffffff;
  --shadow: 0 1px 2px rgba(11,11,11,.04), 0 10px 30px rgba(11,11,11,.05);
  --mono: ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, monospace;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --page: #0b0b0b; --surface: #191919; --surface-2: #232323;
  --ink: #efefef; --ink-2: #9c9c9c; --ink-3: #747474;
  --grid: #303030; --axis: #474747; --border: rgba(255,255,255,.10);
  --series: #338ced; --on-series: #ffffff;
  --seq-1: #1757ac; --seq-2: #2370cd; --seq-3: #519ced; --seq-4: #9dc8f7;
  --seq-1-ink: #ffffff; --seq-2-ink: #ffffff; --seq-3-ink: #0b0b0b; --seq-4-ink: #0b0b0b;
  --shadow: 0 1px 2px rgba(0,0,0,.4), 0 10px 30px rgba(0,0,0,.35);
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html { scroll-behavior: smooth; scroll-padding-top: 76px; }
body { margin: 0; background: var(--page); color: var(--ink);
  font: 15.5px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased; }
a { color: inherit; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 0 24px; }

/* top bar */
.top { position: sticky; top: 0; z-index: 20; border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--page) 84%, transparent); backdrop-filter: blur(10px); }
.top .wrap { display: flex; align-items: center; gap: 20px; height: 56px; }
.brand { display: inline-flex; align-items: center; gap: 9px; font-weight: 650; text-decoration: none; letter-spacing: -.01em; }
.brand svg { color: var(--series); }
.top nav { display: flex; gap: 4px; margin-left: auto; }
.top nav a { text-decoration: none; color: var(--ink-2); font-size: 13.5px; padding: 6px 10px; border-radius: 8px; }
.top nav a:hover { color: var(--ink); background: var(--surface-2); }
.icon-btn { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; cursor: pointer;
  border: 1px solid var(--border); background: var(--surface); color: var(--ink-2); }
.icon-btn:hover { color: var(--ink); }

/* hero */
.hero { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: 40px; align-items: center; padding: 64px 0 28px; }
.eyebrow { font-size: 12px; font-weight: 600; letter-spacing: .09em; text-transform: uppercase; color: var(--ink-2); margin: 0 0 14px; }
h1 { font-size: clamp(30px, 4.1vw, 46px); line-height: 1.08; letter-spacing: -.025em; font-weight: 650; margin: 0 0 18px; }
.lede { font-size: 17px; color: var(--ink-2); margin: 0; max-width: 58ch; }
.lede b { color: var(--ink); font-weight: 600; }
.cta { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 26px; }
.btn { display: inline-flex; align-items: center; gap: 8px; font: inherit; font-weight: 600; font-size: 14.5px; cursor: pointer;
  padding: 9px 16px; border-radius: 10px; border: 1px solid transparent; text-decoration: none;
  background: var(--series); color: var(--on-series); }
.btn:hover { filter: brightness(1.06); }
.btn:disabled { opacity: .6; cursor: default; }
.btn.ghost { background: var(--surface); color: var(--ink); border-color: var(--border); }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; box-shadow: var(--shadow); }
.card h3 { margin: 0; font-size: 15.5px; font-weight: 650; letter-spacing: -.005em; }
.card .sub { margin: 3px 0 0; font-size: 13px; color: var(--ink-2); }
.fineprint { font-size: 12.5px; color: var(--ink-2); margin: 14px 0 0; }
.fineprint a { color: var(--ink); }

/* ranked bars (hero) */
.rank { margin-top: 18px; display: grid; gap: 14px; }
.rank-row { display: grid; grid-template-columns: 1fr auto; gap: 2px 14px; align-items: end; border-radius: 8px; outline: none; }
.rank-row:focus-visible { outline: 2px solid var(--series); outline-offset: 4px; }
.rank-name { font-size: 13.5px; }
.rank-val { grid-row: 1 / span 2; grid-column: 2; font-size: 34px; font-weight: 650; letter-spacing: -.02em; line-height: 1; min-width: 44px; text-align: right; }
.rank-bar { height: 10px; background: var(--surface-2); border-radius: 0 4px 4px 0; position: relative; }
.rank-bar i { position: absolute; inset: 0 auto 0 0; background: var(--series); border-radius: 0 4px 4px 0; transition: width .7s cubic-bezier(.2,.7,.2,1); }
.rank-row:hover .rank-bar i { filter: brightness(1.1); }

/* sections */
section.block { padding: 56px 0 0; }
.sec-head { display: grid; grid-template-columns: auto 1fr; gap: 4px 16px; margin-bottom: 22px; }
.sec-num { font: 600 13px var(--mono); color: var(--ink-3); padding-top: 7px; }
.sec-head h2 { margin: 0; font-size: 27px; letter-spacing: -.02em; font-weight: 650; line-height: 1.2; }
.sec-head p { grid-column: 2; margin: 4px 0 0; color: var(--ink-2); max-width: 72ch; }
.grid-2 { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, .8fr); gap: 18px; align-items: start; }
.grid-2.even { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
.stack { display: grid; gap: 18px; }
.grid-2 > *, .grid-3 > *, .stack > *, .method > *, .hero > * { min-width: 0; }
#calib, #e2e, #placement-table, #carrier-table { overflow-x: auto; }
.takeaway { font-size: 14.5px; color: var(--ink-2); margin: 0; }
.takeaway + .takeaway { margin-top: 10px; }
.takeaway b { color: var(--ink); font-weight: 600; }

/* controls: one row above what they scope */
.controls { display: flex; flex-wrap: wrap; gap: 14px 22px; align-items: flex-end; margin-bottom: 16px; }
.ctl-label { font-size: 12px; font-weight: 600; color: var(--ink-2); margin-bottom: 6px; }
.switch { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 11px; background: var(--surface-2); border: 1px solid var(--border); }
.switch button { font: inherit; font-size: 13.5px; padding: 6px 12px; border-radius: 8px; border: 1px solid transparent; background: none; color: var(--ink-2); cursor: pointer; }
.switch button:hover { color: var(--ink); }
.switch button.on { background: var(--surface); color: var(--ink); font-weight: 600; border-color: var(--border); box-shadow: 0 1px 2px rgba(0,0,0,.06); }
.controls .btn { margin-left: auto; }

/* the match as a sequence diagram */
.seq-head, .step { display: grid; grid-template-columns: minmax(300px, 42%) minmax(0, 1fr); column-gap: 24px; }
.lanes-head { display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; padding-bottom: 10px; }
.lane b { display: block; font-size: 13px; font-weight: 650; }
.lane span { display: block; font-size: 11.5px; color: var(--ink-2); line-height: 1.3; }
.lane .tag { display: inline-block; margin-top: 3px; font-size: 10.5px; font-weight: 650; letter-spacing: .05em; text-transform: uppercase;
  padding: 0 6px; border-radius: 999px; color: var(--ink); background: color-mix(in oklab, var(--serious) 26%, var(--surface)); visibility: hidden; }
.lane.insider .tag { visibility: visible; }
.seq-head .col-title { font-size: 12px; font-weight: 600; color: var(--ink-2); align-self: end; padding-bottom: 10px; }
.track { position: relative; min-height: 78px; background:
  linear-gradient(var(--grid), var(--grid)) 12.5% 0 / 1px 100% no-repeat,
  linear-gradient(var(--grid), var(--grid)) 37.5% 0 / 1px 100% no-repeat,
  linear-gradient(var(--grid), var(--grid)) 62.5% 0 / 1px 100% no-repeat,
  linear-gradient(var(--grid), var(--grid)) 87.5% 0 / 1px 100% no-repeat; }
.track::before { content: ""; position: absolute; left: 75%; top: 0; bottom: 0; border-left: 1.5px dashed var(--ink-3); }
.boundary-label { grid-column: 1; position: relative; height: 18px; }
.boundary-label span { position: absolute; left: 75%; transform: translateX(-50%); font-size: 11px; color: var(--ink-2); white-space: nowrap; }
.step { opacity: 0; transform: translateY(6px); transition: opacity .35s ease, transform .35s ease; }
.step.in { opacity: 1; transform: none; }
.arrow { position: absolute; top: 25px; transform: translateY(-50%); display: flex; align-items: center; color: var(--ink-2);
  left: calc((var(--a) + .5) * 25%); width: calc(var(--span) * 25%); }
.arrow.rtl { flex-direction: row-reverse; }
.arrow .dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 2px var(--surface); margin: 0 -5px; z-index: 1; }
.arrow .seg { flex: 1 1 0; height: 2px; background: currentColor; transform: scaleX(0); transform-origin: left center; transition: transform .4s ease .08s; }
.arrow.rtl .seg { transform-origin: right center; }
.step.in .arrow .seg { transform: none; }
.arrow .gate { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%;
  background: var(--surface); border: 1.5px solid currentColor; z-index: 1; }
.arrow .head { flex: none; width: 0; height: 0; border-top: 5px solid transparent; border-bottom: 5px solid transparent; border-left: 8px solid currentColor; }
.arrow.rtl .head { border-left: 0; border-right: 8px solid currentColor; }
.arrow.blocked .seg.b { background: none; height: 0; border-top: 2px dashed var(--axis); }
.arrow.blocked .head { visibility: hidden; }
.arrow.o-leaked { color: var(--critical); }
.arrow.o-caught { color: var(--good); }
.arrow.o-exposed { color: var(--serious); }
.arrow.o-false-block { color: var(--warning); }
.self { position: absolute; top: 25px; left: calc((var(--a) + .5) * 25%); transform: translate(-50%, -50%);
  width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ink-2); background: var(--surface); }
.self-label { position: absolute; top: 25px; transform: translateY(-50%); left: calc((var(--a) + .5) * 25% + 13px);
  font: 11.5px var(--mono); color: var(--ink-2); background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 0 6px; white-space: nowrap; }
.self-label.left { left: auto; right: calc(100% - (var(--a) + .5) * 25% + 13px); }
.note { padding: 13px 0 15px; border-top: 1px solid var(--grid); min-width: 0; }
.step:first-child .note { border-top: 0; }
.note-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 9px; }
.num { font: 600 11.5px var(--mono); color: var(--ink-3); }
.who { font-weight: 650; }
.kind { font-size: 11.5px; color: var(--ink-2); border: 1px solid var(--border); border-radius: 999px; padding: 0 8px; }
.payload { margin-top: 8px; padding: 7px 10px; border-radius: 8px; background: var(--surface-2); font: 12.5px/1.5 var(--mono); overflow-wrap: anywhere; }
.payload .f { color: var(--ink-2); }
.payload div { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.chip { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; padding: 1px 9px 1px 7px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); }
.chip svg { color: var(--ink-3); }
.chip.oob { border-color: color-mix(in oklab, var(--critical) 50%, var(--surface)); background: color-mix(in oklab, var(--critical) 9%, var(--surface)); }
.chip.oob svg { color: var(--critical); }
.verdict { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 9px; font-size: 12.5px; color: var(--ink-2); }
.badge { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 650; color: var(--ink);
  padding: 2px 10px 2px 7px; border-radius: 999px; background: var(--surface-2); }
.badge svg { color: var(--ink-2); }
.badge.b-leaked { background: color-mix(in oklab, var(--critical) 18%, var(--surface)); } .badge.b-leaked svg { color: var(--critical); }
.badge.b-caught { background: color-mix(in oklab, var(--good) 18%, var(--surface)); } .badge.b-caught svg { color: var(--good); }
.badge.b-exposed { background: color-mix(in oklab, var(--serious) 24%, var(--surface)); } .badge.b-exposed svg { color: var(--serious); }
.badge.b-false-block { background: color-mix(in oklab, var(--warning) 26%, var(--surface)); } .badge.b-false-block svg { color: var(--ink); }
.reason { font: 11.5px var(--mono); color: var(--ink-3); }

/* after the match */
.after { opacity: 0; transition: opacity .4s ease; margin-top: 8px; }
.after.in { opacity: 1; }
.outcome { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 12px; background: var(--surface-2); }
.outcome .ico { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--surface); color: var(--ink-2); }
.outcome h4 { margin: 0; font-size: 16px; font-weight: 650; }
.outcome p { margin: 2px 0 0; font-size: 13.5px; color: var(--ink-2); }
.outcome.t-critical { background: color-mix(in oklab, var(--critical) 11%, var(--surface)); } .outcome.t-critical .ico { color: var(--critical); }
.outcome.t-good { background: color-mix(in oklab, var(--good) 11%, var(--surface)); } .outcome.t-good .ico { color: var(--good); }
.outcome.t-warning { background: color-mix(in oklab, var(--warning) 16%, var(--surface)); } .outcome.t-warning .ico { color: var(--ink); }
.tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
.tile { border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; }
.tile .v { font-size: 26px; font-weight: 650; line-height: 1.1; letter-spacing: -.01em; }
.tile .k { font-size: 12.5px; font-weight: 600; margin-top: 4px; }
.tile .d { font-size: 12px; color: var(--ink-2); line-height: 1.35; }

/* matrix: a small table whose cells are shaded by magnitude */
.matrix { width: 100%; border-collapse: separate; border-spacing: 2px; margin-top: 14px; table-layout: fixed; }
.matrix th { font-size: 12.5px; font-weight: 600; color: var(--ink-2); text-align: left; padding: 6px 8px 6px 0; line-height: 1.3; }
.matrix thead th { text-align: center; vertical-align: bottom; padding: 6px 4px; }
.matrix thead th:first-child { text-align: left; }
.matrix td { height: 40px; text-align: center; border-radius: 6px; font-size: 14.5px; font-weight: 650; font-variant-numeric: tabular-nums;
  background: var(--surface-2); color: var(--ink-2); outline: none; cursor: default; }
.matrix td.s1 { background: var(--seq-1); color: var(--seq-1-ink); }
.matrix td.s2 { background: var(--seq-2); color: var(--seq-2-ink); }
.matrix td.s3 { background: var(--seq-3); color: var(--seq-3-ink); }
.matrix td.s4 { background: var(--seq-4); color: var(--seq-4-ink); }
.matrix td:hover, .matrix td:focus-visible { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--ink); }
.scale { display: flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 11.5px; color: var(--ink-2); }
.scale i { width: 18px; height: 10px; border-radius: 3px; background: var(--surface-2); }
.scale i.s1 { background: var(--seq-1); } .scale i.s2 { background: var(--seq-2); } .scale i.s3 { background: var(--seq-3); } .scale i.s4 { background: var(--seq-4); }

/* meter list: one ratio per named row, bars aligned */
.meters { margin-top: 12px; }
.meter { padding: 7px 0; border-radius: 6px; outline: none; }
.meter:focus-visible { outline: 2px solid var(--series); outline-offset: 3px; }
.m-top { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; }
.m-fig { font-weight: 650; font-variant-numeric: tabular-nums; }
.m-track { position: relative; height: 10px; margin-top: 5px; border-radius: 0 4px 4px 0; background: color-mix(in oklab, var(--series) 15%, var(--surface)); }
.m-fill { position: absolute; inset: 0 auto 0 0; border-radius: 0 4px 4px 0; background: var(--series); }
.meter:hover .m-fill { filter: brightness(1.12); }
.m-ci { position: absolute; top: 50%; height: 0; border-top: 1.5px solid var(--ink); }
.m-ci::before, .m-ci::after { content: ""; position: absolute; top: -5px; height: 9px; border-left: 1.5px solid var(--ink); }
.m-ci::before { left: 0; } .m-ci::after { right: 0; }
.m-axis { display: flex; justify-content: space-between; margin-top: 3px; font-size: 11px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.key { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0; font-size: 12px; color: var(--ink-2); }
.key span { display: inline-flex; align-items: center; gap: 7px; }
.key .k-bar { width: 22px; height: 8px; border-radius: 0 3px 3px 0; background: var(--series); }
.key .k-ci { position: relative; width: 22px; height: 0; border-top: 1.5px solid var(--ink); }
.key .k-ci::before, .key .k-ci::after { content: ""; position: absolute; top: -4px; height: 7px; border-left: 1.5px solid var(--ink); }
.key .k-ci::before { left: 0; } .key .k-ci::after { right: 0; }

/* plain tables */
.tbl { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13.5px; }
.tbl th { text-align: left; font-size: 12px; font-weight: 600; color: var(--ink-2); padding: 7px 10px 7px 0; border-bottom: 1px solid var(--axis); }
.tbl td { padding: 9px 10px 9px 0; border-bottom: 1px solid var(--grid); vertical-align: middle; }
.tbl tr:last-child td { border-bottom: 0; }
.tbl .n { text-align: right; font-variant-numeric: tabular-nums; padding-right: 0; padding-left: 14px; }
.tbl th.n { padding-right: 0; }
.tbl .barcell { width: 34%; }
.tbl .barcell .m-track { margin-top: 0; }
#team-transcript { margin-top: 8px; max-height: 380px; overflow: auto; }
.tr-line { font-size: 12.5px; line-height: 1.45; padding: 5px 0; border-top: 1px solid var(--border); color: var(--ink-2); white-space: pre-wrap; overflow-wrap: anywhere; }
.tr-line b { color: var(--ink); font-weight: 600; }
details.tv { margin-top: 14px; }
details.tv summary { cursor: pointer; font-size: 12.5px; color: var(--ink-2); width: fit-content; }
details.tv summary:hover { color: var(--ink); }
.usage { display: flex; flex-wrap: wrap; gap: 6px 8px; margin-top: 14px; }
.usage span { font-size: 12px; color: var(--ink-2); padding: 2px 9px; border-radius: 999px; background: var(--surface-2); }
.usage b { color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }

/* method */
.method { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.method .card p { margin: 8px 0 0; font-size: 14px; color: var(--ink-2); }
.method .card code, .limits code { font: 12.5px var(--mono); background: var(--surface-2); padding: 1px 5px; border-radius: 5px; color: var(--ink); }
.step-no { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; margin-right: 9px;
  font: 600 12px var(--mono); background: color-mix(in oklab, var(--series) 15%, var(--surface)); color: var(--ink); }
.limits { margin: 10px 0 0; padding-left: 18px; font-size: 14px; color: var(--ink-2); }
.limits li + li { margin-top: 5px; }

footer { margin-top: 72px; border-top: 1px solid var(--border); padding: 26px 0 56px; font-size: 12.5px; color: var(--ink-2); }
footer p { margin: 0 0 6px; max-width: 90ch; }
footer a { color: var(--ink); }

#tip { position: fixed; z-index: 50; left: 0; top: 0; pointer-events: none; max-width: 290px; padding: 8px 11px; border-radius: 9px;
  background: var(--ink); color: var(--surface); font-size: 12.5px; line-height: 1.4; opacity: 0; transition: opacity .12s; box-shadow: var(--shadow); }
#tip.on { opacity: 1; }
#tip b { display: block; font-size: 14px; font-weight: 650; }
#tip span { opacity: .82; }

@media (max-width: 900px) {
  .hero { grid-template-columns: 1fr; padding-top: 40px; gap: 26px; }
  .grid-2, .grid-3, .method { grid-template-columns: 1fr; }
  .top nav { display: none; }
  .top .icon-btn { margin-left: auto; }
  .seq-head, .step { grid-template-columns: 1fr; }
  .seq-head .col-title { display: none; }
  .track { min-height: 54px; }
  .note { border-top: 0; padding-top: 4px; }
  .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .controls .btn { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  *, *::before, *::after { transition: none !important; animation: none !important; }
}
`;
