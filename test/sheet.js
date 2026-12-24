const assert = require('assert');
const S = require('../site/sheet.js'), XLSX = require('../site/vendor/xlsx.full.min.js');

// 날짜/성별/퍼센트
for (const [v, y] of [['2001-03-05', 2001], ['20080101', 2008], [20080101, 2008], ['980412', 1998], [10305, 2001], ['010305', 2001], ['1999.1.2', 1999], ['01', 2001], ['95년생', 1995], [2003, 2003], [36892, 2001], ['3/5/2001', 2001], ['', null], ['미상', null], ['2001년 3월', 2001]])
  assert.strictEqual(S.toYear(v), y, `${v} -> ${S.toYear(v)}`);
assert.deepStrictEqual(['M', 'f', '남', '자매', '?'].map(S.toGender), ['M', 'F', 'M', 'F', null]);

// 실제 xlsx 왕복: 날짜 셀, 연도 경계, 퍼센트 서식, 위쪽 제목 줄
const ws = XLSX.utils.aoa_to_sheet([['청년부 명단'], [], ['member_id', 'member_name', 'gender', 'birth_date', 'workship_pct', 'meeting_pct'],
  [1, '김하나', 'F', 36892, .85, .5], [2, '이두리', 'M', 36891, 1, 0], [3, '박세찬', 'M', '1994-12-31', .2, '']]);
ws.D4.z = ws.D5.z = 'yyyy-mm-dd'; ws.E4.z = ws.E5.z = ws.E6.z = '0%';
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '명단');
const sh = S.readFile(XLSX, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), 'a.xlsx')[0];
const h = S.findHeader(sh.rows), got = S.toPeople(sh.rows, h.row, S.guessColumns(sh.rows[h.row]));
assert.deepStrictEqual(got.map((p) => [p.name, p.gender, p.year, p.worship, p.meeting, p.line]),
  [['김하나', 'F', 2001, 85, 50, 4], ['이두리', 'M', 2000, 100, 0, 5], ['박세찬', 'M', 1994, 20, null, 6]]);
const csv = S.readFile(XLSX, Buffer.from('member_name,gender,birth_date,workship_pct,meeting_pct\n김하나,F,010305,85,40\n'), 'a.csv')[0];
assert.strictEqual(S.toPeople(csv.rows, 0, S.guessColumns(csv.rows[0]))[0].year, 2001);
// 참석 횟수 열이 앞에 있어도 참석률 열을 골라야 한다
const H = ['group_name', 'member_name', 'gender', 'birth_date', 'total_days', 'worship_count', 'meeting_count', 'worship_pct', 'meeting_pct'];
const names = (h) => Object.values(S.guessColumns(h)).map((i) => h[i]);
assert.deepStrictEqual(names(H), ['member_name', 'gender', 'birth_date', 'worship_pct', 'meeting_pct']);
assert.deepStrictEqual(names(['이름', '성별', '생년월일', '예배 횟수', '예배 참석률', '모임횟수', '모임출석율']), ['이름', '성별', '생년월일', '예배 참석률', '모임출석율']);
assert.deepStrictEqual(names(['member_name', 'gender', 'birth_date', 'workship_pct', 'meeting_pct']), ['member_name', 'gender', 'birth_date', 'workship_pct', 'meeting_pct']);
console.log('엑셀 읽기 통과');
