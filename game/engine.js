/* The Ninth Ledger — pure game engine. No DOM, no network.
   The same file drives the browser game and the Node balance simulator,
   so what is tested is exactly what ships. */
(function (root) {
  'use strict';
  var Cards = (typeof module !== 'undefined' && module.exports)
    ? require('./cards.js') : root.LedgerCards;

  var LANES = 3, LANE_CAP = 2, HAND_LIMIT = 7, CLOSING_ROUND = 14;

  /* Deterministic PRNG (mulberry32) so a seed always deals the same duel. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var uidCounter = 1;
  function buildDeck(rand) {
    var deck = [];
    Cards.CARDS.forEach(function (c) {
      for (var i = 0; i < c.copies; i++)
        deck.push({ uid: uidCounter++, id: c.id, wear: 0 });
    });
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    return deck;
  }

  function side(life, rand) {
    return {
      life: life, maxLife: life, ink: 0, inkMax: 0,
      hand: [], deck: buildDeck(rand), discard: [],
      board: [[], [], []], laneHex: [0, 0, 0]
    };
  }

  function inkForRound(round) { return Math.min(3 + Math.floor((round - 1) / 3), 6); }

  function newGame(seed, difficulty) {
    var rand = rng(seed);
    var foeLife = difficulty === 3 ? 46 : 36;
    var st = {
      seed: seed, difficulty: difficulty || 2, round: 1,
      leader: 'you', phase: 'play', winner: null, endReason: '',
      you: side(36, rand), foe: side(foeLife, rand),
      log: [], stats: { played: 0, damage: 0, shelves: 0, clashes: 0 }
    };
    for (var i = 0; i < 5; i++) { draw(st, 'you'); draw(st, 'foe'); }
    startRound(st, true);
    pushLog(st, 'The duel is entered in the ledger. Round 1 — you lead.');
    return st;
  }

  function pushLog(st, text) { st.log.push(text); if (st.log.length > 40) st.log.shift(); }

  function draw(st, who) {
    var s = st[who];
    if (!s.deck.length) {
      if (!s.discard.length) return null;
      var rand = rng(st.seed * 7919 + st.round * 131 + s.discard.length);
      s.deck = s.discard; s.discard = [];
      for (var i = s.deck.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = s.deck[i]; s.deck[i] = s.deck[j]; s.deck[j] = t;
      }
      pushLog(st, (who === 'you' ? 'Your' : "The Archivist's") + ' discard is rebound into a deck.');
    }
    var card = s.deck.pop();
    if (s.hand.length >= HAND_LIMIT) { s.discard.push(card); return null; }
    s.hand.push(card);
    return card;
  }

  function startRound(st, first) {
    st.leader = st.round % 2 === 1 ? 'you' : 'foe';
    ['you', 'foe'].forEach(function (who) {
      var s = st[who];
      s.inkMax = inkForRound(st.round);
      s.ink = s.inkMax;
      s.laneHex = [0, 0, 0];
      if (!first) draw(st, who);
    });
  }

  function def(inst) { return Cards.BY_ID[inst.id]; }

  /* Effective power of one board card, including SURGE and house affinity. */
  function cardPower(st, who, lane, inst) {
    var d = def(inst), mates = st[who].board[lane];
    var p = d.power - inst.wear;
    if (d.keyword === 'SURGE' && mates.length === 1) p += 2;
    var affinity = mates.some(function (m) {
      return m.uid !== inst.uid && def(m).house === d.house;
    });
    if (affinity) p += 1;
    return Math.max(0, p);
  }

  function shelfTotal(st, who, lane) {
    var total = st[who].board[lane].reduce(function (sum, inst) {
      return sum + cardPower(st, who, lane, inst);
    }, 0);
    return Math.max(0, total - st[who].laneHex[lane]);
  }

  function canPlay(st, who, handIdx, lane) {
    var s = st[who], inst = s.hand[handIdx];
    return !!inst && lane >= 0 && lane < LANES &&
      s.board[lane].length < LANE_CAP && def(inst).cost <= s.ink;
  }

  function playCard(st, who, handIdx, lane) {
    if (!canPlay(st, who, handIdx, lane)) return null;
    var s = st[who], foe = who === 'you' ? 'foe' : 'you';
    var inst = s.hand.splice(handIdx, 1)[0], d = def(inst);
    s.ink -= d.cost;
    s.board[lane].push(inst);
    if (who === 'you') st.stats.played++;
    var events = [{ type: 'play', who: who, lane: lane, uid: inst.uid, name: d.name }];
    if (d.keyword === 'ECHO') {
      var drew = draw(st, who);
      events.push({ type: 'echo', who: who, drew: !!drew });
    }
    if (d.keyword === 'HEX') {
      st[foe].laneHex[lane] += 2;
      events.push({ type: 'hex', who: who, lane: lane });
    }
    pushLog(st, (who === 'you' ? 'You shelve ' : 'Archivist shelves ') +
      d.name + ' on Shelf ' + (lane + 1) + '.');
    return events;
  }

  /* Resolve all three shelves at once. Returns one record per shelf. */
  function clash(st) {
    var results = [];
    st.stats.clashes++;
    for (var lane = 0; lane < LANES; lane++) {
      var yt = shelfTotal(st, 'you', lane), ft = shelfTotal(st, 'foe', lane);
      var r = { lane: lane, youTotal: yt, foeTotal: ft, damageToYou: 0, damageToFoe: 0, healYou: 0, healFoe: 0, winner: null };
      if (yt === 0 && ft === 0) { results.push(r); continue; }
      if (yt === ft) {
        r.winner = 'tie';
        discardLane(st, 'you', lane); discardLane(st, 'foe', lane);
        pushLog(st, 'Shelf ' + (lane + 1) + ' deadlocks ' + yt + '–' + ft + '. Both sides are struck off.');
        results.push(r); continue;
      }
      var win = yt > ft ? 'you' : 'foe', lose = win === 'you' ? 'foe' : 'you';
      var diff = Math.abs(yt - ft);
      var pierce = countKeyword(st, win, lane, 'PIERCE') * 2;
      var guard = countKeyword(st, lose, lane, 'GUARD') * 2;
      var damage = Math.max(0, diff + pierce - guard);
      var heal = countKeyword(st, win, lane, 'SIPHON');
      r.winner = win;
      if (win === 'you') { r.damageToFoe = damage; r.healYou = heal; st.stats.damage += damage; st.stats.shelves++; }
      else { r.damageToYou = damage; r.healFoe = heal; }
      st[lose].life -= damage;
      st[win].life = Math.min(st[win].maxLife, st[win].life + heal);
      discardLane(st, lose, lane);
      wearLane(st, win, lane);
      pushLog(st, 'Shelf ' + (lane + 1) + ': ' + yt + '–' + ft + '. ' +
        (win === 'you' ? 'Archivist' : 'You') + ' take' + (win === 'you' ? 's' : '') + ' ' + damage +
        (guard ? ' (guard absorbed ' + Math.min(guard, diff + pierce) + ')' : '') +
        (heal ? '; ' + (win === 'you' ? 'you heal' : 'Archivist heals') + ' ' + heal : '') + '.');
      results.push(r);
    }
    st.you.laneHex = [0, 0, 0]; st.foe.laneHex = [0, 0, 0];
    checkEnd(st);
    return results;
  }

  function countKeyword(st, who, lane, kw) {
    return st[who].board[lane].filter(function (i) { return def(i).keyword === kw; }).length;
  }
  function discardLane(st, who, lane) {
    st[who].discard.push.apply(st[who].discard, st[who].board[lane]);
    st[who].board[lane] = [];
  }
  function wearLane(st, who, lane) {
    var keep = [];
    st[who].board[lane].forEach(function (inst) {
      inst.wear += 2;
      if (def(inst).power - inst.wear <= 0) {
        st[who].discard.push(inst);
        pushLog(st, def(inst).name + ' is worn to nothing and struck off.');
      } else keep.push(inst);
    });
    st[who].board[lane] = keep;
  }

  function checkEnd(st) {
    if (st.foe.life <= 0 && st.you.life > 0) finish(st, 'you', 'The Archivist\'s life total reaches zero.');
    else if (st.you.life <= 0 && st.foe.life > 0) finish(st, 'foe', 'Your life total reaches zero.');
    else if (st.you.life <= 0 && st.foe.life <= 0)
      finish(st, st.you.life >= st.foe.life ? 'you' : 'foe', 'Both totals fall in the same clash; the higher remainder keeps the ledger.');
    else if (st.round >= CLOSING_ROUND) {
      if (st.you.life > st.foe.life) finish(st, 'you', 'The closing bell rings at round ' + CLOSING_ROUND + '; your life total stands higher.');
      else finish(st, 'foe', 'The closing bell rings at round ' + CLOSING_ROUND + '; the Archivist\'s life total stands higher.');
    }
  }
  function finish(st, winner, reason) {
    st.winner = winner; st.endReason = reason; st.phase = 'over';
  }

  function nextRound(st) {
    if (st.winner) return;
    st.round++;
    startRound(st, false);
    pushLog(st, 'Round ' + st.round + ' — ' + (st.leader === 'you' ? 'you lead.' : 'the Archivist leads.'));
  }

  /* ---- AI ---------------------------------------------------------------
     Exhaustive search over every affordable placement this round, scored
     by the clash it produces. Level 1 blunders on purpose, level 2 plays
     the best clash, level 3 also prices in the reply it invites. */
  function clone(st) { return JSON.parse(JSON.stringify(st)); }

  function evaluate(st, who) {
    var foe = who === 'you' ? 'foe' : 'you', score = 0;
    for (var lane = 0; lane < LANES; lane++) {
      var mine = shelfTotal(st, who, lane), theirs = shelfTotal(st, foe, lane);
      var d = mine - theirs;
      if (d > 0) {
        var dmg = d + countKeyword(st, who, lane, 'PIERCE') * 2 -
          countKeyword(st, foe, lane, 'GUARD') * 2;
        score += Math.max(0, dmg) * 3 + countKeyword(st, who, lane, 'SIPHON') * 2 + mine * 0.35;
        if (dmg >= st[foe].life) score += 500;
      } else if (d < 0) {
        var taken = -d + countKeyword(st, foe, lane, 'PIERCE') * 2 -
          countKeyword(st, who, lane, 'GUARD') * 2;
        score -= Math.max(0, taken) * 3 + mine * 0.3;
        if (taken >= st[who].life) score -= 500;
      } else if (mine > 0) score -= mine * 0.25;
    }
    score += st[who].hand.length * 0.55 + st[who].ink * 0.1;
    score += (st[who].life - st[foe].life) * 0.2;
    return score;
  }

  function bestPlays(st, who, level, rand) {
    var best = { score: -Infinity, moves: [] };
    var seen = [];
    (function search(state, moves) {
      var s = evaluate(state, who);
      if (level >= 3) s -= replyThreat(state, who) * 0.45;
      seen.push({ score: s, moves: moves.slice() });
      if (s > best.score) best = { score: s, moves: moves.slice() };
      var hand = state[who].hand;
      for (var i = 0; i < hand.length; i++) {
        for (var lane = 0; lane < LANES; lane++) {
          if (!canPlay(state, who, i, lane)) continue;
          var next = clone(state);
          /* ECHO draws inside search would peek at the deck; price it instead. */
          var kw = def(next[who].hand[i]).keyword;
          var uid = next[who].hand[i].uid;
          playCard(next, who, i, lane);
          if (kw === 'ECHO' && next[who].hand.length > state[who].hand.length - 1)
            next[who].hand.pop();
          search(next, moves.concat([{ uid: uid, lane: lane }]));
        }
      }
    })(clone(st), []);
    if (level <= 1 && seen.length > 1) {
      seen.sort(function (a, b) { return b.score - a.score; });
      var pool = seen.slice(0, Math.min(6, seen.length));
      return pool[Math.floor((rand || Math.random)() * pool.length)].moves;
    }
    return best.moves;
  }

  /* Rough price of the opponent's best reply: their strongest affordable
     card dropped on the shelf where it hurts most. */
  function replyThreat(st, who) {
    var foe = who === 'you' ? 'foe' : 'you';
    var threat = 0;
    st[foe].hand.forEach(function (inst) {
      var d = def(inst);
      if (d.cost > st[foe].inkMax) return;
      for (var lane = 0; lane < LANES; lane++) {
        if (st[foe].board[lane].length >= LANE_CAP) continue;
        var gap = shelfTotal(st, foe, lane) + d.power - shelfTotal(st, who, lane);
        if (gap > 0) threat = Math.max(threat, gap);
      }
    });
    return threat;
  }

  function aiTakeTurn(st, who, level, rand) {
    var moves = bestPlays(st, who, level, rand), events = [];
    moves.forEach(function (m) {
      var idx = st[who].hand.findIndex(function (c) { return c.uid === m.uid; });
      if (idx >= 0) {
        var ev = playCard(st, who, idx, m.lane);
        if (ev) events.push.apply(events, ev);
      }
    });
    return events;
  }

  var api = {
    LANES: LANES, LANE_CAP: LANE_CAP, CLOSING_ROUND: CLOSING_ROUND,
    rng: rng, newGame: newGame, draw: draw, def: def,
    cardPower: cardPower, shelfTotal: shelfTotal, canPlay: canPlay,
    playCard: playCard, clash: clash, nextRound: nextRound,
    aiTakeTurn: aiTakeTurn, bestPlays: bestPlays, evaluate: evaluate, inkForRound: inkForRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LedgerEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
