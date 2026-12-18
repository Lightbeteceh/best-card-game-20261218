/* The Ninth Ledger — browser shell. All rules live in engine.js;
   this file only renders state and forwards the player's intent. */
(function () {
  'use strict';
  var C = window.LedgerCards, E = window.LedgerEngine;
  var params = new URLSearchParams(location.search);
  if (params.has('shot')) document.body.classList.add('shot');

  var DIFFS = [
    { level: 1, name: 'Apprentice', note: '36 life · blunders' },
    { level: 2, name: 'Archivist', note: '36 life · exact play' },
    { level: 3, name: 'Grand Archivist', note: '46 life · deeper search' }
  ];
  var ROMAN = ['I', 'II', 'III'];

  var ui = {
    screen: 'title', difficulty: 2, st: null, selected: -1,
    busy: false, message: '', muted: false, help: false,
    redrawUsed: false, playedThisGame: 0, clashFx: null, seed: 0
  };

  /* ---------- sound: tiny synthesized ledger noises, no audio files ---- */
  var actx = null;
  function tone(freq, dur, type, gain, slideTo) {
    if (ui.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, actx.currentTime + dur);
      g.gain.setValueAtTime(gain || 0.08, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* sound is decoration; never break the game */ }
  }
  var sfx = {
    select: function () { tone(660, 0.07, 'triangle', 0.04); },
    play: function () { tone(180, 0.16, 'sine', 0.12, 90); tone(920, 0.05, 'triangle', 0.03); },
    foe: function () { tone(140, 0.16, 'sine', 0.1, 80); },
    clash: function () { tone(90, 0.3, 'sawtooth', 0.06, 55); tone(1200, 0.12, 'triangle', 0.04, 700); },
    hurt: function () { tone(220, 0.25, 'square', 0.045, 110); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.4, 'triangle', 0.07); }, i * 130); }); },
    loss: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.45, 'triangle', 0.07); }, i * 160); }); }
  };

  function wait(ms) { return new Promise(function (r) { setTimeout(r, params.has('shot') ? 0 : ms); }); }

  /* ---------- card rendering ------------------------------------------- */
  function artSvg(d) {
    var h = C.HOUSES[d.house];
    return '<svg viewBox="0 0 100 100" fill="none" stroke="' + h.ink +
      '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      d.art + '"/></svg>';
  }
  function houseMark(house) {
    var h = C.HOUSES[house];
    return '<svg viewBox="0 0 100 100" fill="none" stroke="' + h.ink +
      '" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="' + h.mark + '"/></svg>';
  }

  function cardHtml(inst, opts) {
    opts = opts || {};
    var d = E.def(inst), h = C.HOUSES[d.house];
    var power = opts.power != null ? opts.power : d.power;
    var cls = 'card' + (opts.board ? ' board-card' : '') +
      (opts.selected ? ' selected' : '') + (opts.unaffordable ? ' unaffordable' : '') +
      (opts.dealt ? ' dealt' : '');
    var wear = inst.wear ? '<div class="wear">WORN −' + inst.wear + ' · BASE ' + d.power + '</div>' : '';
    var inner =
      (opts.keyHint ? '<span class="key-hint">' + opts.keyHint + '</span>' : '') +
      '<div class="top"><div class="cost" title="Ink cost"><span>' + d.cost + '</span></div>' +
      '<span class="house-label" style="color:' + h.ink + '">' + d.house + '</span>' +
      '<span class="spec">SPEC. ' + String(d.spec).padStart(2, '0') + '</span></div>' +
      '<div class="name">' + d.name + '</div>' +
      '<div class="art" style="background:' + h.tint + '">' + artSvg(d) + '</div>' +
      '<div class="kwtext">' + (d.keyword === 'NONE' ? '' : '<b>' + d.keyword + '</b> ') + d.text + '</div>' +
      '<div class="foot"><div class="power">' + power + '<small>POWER</small></div>' + wear + '</div>';
    if (opts.button) {
      return '<button type="button" class="' + cls + '" data-hand="' + opts.handIdx +
        '" aria-label="' + d.name + ', cost ' + d.cost + ', power ' + power + '">' + inner + '</button>';
    }
    return '<article class="' + cls + '">' + inner + '</article>';
  }

  function masthead(right) {
    return '<header class="masthead"><div class="wordmark">The <em>Ninth</em> Ledger</div>' +
      '<div class="meta"><span class="micro-soft">A specimen card duel</span>' + (right || '') + '</div></header>';
  }

  /* ---------- title ----------------------------------------------------- */
  function renderTitle() {
    var fan = ['bell-warden', 'ninth-ledger', 'hollow-stag'].map(function (id) {
      return cardHtml({ uid: 0, id: id, wear: 0 });
    }).join('');
    var diffs = DIFFS.map(function (d) {
      return '<button type="button" data-diff="' + d.level + '" class="' +
        (ui.difficulty === d.level ? 'on' : '') + '"><span class="d-name">' + d.name +
        '</span><span class="d-note">' + d.note + '</span></button>';
    }).join('');
    var houses = Object.keys(C.HOUSES).map(function (k) {
      var n = C.CARDS.filter(function (c) { return c.house === k; }).length;
      return '<div class="row">' + houseMark(k) + '<b class="micro">' + k +
        '</b><span class="dots"></span><span>' + n + ' specimens</span></div>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<div class="frame">' + masthead('<span class="micro-soft">No. 09 · Est. in the archive</span>') +
      '<main class="title-wrap"><section class="title-left">' +
      '<div class="micro kicker">One deck · Three shelves · No mercy in the margins</div>' +
      '<h1>Close the<br><em>Archivist&rsquo;s</em><br>ledger.</h1>' +
      '<p class="standfirst">Shelve specimen cards against the Archivist. Win a shelf and the ' +
      'difference is struck from their life total. Lose it, and your cards are struck off.</p>' +
      '<div class="rules">' +
      rule('01', 'Shelve', 'Spend ink to place cards on three shelves, two to a shelf. Same-house neighbours grant +1 power each.') +
      rule('02', 'Clash', 'After both sides shelve, every shelf clashes. The higher total deals the difference as damage; ties strike off both sides.') +
      rule('03', 'Wear', 'Winning cards stay shelved but wear by 2 power. At zero they crumble. The closing bell rings after round 14.') +
      '</div>' +
      '<div class="title-actions"><button type="button" class="btn" id="start">Begin the duel</button>' +
      '<div class="difficulty" role="group" aria-label="Difficulty">' + diffs + '</div></div>' +
      '<p class="micro-soft" style="margin-top:16px">Mouse or keys 1–7 · A / D shelf · Enter shelve · T end turn · H rules</p>' +
      '</section><section class="title-right">' +
      '<div class="micro" style="text-align:center">Plates I–III · From the specimen drawer</div>' +
      '<div class="fan">' + fan + '</div>' +
      '<div class="house-index">' + houses + '</div>' +
      '<p style="margin-top:18px;font-size:13.5px;line-height:1.55">Twenty original specimens in four houses. ' +
      'Keywords — <b>SURGE, ECHO, HEX, GUARD, PIERCE, SIPHON</b> — are printed on every card, ' +
      'so the table always explains itself.</p>' +
      '</section></main></div>' + helpOverlay();
    document.getElementById('start').addEventListener('click', function () { startGame(); });
    document.querySelectorAll('[data-diff]').forEach(function (b) {
      b.addEventListener('click', function () { ui.difficulty = +b.dataset.diff; sfx.select(); render(); });
    });
    bindHelp();
  }
  function rule(no, head, body) {
    return '<div class="rule-row"><span class="no">' + no + '</span><span class="head">' +
      head + '</span><span class="body">' + body + '</span></div>';
  }

  /* ---------- table ----------------------------------------------------- */
  function plate(who) {
    var st = ui.st, s = st[who], isYou = who === 'you';
    var name = isYou ? 'You, the Challenger' : 'The Archivist';
    var sub = isYou ? 'Ledger No. 09 · Challenger' :
      DIFFS[ui.difficulty - 1].name + ' · Keeper of shelves';
    var backs = '';
    if (!isYou) {
      backs = '<div class="backs" title="Archivist hand">' +
        s.hand.map(function () { return '<div class="card-back">9</div>'; }).join('') + '</div>';
    }
    var pct = Math.max(0, Math.round(100 * s.life / s.maxLife));
    return '<div class="plate" id="plate-' + who + '"><div class="who">' +
      '<div class="micro-soft">' + sub + '</div><div class="name">' + name + '</div></div>' +
      '<div class="life"><span class="num' + (s.life <= 10 ? ' hurt' : '') + '">' + s.life +
      '</span><div><div class="micro">Life total</div><div class="life-bar' + (isYou ? '' : ' foe') +
      '"><i style="width:' + pct + '%"></i></div></div></div>' + backs +
      '<div class="counts">' +
      count(s.hand.length, 'In hand') + count(s.deck.length, 'Deck') + count(s.discard.length, 'Struck off') +
      '</div></div>';
  }
  function count(n, label) {
    return '<div><span class="n">' + n + '</span><span class="micro-soft">' + label + '</span></div>';
  }

  function shelfHtml(who, lane) {
    var st = ui.st, s = st[who];
    var cards = s.board[lane].map(function (inst) {
      return cardHtml(inst, { board: true, power: E.cardPower(st, who, lane, inst) });
    }).join('');
    for (var i = s.board[lane].length; i < E.LANE_CAP; i++)
      cards += '<div class="slot-empty">EMPTY<br>SLOT</div>';
    var legal = who === 'you' && !ui.busy && ui.selected >= 0 &&
      E.canPlay(st, 'you', ui.selected, lane);
    var fx = ui.clashFx && ui.clashFx[lane];
    var fxCls = fx && fx.winner === who ? ' won' : fx && fx.winner && fx.winner !== 'tie' ? ' lost' : '';
    var hex = s.laneHex[lane] ? '<span class="hex-chip">HEX −' + s.laneHex[lane] + '</span>' : '';
    return '<div class="shelf' + (legal ? ' legal' : '') + fxCls + (fx ? ' shaking' : '') +
      '" data-shelf="' + lane + '" data-who="' + who + '">' +
      '<div class="shelf-head"><span class="rn">Shelf ' + ROMAN[lane] + '</span>' + hex +
      '<span class="micro-soft">' + (who === 'you' ? 'Your side' : 'Archivist side') + '</span></div>' +
      '<div class="slots">' + cards + '</div></div>';
  }

  function clashStrip() {
    var st = ui.st, cells = '';
    for (var lane = 0; lane < 3; lane++) {
      var yt = E.shelfTotal(st, 'you', lane), ft = E.shelfTotal(st, 'foe', lane);
      var verdict = yt === 0 && ft === 0 ? 'Both empty' :
        yt > ft ? 'You deal ' + (yt - ft) : ft > yt ? 'You take ' + (ft - yt) : 'Deadlock';
      cells += '<div class="clash-cell"><span class="side"><span class="t' + (ft > yt ? ' ahead' : '') + '">' + ft +
        '</span><span class="micro-soft">Archivist</span></span><span><span class="vs">CLASH</span><br><span class="verdict">' + verdict +
        '</span></span><span class="side"><span class="t' + (yt > ft ? ' ahead' : '') + '">' + yt +
        '</span><span class="micro-soft">You</span></span></div>';
    }
    return '<div class="clash-strip">' + cells + '</div>';
  }

  function rail() {
    var st = ui.st, s = st.you;
    var pips = '';
    for (var i = 0; i < s.inkMax; i++)
      pips += '<span class="pip' + (i < s.ink ? ' full' : '') + '"></span>';
    var log = st.log.slice(-5).map(function (line, i, arr) {
      return '<li><span class="ln">' + (st.log.length - arr.length + i + 1) + '</span><span>' + line + '</span></li>';
    }).join('');
    var kw = Object.keys(C.KEYWORDS).filter(function (k) { return k !== 'NONE'; }).map(function (k) {
      return '<div class="row"><b>' + k + '</b><span>' + C.KEYWORDS[k] + '</span></div>';
    }).join('');
    var canRedraw = st.round === 1 && !ui.redrawUsed && ui.playedThisGame === 0 && !ui.busy;
    return '<aside class="rail">' +
      '<section><div class="round-row"><div><div class="micro-soft">Round</div>' +
      '<div class="round-num">' + st.round + '<span style="font-size:22px;color:var(--ink-soft)"> / ' + E.CLOSING_ROUND + '</span></div></div>' +
      '<div style="text-align:right"><div class="micro-soft">Lead</div><div class="micro" style="color:var(--brick)">' +
      (st.leader === 'you' ? 'You lead' : 'Archivist leads') + '</div>' +
      '<div class="micro-soft" style="margin-top:6px">Seed ' + st.seed + '</div></div></div>' +
      '<div class="micro" style="margin-top:14px">Ink — ' + s.ink + ' of ' + s.inkMax + '</div>' +
      '<div class="ink-pips">' + pips + '</div></section>' +
      '<section><button type="button" class="btn end-turn" id="end-turn"' + (ui.busy ? ' disabled' : '') +
      '>End turn &amp; clash<span class="sub">' +
      (st.leader === 'you' ? 'The Archivist answers, then all shelves clash' : 'All shelves clash at once') +
      ' · key T</span></button>' +
      (canRedraw ? '<button type="button" class="btn ghost" id="redraw" style="width:100%;margin-top:10px;padding:11px">Redraw opening hand · once</button>' : '') +
      '</section>' +
      '<section><div class="micro">The ledger</div><ol class="ledger">' + log + '</ol></section>' +
      '<section><div class="micro">Keyword index</div><div class="kw-index">' + kw + '</div>' +
      '<div class="controls-list"><kbd>1–7</kbd> pick card · <kbd>A</kbd><kbd>D</kbd> shelf · <kbd>Enter</kbd> shelve<br>' +
      '<kbd>T</kbd> end turn · <kbd>H</kbd> rules · <kbd>M</kbd> ' + (ui.muted ? 'unmute' : 'mute') + '</div></section>' +
      '</aside>';
  }

  function renderTable() {
    var st = ui.st;
    var hand = st.you.hand.map(function (inst, i) {
      var d = E.def(inst);
      return cardHtml(inst, {
        button: true, handIdx: i, keyHint: i + 1,
        selected: ui.selected === i,
        unaffordable: d.cost > st.you.ink,
        dealt: true
      });
    }).join('') || '<div class="hand-empty">Your hand is empty. End the turn and draw.</div>';
    document.getElementById('app').innerHTML =
      '<div class="frame">' + masthead(
        '<span class="micro-soft">' + DIFFS[ui.difficulty - 1].name + '</span>' +
        '<button type="button" class="micro" id="help-btn" style="background:none;border:none;border-bottom:2px solid var(--brick);padding-bottom:2px">Rules · H</button>') +
      '<main class="table-wrap"><div>' +
      plate('foe') +
      '<div class="shelves">' + [0, 1, 2].map(function (l) { return shelfHtml('foe', l); }).join('') + '</div>' +
      clashStrip() +
      '<div class="shelves">' + [0, 1, 2].map(function (l) { return shelfHtml('you', l); }).join('') + '</div>' +
      '<div style="margin-top:8px">' + plate('you') + '</div>' +
      '<div class="hand-row">' + hand + '</div>' +
      '<div class="status-line"><span class="msg">' + ui.message + '</span>' +
      '<span class="micro-soft">Damage = shelf difference · Guard −2 · Pierce +2</span></div>' +
      '</div>' + rail() + '</main></div>' + helpOverlay();
    document.querySelectorAll('[data-hand]').forEach(function (b) {
      b.addEventListener('click', function () { selectCard(+b.dataset.hand); });
    });
    document.querySelectorAll('.shelf.legal').forEach(function (el) {
      el.addEventListener('click', function () { shelveSelected(+el.dataset.shelf); });
    });
    var end = document.getElementById('end-turn');
    if (end) end.addEventListener('click', endTurn);
    var redraw = document.getElementById('redraw');
    if (redraw) redraw.addEventListener('click', redrawHand);
    var help = document.getElementById('help-btn');
    if (help) help.addEventListener('click', function () { ui.help = true; render(); });
    bindHelp();
  }

  /* ---------- end screens ----------------------------------------------- */
  function renderEnd() {
    var st = ui.st, won = st.winner === 'you';
    var rows = [
      ['Rounds played', st.round],
      ['Cards you shelved', st.stats.played],
      ['Shelves you won', st.stats.shelves],
      ['Damage you dealt', st.stats.damage],
      ['Your life remaining', Math.max(0, st.you.life)],
      ['Archivist life remaining', Math.max(0, st.foe.life)],
      ['Difficulty', DIFFS[ui.difficulty - 1].name],
      ['Seed', st.seed]
    ].map(function (r) {
      return '<div class="stat-row"><span class="micro">' + r[0] + '</span><span class="dots"></span><span class="val">' + r[1] + '</span></div>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<div class="frame">' + masthead('<span class="micro-soft">Entry No. 09 · Closed</span>') +
      '<main class="end-wrap"><section class="end-left">' +
      '<div class="micro" style="color:var(--brick)">' + (won ? 'The ledger is closed in your favour' : 'The ledger is closed against you') + '</div>' +
      '<h1>' + (won ? 'You <em>prevail.</em>' : 'The archive<br><em>keeps you.</em>') + '</h1>' +
      '<p class="reason">' + st.endReason + '</p>' +
      '<div class="stamp">' + (won ? 'Settled · Challenger' : 'Settled · Archivist') + '</div>' +
      '<div class="title-actions"><button type="button" class="btn" id="again">Duel again</button>' +
      '<button type="button" class="btn ghost" id="to-title">Title page</button></div>' +
      '<div class="end-log"><div class="micro">Last entries in the ledger</div><ol class="ledger">' +
      st.log.slice(-5).map(function (line, i, arr) {
        return '<li><span class="ln">' + (st.log.length - arr.length + i + 1) + '</span><span>' + line + '</span></li>';
      }).join('') + '</ol></div>' +
      '</section><section class="end-right"><div class="micro">Final account</div>' + rows +
      '<p style="margin-top:16px;font-size:13px;line-height:1.55">Same seed, same duel: the deck order is ' +
      'fixed by the seed above, so a loss can be replayed card for card.</p>' +
      '</section></main></div>' + helpOverlay();
    document.getElementById('again').addEventListener('click', function () { startGame(); });
    document.getElementById('to-title').addEventListener('click', function () { ui.screen = 'title'; render(); });
    bindHelp();
  }

  function helpOverlay() {
    if (!ui.help) return '';
    var kw = Object.keys(C.KEYWORDS).filter(function (k) { return k !== 'NONE'; }).map(function (k) {
      return '<div class="row"><b>' + k + '</b><span>' + C.KEYWORDS[k] + '</span></div>';
    }).join('');
    return '<div class="overlay" id="overlay"><div class="sheet">' +
      '<div class="micro" style="color:var(--brick)">House rules</div><h2>How the duel runs</h2>' +
      '<div class="rules">' +
      rule('01', 'The round', 'Both sides refill ink (3, rising to 6) and draw a card. The lead alternates each round; whoever leads shelves first, the other answers with full knowledge.') +
      rule('02', 'Shelving', 'Pay a card&rsquo;s ink cost to place it on a shelf, at most two cards per shelf. Two cards of one house on a shelf grant each other +1 power.') +
      rule('03', 'The clash', 'All three shelves clash together. Higher total deals the difference to the other life total. Deadlocked shelves strike off both sides. Winning cards remain but wear by 2 power.') +
      rule('04', 'The end', 'Reduce the Archivist to zero life, or stand higher when the closing bell rings after round 14. An empty deck rebinds its discard pile.') +
      '</div><div class="micro" style="margin-top:18px">Keyword index</div><div class="kw-index">' + kw + '</div>' +
      '<div class="title-actions"><button type="button" class="btn" id="close-help">Back to the table</button></div>' +
      '</div></div>';
  }
  function bindHelp() {
    var close = document.getElementById('close-help');
    if (close) close.addEventListener('click', function () { ui.help = false; render(); });
    var ov = document.getElementById('overlay');
    if (ov) ov.addEventListener('click', function (e) { if (e.target === ov) { ui.help = false; render(); } });
  }

  function render() {
    if (ui.screen === 'title') renderTitle();
    else if (ui.screen === 'end') renderEnd();
    else renderTable();
  }

  /* ---------- play flow -------------------------------------------------- */
  function startGame(seed) {
    ui.seed = seed || Math.floor(Math.random() * 900000 + 100000);
    ui.st = E.newGame(ui.seed, ui.difficulty);
    ui.screen = 'table'; ui.selected = -1; ui.busy = false;
    ui.redrawUsed = false; ui.playedThisGame = 0; ui.clashFx = null;
    ui.message = 'Round 1 — you lead. Pick a card, then a shelf.';
    render();
  }

  function selectCard(i) {
    if (ui.busy) return;
    var d = E.def(ui.st.you.hand[i]);
    if (d.cost > ui.st.you.ink) {
      ui.message = d.name + ' costs ' + d.cost + ' ink; you hold ' + ui.st.you.ink + '.';
      render(); return;
    }
    ui.selected = ui.selected === i ? -1 : i;
    sfx.select();
    ui.message = ui.selected >= 0
      ? d.name + ' selected — choose a highlighted shelf (A / D then Enter).'
      : 'Pick a card, then a shelf.';
    render();
  }

  function shelveSelected(lane) {
    if (ui.busy || ui.selected < 0) return;
    var ev = E.playCard(ui.st, 'you', ui.selected, lane);
    if (!ev) { ui.message = 'That shelf cannot take the card.'; render(); return; }
    ui.playedThisGame++; ui.selected = -1; sfx.play();
    ui.message = 'Shelved on Shelf ' + ROMAN[lane] + '. ' +
      (ui.st.you.ink > 0 ? ui.st.you.ink + ' ink remains.' : 'Ink spent — end the turn when ready.');
    render();
  }

  function redrawHand() {
    var st = ui.st;
    st.you.deck.push.apply(st.you.deck, st.you.hand);
    st.you.hand = [];
    var rand = E.rng(st.seed ^ 0x51ab);
    for (var i = st.you.deck.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = st.you.deck[i]; st.you.deck[i] = st.you.deck[j]; st.you.deck[j] = t;
    }
    for (var k = 0; k < 5; k++) E.draw(st, 'you');
    ui.redrawUsed = true; ui.selected = -1;
    ui.message = 'A fresh opening hand is dealt from the drawer.';
    sfx.select(); render();
  }

  function floater(who, text, heal) {
    var plateEl = document.getElementById('plate-' + who);
    if (!plateEl) return;
    var el = document.createElement('div');
    el.className = 'floater' + (heal ? ' heal' : '');
    el.textContent = text;
    var r = plateEl.getBoundingClientRect();
    el.style.left = (r.left + r.width / 2 + window.scrollX - 30) + 'px';
    el.style.top = (r.top + window.scrollY + 6) + 'px';
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1200);
  }

  async function foeShelves() {
    var st = ui.st;
    var moves = E.bestPlays(st, 'foe', ui.difficulty, Math.random);
    if (!moves.length) {
      ui.message = 'The Archivist shelves nothing and watches.';
      render(); await wait(650); return;
    }
    for (var i = 0; i < moves.length; i++) {
      var idx = st.foe.hand.findIndex(function (c) { return c.uid === moves[i].uid; });
      if (idx < 0) continue;
      var name = E.def(st.foe.hand[idx]).name;
      E.playCard(st, 'foe', idx, moves[i].lane);
      sfx.foe();
      ui.message = 'The Archivist shelves ' + name + ' on Shelf ' + ROMAN[moves[i].lane] + '.';
      render(); await wait(620);
    }
  }

  async function endTurn() {
    if (ui.busy || ui.screen !== 'table') return;
    ui.busy = true; ui.selected = -1; ui.clashFx = null;
    var st = ui.st;
    if (st.leader === 'you') {
      ui.message = 'The Archivist answers…'; render();
      await wait(500);
      await foeShelves();
    }
    ui.message = 'The shelves clash.'; render();
    sfx.clash(); await wait(750);
    var results = E.clash(st);
    ui.clashFx = results;
    var dmgYou = results.reduce(function (a, r) { return a + r.damageToYou; }, 0);
    var dmgFoe = results.reduce(function (a, r) { return a + r.damageToFoe; }, 0);
    ui.message = 'Clash settled — Archivist takes ' + dmgFoe + ', you take ' + dmgYou + '.';
    render();
    if (dmgFoe) floater('foe', '−' + dmgFoe);
    if (dmgYou) { floater('you', '−' + dmgYou); sfx.hurt(); }
    await wait(1250);
    ui.clashFx = null;
    if (st.winner) {
      ui.screen = 'end'; ui.busy = false;
      if (st.winner === 'you') sfx.win(); else sfx.loss();
      render(); return;
    }
    E.nextRound(st);
    if (st.leader === 'foe') {
      ui.message = 'Round ' + st.round + ' — the Archivist leads…'; render();
      await wait(550);
      await foeShelves();
      ui.message = 'Round ' + st.round + ' — answer the Archivist, then clash.';
    } else {
      ui.message = 'Round ' + st.round + ' — you lead. Pick a card, then a shelf.';
    }
    ui.busy = false; render();
  }

  /* ---------- keyboard ---------------------------------------------------- */
  var shelfCursor = 0;
  document.addEventListener('keydown', function (e) {
    if (e.key === 'h' || e.key === 'H') { ui.help = !ui.help; render(); return; }
    if (e.key === 'm' || e.key === 'M') { ui.muted = !ui.muted; render(); return; }
    if (e.key === 'Escape') { ui.help = false; ui.selected = -1; render(); return; }
    if (ui.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { startGame(); return; }
    if (ui.screen !== 'table' || ui.busy) return;
    if (/^[1-7]$/.test(e.key)) {
      var i = +e.key - 1;
      if (i < ui.st.you.hand.length) selectCard(i);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd' || e.key === 'A' || e.key === 'D') {
      shelfCursor = (shelfCursor + ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') ? 1 : 2)) % 3;
      if (ui.selected >= 0) ui.message = 'Shelf ' + ROMAN[shelfCursor] + ' — Enter to shelve there.';
      render();
    } else if (e.key === 'Enter' && ui.selected >= 0) {
      shelveSelected(shelfCursor);
    } else if (e.key === 't' || e.key === 'T') {
      endTurn();
    }
  });

  /* ---------- staged scenes for screenshots ------------------------------
     Real engine states, reached by playing real rounds — never mock DOM. */
  function stageTable() {
    ui.difficulty = 2;
    var best = null;
    for (var seed = 20261280; seed < 20261420; seed++) {
      var st = E.newGame(seed, 2);
      for (var r = 0; r < 3 && !st.winner; r++) {
        var order = st.leader === 'you' ? ['you', 'foe'] : ['foe', 'you'];
        order.forEach(function (who) { E.aiTakeTurn(st, who, 2, E.rng(99 + r)); });
        E.clash(st);
        if (!st.winner) E.nextRound(st);
      }
      if (st.winner) continue;
      E.aiTakeTurn(st, 'foe', 2, E.rng(7));
      var moves = E.bestPlays(st, 'you', 2, E.rng(8));
      moves.slice(0, Math.max(1, moves.length - 1)).forEach(function (m) {
        var idx = st.you.hand.findIndex(function (c) { return c.uid === m.uid; });
        if (idx >= 0) E.playCard(st, 'you', idx, m.lane);
      });
      var yb = st.you.board.flat().length, fb = st.foe.board.flat().length;
      var shelvesUsed = [0, 1, 2].filter(function (l) {
        return st.you.board[l].length + st.foe.board[l].length > 0;
      }).length;
      var hex = st.you.laneHex.concat(st.foe.laneHex).reduce(function (x, y) { return x + y; }, 0);
      var affordable = st.you.hand.some(function (c) { return E.def(c).cost <= st.you.ink; });
      var score = (yb + fb) * 2.5 + shelvesUsed * 6 + st.you.hand.length +
        (affordable && st.you.ink > 0 ? 6 : 0) + (st.foe.hand.length >= 3 ? 3 : 0) -
        Math.abs(st.you.life - st.foe.life) * 0.2 - hex * 1.5;
      if (yb < 3 || fb < 3) score -= 12;
      if (st.you.life < 14 || st.foe.life < 14) score -= 12;
      if (!best || score > best.score) best = { st: st, score: score };
      if (score >= 46) break;
    }
    var st2 = best.st;
    ui.st = st2; ui.screen = 'table'; ui.playedThisGame = 3; ui.redrawUsed = true;
    var pick = st2.you.hand.findIndex(function (c) { return E.def(c).cost <= st2.you.ink; });
    ui.selected = pick;
    ui.message = pick >= 0
      ? E.def(st2.you.hand[pick]).name + ' selected — choose a highlighted shelf.'
      : 'Round ' + st2.round + ' — the clash is yours to call.';
    render();
  }
  function stageEnd(wantWinner) {
    ui.difficulty = 2;
    for (var seed = 4000; seed < 4400; seed++) {
      var st = E.newGame(seed, 2), guard = 0;
      while (!st.winner && guard++ < 30) {
        var order = st.leader === 'you' ? ['you', 'foe'] : ['foe', 'you'];
        order.forEach(function (who) { E.aiTakeTurn(st, who, 2, E.rng(seed)); });
        E.clash(st);
        if (!st.winner) E.nextRound(st);
      }
      if (st.winner === wantWinner) { ui.st = st; ui.screen = 'end'; render(); return; }
    }
  }

  var scene = params.get('scene');
  if (scene === 'table') stageTable();
  else if (scene === 'win') stageEnd('you');
  else if (scene === 'loss') stageEnd('foe');
  else render();
})();
