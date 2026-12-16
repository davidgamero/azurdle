import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId, DAY, shortName } from '../src/game';
import { anotherIndex, boards, check, dailyIndex, finished, start, toggle } from '../src/weave';

// Match the visible clues against the whole board, not just the intended four.
const rules = [
  [/door|wall|windows|vault/i, /^(Boards|Repos|Test Plans|Pipelines)$/, /\bSQL\b/, /art|print|pen|ink/i],
  [/lake|stream|fluid|pipe/i, /watcher|advisor|explorer|agent/i, /Hubs?$/, /Gateway|Firewall/],
  [/bat|cat|ant|ox/i, /blue|red|tan/i, /^(.).*\1$/i, / Services$/],
  [/cloud|cosmos|horizon|planet/i, /([a-z])\1/i, /^[A-Z]{3}\b/, /^(Blob Storage|Files|Queue Storage|Table Storage)$/],
  [/bus|route|traffic|fleet/i, /^[a-z]{5}$/i, / Apps$/, /two|ten/i],
  [/\b([a-z])\w* \1/i, /\b(Arc|Sphere|Functions|Grid)\b/, /van|bus|plane/i, /Studio|Labs/],
];

test('every board has a unique partition under its four clues', () => {
  assert.equal(boards.length, rules.length);
  const sets = new Set<string>();
  boards.forEach((groups, board) => {
    assert.equal(groups.length, 4);
    const ids = groups.flatMap(group => group.ids);
    const names = ids.map(id => {
      const service = byId.get(id);
      assert.ok(service, id);
      return shortName(service);
    });
    assert.equal(new Set(ids).size, 16);
    assert.equal(new Set(names).size, 16);
    groups.forEach(({ title, ids: members }, i) => {
      assert.equal(members.length, 4);
      const key = [...members].sort().join(',');
      assert.ok(!sets.has(key), title);
      sets.add(key);
      assert.deepEqual(ids.filter((_, j) => rules[board][i].test(names[j])).sort(), [...members].sort(), title);
    });
  });
  assert.ok(sets.size >= 24);
});

test('UTC rotation visits every board; random skips current', () => {
  boards.forEach((_, i) => {
    assert.equal(dailyIndex((i + 1) * DAY - 1), i);
    assert.notEqual(anotherIndex(i), i);
  });
  assert.equal(dailyIndex(boards.length * DAY), 0);
});

test('all boards can be solved in reverse order, without reusing tiles', () => {
  boards.forEach((groups, i) => {
    let round = start(i);
    assert.deepEqual([...round.tiles].sort(), groups.flatMap(group => group.ids).sort());
    for (const group of [...groups].reverse()) {
      round = check([...group.ids].reverse().reduce(toggle, round));
      assert.equal(toggle(round, group.ids[0]), round);
    }
    assert.ok(finished(round));
    assert.equal(round.solved.length, 4);
    assert.equal(round.misses.length, 0);
  });
});

test('selection limit, swaps, duplicate guesses and loss', () => {
  const [a, b] = boards[0].map(group => group.ids);
  const partial = a.slice(0, 3).reduce(toggle, start(0));
  assert.equal(check(partial), partial);
  let round = check(toggle(partial, b[0]));
  assert.match(round.message, /Three/);
  assert.deepEqual(toggle(round, a[3]).selected, round.selected);
  round = check(toggle(toggle(round, a[0]), a[0]));
  assert.equal(round.misses.length, 1);
  for (let i = 1; i < 4; i++) round = check(toggle(toggle(round, b[i - 1]), b[i]));
  assert.ok(finished(round));
  assert.equal(round.misses.length, 4);
  assert.equal(check(round), round);
});
