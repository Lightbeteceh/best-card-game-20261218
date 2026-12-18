/* The Ninth Ledger — card pool. Original names, houses and line art.
   Art is hand-drawn SVG path data (viewBox 0 0 100 100, stroke only). */
(function (root) {
  'use strict';

  var HOUSES = {
    INK:   { label: 'INK',   tint: 'linear-gradient(160deg,#8b6cff,#3a2d8f)', ink: '#4b369e', mark: 'M50 12 L62 50 L50 88 L38 50 Z M50 34 L56 50 L50 66 L44 50 Z' },
    BRASS: { label: 'BRASS', tint: 'linear-gradient(160deg,#ffc24d,#c96a12)', ink: '#9a5510', mark: 'M50 14 a36 36 0 1 0 0.01 0 M50 32 a18 18 0 1 0 0.01 0 M50 14 V32 M50 68 V86 M14 50 H32 M68 50 H86' },
    GLASS: { label: 'GLASS', tint: 'linear-gradient(160deg,#35d6c5,#0e7c86)', ink: '#0b6b73', mark: 'M50 12 L86 50 L50 88 L14 50 Z M14 50 H86 M50 12 L34 50 L50 88 M50 12 L66 50 L50 88' },
    THORN: { label: 'THORN', tint: 'linear-gradient(160deg,#93e26e,#2f7d32)', ink: '#2c6e30', mark: 'M50 88 V40 M50 58 C36 58 26 48 24 34 C38 36 48 44 50 58 M50 46 C64 46 74 36 76 22 C62 24 52 32 50 46' }
  };

  var KEYWORDS = {
    SURGE:  'Alone in shelf: +2 power.',
    ECHO:   'On play: draw 1 card.',
    HEX:    'On play: enemy shelf −2.',
    GUARD:  'Shelf takes 2 less damage.',
    PIERCE: 'Winning shelf: +2 damage.',
    SIPHON: 'Winning shelf: heal 1 life.',
    NONE:   'Pure weight, no keyword.'
  };

  /* id, name, house, cost, power, keyword, copies, art */
  var CARDS = [
    ['ink-moth', 'Ink Moth', 'INK', 1, 2, 'SURGE', 2,
      'M50 30 V78 M50 38 C34 22 16 20 10 30 C16 46 34 52 48 48 M50 38 C66 22 84 20 90 30 C84 46 66 52 52 48 M48 58 C36 56 24 62 20 74 C32 78 44 72 48 64 M52 58 C64 56 76 62 80 74 C68 78 56 72 52 64 M44 28 C40 18 34 12 26 10 M56 28 C60 18 66 12 74 10'],
    ['marginalia', 'Marginalia', 'INK', 1, 1, 'ECHO', 2,
      'M28 14 H72 V86 H28 Z M28 14 C38 22 62 22 72 14 M38 34 H62 M38 46 H58 M38 58 H64 M66 66 L84 84 M78 60 L90 72 L84 84 L72 78 Z'],
    ['night-cataloguer', 'Night Cataloguer', 'INK', 2, 3, 'HEX', 2,
      'M18 50 C30 28 70 28 82 50 C70 72 30 72 18 50 Z M50 34 a16 16 0 1 0 0.01 0 M50 44 a6 6 0 1 0 0.01 0 M30 24 L24 12 M50 20 V8 M70 24 L76 12'],
    ['comet-postscript', 'Comet Postscript', 'INK', 3, 5, 'PIERCE', 1,
      'M74 18 a12 12 0 1 0 0.01 0 M66 26 L24 62 M72 32 L38 76 M60 20 L16 44 M84 34 L56 84 M20 84 h18 M14 72 h12'],
    ['ninth-ledger', 'The Ninth Ledger', 'INK', 4, 6, 'SIPHON', 1,
      'M24 16 H76 V84 H24 Z M24 16 C36 26 64 26 76 16 M50 26 V84 M36 40 H44 M36 52 H44 M56 40 H66 M56 52 H66 M50 62 l6 8 l-6 8 l-6 -8 Z'],

    ['brass-keykeeper', 'Brass Keykeeper', 'BRASS', 1, 2, 'GUARD', 2,
      'M36 26 a16 16 0 1 0 0.01 0 M36 26 a6 6 0 1 0 0.01 0 M47 37 L82 72 M68 58 l10 -10 M78 68 l10 -10'],
    ['coin-of-hours', 'Coin of Hours', 'BRASS', 2, 3, 'ECHO', 2,
      'M50 14 a36 36 0 1 0 0.01 0 M50 26 a24 24 0 1 0 0.01 0 M50 50 L50 34 M50 50 L63 58 M50 14 v8 M50 78 v8 M14 50 h8 M78 50 h8'],
    ['bell-warden', 'Bell Warden', 'BRASS', 2, 4, 'GUARD', 2,
      'M50 12 a6 6 0 1 0 0.01 0 M50 18 C34 30 30 48 30 66 L24 78 H76 L70 66 C70 48 66 30 50 18 Z M42 84 a8 8 0 0 0 16 0 M38 44 C42 38 58 38 62 44'],
    ['furnace-saint', 'Furnace Saint', 'BRASS', 3, 5, 'PIERCE', 1,
      'M50 10 C60 26 70 36 70 54 a20 20 0 0 1 -40 0 C30 36 40 26 50 10 Z M50 38 C56 46 60 50 60 58 a10 10 0 0 1 -20 0 C40 50 44 46 50 38 Z M28 88 H72'],
    ['grand-mechanism', 'Grand Mechanism', 'BRASS', 4, 7, 'NONE', 1,
      'M50 30 a20 20 0 1 0 0.01 0 M50 42 a8 8 0 1 0 0.01 0 M50 12 v12 M50 76 v12 M12 50 h12 M76 50 h12 M23 23 l9 9 M68 68 l9 9 M77 23 l-9 9 M32 68 l-9 9'],

    ['glass-eel', 'Glass Eel', 'GLASS', 1, 2, 'SURGE', 2,
      'M14 66 C30 40 44 84 60 54 C70 36 80 34 88 40 M14 82 C30 58 44 96 60 70 M80 28 a5 5 0 1 0 0.01 0 M24 30 a4 4 0 1 0 0.01 0 M40 20 a3 3 0 1 0 0.01 0'],
    ['mirror-cartographer', 'Mirror Cartographer', 'GLASS', 2, 3, 'HEX', 2,
      'M50 12 a26 30 0 1 0 0.01 0 M50 42 v34 M34 88 h32 M38 34 C44 26 56 24 62 30 M40 52 C48 46 56 48 62 42'],
    ['rain-observatory', 'Rain Observatory', 'GLASS', 3, 4, 'SIPHON', 1,
      'M22 62 a28 28 0 0 1 56 0 M22 62 h56 M50 34 l18 -16 M62 24 l12 10 M30 74 v14 M50 74 v14 M70 74 v14 M22 88 h56'],
    ['shattered-choir', 'Shattered Choir', 'GLASS', 3, 5, 'PIERCE', 1,
      'M50 12 L62 44 L50 62 L38 44 Z M26 30 L40 52 L28 72 L16 50 Z M74 30 L84 50 L72 72 L60 52 Z M38 84 h24 M50 62 v22'],
    ['leviathan-lens', 'Leviathan Lens', 'GLASS', 4, 6, 'GUARD', 1,
      'M14 50 C28 24 72 24 86 50 C72 76 28 76 14 50 Z M50 30 a20 20 0 1 0 0.01 0 M50 42 a8 8 0 1 0 0.01 0 M24 78 C34 86 66 86 76 78'],

    ['thorn-page', 'Thorn Page', 'THORN', 1, 2, 'SURGE', 2,
      'M50 88 V44 M50 60 C36 60 26 50 24 36 C38 38 48 46 50 60 M50 48 C64 48 74 38 76 24 C62 26 52 34 50 48 M38 88 h24'],
    ['briar-duelist', 'Briar Duelist', 'THORN', 2, 3, 'PIERCE', 1,
      'M24 84 C34 58 58 34 84 16 M84 16 l-4 14 M84 16 l-14 4 M44 62 l-12 -2 M58 46 l-12 -2 M34 74 l-12 0 M62 70 a10 10 0 1 0 0.01 0'],
    ['root-archivist', 'Root Archivist', 'THORN', 2, 4, 'GUARD', 2,
      'M50 12 v34 M50 28 C40 20 30 18 20 22 M50 28 C60 20 70 18 80 22 M50 46 C42 58 30 62 20 84 M50 46 C48 62 46 74 42 88 M50 46 C52 62 54 74 58 88 M50 46 C58 58 70 62 80 84'],
    ['moonseed-matron', 'Moonseed Matron', 'THORN', 3, 4, 'SIPHON', 1,
      'M64 14 a34 34 0 1 0 22 52 a27 27 0 0 1 -22 -52 Z M38 66 c8 -10 20 -10 24 0 c-8 8 -18 8 -24 0 Z M50 66 v14'],
    ['hollow-stag', 'The Hollow Stag', 'THORN', 4, 7, 'NONE', 1,
      'M38 88 V58 M62 88 V58 M38 58 C38 44 62 44 62 58 M50 50 V34 M50 34 C38 32 28 22 26 10 M50 34 C62 32 72 22 74 10 M34 24 l-12 -4 M66 24 l12 -4 M42 66 a4 4 0 1 0 0.01 0 M58 66 a4 4 0 1 0 0.01 0']
  ].map(function (r, i) {
    return {
      id: r[0], name: r[1], house: r[2], cost: r[3], power: r[4],
      keyword: r[5], copies: r[6], art: r[7], spec: i + 1,
      text: KEYWORDS[r[5]]
    };
  });

  var BY_ID = {};
  CARDS.forEach(function (c) { BY_ID[c.id] = c; });

  var api = { HOUSES: HOUSES, KEYWORDS: KEYWORDS, CARDS: CARDS, BY_ID: BY_ID };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LedgerCards = api;
})(typeof window !== 'undefined' ? window : globalThis);
