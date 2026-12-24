const assert = require('assert');
const A = require('../site/assign.js');
const R = Math.random, spread = (a) => Math.max(...a) - Math.min(...a);

// 배정: 여러 크기에서 인원/성별 차이가 1명 이하인지, 전원이 한 번씩 배정되는지
const rows = [];
for (const [n, k] of [[48, 5], [67, 7], [53, 6], [40, 7], [3, 5], [1, 1], [0, 4], [96, 12]]) {
  let ws = 0, ms = 0, rw = 0, hi = 0, T = 30;
  for (let t = 0; t < T; t++) {
    const P = Array.from({ length: n }, (_, id) => ({ id, gender: R() < .42 ? 'M' : 'F', worship: Math.round(R() * 100), meeting: Math.round(R() * 100) }));
    const g = A.assignBand(P, k);
    assert.strictEqual(g.length, k);
    assert.deepStrictEqual(g.flat().map((p) => p.id).sort((a, b) => a - b), P.map((p) => p.id));
    assert(spread(g.map((x) => x.length)) <= 1, '인원');
    for (const s of 'MF') assert(spread(g.map((x) => x.filter((p) => p.gender === s).length)) <= 1, '성별');
    if (n >= 40) {
      const cut = P.map((p) => p.worship).sort((a, b) => a - b)[Math.floor(n * 2 / 3)];
      ws += spread(g.map((x) => A.mean(x, (p) => p.worship))); ms += spread(g.map((x) => A.mean(x, (p) => p.meeting)));
      hi = Math.max(hi, spread(g.map((x) => x.filter((p) => p.worship >= cut).length)));
      const naive = Array.from({ length: k }, () => []); A.shuffle(P).forEach((p, i) => naive[i % k].push(p));
      rw += spread(naive.map((x) => A.mean(x, (p) => p.worship)));
    }
  }
  if (n >= 40) rows.push({ 인원: n, 구역: k, '예배 평균 최대차': +(ws / T).toFixed(1), '모임 평균 최대차': +(ms / T).toFixed(1), '단순 무작위였다면': +(rw / T).toFixed(1), '예배 상위 인원차(최악)': hi });
}
console.table(rows);

console.log('균형 통과');
