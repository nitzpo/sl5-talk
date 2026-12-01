/* SL5Con: aggregates over binned answers. A classic script (works from file://) that also loads in Node
 * (`await import(".../stats.js")` → globalThis.SL5Stats), so the deck, the presenter and the rehearsal tools share it.
 *
 * A poll's options are ordinal bins; poll.bins[i] = [lo, hi] on the question's own scale (value = midpoint).
 * Percentile = grouped-data interpolation: find the bin holding the q-th answer, interpolate linearly inside it,
 * clamp to [poll.lo, poll.hi]. Skips never count. Under MIN valid answers: flagged, not fed to the finale.
 */
(function (root) {
  "use strict";
  var MIN = 15;

  function total(counts) { return counts ? counts.reduce(function (a, b) { return a + b; }, 0) : 0; }

  // q in [0, 1] → {v, bin} or null (no answers / no bins)
  function percentile(poll, counts, q) {
    var n = total(counts), bins = poll.bins;
    if (!n || !bins) return null;
    var target = q * n, cum = 0;
    for (var i = 0; i < counts.length; i++) {
      var c = counts[i];
      if (!c) continue;
      if (cum + c >= target) {
        var f = Math.max(0, Math.min(1, (target - cum) / c));
        var v = bins[i][0] + f * (bins[i][1] - bins[i][0]);
        if (poll.lo !== undefined) v = Math.max(poll.lo, v);
        if (poll.hi !== undefined) v = Math.min(poll.hi, v);
        return { v: v, bin: i };
      }
      cum += c;
    }
    return null;
  }

  // {n, skip, ok, p25, p50, p75} (p* = {v, bin} or null)
  function summary(poll, data) {
    var counts = data && data.counts, n = total(counts);
    return {
      n: n, skip: (data && data.skip) || 0, ok: n >= MIN,
      p25: percentile(poll, counts, 0.25), p50: percentile(poll, counts, 0.5), p75: percentile(poll, counts, 0.75),
    };
  }

  // How split the room is, 0..1: the interquartile range as a share of the scale (bins' span). For the revote pick.
  function spread(poll, data) {
    var s = summary(poll, data);
    if (!s.p25 || !s.p75 || !poll.bins) return null;
    var lo = poll.bins[0][0], hi = poll.bins[poll.bins.length - 1][1];
    return (s.p75.v - s.p25.v) / (hi - lo);
  }

  // The most picked option (ties → the lower index), for categorical questions (Q8, W).
  function plurality(counts) {
    if (!total(counts)) return null;
    var best = 0;
    for (var i = 1; i < counts.length; i++) if (counts[i] > counts[best]) best = i;
    return best;
  }

  root.SL5Stats = { MIN: MIN, total: total, percentile: percentile, summary: summary, spread: spread, plurality: plurality };
})(typeof window !== "undefined" ? window : globalThis);
