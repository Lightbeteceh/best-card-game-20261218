import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
const E = require('../game/engine.js');
const C = require('../game/cards.js');
assert.equal(C.CARDS.length, 20);
assert.equal(C.CARDS.reduce((a,c)=>a+c.copies,0), 30, 'deck is 30');
let st = E.newGame(42, 2);
assert.equal(st.you.hand.length, 5); assert.equal(st.foe.hand.length, 5);
assert.equal(st.you.life, 36); assert.equal(st.you.ink, 3);
const st2 = E.newGame(42, 2);
assert.deepEqual(st.you.hand.map(c=>c.id), st2.you.hand.map(c=>c.id), 'same seed same hand');
// play a legal card
const idx = st.you.hand.findIndex(c => E.def(c).cost <= st.you.ink);
assert.ok(E.playCard(st, 'you', idx, 0));
assert.equal(st.you.board[0].length, 1);
// clash damages and wears
st = E.newGame(7, 2);
st.you.board[0] = [{uid:9001,id:'grand-mechanism',wear:0}];
st.foe.board[0] = [{uid:9002,id:'ink-moth',wear:0}]; // surge alone = 4
assert.equal(E.shelfTotal(st,'foe',0), 4);
const r = E.clash(st);
assert.equal(r[0].damageToFoe, 3);
assert.equal(st.foe.life, 33);
assert.equal(st.you.board[0][0].wear, 2);
assert.equal(st.foe.board[0].length, 0);
// guard + pierce
st = E.newGame(7, 2);
st.you.board[1] = [{uid:9003,id:'briar-duelist',wear:0}]; // 3 pierce
st.foe.board[1] = [{uid:9004,id:'thorn-page',wear:0},{uid:9005,id:'root-archivist',wear:0}]; // 2+4+affinity2=8 guard
assert.equal(E.shelfTotal(st,'foe',1), 8);
const r2 = E.clash(st);
assert.equal(r2[1].damageToYou, 5);
// AI only makes legal moves, game terminates
for (let seed=1; seed<=30; seed++) {
  const g = E.newGame(seed*13, 2); let n=0;
  while(!g.winner && n++<30){
    for (const who of (g.leader==='you'?['you','foe']:['foe','you'])) E.aiTakeTurn(g, who, 2, E.rng(seed));
    E.clash(g); if(!g.winner) E.nextRound(g);
  }
  assert.ok(g.winner, 'terminates seed '+seed);
}
console.log('unit: all assertions passed');
