// Exhaustively enumerate successful terminal lists. Used for small fixtures.
export function enumerate(candidates, conflicts, target, mode, firstLevel) {
  function walk(order, remaining, level, mass) {
    const canStop = order.length ? 1 - Array.from({length: 50}, (_, i) => i)
      .filter(i => i <= level).length / 50 : 0;
    const stop = remaining.length ? canStop : 1;
    const match = target.every(([id, rank]) => order.some(entry => entry.id === id && entry.level === rank));
    const exact = mode !== 'exact' || order.length === target.length;
    const outcomes = stop && match && exact ? [{order: order.map(c => c.id), p: mass * stop}] : [];
    for (const entry of remaining) {
      const selection = entry.weight / remaining.map(e => e.weight).reduce((a, b) => a + b);
      outcomes.push(...walk([...order, entry],
        remaining.filter(e => e !== entry && !conflicts.some(pair => pair.includes(e.id) && pair.includes(entry.id))),
        order.length ? Math.trunc(level / 2) : level, mass * (1 - stop) * selection));
    }
    return outcomes;
  }
  return walk([], candidates, firstLevel, 1);
}
