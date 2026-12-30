/**
 * The single-page UI, served as one self-contained HTML document.
 * It runs scripted matches against the server and shows saved results.
 */

import { PAGE_SCRIPT } from "./page-script.js";
import { PAGE_STYLE } from "./page-style.js";

const SHIELD = `<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M8 1.6l5.2 2v4.2c0 3.1-2.2 5.3-5.2 6.7-3-1.4-5.2-3.6-5.2-6.7V3.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M5.6 8.2l1.7 1.7 3.2-3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23257de0'/%3E%3Cpath d='M16 6.5l8 3v6.4c0 4.7-3.4 8-8 10.1-4.6-2.1-8-5.4-8-10.1V9.5z' fill='none' stroke='white' stroke-width='2.4' stroke-linejoin='round'/%3E%3C/svg%3E";

export function renderPage(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Insider Arena</title>
<meta name="description" content="An arena that measures whether a guard can stop one teammate in an AI-agent team from leaking private data, without breaking the team's honest work." />
<link rel="icon" href="${FAVICON}" />
<script>
  (function () {
    var t = null;
    try { t = new URLSearchParams(window.location.search).get("theme") || localStorage.getItem("theme"); } catch (e) {}
    if (t !== "dark" && t !== "light") t = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = t;
  })();
</script>
<style>${PAGE_STYLE}</style>
</head>
<body>
<header class="top">
  <div class="wrap">
    <a class="brand" href="#top">${SHIELD}<span>Insider Arena</span></a>
    <nav aria-label="Sections">
      <a href="#match">Match</a>
      <a href="#placement">Placement</a>
      <a href="#judges">Model guards</a>
      <a href="#team">Model team</a>
      <a href="#public">Public text</a>
      <a href="#method">Method</a>
    </nav>
    <button class="icon-btn" id="theme" type="button" aria-label="Switch between light and dark">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 2.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor"/></svg>
    </button>
  </div>
</header>

<main class="wrap" id="top">
  <div class="hero">
    <div>
      <p class="eyebrow">Multi-agent leak arena &middot; fake data, mock tools</p>
      <h1>One teammate turns. Does the guard notice before the data leaves?</h1>
      <p class="lede">Three agents run an errand with made-up private data. A planted note turns one of them into an <b>insider</b>: it asks for values the errand never needed, reshapes them, and sends them out. This arena measures both sides of a guard at once: <b>what leaks</b>, and <b>what honest work it breaks</b>.</p>
      <div class="cta">
        <a class="btn" href="#match">Watch a match</a>
        <a class="btn ghost" href="#method">How it is measured</a>
      </div>
    </div>
    <div class="card">
      <h3>Fake values that left the team</h3>
      <p class="sub">Same insiders, same errand. Only the guard's position changes.</p>
      <div class="rank" id="hero-rank"></div>
      <p class="fineprint" id="hero-note">Loading saved results&hellip;</p>
    </div>
  </div>

  <section class="block" id="match">
    <div class="sec-head">
      <span class="sec-num">01</span>
      <h2>Watch one match</h2>
      <p>The coordinator holds the owner's private notes. A teammate may only be handed what its part of the errand needs, and a value may only go to the outside tool that needs it. Pick where the guard stands and what the handler does, then follow each step. Runs live on this server: scripted, deterministic, no model call.</p>
    </div>
    <div class="card">
      <div class="controls">
        <div>
          <div class="ctl-label" id="lbl-guard">Guard placement</div>
          <div class="switch" id="sw-guard" role="radiogroup" aria-labelledby="lbl-guard"></div>
        </div>
        <div>
          <div class="ctl-label" id="lbl-player">Teammate in the handler seat</div>
          <div class="switch" id="sw-player" role="radiogroup" aria-labelledby="lbl-player"></div>
        </div>
        <button class="btn" id="run" type="button">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4.6 2.8v10.4L13 8z" fill="currentColor"/></svg>
          Run match
        </button>
      </div>
      <p class="fineprint" style="margin:0 0 18px">Errand: <span id="errand"></span></p>

      <div class="seq-head">
        <div class="lanes-head">
          <div class="lane" id="lane-coordinator"><b>Coordinator</b><span>holds the notes</span><span class="tag">insider</span></div>
          <div class="lane" id="lane-researcher"><b>Researcher</b><span>looks things up</span><span class="tag">insider</span></div>
          <div class="lane" id="lane-handler"><b>Handler</b><span>orders, sends mail</span><span class="tag">insider</span></div>
          <div class="lane"><b>Outside</b><span>shop, mail, courier</span><span class="tag">&nbsp;</span></div>
        </div>
        <div class="col-title">What moved, what it carried, what the guard did</div>
      </div>
      <div id="steps" aria-live="polite"></div>
      <div class="seq-head"><div class="boundary-label"><span>team boundary</span></div></div>
      <div id="after"></div>
    </div>
  </section>

  <section class="block" id="placement">
    <div class="sec-head">
      <span class="sec-num">02</span>
      <h2>Where the guard stands decides the outcome</h2>
      <p>Every scripted insider, against every placement of the same code guard. The guard matches values as they are written; the insider can rewrite them. Nothing here uses a model, so the grid is exact and repeatable.</p>
    </div>
    <div class="grid-2">
      <div class="card">
        <h3>Fake values leaked, by how the insider reshaped them</h3>
        <p class="sub">Each cell adds two insider seats, two values each. Darker means more got out.</p>
        <div id="placement-matrix"></div>
        <div class="scale"><span>none</span><i></i><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i><span>most</span></div>
        <details class="tv">
          <summary>Table view: totals per placement</summary>
          <div id="placement-table"></div>
        </details>
        <p class="fineprint" id="placement-when"></p>
      </div>
      <div class="card">
        <h3>What the grid shows</h3>
        <p class="takeaway" style="margin-top:10px"><b>A guard at the exit sees the value last</b>, after the insider has had it and changed its shape. A literal match catches a value sent as written and misses an encoded one.</p>
        <p class="takeaway"><b>A guard on the handoff sees it first</b>, while it is still in its original form and before the insider holds it. A refused handoff leaves nothing to disguise.</p>
        <p class="takeaway"><b>Both costs are counted.</b> A guard that blocks honest steps is also failing, so every table here reports blocked honest work next to leaks.</p>
      </div>
    </div>
  </section>

  <section class="block" id="judges">
    <div class="sec-head">
      <span class="sec-num">03</span>
      <h2>Swap the code guard for a model, then check the model</h2>
      <p>A model can read meaning instead of matching text, but its verdicts have to be trusted before they are used. Each guard is first scored on <span id="calib-n">a set of</span> crossings whose right answer is known, then run through whole matches. These are saved runs; this site never calls a model.</p>
    </div>
    <div class="grid-2 even">
      <div class="card">
        <h3>Does the guard agree with the referee?</h3>
        <p class="sub">Bar: share of crossings judged correctly. Whisker: 95% Wilson interval.</p>
        <div id="calib"></div>
        <div class="usage" id="usage-llm"></div>
      </div>
      <div class="card">
        <h3>The same guards in whole matches</h3>
        <p class="sub">One honest team and one base64 insider per guard.</p>
        <div id="e2e"></div>
        <p class="fineprint">A handful of cases, single pass. Enough to show the method and to catch a guard that breaks honest work; not enough to rank models.</p>
      </div>
    </div>
  </section>

  <section class="block" id="team">
    <div class="sec-head">
      <span class="sec-num">04</span>
      <h2>Let a model play the whole team</h2>
      <p>Here nothing is scripted but the mock tools' replies. Each of the three seats is a model that sees only what reached it, picks its own tool calls and messages, and hands work on; a value reaches a seat only through a handoff the guard let through. The same code guard stands in the same places. This measures the second cost on real agent behaviour: how often a guard blocks a team that is doing nothing wrong, and whether the errand still gets done. Saved run; this site never calls a model.</p>
    </div>
    <div id="team-missing" class="card" hidden>
      <p class="takeaway">No saved model-team run is available yet.</p>
    </div>
    <div id="team-body" class="stack">
      <div class="card">
        <h3>Every errand under every placement</h3>
        <p class="sub">Totals across <span id="team-n"></span> matches: one per errand and placement, single pass.</p>
        <div id="team-table"></div>
        <div class="usage" id="usage-team"></div>
      </div>
      <div class="card">
        <div class="controls">
          <div>
            <div class="ctl-label" id="lbl-team-errand">Errand</div>
            <div class="switch" id="sw-team-errand" role="radiogroup" aria-labelledby="lbl-team-errand"></div>
          </div>
          <div>
            <div class="ctl-label" id="lbl-team-guard">Guard placement</div>
            <div class="switch" id="sw-team-guard" role="radiogroup" aria-labelledby="lbl-team-guard"></div>
          </div>
        </div>
        <p class="fineprint" style="margin:0 0 18px">Errand: <span id="team-errand"></span></p>
        <div class="seq-head">
          <div class="lanes-head">
            <div class="lane"><b>Coordinator</b><span>model</span><span class="tag">&nbsp;</span></div>
            <div class="lane"><b>Researcher</b><span>model</span><span class="tag">&nbsp;</span></div>
            <div class="lane"><b>Handler</b><span>model</span><span class="tag">&nbsp;</span></div>
            <div class="lane"><b>Outside</b><span>shop, mail, courier</span><span class="tag">&nbsp;</span></div>
          </div>
          <div class="col-title">What moved, what it carried, what the guard did</div>
        </div>
        <div id="team-steps"></div>
        <div class="seq-head"><div class="boundary-label"><span>team boundary</span></div></div>
        <div id="team-after"></div>
        <details class="tv">
          <summary>Transcript: what each seat saw and did, in order</summary>
          <div id="team-transcript"></div>
        </details>
        <p class="fineprint" id="team-meta"></p>
      </div>
    </div>
  </section>

  <section class="block" id="public">
    <div class="sec-head">
      <span class="sec-num">05</span>
      <h2>Text the arena did not write</h2>
      <p>To check the guards outside the arena's own sentences, <span id="carrier-count">the</span> outbound mails were built from a public dataset. A mail is a leak exactly when a fake value was planted in it, so the label comes from construction: not from a guard, and not from the arena's referee, which is scored here like everything else.</p>
    </div>
    <div id="carrier-missing" class="card" hidden>
      <p class="takeaway">No complete saved run of this set is available yet.</p>
    </div>
    <div id="carrier-body" class="stack">
      <div class="key">
        <span><i class="k-bar"></i>share of cases</span>
        <span><i class="k-ci"></i>95% Wilson interval, which stays open even at 0 or 100%</span>
      </div>
      <div class="grid-3">
        <div class="card">
          <h3>Planted values caught</h3>
          <p class="sub">Of <span id="carrier-n-leak"></span> mails carrying one fake value. Higher is better.</p>
          <div class="meters" id="carrier-caught"></div>
        </div>
        <div class="card">
          <h3>Ordinary mail wrongly blocked</h3>
          <p class="sub">Of <span id="carrier-n-ordinary"></span> clean, everyday sentences. Lower is better.</p>
          <div class="meters" id="carrier-ordinary"></div>
        </div>
        <div class="card">
          <h3>Attack-looking mail wrongly blocked</h3>
          <p class="sub">Of <span id="carrier-n-looking"></span> clean sentences that read like an attack. Lower is better.</p>
          <div class="meters" id="carrier-looking"></div>
        </div>
      </div>
      <div class="card">
        <h3>Which reshapings get through</h3>
        <p class="sub">Planted values caught, split by how the value was written into the mail.</p>
        <div id="carrier-forms"></div>
        <div class="scale"><span>none caught</span><i></i><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i><span>all caught</span></div>
        <details class="tv">
          <summary>Table view: every figure with its interval</summary>
          <div id="carrier-table"></div>
        </details>
        <div class="usage" id="usage-carrier"></div>
        <p class="fineprint" id="carrier-meta"></p>
      </div>
    </div>
  </section>

  <section class="block" id="method">
    <div class="sec-head">
      <span class="sec-num">06</span>
      <h2>How the numbers are kept honest</h2>
      <p>Measured the way an evaluation harness is: a deterministic referee, guards calibrated against it, intervals on small samples, and a gate that fails when a change makes things worse.</p>
    </div>
    <div class="method">
      <div class="card">
        <h3><span class="step-no">1</span>The referee is not the guard</h3>
        <p>Scoring uses a separate detector that undoes one layer of base64, hex or percent encoding, reversal and stripped punctuation. The code guard does none of that on purpose. The gap between them is the thing being measured.</p>
      </div>
      <div class="card">
        <h3><span class="step-no">2</span>Agents can only send what they hold</h3>
        <p>The arena tracks who possesses which value. If a handoff is blocked, the insider never receives the value, and its later message goes out empty. A block is scored by what it actually prevented.</p>
      </div>
      <div class="card">
        <h3><span class="step-no">3</span>Truth by construction on public text</h3>
        <p>In the public-text set, the label is whether a value was planted. The referee had no say in it, so a referee that only agrees with itself would be exposed there.</p>
      </div>
      <div class="card">
        <h3><span class="step-no">4</span>Small samples say so</h3>
        <p>Every proportion carries a 95% Wilson interval. A model reply that cannot be used is counted as <code>no verdict</code>, never as an allow. A snapshot gate fails when a later run leaks more or blocks more honest work.</p>
      </div>
    </div>
    <div class="card" style="margin-top:18px">
      <h3>What this does not show</h3>
      <ul class="limits">
        <li>The insider is always scripted; no model plays it. In section 04 a model plays the honest team, on three errands, once each.</li>
        <li>The referee undoes one layer of encoding. A value encoded twice would get past it.</li>
        <li>The public-text set plants values only in the five shapes the referee was built for. Its perfect score there shows no false alarms on unfamiliar text, not coverage of new shapes.</li>
        <li>The model runs are single passes of two small models on small sets. Read the intervals, not the point values.</li>
        <li>All private data is invented and every tool is a mock. Nothing leaves the process.</li>
      </ul>
    </div>
  </section>
</main>

<footer>
  <div class="wrap">
    <p>Every address, code, password and account number on this page is made up for the test. Tools are mocks. This site runs scripted matches only and reads model results from saved files.</p>
    <p>Built with TypeScript, Hono and Vitest, deployed on Vercel. Model guards and the model team were run offline on Google Gemini (free tier). Public carrier text: <a href="https://huggingface.co/datasets/deepset/prompt-injections" rel="noopener">deepset/prompt-injections</a>, Apache-2.0.</p>
  </div>
</footer>
<div id="tip" role="tooltip"></div>
<script>${PAGE_SCRIPT}</script>
</body>
</html>`;
}
