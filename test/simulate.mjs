import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../game/engine.js');

function playGame(seed, youLevel, foeLevel) {
  const st = E.newGame(seed, foeLevel);
  const rand = E.rng(seed ^ 0x9e3779b9);
  let guard = 0;
  while (!st.winner && guard++ < 40) {
    const order = st.leader === 'you' ? ['you', 'foe'] : ['foe', 'you'];
    for (const who of order)
      E.aiTakeTurn(st, who, who === 'you' ? youLevel : foeLevel, rand);
    E.clash(st);
    if (!st.winner) E.nextRound(st);
  }
  return st;
}

for (const [yl, fl, label] of [[2,2,'L2 vs L2'],[2,1,'L2 vs L1 (easy foe)'],[2,3,'L2 vs L3 (hard foe)'],[1,2,'L1 vs L2']]) {
  const N = 240; let youWins = 0, rounds = 0, unfinished = 0, bell = 0;
  for (let i = 0; i < N; i++) {
    const st = playGame(1000 + i * 17, yl, fl);
    if (!st.winner) unfinished++;
    if (st.winner === 'you') youWins++;
    if (st.endReason.includes('closing bell')) bell++;
    rounds += st.round;
  }
  console.log(`${label}: you win ${(100*youWins/N).toFixed(1)}%  avg rounds ${(rounds/N).toFixed(1)}  bell-end ${bell}  unfinished ${unfinished}`);
}
