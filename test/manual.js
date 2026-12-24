const assert = require('assert');
const A = require('../site/assign.js');
const R = Math.random, spread = (a) => Math.max(...a) - Math.min(...a);
const make = (n) => Array.from({ length: n }, (_, id) => ({ id, gender: R() < .45 ? 'M' : 'F', worship: Math.round(R() * 100), meeting: Math.round(R() * 100) }));
const where = (g, id) => g.findIndex((x) => x.some((p) => p.id === id));

let worst = 0, avg = 0, T = 300;
for (let t = 0; t < T; t++) {
  const P = make(60), k = 6;
  P[0].pin = 2; P[1].pin = 2; P[2].pin = 5;                         // 구역 지정
  P[3].group = P[4].group = P[5].group = 'a'; P[6].group = P[7].group = 'b'; // 함께
  P[8].group = 'c'; P[9].group = 'c'; P[9].pin = 0;                 // 묶음 중 한 명만 구역 지정
  const g = A.assignBand(P, k);
  assert.deepStrictEqual(g.flat().map((p) => p.id).sort((a, b) => a - b), P.map((p) => p.id));
  assert(where(g, 0) === 2 && where(g, 1) === 2 && where(g, 2) === 5);
  assert(where(g, 3) === where(g, 4) && where(g, 4) === where(g, 5) && where(g, 6) === where(g, 7));
  assert(where(g, 8) === 0 && where(g, 9) === 0);
  assert(spread(g.map((x) => x.length)) <= 1, '인원');
  for (const s of 'MF') assert(spread(g.map((x) => x.filter((p) => p.gender === s).length)) <= 2, '성별');
  const w = spread(g.map((x) => A.mean(x, (p) => p.worship))); worst = Math.max(worst, w); avg += w / T;
}
console.log(`수동 지정 10명 포함: 예배 평균 최대차 평균 ${avg.toFixed(1)}, 최악 ${worst.toFixed(1)}`);

// 한 성별 5명을 한 구역에 몰아넣어도 인원은 맞아야 한다
for (let t = 0; t < 100; t++) {
  const P = make(54); P.forEach((p, i) => { p.gender = i < 18 ? 'M' : 'F'; if (i < 5) p.pin = 0; });
  assert(spread(A.assignBand(P, 6).map((x) => x.length)) <= 1);
}
// 구역 정원보다 많이 지정해도 전원 배정된다
const big = make(20); big.forEach((p, i) => { if (i < 15) p.pin = 1; });
const g = A.assignBand(big, 4); assert(g.flat().length === 20 && g[1].length === 15);
// 구역을 정하지 않은 묶음은 매번 다른 구역으로 간다
const hit = [0, 0, 0, 0, 0], P = make(50); P[0].group = P[1].group = 'x';
for (let t = 0; t < 1000; t++) hit[where(A.assignBand(P, 5), 0)]++;
assert(Math.min(...hit) > 140 && Math.max(...hit) < 260, hit.join());
console.log('묶음이 간 구역 분포(1000회):', hit.join(' '), '\n수동 지정 통과');
