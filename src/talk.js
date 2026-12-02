/* Lumio Talklap core. Pure functions, no DOM, no network, no clock. Browser and Node. */
(function (root) {
  'use strict';

  var MAX_SLIDES = 200, MAX_CHARS = 200000;

  function countWords(s) {
    var m = String(s).trim().match(/\S+/g);
    return m ? m.length : 0;
  }

  // Slides are separated by a line with only "---". A first line "# Title" names the slide.
  function split(text) {
    var errors = [], truncated = false;
    text = String(text || '');
    if (text.length > MAX_CHARS) { text = text.slice(0, MAX_CHARS); errors.push('Script is longer than ' + MAX_CHARS + ' characters. Only the first part was read.'); }
    var parts = text.split(/^\s*---+\s*$/m), slides = [];
    parts.forEach(function (p) {
      var body = p.replace(/^\s*\n/, '').replace(/\s+$/, '');
      if (!body.trim()) return;
      if (slides.length >= MAX_SLIDES) { truncated = true; return; }
      var title = 'Slide ' + (slides.length + 1), m = /^\s*#\s+(.+)$/m.exec(body);
      var firstLine = body.split(/\r?\n/)[0];
      if (m && /^\s*#\s+/.test(firstLine)) { title = m[1].trim().slice(0, 80); body = body.split(/\r?\n/).slice(1).join('\n'); }
      slides.push({ title: title, text: body.trim(), words: countWords(body) });
    });
    if (truncated) errors.push('More than ' + MAX_SLIDES + ' slides. The rest were ignored.');
    return { slides: slides, errors: errors, truncated: truncated };
  }

  // opts: wpm (60-300), pause (seconds between slides, 0-60), limit (seconds, optional)
  function estimate(slides, opts) {
    opts = opts || {};
    var wpm = +opts.wpm, pause = opts.pause === undefined || opts.pause === '' ? 3 : +opts.pause, limit = opts.limit ? +opts.limit : 0;
    if (!(wpm >= 60 && wpm <= 300)) throw new Error('Speaking speed must be between 60 and 300 words per minute.');
    if (!(pause >= 0 && pause <= 60)) throw new Error('Pause between slides must be between 0 and 60 seconds.');
    if (limit && !(limit >= 30 && limit <= 14400)) throw new Error('Time limit must be between 30 seconds and 4 hours.');
    var per = slides.map(function (s, i) {
      var talk = s.words / wpm * 60, gap = i < slides.length - 1 ? pause : 0;
      return { title: s.title, words: s.words, talk: talk, seconds: talk + gap };
    });
    var total = per.reduce(function (a, p) { return a + p.seconds; }, 0);
    var out = { slides: per, total: total, wpm: wpm, limit: limit, over: 0, under: 0, cutWords: 0, totalWords: slides.reduce(function (a, s) { return a + s.words; }, 0) };
    if (limit) {
      var pauseTotal = per.length > 1 ? (per.length - 1) * pause : 0;
      out.pauseTotal = pauseTotal;
      if (pauseTotal >= limit) {
        // Cutting words cannot fix this. The pauses alone fill the limit.
        out.pausesTooLong = true; out.over = Math.max(0, total - limit);
      } else if (Math.round(total) > limit) {
        out.over = total - limit;
        out.cutWords = Math.min(Math.ceil(out.over / 60 * wpm), out.totalWords);
        var talkTotal = per.reduce(function (a, p) { return a + p.talk; }, 0);
        var cap = out.cutWords, given = 0, shares = per.map(function (p, i) {
          var x = talkTotal > 0 ? cap * p.talk / talkTotal : 0;
          p.cut = Math.min(p.words, Math.floor(x)); given += p.cut; return { i: i, frac: x - Math.floor(x) };
        });
        shares.sort(function (a, b) { return b.frac - a.frac; });
        for (var k = 0; given < cap && k < shares.length * 2; k++) {
          var q = per[shares[k % shares.length].i];
          if (q.cut < q.words) { q.cut++; given++; }
        }
      } else out.under = Math.max(0, limit - total);
      if (out.pausesTooLong) return out;
      // Target time per slide: scale talk time so the whole talk lands on the limit.
      var pauses = per.length > 1 ? (per.length - 1) * pause : 0, tt = per.reduce(function (a, p) { return a + p.talk; }, 0), room = Math.max(0, limit - pauses);
      per.forEach(function (p, i) { p.target = (tt > 0 ? p.talk / tt * room : room / per.length) + (i < per.length - 1 ? pause : 0); });
    }
    return out;
  }

  // laps: seconds actually spent on each slide, in order. est: result of estimate() with a limit.
  function review(laps, est) {
    var rows = laps.map(function (sec, i) {
      var target = est.slides[i] ? (est.slides[i].target !== undefined ? est.slides[i].target : est.slides[i].seconds) : 0;
      return { title: est.slides[i] ? est.slides[i].title : 'Slide ' + (i + 1), actual: sec, target: target, diff: sec - target };
    });
    var actual = rows.reduce(function (a, r) { return a + r.actual; }, 0), target = rows.reduce(function (a, r) { return a + r.target; }, 0);
    var worst = rows.slice().sort(function (a, b) { return Math.abs(b.diff) - Math.abs(a.diff); })[0] || null;
    return { rows: rows, actual: actual, target: target, diff: actual - target, worst: worst, finished: laps.length >= est.slides.length, tooFast: laps.length > 0 && actual < Math.max(3, target * 0.1) };
  }

  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = function (n) { return String(n).padStart(2, '0'); };
    return h ? h + ':' + p(m) + ':' + p(s) : m + ':' + p(s);
  }

  var api = { MAX_SLIDES: MAX_SLIDES, MAX_CHARS: MAX_CHARS, countWords: countWords, split: split, estimate: estimate, review: review, fmt: fmt };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Talklap = api;
})(typeof self !== 'undefined' ? self : this);
