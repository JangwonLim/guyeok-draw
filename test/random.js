const assert = require('assert');
const A = require('../site/assign.js');

// 무작위성: 같은 명단을 반복해 뽑으면 각자 모든 구역에 고르게 가야 한다
const P = Array.from({ length: 50 }, (_, id) => ({ id, gender: id % 2 ? 'M' : 'F', worship: (id * 37) % 101, meeting: (id * 53) % 101 }));
const cnt = P.map(() => [0, 0, 0, 0, 0]), N = 1500;
for (let t = 0; t < N; t++) A.assignBand(P, 5).forEach((g, d) => g.forEach((p) => cnt[p.id][d]++));
const f = cnt.flat().map((c) => c / N);
console.log('한 사람이 특정 구역에 갈 확률 (이상값 0.20):', Math.min(...f).toFixed(3), '~', Math.max(...f).toFixed(3));
assert(Math.min(...f) > .15 && Math.max(...f) < .25);

console.log('무작위성 통과');
