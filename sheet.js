// 엑셀/CSV를 읽어 사람 목록으로 바꾼다.
(function (root) {
  const FIELDS = [
    { key: 'name', label: '이름', re: [/^member_?name$/i, /이름|성명/, /name/i] },
    { key: 'gender', label: '성별', re: [/gender|^sex$|성별/i] },
    { key: 'birth', label: '생년월일', re: [/birth|생년|생일|출생/i] },
    { key: 'worship', label: '예배 참석률', re: [/(work?ship|예배).*(pct|percent|rate|율|률|%)/i, /(work?ship|예배)(?!.*(count|days|횟수|일수))/i, /work?ship|예배/i] },
    { key: 'meeting', label: '모임 참석률', re: [/(meeting|모임).*(pct|percent|rate|율|률|%)/i, /(meeting|모임)(?!.*(count|days|횟수|일수))/i, /meeting|모임/i] },
  ];
  const pad = (n, l) => String(n).padStart(l, '0');

  // 셀 서식을 살려 텍스트로 바꾼다. 날짜 -> YYYY-MM-DD, 퍼센트 -> 85%
  function sheetRows(XLSX, wb, name) {
    const ws = wb.Sheets[name];
    if (!ws || !ws['!ref']) return [];
    const r = XLSX.utils.decode_range(ws['!ref']), rows = [];
    const date1904 = !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904);
    for (let y = r.s.r; y <= r.e.r; y++) {
      const row = [];
      for (let x = r.s.c; x <= r.e.c; x++) {
        const c = ws[XLSX.utils.encode_cell({ r: y, c: x })];
        if (!c || c.v == null || c.t === 'e') { row.push(''); continue; }
        if (c.t === 'n' && c.z && XLSX.SSF.is_date(c.z)) {
          const d = XLSX.SSF.parse_date_code(c.v, { date1904 });
          row.push(d ? `${d.y}-${pad(d.m, 2)}-${pad(d.d, 2)}` : '');
        } else if (c.t === 'n' && c.z && String(c.z).includes('%')) row.push(+(c.v * 100).toFixed(4) + '%');
        else row.push(c.t === 'n' ? c.v : String(c.v).trim());
      }
      rows.push(row);
    }
    return rows;
  }

  function readFile(XLSX, buffer, filename) {
    let wb;
    if (/\.(csv|tsv|txt)$/i.test(filename)) {
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
      catch (e) { text = new TextDecoder('euc-kr').decode(buffer); }
      wb = XLSX.read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: true });
    } else wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellNF: true });
    return wb.SheetNames.map((name) => ({ name, rows: sheetRows(XLSX, wb, name) })).filter((s) => s.rows.length);
  }

  function guessColumns(header) {
    const map = {}, used = new Set();
    FIELDS.forEach((f) => {
      map[f.key] = -1;
      for (const re of f.re) {
        const i = header.findIndex((h, n) => !used.has(n) && re.test(String(h).trim()));
        if (i >= 0) { map[f.key] = i; used.add(i); break; }
      }
    });
    return map;
  }
  // 제목 줄이 첫 줄이 아닐 수도 있어 앞의 10줄에서 찾는다.
  function findHeader(rows) {
    let best = { row: 0, hits: -1 };
    rows.slice(0, 10).forEach((r, i) => {
      const hits = Object.values(guessColumns(r)).filter((c) => c >= 0).length;
      if (hits > best.hits) best = { row: i, hits };
    });
    return best;
  }

  const twoDigit = (n) => (n > new Date().getFullYear() % 100 ? 1900 : 2000) + n;
  function toYear(v) {
    if (v === '' || v == null) return null;
    const s = String(v).trim(), max = new Date().getFullYear();
    const ok = (y) => (y >= 1900 && y <= max ? y : null);
    let m = s.match(/^(\d{4})(?!\d)/);
    if (m && ok(+m[1])) return +m[1];
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return ok(+m[1]);
    if (/^\d{5,6}$/.test(s)) {
      const p = pad(s, 6), mo = +p.slice(2, 4), d = +p.slice(4);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return twoDigit(+p.slice(0, 2));
      if (typeof v === 'number') return ok(new Date(Date.UTC(1899, 11, 30) + v * 864e5).getUTCFullYear());
      return null;
    }
    if ((m = s.match(/^['’]?(\d{1,2})(?:$|\s*[년.\-\/])/))) {
      const tail = s.match(/^\d{1,2}[\/.\-]\d{1,2}[\/.\-](\d{4})$/);
      return tail ? ok(+tail[1]) : twoDigit(+m[1]);
    }
    return null;
  }
  function toGender(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase();
    if (/^(m|male|남|남자|남성|형제)$/.test(s)) return 'M';
    if (/^(f|female|여|여자|여성|자매)$/.test(s)) return 'F';
    return null;
  }
  // 0.85, 85, "85%" 를 모두 85로. 소수 표기인지는 열 전체를 보고 정한다.
  function pctReader(values) {
    const plain = values.map((v) => (String(v).includes('%') || v === '' ? NaN : Number(v))).filter((n) => !isNaN(n));
    const scale = plain.length && Math.max(...plain) <= 1 ? 100 : 1;
    return (v) => {
      const s = String(v == null ? '' : v).trim();
      if (!s) return null;
      const n = s.includes('%') ? parseFloat(s) : Number(s) * scale;
      return isNaN(n) ? null : Math.max(0, Math.min(100, n));
    };
  }

  function toPeople(rows, headerRow, map) {
    const body = rows.slice(headerRow + 1);
    const col = (r, k) => (map[k] >= 0 && r[map[k]] != null ? r[map[k]] : '');
    const w = pctReader(body.map((r) => col(r, 'worship'))), m = pctReader(body.map((r) => col(r, 'meeting')));
    return body.map((r, i) => ({
      id: i, line: headerRow + i + 2,
      name: String(col(r, 'name')).trim(), rawBirth: String(col(r, 'birth')), rawGender: String(col(r, 'gender')),
      gender: toGender(col(r, 'gender')), year: toYear(col(r, 'birth')),
      worship: w(col(r, 'worship')), meeting: m(col(r, 'meeting')),
    })).filter((p) => p.name);
  }

  const api = { FIELDS, readFile, guessColumns, findHeader, toPeople, toYear, toGender, pctReader };
  if (typeof module !== 'undefined') module.exports = api; else root.Sheet = api;
})(typeof window !== 'undefined' ? window : globalThis);
