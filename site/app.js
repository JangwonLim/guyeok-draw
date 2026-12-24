(function () {
  const $app = document.getElementById('app');
  // 주소에 ?demo 가 붙으면 데모. 저장 공간이 달라 실제 명단과 섞이지 않는다.
  const DEMO = new URLSearchParams(location.search).has('demo');
  const KEY = 'guyeok-draw-v1' + (DEMO ? '-demo' : '');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const len = (s) => Math.max(2, [...String(s)].reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? .62 : 1), 0));

  /* ---------- 상태 ---------- */
  const uid = () => Math.random().toString(36).slice(2, 9);
  const blank = () => ({ id: uid(), name: '', leader: '', vice: '' });
  const fresh = () => ({
    bands: [{ from: 2001, to: 2008, n: 5 }, { from: 1995, to: 2000, n: 7 }, { from: null, to: 1994, n: 6 }]
      .map((b) => ({ from: b.from, to: b.to, districts: Array.from({ length: b.n }, blank) })),
    file: null,   // {name, sheets:[{name,rows}], sheet, header, map}
    fixes: {},    // 행 번호 -> {year, gender, use}
    keep: 14, at: 0, // 보관 일수, 마지막으로 바꾼 때
    rules: [],    // 수동 지정 [{ids:[행 번호], to: 구역 id 또는 ''(같은 구역이기만 하면 됨)}]
    result: null, // {sig, groups:[[personId]]}
    seen: 0,
  });
  // 자동 삭제: 마지막으로 바꾼 지 정해진 날이 지나면 저장된 내용을 통째로 지운다.
  // 서버가 없어 사이트가 열려 있거나 다시 열릴 때만 지울 수 있다. 그래서 화면에 그리기 전에 먼저 확인한다.
  const KEEP = [1, 7, 14, 30], DAY = 864e5;
  const deadline = (st) => (st.at || Date.now()) + (KEEP.includes(st.keep) ? st.keep : 14) * DAY;
  function purge() {
    let mine = false;
    ['guyeok-draw-v1', 'guyeok-draw-v1-demo'].forEach((k) => {
      try {
        const st = JSON.parse(localStorage.getItem(k));
        if (st && Date.now() > deadline(st)) { localStorage.removeItem(k); mine = mine || k === KEY; }
      } catch (e) { localStorage.removeItem(k); }
    });
    return mine;
  }
  const expired = purge();
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  // 예전에 저장한 내용에는 없는 값
  S.rules = S.rules || [];
  S.bands.forEach((b) => b.districts.forEach((d) => (d.id = d.id || uid())));
  S.keep = KEEP.includes(S.keep) ? S.keep : 14;
  const EXPIRED = '보관 기간이 지나 저장된 명단과 결과를 자동으로 지웠습니다.';
  let notice = expired ? EXPIRED : '', ruleNote = {};
  const isCount = (h) => /count|days|횟수|일수/i.test(String(h || ''));
  // 예전 버전이 참석률 대신 참석 횟수 열을 골라 저장한 경우 한 번만 바로잡는다.
  if (S.file && !S.mapFixed) {
    const head = S.file.sheets[S.file.sheet].rows[S.file.header], best = Sheet.guessColumns(head);
    const moved = ['worship', 'meeting'].filter((k) => isCount(head[S.file.map[k]]) && best[k] >= 0 && !isCount(head[best[k]]));
    moved.forEach((k) => (S.file.map[k] = best[k]));
    if (moved.length) notice = `참석 횟수로 잘못 읽던 열을 참석률(${moved.map((k) => head[best[k]]).join(', ')})로 바꿨습니다.${S.result ? ' 구역을 다시 뽑아 주세요.' : ''}`;
  }
  S.mapFixed = true;
  // 내용을 바꾼 때부터 보관 기간을 다시 센다. (열어 보기만 한 것은 세지 않는다)
  const save = (touch = true) => {
    S.mapFixed = true;
    if (touch || !S.at) S.at = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { console.warn('저장 실패', e); }
  };

  /* ---------- 계산 ---------- */
  const bandLabel = (b) => (b.from && b.to ? `${b.from}–${b.to}년생` : b.to ? `${b.to}년 이전 출생` : b.from ? `${b.from}년 이후 출생` : '나이대 미정');
  const yy = (y) => String(y % 100).padStart(2, '0');
  const bandShort = (b) => (b.from && b.to ? `${yy(b.from)}–${yy(b.to)}` : b.to ? `${yy(b.to)} 이전` : b.from ? `${yy(b.from)} 이후` : '미정');
  const inBand = (b, y) => (b.from || b.to) && y >= (b.from || 0) && y <= (b.to || 9999);
  const districts = () => S.bands.flatMap((b, bi) => b.districts.map((d) => ({ ...d, band: b, bi }))).map((d, i) => ({ ...d, no: i + 1, title: d.name.trim() || `${i + 1}구역` }));
  const nameKey = (s) => s.replace(/\s/g, '');

  function people() {
    if (!S.file) return [];
    const sh = S.file.sheets[S.file.sheet];
    const leaders = new Set(districts().flatMap((d) => [d.leader, d.vice]).flatMap((s) => [...s.split(/[\s,\/·&]+/), s]).map(nameKey).filter((s) => s.length > 1));
    const dup = new Set(), all = districts();
    const list = Sheet.toPeople(sh.rows, S.file.header, S.file.map).map((p) => {
      const fx = S.fixes[p.id] || {};
      const q = { ...p, year: fx.year || p.year, gender: fx.gender || p.gender };
      q.bi = q.year ? S.bands.findIndex((b) => inBand(b, q.year)) : -1;
      const k = nameKey(q.name) + '|' + q.rawBirth + '|' + q.gender;
      q.issues = [];
      // 처음 읽은 값에 문제가 있었으면, 고친 뒤에도 줄을 남겨 다시 고칠 수 있게 한다.
      if (!p.year || S.bands.every((b) => !inBand(b, p.year))) q.issues.push('year');
      if (!p.gender) q.issues.push('gender');
      if (leaders.has(nameKey(q.name))) q.issues.push('leader');
      if (dup.has(k)) q.issues.push('dup'); dup.add(k);
      q.use = fx.use != null ? fx.use : !q.issues.includes('leader');
      return q;
    });
    // 수동 지정: 구역을 정한 사람은 나이대와 상관없이 그 구역의 나이대로 들어간다.
    const by = new Map(list.map((p) => [p.id, p]));
    S.rules.forEach((r, i) => {
      const who = r.ids.map((id) => by.get(id)).filter((p) => p && p.use), d = all.find((x) => x.id === r.to);
      who.forEach((p) => {
        p.home = p.bi;
        if (d) { p.pin = d.no; p.bi = d.bi; } else if (!r.to && who.length > 1) p.grp = i;
      });
    });
    list.forEach((p) => (p.ok = !p.use || (p.bi >= 0 && !!p.gender)));
    // 참석률이 빈칸이면 본인 나이대의 평균으로 채운다. (수동 지정으로 다른 나이대 구역에 가도 원래 나이대 기준)
    const own = (p) => (p.home >= 0 ? p.home : p.bi);
    ['worship', 'meeting'].forEach((k) => {
      const known = list.filter((p) => p.use && p[k] != null), avg = {};
      const mean = (i) => {
        if (avg[i] == null) { const g = known.filter((p) => own(p) === i); avg[i] = Math.round(10 * Assign.mean(g.length ? g : known, (p) => p[k])) / 10; }
        return avg[i];
      };
      const blank = list.filter((p) => p[k] == null);
      blank.forEach((p) => { p.noPct = true; p.filled = { ...p.filled, [k]: mean(own(p)) }; });
      blank.forEach((p) => (p[k] = p.filled[k]));
    });
    return list;
  }
  // 함께 묶은 사람들(2명 이상)이 갈 수 있는 나이대. 제한이 없으면 null
  function groupBands(r, ppl) {
    const who = ppl.filter((p) => r.ids.includes(p.id) && p.use), own = new Set(who.map((p) => p.home).filter((b) => b >= 0));
    return who.length > 1 && own.size ? own : null;
  }
  function ruleProblem(r, ppl) {
    const own = groupBands(r, ppl), d = districts().find((x) => x.id === r.to);
    if (r.to && !d) return '지정한 구역이 삭제되었습니다. 구역을 다시 골라 주세요.';
    if (own && !d && own.size > 1) return '나이대가 서로 다른 사람들입니다. 이 중 한 사람의 나이대에 있는 구역을 골라 주세요.';
    if (own && d && !own.has(d.bi)) return `${d.no}구역은 이 사람들의 나이대가 아닙니다. 구역을 다시 골라 주세요.`;
    return '';
  }
  const signature = (ppl) => {
    const manual = ppl.filter((p) => p.use && (p.pin || p.grp != null)).map((p) => [p.id, p.pin || 0, p.grp == null ? -1 : p.grp]);
    return JSON.stringify([S.bands.map((b) => [b.from, b.to, b.districts.length]), ppl.filter((p) => p.use).map((p) => [p.id, p.name, p.gender, p.year, p.worship, p.meeting]), ...(manual.length ? [manual] : [])]);
  };

  function blockers(ppl) {
    const out = [];
    S.bands.forEach((b, i) => {
      if (!b.from && !b.to) out.push(`${i + 1}번째 나이대의 출생연도를 적어 주세요.`);
      else if (b.from && b.to && b.from > b.to) out.push(`${bandLabel(b)}: 앞 연도가 뒤 연도보다 큽니다.`);
      S.bands.slice(i + 1).forEach((c) => {
        if ((b.from || b.to) && (c.from || c.to) && (b.from || 0) <= (c.to || 9999) && (c.from || 0) <= (b.to || 9999)) out.push(`${bandLabel(b)}과 ${bandLabel(c)}의 연도가 겹칩니다.`);
      });
      if (!b.districts.length && ppl.some((p) => p.use && p.bi === i)) out.push(`${bandLabel(b)}에 구역이 없습니다.`);
    });
    if (!S.file) { out.push('명단 파일을 불러와 주세요.'); return out; }
    const miss = Sheet.FIELDS.filter((f) => S.file.map[f.key] < 0);
    if (miss.length) out.push(`명단에서 ${miss.map((f) => f.label).join(', ')} 열을 골라 주세요.`);
    else {
      const bad = ppl.filter((p) => !p.ok).length;
      if (bad) out.push(`확인이 필요한 사람 ${bad}명을 고치거나 제외해 주세요.`);
      const wrong = S.rules.filter((r) => ruleProblem(r, ppl)).length;
      if (wrong) out.push(`수동 지정 ${wrong}건을 고쳐 주세요.`);
      if (!ppl.some((p) => p.use)) out.push('배정할 사람이 없습니다.');
    }
    return out;
  }

  function draw() {
    const ppl = people();
    if (blockers(ppl).length) return;
    if (S.result && S.seen && !confirm('이미 공개한 결과가 있습니다. 지우고 다시 뽑을까요?')) return;
    const base = S.bands.map((_, i) => S.bands.slice(0, i).reduce((n, b) => n + b.districts.length, 0));
    const groups = S.bands.flatMap((b, i) => Assign.assignBand(
      ppl.filter((p) => p.use && p.bi === i).map((p) => ({ ...p, pin: p.pin ? p.pin - 1 - base[i] : null, group: p.grp })), b.districts.length));
    S.result = { sig: signature(ppl), groups: groups.map((g) => g.map((p) => p.id)) };
    S.seen = 0;
    save(); renderSetup();
    document.getElementById('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // 뽑은 뒤 설정이 바뀌었으면 null
  function outcome() {
    if (!S.result) return null;
    const ppl = people();
    if (signature(ppl) !== S.result.sig) return null;
    const by = new Map(ppl.map((p) => [p.id, p]));
    return districts().map((d, i) => ({ ...d, members: S.result.groups[i].map((id) => by.get(id)) }));
  }

  /* ---------- 그림 ---------- */
  const COMBO = [['g', 'l'], ['l', 'b'], ['b', 'l'], ['s', 'g'], ['b', 's'], ['l', 'g'], ['s', 'b'], ['g', 's']];
  const combo = (no) => COMBO[(no - 1) % COMBO.length];
  function leaf(n, w, h, ang, fill) {
    const f = (v) => v.toFixed(1), step = (h * .74) / n, t = step * .5;
    const petal = (x, y, l, th, deg) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})" d="M0 0C${f(l * .25)} ${f(-th * 1.15)},${f(l)} ${f(-th * 1.5)},${f(l)} 0C${f(l)} ${f(th * 1.05)},${f(l * .35)} ${f(th * .95)},0 0Z"/>`;
    let o = '';
    for (let i = 0; i < n; i++) {
      const y = h * .38 - i * step, l = w * (.8 + .3 * Math.sin((Math.PI * (i + .6)) / n));
      o += petal(-w * .03, y, l, t, -ang - i * 4) + petal(w * .03, y - step * .22, l * .95, t, 180 + ang + i * 4);
    }
    o += petal(0, h * .38 - (n - 1) * step - step * .2, h * .36, t, -90);
    return `<g fill="var(--${fill})">${o}<path d="M${f(-w * .07)} ${f(h / 2)}L${f(-w * .035)} ${f(-h * .3)}H${f(w * .035)}L${f(w * .07)} ${f(h / 2)}Z"/></g>`;
  }
  const shape = (no) => [2 + (no % 3), [22, 38, 30, 46][no % 4], [-14, 12, -6, 18, -20, 8][(no * 5) % 6]];
  const smallLeaf = (no) => { const [n, a, r] = shape(no); return `<svg viewBox="-70 -70 140 140" aria-hidden="true"><g transform="rotate(${r})">${leaf(n, 50, 112, a, combo(no)[1])}</g></svg>`; };
  const bigLeaf = (no) => { const [n, a, r] = shape(no); return `<svg class="art" viewBox="0 0 560 384" aria-hidden="true"><g class="leafy"><g transform="translate(352 214) rotate(${r})">${leaf(Math.max(3, n), 190, 470, a, combo(no)[1])}</g></g></svg>`; };

  function windowHTML(cur, seen) {
    let no = 0;
    return `<nav class="window" aria-label="구역">${S.bands.map((b) => `<div class="lancet">${b.districts.map(() => {
      no++;
      return no <= seen
        ? `<button class="glass c-${combo(no)[0]}${no === cur ? ' now' : ''}" data-act="go" data-no="${no}" aria-label="${no}구역 다시 보기"${no === cur ? ' aria-current="true"' : ''}>${smallLeaf(no)}</button>`
        : `<div class="glass">${no}</div>`;
    }).join('')}</div>`).join('')}</nav>`;
  }

  /* ---------- 발표 화면 ---------- */
  const fsBtn = () => (document.fullscreenEnabled ? `<button data-act="full">${document.fullscreenElement ? '전체 화면 끄기' : '전체 화면'}</button>` : '');
  function renderCover(out) {
    $app.innerHTML = `<main class="stage">${windowHTML(0, S.seen)}<div class="cover"><h1>구역 발표</h1>
      <div class="btns"><button class="main" data-act="next">구역 공개</button>${fsBtn()}<button data-act="setup">설정으로</button></div></div></main>`;
  }
  /* ---------- 시작 장면: 이름 조각이 섞여 창문으로 들어간다 ----------
     이미 뽑은 결과를 공개하기 전의 연출이다. 색, 섞이는 순서, 날아가는 칸은 모두 결과와 상관없이
     무작위로 정해서 화면만 보고 배정이나 참석률을 짐작할 수 없다. */
  let mixing = 0, hush = null, audio = null;
  function stopMix() {
    if (!mixing) return false;
    clearTimeout(mixing); mixing = 0;
    if (hush) { hush(); hush = null; }
    const m = document.querySelector('.mix'); if (m) m.remove();
    return true;
  }
  // 카드 섞는 소리. 음원 파일 없이 짧은 잡음을 겹쳐 만든다. 돌려주는 함수를 부르면 소리가 멎는다.
  function shuffleSound(turn, total) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio = audio || new AC();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const LOUD = 2.6, c = audio, t0 = c.currentTime + .03, rnd = (a, b) => a + Math.random() * (b - a);
      const out = c.createGain(), soft = c.createBiquadFilter(), comp = c.createDynamicsCompressor();
      // 날카로운 높은 소리를 깎아 두툼한 종이 느낌을 낸다
      soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = .5;
      out.gain.value = LOUD; out.connect(soft); soft.connect(comp); comp.connect(c.destination);
      const noise = c.createBuffer(1, c.sampleRate, c.sampleRate), data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // 잡음 한 토막: at(초)부터 len초, type 필터 freq, 크기 vol, 커지는 시간 rise
      const puff = (at, len, type, freq, q, vol, rise) => {
        const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        n.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
        g.gain.setValueAtTime(.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(vol, t0 + at + rise);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + at + len);
        n.connect(f); f.connect(g); g.connect(out);
        n.start(t0 + at, rnd(0, .9 - Math.min(.8, len)), len + .02);
      };
      // 카드 한 장: 두툼한 몸통 소리에 종이가 스치는 소리를 조금 얹는다
      const snap = (at, vol) => { puff(at, rnd(.045, .07), 'bandpass', rnd(420, 820), .9, vol, .005); puff(at, rnd(.025, .04), 'bandpass', rnd(1300, 2100), .8, vol * .38, .004); };
      // 한 번 섞을 때마다 카드가 차르륵 넘어간다
      for (let k = 1; k < turn.length; k++) {
        const a = turn[k - 1] / 1000, d = (turn[k] - turn[k - 1]) / 1000, span = Math.min(d * .8, .75), n = Math.round(7 + span * 15), from = a + (d - span) * .45;
        puff(from, span, 'bandpass', 650, .5, .12, span * .5);
        for (let i = 0; i < n; i++) { const x = i / (n - 1); snap(from + span * x ** .85 + rnd(0, .008), rnd(.3, .55) * (.55 + .45 * Math.sin(Math.PI * x))); }
      }
      // 창문으로 날아갈 때는 가볍게 스치는 소리, 끝에는 카드를 툭 모으는 소리
      const fly = turn[turn.length - 1] / 1000 + .25, end = total / 1000;
      for (let i = 0; i < 34; i++) snap(fly + rnd(0, 1.5), rnd(.1, .24));
      puff(fly, .85, 'bandpass', 550, .5, .14, .4); puff(fly + .75, .85, 'bandpass', 750, .5, .14, .4);
      puff(end - .08, .16, 'lowpass', 300, .8, .9, .008); puff(end + .1, .2, 'lowpass', 240, .8, .9, .008);
      return () => { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(LOUD, t); out.gain.linearRampToValueAtTime(0, t + .08); setTimeout(() => out.disconnect(), 200); };
    } catch (e) { return null; } // 소리가 안 되는 브라우저에서도 장면은 그대로 진행한다
  }
  function playMix(out) {
    const names = Assign.shuffle(out.flatMap((d) => d.members.map((p) => p.name))), n = names.length, cover = document.querySelector('.cover');
    if (mixing || !n || !cover || matchMedia('(prefers-reduced-motion:reduce)').matches) { go('#reveal/1'); return; }
    cover.innerHTML = '';
    const win = document.querySelector('.window').getBoundingClientRect(), phone = innerWidth <= 860, pad = phone ? 16 : Math.min(innerWidth * .042, 96);
    const L = phone ? pad : cover.getBoundingClientRect().left, T = phone ? win.bottom + 20 : win.top;
    const W = innerWidth - pad - L, H = innerHeight - (phone ? 130 : innerHeight * .15) - T;
    // 모든 이름이 겹치지 않고 들어가는 가장 큰 글자 크기
    const wide = Math.min(7, Math.max(3, ...names.map(len))) + 1.3, tall = 1.95;
    let size = 46;
    while (size > 7 && Math.floor(W / (wide * size)) * Math.floor(H / (tall * size)) < n) size -= .5;
    const cols = Math.max(1, Math.floor(W / (wide * size))), rows = Math.ceil(n / cols), cw = W / cols, ch = Math.min(H / rows, size * 3);
    const top = T + (H - ch * rows) / 2, rnd = (a, b) => a + Math.random() * (b - a);
    const slot = (i) => [L + ((i % cols) + .5) * cw + rnd(-.06, .06) * cw, top + (Math.floor(i / cols) + .5) * ch + rnd(-.08, .08) * ch];
    const ROUNDS = 12, IN = 900, FLY = 900, GAP = 1500;
    // 처음엔 천천히(1.3초), 갈수록 빠르게(0.32초) 섞는다. turn[k]는 k번째로 섞기 시작하는 때.
    const turn = [IN];
    for (let k = 0; k < ROUNDS; k++) turn.push(turn[k] + 1300 * (320 / 1300) ** (k / (ROUNDS - 1)));
    const mixed = turn[ROUNDS], total = mixed + 250 + GAP + FLY;
    const order = [names.map((_, i) => i), ...Array.from({ length: ROUNDS }, () => Assign.shuffle(names.map((_, i) => i)))];
    const panes = [...document.querySelectorAll('.glass')].map((g) => g.getBoundingClientRect());
    document.body.insertAdjacentHTML('beforeend', `<div class="mix"><div aria-hidden="true" style="font-size:${size}px">${names.map((x) => `<span class="c-${'bgls'[Math.floor(Math.random() * 4)]}">${esc(x)}</span>`).join('')}</div><button data-act="next">건너뛰기</button></div>`);
    [...document.querySelectorAll('.mix span')].forEach((el, i) => {
      const at = ([x, y], r, k = 1) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${r.toFixed(1)}deg) scale(${k})`;
      const p = order.map((o) => slot(o[i])), r = () => rnd(-5, 5), end = total, ease = 'cubic-bezier(.6,0,.3,1)', late = Math.random() * 450;
      const kf = [{ offset: 0, opacity: 0, transform: at(p[0], rnd(-30, 30), .4) }, { offset: late / end, opacity: 0, transform: at(p[0], rnd(-30, 30), .4), easing: 'cubic-bezier(.2,.8,.2,1)' }];
      let t = late + 400, cur = at(p[0], r());
      kf.push({ offset: t / end, opacity: 1, transform: cur });
      for (let k = 1; k <= ROUNDS; k++) {
        const d = turn[k] - turn[k - 1], s0 = turn[k - 1] + Math.random() * d * .18, s1 = turn[k] - d * .04;
        kf.push({ offset: s0 / end, opacity: 1, transform: cur, easing: 'ease-in' });
        const [a, b] = [p[k - 1], p[k]], bend = rnd(-.28, .28);
        kf.push({ offset: (s0 + s1) / 2 / end, opacity: 1, transform: at([(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend], rnd(-14, 14), 1.06), easing: 'ease-out' });
        cur = at(b, r());
        kf.push({ offset: s1 / end, opacity: 1, transform: cur });
      }
      const f0 = mixed + 250 + Math.random() * GAP, g = panes[Math.floor(Math.random() * panes.length)];
      const goal = [g.left + g.width * rnd(.3, .7), g.top + g.height * rnd(.3, .7)];
      // 날아가는 칸은 실제 배정과 무관하므로, 출발하기 전에 글자를 지워 색종이만 남긴다.
      kf.push({ offset: (f0 - 240) / end, opacity: 1, transform: cur, color: getComputedStyle(el).color });
      kf.push({ offset: f0 / end, opacity: 1, transform: cur, color: 'transparent', easing: ease });
      kf.push({ offset: (f0 + FLY * .85) / end, opacity: 1, transform: at(goal, rnd(-60, 60), .16) });
      kf.push({ offset: Math.min(1, (f0 + FLY) / end), opacity: 0, transform: at(goal, 0, .05) });
      kf.push({ offset: 1, opacity: 0, transform: at(goal, 0, .05), color: 'transparent' });
      el.animate(kf, { duration: total, fill: 'both' });
    });
    document.querySelectorAll('.glass').forEach((g) => g.animate([{ backgroundColor: '#E6EBF2' }, { backgroundColor: '#BFCDE4' }, { backgroundColor: '#E6EBF2' }],
      { duration: 500, iterations: 4, delay: mixed + 700 + Math.random() * 400 }));
    hush = shuffleSound(turn, total);
    mixing = setTimeout(() => { stopMix(); go('#reveal/1'); }, total + 350);
  }

  // 모든 구역을 통틀어 가장 붐비는 구역도 들어가는 크기를 구해, 전 구역에 똑같이 쓴다.
  // 유난히 긴 이름은 칸을 두 개 이상 쓰게 해서 전체 글자가 작아지지 않게 한다.
  function namesLayout(out, w, h) {
    const phone = innerWidth <= 860, lens = out.map((d) => d.members.map((p) => len(p.name)));
    const longest = Math.max(3, ...lens.flat());
    let best = null;
    for (const c of phone ? [3] : [4, 3, 5, 6]) for (const unit of new Set([3, 3.7, 4, 5, longest])) {
      if (unit > longest) continue;
      const span = (l) => Math.min(c, Math.max(1, Math.ceil((l + .55) / (unit + .55) - .001)));
      if (longest + .1 > c * (unit + .55)) continue;
      const rows = Math.max(1, ...lens.map((ls) => { let r = 1, x = 0; ls.forEach((l) => { const n = span(l); if (x + n > c) { r++; x = 0; } x += n; }); return r; }));
      const size = Math.min(w / c / (unit + .55), phone ? 34 : h / rows / 1.53, 96);
      if (!best || size > best.size + .5) best = { c, size, span };
    }
    return best || { c: 1, size: Math.min(w / (longest + .55), 34), span: () => 1 };
  }
  function fitNames() {
    const box = document.querySelector('.names'), out = box && outcome();
    if (!out) return;
    const { c, size, span } = namesLayout(out, box.clientWidth, box.clientHeight), ul = box.firstElementChild;
    ul.style.gridTemplateColumns = `repeat(${c}, minmax(0, 1fr))`;
    ul.style.fontSize = size.toFixed(1) + 'px';
    [...ul.children].forEach((li) => (li.style.gridColumn = `span ${span(len(li.textContent))}`));
  }
  function renderReveal(out, no) {
    const d = out[no - 1], m = d.members, first = no > S.seen;
    if (first) { S.seen = no; save(); }
    const lead = [['구역종', d.leader], ['부구역종', d.vice]].filter((x) => x[1].trim());
    $app.innerHTML = `<main class="stage${first ? ' go' : ''}">${windowHTML(no, S.seen)}<section class="right" aria-live="polite">
      <div class="panel c-${combo(no)[0]}">${bigLeaf(no)}
        <h1 style="--len:${len(d.title)}">${esc(d.title)}</h1>
        <div class="lead">${lead.map(([k, v]) => `<p><span>${k}</span>${esc(v)}</p>`).join('')}</div></div>
      <div class="names"><ul style="--gap:${Math.min(.14, 1.6 / (m.length || 1)).toFixed(3)}s">${m.map((p, i) => `<li style="--i:${i}">${esc(p.name)}</li>`).join('')}</ul></div>
      <div class="foot"><div class="btns">${fsBtn()}<button data-act="prev">이전</button><button class="main" data-act="next">${no < out.length ? '다음 구역' : '전체 명단 보기'}</button></div></div>
    </section></main>`;
    fitNames();
  }

  /* ---------- 전체 명단: 구역 번호순으로, 되도록 3페이지 안에 고르게 나눈다 ---------- */
  function listPages(out) {
    const n = out.length, pages = Math.max(Math.min(3, Math.ceil(n / 6)), Math.ceil(n / 9)), per = Math.ceil(n / pages);
    return Array.from({ length: Math.ceil(n / per) }, (_, i) => out.slice(i * per, (i + 1) * per));
  }
  function renderList(out, page) {
    const pages = listPages(out), ds = pages[page - 1];
    const cols = ds.length <= 4 ? Math.max(2, ds.length) : ds.length <= 6 || ds.length === 9 ? 3 : 4;
    $app.innerHTML = `<main class="lists"><header><h1>전체 명단</h1></header>
      <div class="cards" style="--cols:${cols}">${ds.map((d) => `<article class="card"><div class="arch c-${combo(d.no)[0]}">${smallLeaf(d.no)}</div><div>
        <h2>${esc(d.title)}</h2>
        <p class="ld">${[['구역종', d.leader], ['부구역종', d.vice]].filter((x) => x[1].trim()).map(([k, v]) => `${k} <b>${esc(v)}</b>`).join('&ensp;')}</p>
        <ul>${d.members.map((p) => `<li>${esc(p.name)}</li>`).join('')}</ul></div></article>`).join('')}</div>
      <div class="foot"><p>${page} / ${pages.length} 페이지</p><div class="btns">${page < pages.length ? '<button data-act="setup">설정으로</button>' : ''}<button data-act="export">엑셀로 저장</button><button data-act="prev">이전</button>${page < pages.length ? '<button class="main" data-act="next">다음 명단</button>' : '<button class="main end" data-act="setup">설정으로</button>'}</div></div></main>`;
    fitList();
  }

  // 스크롤 없이 한 화면에 들어가는 가장 큰 글자 크기를 고른다. (휴대폰은 스크롤)
  function fitList() {
    const c = document.querySelector('.cards');
    if (!c) return;
    let k = innerWidth > 860 ? 1.5 : 1;
    do c.style.setProperty('--k', k.toFixed(2)); while (innerWidth > 860 && document.documentElement.scrollHeight > innerHeight && (k -= .04) > .7);
  }

  // 발표 중에 실수로 설정 화면이 비치지 않도록 한 번 더 묻는다.
  // 브라우저 기본 확인 창은 전체 화면을 끝내 버려서 직접 띄운다.
  function askSetup() {
    closeAsk();
    document.body.insertAdjacentHTML('beforeend', `<dialog class="ask" aria-labelledby="askT"><p id="askT">정말 설정으로 돌아가시겠습니까?</p>
      <div class="btns"><button data-act="stay" autofocus>취소</button><button class="main" data-act="leave">설정으로 돌아가기</button></div></dialog>`);
    const d = document.querySelector('.ask');
    d.addEventListener('close', () => d.remove());
    d.showModal();
  }
  function closeAsk() { const d = document.querySelector('.ask'); if (d) d.remove(); }

  /* ---------- 설정 화면 ---------- */
  function renderSetup() {
    let no = 0;
    $app.innerHTML = `<main class="setup"><aside id="preview"></aside><div>
      <div class="top"><h1>구역 뽑기</h1>${DEMO ? '' : '<button class="demobtn" data-act="demo">데모 보기</button>'}</div>
      ${DEMO ? `<div class="demo"><p><b>데모입니다.</b> 가상 인물 명단이고, 실제 명단과 따로 저장됩니다.</p><div class="under"><button data-act="reset">데모 처음으로</button><button data-act="demoFile">데모 엑셀 받기</button><button data-act="exitDemo">데모 나가기</button></div></div>`
        : '<p class="intro">명단은 이 브라우저 안에서만 처리하고 저장합니다. 외부로 보내지 않습니다.</p>'}
      ${notice ? `<p class="msg notice" role="alert">${esc(notice)}</p>` : ''}
      <section><h2>나이대와 구역</h2>
        <p class="hint">나이대마다 구역을 따로 둡니다. 앞 연도를 비우면 "이전 출생 모두", 뒤 연도를 비우면 "이후 출생 모두"가 됩니다. 엑셀에서 구역 이름, 구역종, 부구역종 칸을 복사해 붙여넣으면 여러 줄이 한 번에 채워집니다.</p>
        ${S.bands.map((b, bi) => `<div class="band"><div class="bandhead">
          <input inputmode="numeric" maxlength="4" data-band="${bi}" data-k="from" value="${b.from || ''}" placeholder="처음" aria-label="시작 출생연도"> –
          <input inputmode="numeric" maxlength="4" data-band="${bi}" data-k="to" value="${b.to || ''}" placeholder="끝" aria-label="끝 출생연도"> 년생
          <span class="cnt" data-cnt="${bi}"></span></div>
          <div class="rows"><span class="th"></span><span class="th">구역 이름</span><span class="th">구역종</span><span class="th">부구역종</span><span class="th"></span>
          ${b.districts.map((d, di) => { no++; const at = `data-band="${bi}" data-d="${di}"`; return `<span class="n">${no}구역</span>
            <input class="f1" ${at} data-k="name" value="${esc(d.name)}" placeholder="이름" aria-label="${no}구역 이름"><input class="f2" ${at} data-k="leader" value="${esc(d.leader)}" placeholder="구역종" aria-label="${no}구역 구역종"><input class="f3" ${at} data-k="vice" value="${esc(d.vice)}" placeholder="부구역종" aria-label="${no}구역 부구역종">
            <button class="x" data-act="delD" ${at} aria-label="${no}구역 삭제" title="${no}구역 삭제">×</button>`; }).join('')}</div>
          <div class="under"><button data-act="addD" data-band="${bi}">구역 추가</button>${S.bands.length > 1 ? `<button class="text" data-act="delB" data-band="${bi}">이 나이대 삭제</button>` : ''}</div></div>`).join('')}
        <div class="under" style="margin-top:28px"><button data-act="addB">나이대 추가</button></div>
      </section>
      <section><h2>명단</h2><p class="hint">엑셀(xlsx, xls)이나 CSV 파일의 member_name, gender, birth_date, workship_pct, meeting_pct 열을 읽습니다.</p>
        <div class="drop" id="drop"><p>${S.file ? `${esc(S.file.name)}<small id="filecount"></small>` : '파일을 여기로 끌어다 놓으세요'}</p>
          <button class="main" data-act="pick">${S.file ? '다른 파일 선택' : '파일 선택'}</button>
          <input type="file" id="file" accept=".xlsx,.xls,.xlsm,.csv" hidden></div>
        ${S.file ? mapHTML() : ''}<div id="roster"></div></section>
      <section><h2>수동 지정</h2><p class="hint">돌봄이 필요한 사람을 특정 구역에 보내거나, 꼭 같은 구역이어야 하는 사람들을 묶습니다. 묶은 사람들은 본인들 나이대의 구역에만 갈 수 있습니다. 나머지 사람은 이 지정을 지킨 채로 고르게 나눕니다. 발표 화면과 명단에는 표시되지 않습니다.</p><div id="manual"></div></section>
      <section id="result"></section>
      ${DEMO ? '' : `<section><h2>보관과 삭제</h2><p class="hint">명단과 결과는 이 브라우저에 남습니다. 여러 사람이 쓰는 컴퓨터라면 발표가 끝난 뒤 바로 지워 주세요.</p>
        <div class="keep"><label>자동 삭제 <select data-keep>${KEEP.map((n) => `<option value="${n}"${n === S.keep ? ' selected' : ''}>${n}일 뒤</option>`).join('')}</select></label><button data-act="reset">모든 내용 지우기</button></div><p class="tip" id="until"></p></section>`}
    </div></main>`;
    notice = '';
    refresh();
  }
  function mapHTML() {
    const f = S.file, head = f.sheets[f.sheet].rows[f.header];
    return `<div class="map">${f.sheets.length > 1 ? `<label>시트<select data-sheet>${f.sheets.map((s, i) => `<option value="${i}"${i === f.sheet ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      ${Sheet.FIELDS.map((x) => `<label>${x.label}<select data-map="${x.key}" class="${f.map[x.key] < 0 ? 'bad' : ''}"><option value="-1">열 선택</option>${head.map((h, i) => `<option value="${i}"${f.map[x.key] === i ? ' selected' : ''}>${esc(h || `${i + 1}번째 열`)}</option>`).join('')}</select></label>`).join('')}</div>`;
  }

  // 입력 중 커서를 잃지 않도록, 계산 결과가 보이는 곳만 다시 그린다.
  function refresh() {
    const ppl = people(), used = ppl.filter((p) => p.use), stop = blockers(ppl), all = districts();
    document.getElementById('preview').innerHTML = windowHTML(0, 0);
    const until = document.getElementById('until'), t = new Date(deadline(S));
    if (until) until.textContent = `더 바꾸지 않으면 ${t.getMonth() + 1}월 ${t.getDate()}일 이후 사이트를 열 때 모두 지워집니다. 내용을 바꾸면 다시 셉니다.`;
    let start = 1;
    S.bands.forEach((b, i) => {
      const n = b.districts.length, c = used.filter((p) => p.bi === i).length, lo = Math.floor(c / (n || 1)), hi = Math.ceil(c / (n || 1));
      document.querySelector(`[data-cnt="${i}"]`).textContent = (n ? `${start}–${start + n - 1}구역` : '구역 없음') + (S.file ? `, ${c}명${n && c ? ` (구역당 ${lo === hi ? lo : `${lo}–${hi}`}명)` : ''}` : '');
      start += n;
    });
    const fc = document.getElementById('filecount');
    if (fc) fc.textContent = `${ppl.length}명을 읽었고 ${used.length}명을 배정합니다`;
    document.getElementById('roster').innerHTML = S.file ? rosterHTML(ppl, used) : '';

    document.getElementById('manual').innerHTML = manualHTML(ppl, all);

    const out = outcome(), names = all.filter((d) => !d.leader.trim() || !d.name.trim()).length;
    const pct = (d, k) => Math.round(Assign.mean(d.members, (p) => p[k]));
    document.getElementById('result').innerHTML = `<h2>뽑기</h2>
      <p class="hint">같은 나이대 안에서 인원, 성별, 예배와 모임 참석률이 고르게 퍼지도록 나누고, 참석률이 비슷한 사람끼리는 무작위로 배정합니다.</p>
      ${stop.length ? `<ul class="todo">${stop.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
      ${S.result && !out && !stop.length ? '<p class="msg">뽑은 뒤에 설정이나 명단이 바뀌었습니다. 다시 뽑아 주세요.</p>' : ''}
      ${!stop.length && names ? `<p class="hint" style="margin:0">이름이나 구역종이 비어 있는 구역이 ${names}개 있습니다. 비워 둔 채로도 뽑을 수 있습니다.</p>` : ''}
      <div class="act">${out ? `<button class="main" data-act="present">발표 시작</button><button data-act="list">전체 명단</button>${S.seen ? '<button data-act="again">처음부터 다시 발표</button>' : ''}<button data-act="draw">다시 뽑기</button>` : `<button class="main" data-act="draw"${stop.length ? ' disabled' : ''}>구역 뽑기</button>`}</div>
      ${out ? `<p class="hint" style="margin:28px 0 8px">배정 균형입니다. 이 표는 설정 화면에만 나오고, 발표 화면과 명단에는 참석률이 나오지 않습니다.</p>
      <div class="scroll"><table><thead><tr><th>구역</th><th>나이대</th><th>인원</th><th>남</th><th>여</th><th>예배 평균</th><th>모임 평균</th></tr></thead><tbody>${out.map((d) => `<tr><td>${d.no}구역 ${esc(d.name)}</td><td>${bandShort(d.band)}</td><td>${d.members.length}</td><td>${d.members.filter((p) => p.gender === 'M').length}</td><td>${d.members.filter((p) => p.gender === 'F').length}</td><td>${d.members.length ? pct(d, 'worship') + '%' : '-'}</td><td>${d.members.length ? pct(d, 'meeting') + '%' : '-'}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  }
  function rosterHTML(ppl, used) {
    if (Sheet.FIELDS.some((f) => S.file.map[f.key] < 0)) return '<p class="msg">자동으로 찾지 못한 열이 있습니다. 위에서 골라 주세요.</p>';
    const head = S.file.sheets[S.file.sheet].rows[S.file.header], counts = ['worship', 'meeting'].map((k) => head[S.file.map[k]]).filter(isCount);
    const cnt = (a, g) => a.filter((p) => p.gender === g).length;
    const noPct = used.filter((p) => p.noPct).length;
    const list = ppl.filter((p) => p.issues.length);
    const why = (p) => p.issues.map((k) => ({
      year: Sheet.toYear(p.rawBirth) ? `${Sheet.toYear(p.rawBirth)}년생은 어느 나이대에도 들지 않습니다` : `생년월일을 읽을 수 없습니다${p.rawBirth ? ` (${p.rawBirth})` : ' (빈칸)'}`,
      gender: `성별을 읽을 수 없습니다${p.rawGender ? ` (${p.rawGender})` : ' (빈칸)'}`,
      leader: '구역종 또는 부구역종과 이름이 같습니다. 다른 사람이면 포함을 누르세요', dup: '같은 이름과 생년월일이 두 번 나옵니다',
    }[k])).join('. ');
    return `<div class="scroll"><table><thead><tr><th>나이대</th><th>인원</th><th>남</th><th>여</th></tr></thead><tbody>${S.bands.map((b, i) => { const g = used.filter((p) => p.bi === i); return `<tr><td>${bandLabel(b)}</td><td>${g.length}</td><td>${cnt(g, 'M')}</td><td>${cnt(g, 'F')}</td></tr>`; }).join('')}</tbody></table></div>
      ${counts.length ? `<p class="msg">${esc(counts.join(', '))}은(는) 참석률이 아니라 횟수로 보입니다. 위에서 참석률 열을 골랐는지 확인해 주세요.</p>` : ''}
      ${noPct ? `<p class="hint" style="margin:12px 0 0">참석률이 비어 있는 ${noPct}명은 같은 나이대의 평균으로 계산합니다.</p>` : ''}
      ${list.length ? `<div class="issues"><h3>확인이 필요한 사람 ${list.length}명</h3>${list.map((p) => `<div class="issue${p.ok ? ' done' : ''}"><div>${esc(p.name)}<small>${p.line}행: ${esc(why(p))}</small></div>
        <div>${p.use && p.issues.includes('year') ? `<input data-fix="year" data-id="${p.id}" inputmode="numeric" maxlength="4" placeholder="출생연도" value="${(S.fixes[p.id] || {}).year || ''}" aria-label="${esc(p.name)} 출생연도">` : ''}
        ${p.use && p.issues.includes('gender') ? `<select data-fix="gender" data-id="${p.id}" aria-label="${esc(p.name)} 성별"><option value="">성별</option><option value="M"${p.gender === 'M' ? ' selected' : ''}>남</option><option value="F"${p.gender === 'F' ? ' selected' : ''}>여</option></select>` : ''}</div>
        <button data-act="use" data-id="${p.id}" data-use="${p.use ? '' : 1}">${p.use ? '제외' : '포함'}</button></div>`).join('')}</div>` : ''}`;
  }

  /* ---------- 수동 지정 ---------- */
  const about = (p) => [p.year ? `${yy(p.year)}년생` : '연도 모름', { M: '남', F: '여' }[p.gender]].filter(Boolean).join(' ');
  function manualHTML(ppl, all) {
    if (!ppl.length) return '<p class="hint" style="margin:0">명단을 불러오면 지정할 수 있습니다.</p>';
    const by = new Map(ppl.map((p) => [p.id, p]));
    return S.rules.map((r, i) => {
      const who = r.ids.map((id) => by.get(id)).filter(Boolean), d = all.find((x) => x.id === r.to), bad = ruleProblem(r, ppl);
      const own = groupBands(r, ppl), lost = r.to && (!d || (own && !own.has(d.bi)));
      const far = d && !lost ? who.filter((p) => p.use && p.home !== d.bi).map((p) => p.name) : [], off = who.filter((p) => !p.use).map((p) => p.name);
      const tips = [
        !bad && !who.length ? '사람을 추가해 주세요.' : '',
        !bad && who.length === 1 && !r.to ? '함께할 사람을 더 추가하거나 구역을 고르면 적용됩니다.' : '',
        far.length ? `${far.join(', ')}: 이 구역의 나이대가 아니지만 지정한 대로 보냅니다.` : '',
        off.length ? `${off.join(', ')}: 명단에서 제외된 상태라 배정되지 않습니다.` : '', ruleNote[i] || ''].filter(Boolean);
      return `<div class="rule"><div class="who">${who.map((p) => `<span class="chip">${esc(p.name)} <small>${about(p)}</small><button data-act="unpick" data-rule="${i}" data-id="${p.id}" aria-label="${esc(p.name)} 빼기">×</button></span>`).join('')}
        <span class="find"><input data-find="${i}" placeholder="이름 검색" aria-label="지정할 사람 이름 검색" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="sug${i}"><span class="sug" id="sug${i}" role="listbox" hidden></span></span></div>
        <select data-to="${i}" aria-label="보낼 구역" class="${bad ? 'bad' : ''}">${lost ? `<option value="${esc(r.to)}" selected>구역 선택</option>` : ''}<option value="">구역은 무작위 (함께만)</option>${S.bands.map((b, bi) => (own && !own.has(bi)) ? '' : `<optgroup label="${esc(bandLabel(b))}">${all.filter((x) => x.bi === bi).map((x) => `<option value="${x.id}"${x.id === r.to ? ' selected' : ''}>${x.no}구역 ${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <button data-act="delR" data-rule="${i}">삭제</button>
        ${bad ? `<p class="msg">${bad}</p>` : ''}${tips.map((t) => `<p class="tip">${esc(t)}</p>`).join('')}</div>`;
    }).join('') + `<div class="under"><button data-act="addR">수동 지정 추가</button></div>`;
  }
  const taken = () => new Set(S.rules.flatMap((r) => r.ids));
  // 한글을 치는 도중의 낱자(김ㅎ)는 떼고 찾는다.
  const query = (v) => nameKey(v).replace(/[ㄱ-ㅎㅏ-ㅣ]+$/, '').toLowerCase();
  function suggest(input) {
    const box = document.getElementById('sug' + input.dataset.find), q = query(input.value), used = taken();
    const hit = q ? people().filter((p) => p.use && nameKey(p.name).toLowerCase().includes(q)) : [];
    const free = hit.filter((p) => !used.has(p.id)).slice(0, 8);
    box.innerHTML = free.map((p, i) => `<button role="option" aria-selected="${!i}" tabindex="-1" class="${i ? '' : 'on'}" data-act="pickP" data-rule="${input.dataset.find}" data-id="${p.id}">${esc(p.name)} <small>${about(p)}</small></button>`).join('')
      || `<span class="none">${hit.length ? '이미 수동 지정된 사람입니다' : '배정할 명단에 없는 이름입니다'}</span>`;
    box.hidden = !q; input.setAttribute('aria-expanded', String(!!q));
  }
  function addTo(i, ids, note) {
    S.rules[i].ids.push(...ids); ruleNote = note ? { [i]: note } : {};
    save(); refresh();
    const f = document.querySelector(`[data-find="${i}"]`); if (f) f.focus();
  }
  // 이름 여러 개를 붙여넣으면 한 번에 추가한다. 동명이인은 고르게 남겨 둔다.
  function pasteNames(i, text) {
    const used = taken(), ppl = people().filter((p) => p.use), ids = [], miss = [];
    text.split(/[\n\t,;\/]+/).map((t) => t.trim()).filter(Boolean).forEach((t) => {
      const m = ppl.filter((p) => nameKey(p.name) === nameKey(t) && !used.has(p.id) && !ids.includes(p.id));
      if (m.length === 1) ids.push(m[0].id); else miss.push(t);
    });
    addTo(i, ids, miss.length ? `추가하지 못한 이름: ${miss.join(', ')} (명단에 없거나, 이미 지정했거나, 동명이인)` : '');
  }

  /* ---------- 파일 ---------- */
  function setFile(name, sheets) {
    // 새 명단을 올려도 이름과 생년월일이 같은 사람의 수동 지정은 이어 간다.
    const key = (p) => nameKey(p.name) + '|' + p.rawBirth, old = new Map(S.rules.length ? people().map((p) => [p.id, p]) : []);
    const best = sheets.map((s, i) => ({ i, ...Sheet.findHeader(s.rows) })).sort((a, b) => b.hits - a.hits)[0];
    S.file = { name, sheets, sheet: best.i, header: best.row, map: Sheet.guessColumns(sheets[best.i].rows[best.row]) };
    S.fixes = {}; S.result = null; S.seen = 0; ruleNote = {};
    if (S.rules.length) {
      const now = new Map(), twice = new Set();
      people().forEach((p) => { const k = key(p); if (now.has(k)) twice.add(k); now.set(k, p.id); });
      const lost = [];
      S.rules.forEach((r) => (r.ids = r.ids.flatMap((id) => {
        const p = old.get(id), k = p && key(p);
        if (p && now.has(k) && !twice.has(k)) return [now.get(k)];
        if (p) lost.push(p.name);
        return [];
      })));
      S.rules = S.rules.filter((r) => r.ids.length);
      if (lost.length) notice = `새 명단에서 찾지 못해 수동 지정에서 뺀 사람: ${lost.join(', ')}`;
    }
    save(); renderSetup();
  }
  async function loadFile(file) {
    if (!file) return;
    if (S.result && S.seen && !confirm('새 명단을 불러오면 이미 공개한 결과가 지워집니다. 계속할까요?')) return;
    try {
      const sheets = Sheet.readFile(XLSX, await file.arrayBuffer(), file.name);
      if (!sheets.length) throw new Error('empty');
      setFile(file.name, sheets);
    } catch (e) {
      console.error(e);
      notice = `${file.name} 파일을 읽지 못했습니다. 암호가 걸려 있지 않은 엑셀이나 CSV 파일인지 확인해 주세요.`;
      renderSetup();
    }
  }
  // 데모용 가상 명단. 씨앗값이 고정이라 언제 열어도 같은 사람들이 나온다. (배정은 매번 무작위)
  function demoState() {
    let seed = 20270103;
    const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    const pick = (a) => a[Math.floor(rnd() * a.length)], used = new Set();
    const given = { M: ['민준', '도윤', '시우', '지훈', '현우', '준서', '태호', '성훈', '재원', '은호', '승민', '건우', '우진', '선우'], F: ['서연', '하은', '지민', '예린', '수아', '은별', '다인', '채원', '유진', '소희', '가은', '나윤', '지안', '해인'] };
    const name = (g) => { let n; do n = pick([...'김이박최정강조윤장임한오서신권황안송류홍']) + pick(given[g]); while (used.has(n)); used.add(n); return n; };
    const st = fresh(), titles = ['밀알', '겨자씨', '감람나무', '포도나무', '무화과', '종려나무', '백향목', '샘물', '반석', '등불', '새벽별', '소금', '누룩', '옥합', '방주', '시냇가', '돌베개', '가나안'];
    st.bands.flatMap((b) => b.districts).forEach((d, i) => { d.name = titles[i]; d.leader = name(i % 2 ? 'M' : 'F'); d.vice = name(i % 2 ? 'F' : 'M'); });
    const body = [];
    [[2001, 2008, 48], [1995, 2000, 66], [1986, 1994, 57]].forEach(([lo, hi, n]) => {
      for (let i = 0; i < n; i++) {
        const g = rnd() < .45 ? 'M' : 'F', w = Math.round(100 * rnd() ** .6), two = (x) => String(x).padStart(2, '0');
        body.push([name(g), g, `${lo + Math.floor(rnd() * (hi - lo + 1))}-${two(1 + Math.floor(rnd() * 12))}-${two(1 + Math.floor(rnd() * 28))}`, w, Math.max(0, Math.min(100, Math.round(w - 45 * rnd() + 10)))]);
      }
    });
    const rows = [['member_name', 'gender', 'birth_date', 'workship_pct', 'meeting_pct'], ...body.map((r) => [rnd(), r]).sort((x, y) => x[0] - y[0]).map((x) => x[1])];
    st.file = { name: '데모 명단 (가상 인물)', sheets: [{ name: '명단', rows }], sheet: 0, header: 0, map: Sheet.guessColumns(rows[0]) };
    // 수동 지정 예: 한 명은 3구역으로, 세 명은 구역 상관없이 함께
    const ids = (lo, hi) => rows.slice(1).map((r, i) => [i, +r[2].slice(0, 4)]).filter((x) => x[1] >= lo && x[1] <= hi).map((x) => x[0]);
    st.rules = [{ ids: ids(2001, 2008).slice(0, 1), to: st.bands[0].districts[2].id }, { ids: ids(1995, 2000).slice(0, 3), to: '' }];
    return st;
  }
  function demoFile() {
    const ws = XLSX.utils.aoa_to_sheet(demoState().file.sheets[0].rows), wb = XLSX.utils.book_new();
    ws['!cols'] = [14, 8, 14, 14, 14].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, '명단'); XLSX.writeFile(wb, '데모_명단.xlsx');
  }
  function exportXlsx() {
    // 나눠 줄 수 있도록 성별, 나이, 참석률은 넣지 않는다.
    const out = outcome(), all = [['구역', '구역 이름', '역할', '이름']];
    out.forEach((d) => {
      [['구역종', d.leader], ['부구역종', d.vice]].forEach(([r, n]) => n.trim() && all.push([d.no, d.name, r, n]));
      d.members.forEach((p) => all.push([d.no, d.name, '구역원', p.name]));
    });
    const depth = Math.max(...out.map((d) => d.members.length));
    const grid = [out.map((d) => `${d.no}구역 ${d.name}`), out.map((d) => d.leader), out.map((d) => d.vice), ...Array.from({ length: depth }, (_, i) => out.map((d) => (d.members[i] ? d.members[i].name : '')))]
      .map((r, i) => [['구역', '구역종', '부구역종'][i] || (i === 3 ? '구역원' : ''), ...r]);
    const wb = XLSX.utils.book_new();
    const a = XLSX.utils.aoa_to_sheet(grid), b = XLSX.utils.aoa_to_sheet(all);
    a['!cols'] = grid[0].map(() => ({ wch: 14 })); b['!cols'] = [6, 14, 10, 12].map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, a, '구역별'); XLSX.utils.book_append_sheet(wb, b, '전체 목록');
    XLSX.writeFile(wb, '구역배정_결과.xlsx');
  }

  /* ---------- 이동 ---------- */
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  const here = () => { const [v, n] = location.hash.slice(1).split('/'); return { v: v || 'setup', n: parseInt(n, 10) || 0 }; };
  function route() {
    stopMix();
    const { v, n } = here(), out = v === 'setup' ? null : outcome();
    if (!out) { if (v !== 'setup') history.replaceState(null, '', '#setup'); renderSetup(); }
    else if (v === 'list') renderList(out, Math.min(Math.max(1, n), listPages(out).length));
    else if (n < 1) renderCover(out);
    // 주소를 직접 바꿔도 아직 공개하지 않은 구역을 건너뛰지 않는다.
    else renderReveal(out, Math.min(n, out.length, S.seen + 1));
    window.scrollTo(0, 0);
  }
  function step(dir) {
    const { v, n } = here(), out = outcome();
    if (!out) return;
    if (v === 'reveal') {
      const cur = Math.min(Math.max(0, n), out.length) + dir;
      if (mixing) { stopMix(); go('#reveal/' + Math.max(0, cur)); return; }
      if (cur === 1 && dir > 0 && !S.seen) { playMix(out); return; }
      if (cur > out.length) go('#list/1'); else if (cur >= 0) go('#reveal/' + cur);
    } else if (v === 'list') {
      const cur = Math.max(1, n) + dir;
      if (cur < 1) go('#reveal/' + Math.min(out.length, S.seen)); else if (cur <= listPages(out).length) go('#list/' + cur);
    }
  }

  const changed = () => { save(); renderSetup(); };
  const actions = {
    go: (d) => go('#reveal/' + d.no), next: () => step(1), prev: () => step(-1),
    setup: askSetup, stay: closeAsk, leave: () => { closeAsk(); if (document.fullscreenElement) document.exitFullscreen(); go('#setup'); }, list: () => go('#list/1'), present: () => go('#reveal/0'),
    again: () => { S.seen = 0; save(false); go('#reveal/0'); }, export: exportXlsx,
    full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
    draw, demo: () => { location.href = location.pathname + '?demo'; }, exitDemo: () => { location.href = location.pathname; }, demoFile,
    pick: () => document.getElementById('file').click(),
    addD: (d) => { S.bands[d.band].districts.push(blank()); changed(); },
    delD: (d) => { const x = S.bands[d.band].districts[d.d]; if ((x.name || x.leader || x.vice) && !confirm(`${x.name || x.leader || x.vice} 구역을 삭제할까요?`)) return; S.bands[d.band].districts.splice(d.d, 1); changed(); },
    addB: () => { S.bands.push({ from: null, to: null, districts: [blank()] }); changed(); },
    delB: (d) => { const b = S.bands[d.band]; if (b.districts.some((x) => x.name || x.leader || x.vice) && !confirm(`${bandLabel(b)}과 그 안의 구역 ${b.districts.length}개를 삭제할까요?`)) return; S.bands.splice(d.band, 1); changed(); },
    use: (d) => { (S.fixes[d.id] = S.fixes[d.id] || {}).use = !!d.use; save(); refresh(); },
    addR: () => { S.rules.push({ ids: [], to: '' }); addTo(S.rules.length - 1, []); },
    delR: (d) => { S.rules.splice(d.rule, 1); ruleNote = {}; save(); refresh(); },
    pickP: (d) => addTo(+d.rule, [+d.id]),
    unpick: (d) => { const r = S.rules[d.rule]; r.ids = r.ids.filter((id) => id !== +d.id); ruleNote = {}; save(); refresh(); },
    reset: () => { if (DEMO) { S = demoState(); ruleNote = {}; changed(); window.scrollTo(0, 0); } else if (confirm('구역 설정, 명단, 뽑기 결과를 모두 지울까요? 되돌릴 수 없습니다.')) { S = fresh(); changed(); window.scrollTo(0, 0); } },
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('.find')) document.querySelectorAll('.sug').forEach((x) => (x.hidden = true)); });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) actions[b.dataset.act](b.dataset); });

  const year = (s) => (/^\d{4}$/.test(s.trim()) ? +s : null);
  document.addEventListener('input', (e) => {
    const t = e.target, d = t.dataset;
    if (d.find != null) { suggest(t); return; }
    if (d.band != null && d.d != null) S.bands[d.band].districts[d.d][d.k] = t.value;
    else if (d.band != null) S.bands[d.band][d.k] = year(t.value);
    else if (d.fix === 'year') {
      // 네 자리가 되는 순간 반영한다. 포커스가 빠질 때 다시 그리면 바로 누른 버튼의 클릭이 사라진다.
      const y = year(t.value), fx = (S.fixes[d.id] = S.fixes[d.id] || {});
      if ((fx.year || null) === y) return;
      const { id } = d, text = t.value;
      fx.year = y; save(); refresh();
      const again = document.querySelector(`[data-fix=year][data-id="${id}"]`);
      if (again) { again.value = text; again.focus(); }
      return;
    } else return;
    save(); refresh();
  });
  document.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (t.id === 'file') { loadFile(t.files[0]); t.value = ''; }
    else if (d.map) { S.file.map[d.map] = +t.value; t.classList.toggle('bad', +t.value < 0); save(); refresh(); }
    else if (d.sheet != null) { const f = S.file; f.sheet = +t.value; const h = Sheet.findHeader(f.sheets[f.sheet].rows); f.header = h.row; f.map = Sheet.guessColumns(f.sheets[f.sheet].rows[h.row]); S.fixes = {}; S.rules = []; changed(); }
    else if (d.keep != null) { S.keep = +t.value; save(); refresh(); }
    else if (d.to != null) { S.rules[d.to].to = t.value; ruleNote = {}; save(); refresh(); }
    else if (d.fix === 'gender') { (S.fixes[d.id] = S.fixes[d.id] || {}).gender = t.value || null; save(); refresh(); }
  });
  // 엑셀에서 복사한 여러 칸을 구역 표에 한 번에 붙여넣기 (나이대를 넘어 아래 구역까지 이어진다)
  document.addEventListener('paste', (e) => {
    const d = e.target.dataset || {}, text = e.clipboardData.getData('text');
    if (d.find != null && /[\n\t,;\/]/.test(text.trim())) { e.preventDefault(); pasteNames(+d.find, text); return; }
    if (d.d == null || !/[\t\n]/.test(text.trim())) return;
    e.preventDefault();
    const keys = ['name', 'leader', 'vice'], flat = S.bands.flatMap((b) => b.districts), c0 = keys.indexOf(d.k);
    const at = S.bands.slice(0, d.band).reduce((n, b) => n + b.districts.length, 0) + +d.d;
    text.replace(/\r/g, '').replace(/\n+$/, '').split('\n').forEach((line, i) => line.split('\t').forEach((v, j) => { if (flat[at + i] && keys[c0 + j]) flat[at + i][keys[c0 + j]] = v.trim(); }));
    changed();
  });
  ['dragover', 'dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => {
    if (here().v !== 'setup') return;
    e.preventDefault();
    const z = document.getElementById('drop'); if (z) z.classList.toggle('over', ev === 'dragover');
    if (ev === 'drop') loadFile(e.dataTransfer.files[0]);
  }));
  document.addEventListener('keydown', (e) => {
    const f = e.target.dataset && e.target.dataset.find;
    if (f == null || e.isComposing || e.keyCode === 229) return;
    const box = document.getElementById('sug' + f), opts = [...box.querySelectorAll('button')], on = opts.findIndex((o) => o.classList.contains('on'));
    if (e.key === 'Escape') box.hidden = true;
    else if (e.key === 'Enter' && !box.hidden && opts[on]) { e.preventDefault(); opts[on].click(); }
    else if (/^Arrow(Up|Down)$/.test(e.key) && opts.length) {
      e.preventDefault();
      const to = (on + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length;
      opts.forEach((o, i) => { o.classList.toggle('on', i === to); o.setAttribute('aria-selected', String(i === to)); });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.ask')) { if (e.key === 'Escape') { e.preventDefault(); closeAsk(); } return; }
    if (here().v === 'setup' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.target.closest('button'))) { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
  });
  document.addEventListener('fullscreenchange', () => document.querySelectorAll('[data-act=full]').forEach((b) => (b.textContent = document.fullscreenElement ? '전체 화면 끄기' : '전체 화면')));
  if (DEMO) {
    document.title = '구역 뽑기 데모';
    if (!S.file) { S = demoState(); save(); }
  }
  window.addEventListener('hashchange', () => { closeAsk(); route(); });
  window.addEventListener('resize', () => { fitList(); fitNames(); });
  if (document.fonts) document.fonts.ready.then(() => { fitList(); fitNames(); });
  if (S.file || S.bands.some((b) => b.districts.some((d) => d.name || d.leader || d.vice))) save(false);
  const sweep = () => { if (purge()) { S = fresh(); ruleNote = {}; notice = EXPIRED; go('#setup'); } };
  setInterval(sweep, 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sweep(); });
  route();
})();
