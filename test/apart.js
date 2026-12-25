const assert = require('assert');
const A = require('../site/assign.js');
const R = Math.random, spread = (a) => Math.max(...a) - Math.min(...a);
const make = (n) => Array.from({ length: n }, (_, id) => ({ id, gender: R() < .45 ? 'M' : 'F', worship: Math.round(R() * 100), meeting: Math.round(R() * 100) }));
const where = (g, id) => g.findIndex((x) => x.some((p) => p.id === id));
const ok = (g) => g.every((x) => x.every((p) => x.every((q) => p === q || !p.apart || !q.apart || !p.apart.some((a) => q.apart.includes(a)))));
const all = (g, P) => assert.deepStrictEqual(g.flat().map((p) => p.id).sort((a, b) => a - b), P.map((p) => p.id));

// 분리 지정을 지키면서 인원, 성별, 참석률 균형도 그대로여야 한다
const T = 300, gap = { 없음: 0, 있음: 0 };
for (let t = 0; t < T; t++) {
  const P = make(60), k = 6, plain = A.assignBand(P, k);
  P[0].apart = [0]; P[1].apart = [0, 1]; P[2].apart = [1];                    // 한 사람이 두 줄에 있다
  P[3].apart = P[4].apart = P[5].apart = P[6].apart = P[7].apart = P[8].apart = [2]; // 구역 수만큼 꽉 찬 묶음
  P[9].pin = 2; P[9].apart = P[10].apart = [3];                               // 구역이 정해진 사람과 떨어뜨리기
  P[11].group = P[12].group = 'x'; P[12].apart = P[13].apart = [4];           // 함께 가는 묶음과 떨어뜨리기
  const g = A.assignBand(P, k);
  assert(g && ok(g)); all(g, P);
  assert(where(g, 9) === 2 && where(g, 11) === where(g, 12));
  assert(spread(g.map((x) => x.length)) <= 1, '인원');
  for (const s of 'MF') assert(spread(g.map((x) => x.filter((p) => p.gender === s).length)) <= 2, '성별');
  const w = (x) => spread(x.map((y) => A.mean(y, (p) => p.worship)));
  gap.없음 += w(plain) / T; gap.있음 += w(g) / T;
}
console.log(`예배 평균 최대차: 지정 없음 ${gap.없음.toFixed(1)}, 분리 지정 있음 ${gap.있음.toFixed(1)}`);
assert(gap.있음 < gap.없음 + 3);

// 떨어뜨린 두 사람도 매번 무작위로, 모든 구역에 고르게 간다
const P = make(50), hit = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; P[0].apart = P[1].apart = [0];
for (let t = 0; t < 1500; t++) { const g = A.assignBand(P, 5); hit[0][where(g, 0)]++; hit[1][where(g, 1)]++; }
hit.flat().forEach((n) => assert(n > 220 && n < 380, hit.join(' / ')));
console.log('떨어뜨린 두 사람이 간 구역(1500회):', hit.map((h) => h.join(' ')).join(' / '));

// 한 성별이 한 명뿐이거나 사람이 아주 적어도 지킨다
for (let t = 0; t < 200; t++) {
  const Q = make(12); Q.forEach((p, i) => { p.gender = i ? 'F' : 'M'; }); Q[0].apart = Q[1].apart = [0]; Q[1].pin = 0;
  const g = A.assignBand(Q, 3); assert(g && ok(g)); all(g, Q); assert(spread(g.map((x) => x.length)) <= 1);
  const two = make(2); two[0].apart = two[1].apart = [0]; assert(ok(A.assignBand(two, 2)));
}
// 지킬 수 없는 조건이면 어긴 결과 대신 null
const no = make(10); no[0].apart = no[1].apart = no[2].apart = [0]; assert.strictEqual(A.assignBand(no, 2), null);
const pin = make(10); pin[0].pin = pin[1].pin = 1; pin[0].apart = pin[1].apart = [0]; assert.strictEqual(A.assignBand(pin, 3), null);
const one = make(4); one[0].apart = one[1].apart = [0]; assert.strictEqual(A.assignBand(one, 1), null);
console.log('분리 지정 통과');
