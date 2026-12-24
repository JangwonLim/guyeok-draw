// 구역 배정. 화면과 무관한 순수 계산만 둔다.
(function (root) {
  // 난수는 한 번에 여러 개 받아 둔다. 한 개씩 요청하면 느리다.
  const pool = new Uint32Array(4096);
  let at = pool.length;
  const rand = () => {
    if (at === pool.length) { (root.crypto || globalThis.crypto).getRandomValues(pool); at = 0; }
    return pool[at++] / 4294967296;
  };
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const mean = (a, f) => (a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0);

  // 참석률을 세 단계(상/중/하)로 나눈다. 같은 값은 항상 같은 단계에 들어간다.
  function tierOf(people, key) {
    const v = people.map((p) => p[key]).sort((a, b) => a - b);
    const lo = v[Math.floor(v.length / 3)], hi = v[Math.floor((v.length * 2) / 3)];
    return (p) => (p[key] < lo ? 0 : p[key] < hi ? 1 : 2);
  }

  // people: [{id, gender, worship, meeting, pin?, group?}] 를 k개 구역으로 나눈다.
  //   pin: 반드시 갈 구역 번호(0부터), group: 값이 같은 사람끼리는 반드시 같은 구역
  // 0) 수동 지정된 사람을 먼저 넣는다. 구역을 정하지 않은 묶음은 가장 여유 있는 구역 중 무작위로 간다.
  // 1) 나머지는 성별로 나눠 참석률 순으로 세운 뒤, 비슷한 사람끼리 묶어 구역마다 한 명씩 무작위로 보낸다.
  //    -> 수동 지정이 없으면 인원과 성별 수는 구역 간 차이가 1명을 넘지 않는다.
  // 2) 같은 성별이고 참석률이 비슷한 두 사람을 무작위로 골라, 균형이 나아질 때만 맞바꾼다.
  //    수동 지정된 사람은 움직이지 않는다.
  function assignBand(people, k) {
    const groups = Array.from({ length: k }, () => []);
    if (!k || !people.length) return groups;
    const genders = [...new Set(people.map((p) => p.gender))];
    const count = (g, s) => g.filter((p) => p.gender === s).length;

    const units = new Map(), free = [];
    people.forEach((p) => {
      if (p.pin != null) groups[p.pin].push(p);
      else if (p.group != null) units.set(p.group, [...(units.get(p.group) || []), p]);
    });
    const auto = [];
    units.forEach((u, id) => {
      const mate = people.find((p) => p.group === id && p.pin != null);
      if (mate) groups[mate.pin].push(...u); else auto.push(u);
    });
    shuffle(auto).sort((a, b) => b.length - a.length).forEach((u) => {
      const load = (d) => (groups[d].length + u.length) ** 2 - groups[d].length ** 2
        + genders.reduce((s, g) => s + (count(groups[d], g) + count(u, g)) ** 2 - count(groups[d], g) ** 2, 0);
      const d = shuffle(groups.map((_, i) => i)).sort((x, y) => load(x) - load(y))[0];
      groups[d].push(...u);
    });
    const locked = new Set(groups.flat());
    people.forEach((p) => locked.has(p) || free.push(p));

    // 구역마다 남녀를 몇 명 더 받을지 정한다.
    const size = groups.map((g) => g.length), num = {}, quota = {};
    genders.forEach((g) => { num[g] = groups.map((x) => count(x, g)); quota[g] = Array(k).fill(0); });
    shuffle(genders).forEach((g) => {
      for (let n = free.filter((p) => p.gender === g).length; n > 0; n--) {
        const d = shuffle(groups.map((_, i) => i)).sort((x, y) => num[g][x] - num[g][y] || size[x] - size[y])[0];
        quota[g][d]++; num[g][d]++; size[d]++;
      }
    });
    // 수동 지정으로 한 성별이 몰린 구역은 다른 성별을 덜 받아 인원을 맞춘다.
    for (let moved = true; moved;) {
      moved = false;
      for (const g of genders) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) {
        if (a === b || !quota[g][a]) continue;
        const gain = 5 * (size[a] - size[b] - 1) + (num[g][a] - num[g][b] - 1);
        if (gain > 0) { quota[g][a]--; num[g][a]--; size[a]--; quota[g][b]++; num[g][b]++; size[b]++; moved = true; }
      }
    }

    const block = new Map();
    genders.forEach((g) => {
      const sorted = shuffle(free.filter((p) => p.gender === g)).sort((a, b) => b.worship + b.meeting - a.worship - a.meeting);
      for (let round = 0, i = 0; i < sorted.length; round++) {
        const open = shuffle(groups.map((_, d) => d).filter((d) => quota[g][d] > round));
        open.forEach((d) => { const p = sorted[i++]; groups[d].push(p); block.set(p, round); });
      }
    });
    if (k < 2) return groups;

    // 구역마다 [인원, 예배 합, 모임 합, 예배 하/중/상 인원, 모임 하/중/상 인원]을 들고 있으면서
    // 두 사람을 바꿀 때 달라지는 만큼만 더하고 뺀다.
    const W = mean(people, (p) => p.worship), M = mean(people, (p) => p.meeting);
    const tw = tierOf(people, 'worship'), tm = tierOf(people, 'meeting');
    const vec = new Map(people.map((p) => {
      const v = [1, p.worship, p.meeting, 0, 0, 0, 0, 0, 0];
      v[3 + tw(p)] = 1; v[6 + tm(p)] = 1;
      return [p, v];
    }));
    const add = (t, v, sign) => t.map((x, i) => x + sign * v[i]);
    const zero = Array(9).fill(0);
    const total = people.reduce((t, p) => add(t, vec.get(p), 1), zero);
    const cost = (t) => {
      if (!t[0]) return 0;
      let c = ((t[1] / t[0] - W) ** 2 + (t[2] / t[0] - M) ** 2) / 100;
      for (let i = 3; i < 9; i++) c += (t[i] - (total[i] / total[0]) * t[0]) ** 2;
      return c;
    };
    const sums = groups.map((g) => g.reduce((t, p) => add(t, vec.get(p), 1), zero));
    for (let n = 0; n < 12000; n++) {
      const a = Math.floor(rand() * k), b = Math.floor(rand() * k);
      if (a === b || !groups[a].length || !groups[b].length) continue;
      const i = Math.floor(rand() * groups[a].length), j = Math.floor(rand() * groups[b].length);
      const p = groups[a][i], q = groups[b][j];
      if (locked.has(p) || locked.has(q) || p.gender !== q.gender || Math.abs(block.get(p) - block.get(q)) > 1) continue;
      const vp = vec.get(p), vq = vec.get(q);
      const na = add(add(sums[a], vp, -1), vq, 1), nb = add(add(sums[b], vq, -1), vp, 1);
      if (cost(na) + cost(nb) < cost(sums[a]) + cost(sums[b]) - 1e-9) {
        groups[a][i] = q; groups[b][j] = p; sums[a] = na; sums[b] = nb;
      }
    }
    return groups.map(shuffle);
  }

  const api = { assignBand, shuffle, mean };
  if (typeof module !== 'undefined') module.exports = api; else root.Assign = api;
})(typeof window !== 'undefined' ? window : globalThis);
