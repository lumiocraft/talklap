const test = require('node:test');
const assert = require('node:assert');
const T = require('../src/talk.js');

const words = (n) => Array.from({ length: n }, (_, i) => 'w' + i).join(' ');

test('countWords handles spaces, newlines and empty text', () => {
  assert.strictEqual(T.countWords('  a  b\nc\t d '), 4);
  assert.strictEqual(T.countWords(''), 0);
  assert.strictEqual(T.countWords('   '), 0);
});

test('split cuts slides on --- lines and reads # titles', () => {
  const r = T.split('# Intro\nhello there\n---\nsecond slide text\n\n---\n\n---\n# Last\nbye');
  assert.strictEqual(r.slides.length, 3);
  assert.deepStrictEqual(r.slides.map(s => s.title), ['Intro', 'Slide 2', 'Last']);
  assert.deepStrictEqual(r.slides.map(s => s.words), [2, 3, 1]);
});

test('a --- inside a longer line does not split', () => {
  assert.strictEqual(T.split('a --- b\nc').slides.length, 1);
});

test('empty script gives no slides and no crash', () => {
  assert.strictEqual(T.split('').slides.length, 0);
  assert.strictEqual(T.split(null).slides.length, 0);
});

test('estimate: 150 words at 150 wpm is 60 s plus pauses between slides only', () => {
  const s = T.split(words(150) + '\n---\n' + words(150)).slides;
  const e = T.estimate(s, { wpm: 150, pause: 3 });
  assert.strictEqual(e.total, 123);
  assert.strictEqual(e.slides[0].seconds, 63);
  assert.strictEqual(e.slides[1].seconds, 60);
});

test('over the limit: reports the overrun and how many words to cut', () => {
  const s = T.split(words(300) + '\n---\n' + words(300)).slides;
  const e = T.estimate(s, { wpm: 150, pause: 0, limit: 240 });
  assert.strictEqual(e.total, 240 + 0);
  const e2 = T.estimate(s, { wpm: 150, pause: 0, limit: 180 });
  assert.strictEqual(e2.over, 60);
  assert.strictEqual(e2.cutWords, 150);
  assert.strictEqual(e2.slides[0].cut + e2.slides[1].cut, 150);
});

test('under the limit: reports spare time and no cuts', () => {
  const s = T.split(words(150)).slides;
  const e = T.estimate(s, { wpm: 150, limit: 300 });
  assert.strictEqual(e.under, 240);
  assert.strictEqual(e.over, 0);
  assert.strictEqual(e.cutWords, 0);
});

test('targets add up to the limit', () => {
  const s = T.split(words(100) + '\n---\n' + words(300) + '\n---\n' + words(50)).slides;
  const e = T.estimate(s, { wpm: 140, pause: 3, limit: 400 });
  const sum = e.slides.reduce((a, p) => a + p.target, 0);
  assert.ok(Math.abs(sum - 400) < 1e-6);
  assert.ok(e.slides[1].target > e.slides[0].target);
});

test('invalid settings throw clear errors', () => {
  const s = T.split('a b').slides;
  assert.throws(() => T.estimate(s, { wpm: 10 }), /words per minute/);
  assert.throws(() => T.estimate(s, { wpm: 'fast' }), /words per minute/);
  assert.throws(() => T.estimate(s, { wpm: 150, pause: -1 }), /Pause/);
  assert.throws(() => T.estimate(s, { wpm: 150, limit: 5 }), /Time limit/);
  assert.throws(() => T.estimate(s, { wpm: 150, limit: 99999 }), /Time limit/);
});

test('review compares each lap with its target and finds the biggest miss', () => {
  const s = T.split(words(150) + '\n---\n' + words(150)).slides;
  const e = T.estimate(s, { wpm: 150, pause: 0, limit: 120 });
  const r = T.review([90, 20], e);
  assert.strictEqual(r.rows[0].diff, 30);
  assert.strictEqual(r.rows[1].diff, -40);
  assert.strictEqual(r.worst.title, 'Slide 2');
  assert.strictEqual(r.finished, true);
  assert.strictEqual(T.review([10], e).finished, false);
});

test('review without a limit falls back to the estimate', () => {
  const s = T.split(words(150)).slides;
  const r = T.review([70], T.estimate(s, { wpm: 150 }));
  assert.strictEqual(r.rows[0].target, 60);
  assert.strictEqual(r.diff, 10);
});

test('fmt formats minutes and hours', () => {
  assert.strictEqual(T.fmt(5), '0:05');
  assert.strictEqual(T.fmt(125), '2:05');
  assert.strictEqual(T.fmt(3725), '1:02:05');
  assert.strictEqual(T.fmt(-4), '0:00');
});

test('slide and size limits are flagged', () => {
  const many = Array.from({ length: 250 }, (_, i) => 'slide ' + i).join('\n---\n');
  const r = T.split(many);
  assert.strictEqual(r.slides.length, T.MAX_SLIDES);
  assert.strictEqual(r.truncated, true);
  const huge = T.split('a '.repeat(T.MAX_CHARS));
  assert.ok(huge.errors.length === 1);
});

test('exact equality with the limit fits with zero spare', () => {
  const s = T.split(words(150)).slides;
  const e = T.estimate(s, { wpm: 150, limit: 60 });
  assert.strictEqual(e.over, 0);
  assert.strictEqual(e.under, 0);
  assert.strictEqual(e.cutWords, 0);
});

test('one second over asks for a cut; under half a second over counts as fitting', () => {
  const s = T.split(words(150)).slides;
  const over = T.estimate(s, { wpm: 150, limit: 59 });
  assert.ok(over.over > 0 && over.cutWords >= 1);
  const s2 = T.split(words(151)).slides; // 60.4 s
  const near = T.estimate(s2, { wpm: 150, limit: 60 });
  assert.strictEqual(near.over, 0);
});

test('per-slide cuts always add up to the total cut and never exceed a slide', () => {
  const s = T.split(words(7) + '\n---\n' + words(31) + '\n---\n' + words(3) + '\n---\n' + words(59)).slides;
  for (const limit of [30, 31, 37, 40, 45]) {
    const e = T.estimate(s, { wpm: 140, pause: 3, limit });
    if (!e.over) continue;
    const sum = e.slides.reduce((a, p) => a + p.cut, 0);
    assert.strictEqual(sum, Math.min(e.cutWords, e.totalWords), 'limit ' + limit);
    e.slides.forEach(p => assert.ok(p.cut <= p.words));
  }
});

test('pauses alone at or over the limit: no word-cut advice, flagged instead', () => {
  const s = T.split([words(50), words(50), words(50)].join('\n---\n')).slides;
  const e = T.estimate(s, { wpm: 150, pause: 60, limit: 60 });
  assert.strictEqual(e.pausesTooLong, true);
  assert.strictEqual(e.pauseTotal, 120);
  assert.strictEqual(e.cutWords, 0);
  e.slides.forEach(p => assert.ok(!p.cut));
  const eq = T.estimate(s, { wpm: 150, pause: 30, limit: 60 }); // pauses exactly equal the limit
  assert.strictEqual(eq.pausesTooLong, true);
  const ok = T.estimate(s, { wpm: 150, pause: 29, limit: 60 }); // pauses 58 s, 2 s of talk room
  assert.strictEqual(ok.pausesTooLong, undefined);
});

test('a suggested cut is never larger than the script', () => {
  for (const pause of [0, 5, 20, 29]) for (const limit of [30, 31, 45, 60, 90]) for (const wpm of [60, 140, 300]) {
    const s = T.split([words(50), words(50), words(50)].join('\n---\n')).slides;
    const e = T.estimate(s, { wpm, pause, limit });
    assert.ok(e.cutWords <= e.totalWords, `${wpm}/${pause}/${limit}`);
    e.slides.forEach(p => assert.ok(!p.cut || p.cut <= p.words));
    if (!e.pausesTooLong && e.over) {
      const left = e.totalWords - e.cutWords;
      assert.ok(left / wpm * 60 + e.pauseTotal <= limit + 1, `after cut still over ${wpm}/${pause}/${limit}`);
    }
  }
});

test('review flags a rehearsal clicked through instantly as too fast to judge', () => {
  const s = T.split(words(150) + '\n---\n' + words(150)).slides;
  const e = T.estimate(s, { wpm: 150, pause: 0, limit: 120 });
  assert.strictEqual(T.review([0.1, 0.2], e).tooFast, true);
  assert.strictEqual(T.review([40, 50], e).tooFast, false);
  assert.strictEqual(T.review([], e).tooFast, false);
});
