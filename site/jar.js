/* 항아리 제비뽑기: 구역을 처음 공개할 때 나오는 장면.
   누가 어느 구역인지는 이미 정해져 있고, 여기서는 그 결과를 하나씩 꺼내 보여주기만 한다.
   화면은 시각 t(초)만으로 그린다. 그래서 건너뛰거나 창 크기를 바꿔도 이어서 그릴 수 있다. */
(function () {
  const HUE = { b: '#1E3FB8', g: '#0A8558', l: '#FFD81F', s: '#8CC4EE' }, INK = '#14204A';
  const CLAY = '#E2683C', DEEP = '#7A2A12', BG = '#F3EBDD', PAPER = [HUE.l, HUE.s, HUE.g, '#F08A5D'], TAU = Math.PI * 2;
  const cl = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a + (b - a) * t;
  const io = (t) => ((t = cl(t)) < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const back = (t) => { t = cl(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
  const font = (px, w) => `${w} ${px}px PlexKR,'Apple SD Gothic Neo','Malgun Gothic',sans-serif`;
  const big = (px) => `400 ${px}px Gasoek,PlexKR,sans-serif`;
  // 자리와 색은 결과와 상관없이 무작위다. 화면을 켤 때마다 바뀌고, 켜져 있는 동안은 같아서
  // 항아리에 넣은 종이가 몇 구역 뒤에 같은 색과 모양으로 나온다.
  const salt = Math.random() * 1000;
  const seed = (n) => { const v = Math.sin((n + salt) * 127.1) * 43758.5; return v - Math.floor(v); };

  // 종이 조각 네 가지. 이름이 길면 가로로 늘려 쓴다.
  const SHAPES = [
    [[-118, -44], [-20, -54], [112, -46], [122, 30], [70, 52], [-96, 48], [-122, 8]],
    [[-122, -38], [-60, -52], [98, -54], [121, -12], [108, 50], [-30, 46], [-112, 54]],
    [[-108, -54], [60, -46], [122, -40], [112, 24], [118, 50], [-18, 54], [-120, 42]],
    [[-121, -50], [24, -54], [116, -42], [120, 46], [36, 50], [-74, 54], [-118, 34]]];
  const PW = 254, PH = 117, LONG = 324; // 조각 하나가 차지하는 칸, 가장 긴 이름에 주는 글자 폭
  const BODY = 'M-84 -416 A84 18 0 0 0 84 -414 L76 -364 C176 -330 214 -240 192 -150 C176 -74 120 -28 82 2 L-78 0 C-130 -30 -186 -82 -198 -156 C-212 -250 -172 -334 -74 -366 Z';

  function text(g, s, x, y, f, color, align = 'center', base = 'middle') { g.font = f; g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.fillText(s, x, y); }
  function poly(g, pts, k = 1) { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y)); g.closePath(); g.fill(); }
  function star(g, x, y, r, q) {
    g.save(); g.translate(x, y); g.rotate(q); g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .36 : r; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.fill(); g.restore();
  }
  function leaf(g, n, w, h, ang, color) {
    const step = h * .74 / n, th = step * .5; g.fillStyle = color;
    const petal = (x, y, l, t, deg) => {
      g.save(); g.translate(x, y); g.rotate(deg * Math.PI / 180); g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(l * .25, -t * 1.15, l, -t * 1.5, l, 0); g.bezierCurveTo(l, t * 1.05, l * .35, t * .95, 0, 0); g.fill(); g.restore();
    };
    for (let i = 0; i < n; i++) {
      const y = h * .38 - i * step, l = w * (.8 + .3 * Math.sin(Math.PI * (i + .6) / n));
      petal(-w * .03, y, l, th, -ang - i * 4); petal(w * .03, y - step * .22, l * .95, th, 180 + ang + i * 4);
    }
    petal(0, h * .38 - (n - 1) * step - step * .2, h * .36, th, -90);
    g.beginPath(); g.moveTo(-w * .07, h / 2); g.lineTo(-w * .035, -h * .3); g.lineTo(w * .035, -h * .3); g.lineTo(w * .07, h / 2); g.fill();
  }

  /* 언제 무엇이 일어나는지. 그림과 소리가 같은 시각표를 쓴다. */
  function timeline(o) {
    const M = o.names.length, n = o.count, cy = Math.max(.68, Math.min(.95, 11.5 / n)), k = cy / .95;
    const T = o.intro ? { fly: 2.5, mix: 5.5, shut: 7.9, draw: 9 } : { fly: -9, mix: -9, shut: -9, draw: 1.75 };
    const order = [...Array(M).keys()].sort((a, b) => seed(a + 311) - seed(b + 311)), rank = [];
    order.forEach((p, r) => (rank[p] = r));
    const FL = .6, go = (T.mix - T.fly - .95) / M;
    return { ...T, cy, k, FL, order, rank, leave: (p) => T.fly + rank[p] * go, pick: (i) => T.draw + i * cy, end: T.draw + (n - 1) * cy + 1.18 * k + 1.5 };
  }

  /* 창 크기에 맞춘 배치와 그리기. o: names(그 나이대 전체, 뽑는 순서), from(앞 구역까지 뽑은 수), count, title, lead, intro, groups(모든 구역의 이름. 글자 크기를 똑같이 맞추는 데 쓴다) */
  function scene(o, TL, cssW, cssH) {
    const { names, from, count: n } = o, M = names.length, tall = cssW / cssH < .7;
    let W, H;
    if (tall) { W = 800; H = 800 * cssH / cssW; } else if (cssW / cssH < 16 / 9) { W = 1600; H = 1600 * cssH / cssW; } else { H = 900; W = 900 * cssW / cssH; }
    const scale = cssW / W, shelf = Math.max(86, 72 / scale), floor = H - shelf, J = { x: tall ? W / 2 : 352, base: floor + 18 };
    // 이름과 제목이 놓이는 곳
    const R = tall ? { x: 24, y: 28, w: W - 48, h: Math.max(300, J.base - 790 - 28) } : { x: 728, y: 40, w: W - 768, h: floor - 46 };
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font(72, 700);
    const size = (s) => { probe.font = font(72, 700); const w = probe.measureText(s).width, fit = Math.min(1, LONG / w); return { f: 72 * fit, wx: Math.max(1, (w * fit + 26) / 236) }; };
    const card = names.map(size), cell = (c) => PW * c.wx;
    // 왼쪽부터 채우고 넘치면 다음 줄로 간다. 긴 이름만 자리를 더 쓴다. pos는 [가운데 x, 줄, 줄에서 몇 번째]
    const flow = (cards, w) => {
      let x = 0, row = 0, k = 0, max = 0, first = 0;
      const pos = cards.map((c, i) => { const v = cell(c); if (x && x + v > w + .01) { row++; x = k = 0; } x += v; max = Math.max(max, x); if (!row) first = i + 1; return [x - v / 2, row, k++]; });
      return { pos, rows: row + 1, max, first };
    };
    // 모든 묶음이 들어가는 가장 큰 배율
    const largest = (lists, w, h, cap, ok = () => true) => {
      for (let s = cap; s > .12; s *= .985) if (lists.every((l) => { const f = flow(l, w / s); return f.rows * PH * s <= h && f.max * s <= w + .5 && ok(f); })) return s;
      return 0;
    };

    // 처음에 이름이 모두 펼쳐지는 자리
    const spots = [...Array(M).keys()], placed = [];
    for (let i = M - 1; i > 0; i--) { const j = Math.floor(seed(i + 77) * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    spots.forEach((q, p) => (placed[q] = card[p]));
    const ih = R.h - 14, ss = largest([placed], R.w, ih, .8, (f) => f.rows < 2 || f.first % 4) || largest([placed], R.w, ih, .8) || .12;
    const F = flow(placed, R.w / ss), gx = Math.max(0, Math.min(50 * ss, (R.w - F.max * ss) / Math.max(1, F.first - 1))), gy = Math.min(PH * ss * 1.35, ih / F.rows);
    const sx = R.x + (R.w - F.max * ss - gx * (F.first - 1)) / 2, sy = R.y + (ih - gy * F.rows) / 2;
    const slot = (p) => { const [x, row, k] = F.pos[spots[p]]; return [sx + x * ss + gx * k, sy + gy * (row + .5)]; };
    // 한 줄의 칸 수가 4의 배수가 아니면 위아래와 양옆 색이 늘 다르다. 창 크기가 바뀌어도 색은 그대로다.
    const tone = (p) => spots[p] % 4, form = (p) => (spots[p] * 5 + Math.floor(spots[p] / 7)) % 4;

    // 뽑힌 이름의 자리. 가장 붐비는 구역에 맞춰 모든 구역에서 크기를 똑같이 한다.
    const head = (tall ? .8 : 1) * 304, hx = tall ? R.x + 6 : 764, room = W - 40 - hx, all = o.groups.map((l) => l.map(size));
    const ns = largest(all, room, R.h - head, 1.3) || .3, most = Math.max(...all.map((l) => flow(l, room / ns).rows)), mine = flow(card.slice(from, from + n), room / ns).pos;
    const top = R.y + Math.max(0, (R.h - head - most * PH * ns) / 2);
    const at = (i) => [hx + (mine[i][0] - 5) * ns, top + head + PH * ns * (mine[i][1] + .5)];
    probe.font = big(100);
    const tf = Math.min(tall ? 140 : 176, room / probe.measureText(o.title).width * 100);
    let lw = 0; const lead = o.lead.map(([k, v]) => { probe.font = font(30, 500); const a = probe.measureText(k).width + 13; probe.font = font(42, 700); const b = probe.measureText(v).width; const x = lw; lw += a + b + 42; return [k, v, x, x + a]; });
    const ls = Math.min(1, room / Math.max(1, lw - 42));

    const small = .36 * Math.min(1, Math.sqrt(60 / M)), body = new Path2D(BODY);
    // 항아리 속 자리: 먼저 들어간 것이 아래에 쌓인다
    const rest = (p) => { const l = TL.rank[p] / M, y = -38 - l * 240, hw = Math.max(30, 188 * Math.sqrt(Math.max(0, 1 - ((y + 185) / 192) ** 2)) - 44); return [(seed(p + 500) - .5) * 2 * hw, y, (seed(p + 600) - .5) * 1.5]; };
    const inside = (p, t) => {
      const [x, y, r] = rest(p), q = cl((t - TL.mix) / (TL.shut - TL.mix + .1));
      if (!q) return [x, y, r];
      const turn = (q < .12 ? q * q / .24 : q > .8 ? .75 + (1 - ((1 - q) / .2) ** 2) * .1 : .06 + (q - .12) / .68 * .69) / .85, a = (p % 5 ? 1 : -1) * TAU * (2.1 + seed(p + 700) * 1.5) * turn;
      const e = Math.sin(q * Math.PI), nx = x / 152, ny = (y + 180) / 152, m = 1 - .28 * e * (.5 + .5 * Math.sin(t * 6 + p * 1.7));
      return [(nx * Math.cos(a) - ny * Math.sin(a)) * 150 * m, -180 + (nx * Math.sin(a) + ny * Math.cos(a)) * 146 * m + Math.sin(t * 9 + p) * 8 * e, r + a * .6];
    };
    // 종이 한 장. flip 0은 뒷면(흰색), 1은 이름이 있는 앞면. air는 떠 있는 높이(그림자), -1이면 그림자 없음
    const piece = (g, p, x, y, s, rot, flip, air, edge = 0) => {
      const c = Math.cos(flip * Math.PI), col = PAPER[tone(p)], sh = SHAPES[form(p)], { wx, f } = card[p];
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * Math.max(.03, Math.abs(c)), s);
      if (air >= 0) { g.fillStyle = 'rgba(20,32,74,.2)'; g.save(); g.translate(5 + air * 9, 7 + air * 14); poly(g, sh, wx); g.restore(); }
      g.fillStyle = c > 0 ? '#fff' : col; poly(g, sh, wx);
      if (edge > 0) { g.lineWidth = 6 * edge; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); } // 같은 색 아치 앞에서도 또렷하게
      if (c < 0) text(g, names[p], 0, 0, font(f, 700), col === HUE.g ? '#fff' : INK);
      g.restore();
    };
    const heading = (g, q) => {
      if (q <= 0) return;
      g.save(); g.beginPath(); g.rect(hx - 24, 0, (W - hx + 24) * q, H); g.clip();
      const k = tall ? .8 : 1;
      text(g, o.title, hx - tf * .03, top + 174 * k, big(tf), INK, 'left', 'alphabetic');
      g.translate(hx, top + 248 * k); g.scale(ls, ls);
      for (const [a, b, x, x2] of lead) { text(g, a, x, 0, font(30, 500), '#5B5A6E', 'left', 'alphabetic'); text(g, b, x2, 0, font(42, 700), INK, 'left', 'alphabetic'); }
      g.restore();
    };

    return { scale, shelf: shelf * scale, draw(g, t) {
      const by = J.base - 832;
      g.fillStyle = BG; g.fillRect(0, 0, W, H);
      [[330, 60, HUE.g], [282, 108, HUE.s], [234, 156, HUE.b]].forEach(([w, y, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(J.x - w - 3, H); g.lineTo(J.x - w, by + y + w); g.arc(J.x, by + y + w, w, Math.PI, 0); g.lineTo(J.x + w + 3, H); g.fill(); });
      g.fillStyle = HUE.l; [[-122, 330, 24], [0, 196, 18], [118, 300, 28], [-170, 436, 15], [168, 430, 17], [-52, 262, 12]].forEach(([x, y, r], i) => star(g, J.x + x, by + y, r * (1 + .12 * Math.sin(t * 2 + i * 2)), Math.sin(t * .8 + i) * .18));
      g.fillStyle = INK; g.beginPath(); g.moveTo(0, floor); g.lineTo(W, floor - 10); g.lineTo(W, H); g.lineTo(0, H); g.fill();
      heading(g, io((t - Math.max(.1, TL.shut + .1)) / .5));

      // 항아리 움직임
      const E = (a, b) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0), wild = E(TL.mix, TL.shut), again = o.intro ? 0 : E(.3, 1.6);
      let live = -1; for (let i = 0; i < n; i++) if (t >= TL.pick(i) && t - TL.pick(i) < .25 * TL.k) live = i;
      const drop = t > TL.fly + .5 && t < TL.mix ? 1 : 0, gone = from + [...Array(n).keys()].filter((i) => t >= TL.pick(i)).length;
      const rot = wild ** .6 * Math.sin(t * 11.5) * .1 + again * Math.sin(t * 15) * .075 + (live >= 0 ? Math.sin((t - TL.pick(live)) * 46) * .014 : 0) + drop * Math.sin(t * 31) * .006;
      const hop = -(wild ** .6 * Math.abs(Math.sin(t * 11.5)) * 20 + again * Math.abs(Math.sin(t * 15)) * 13), front = io((t - TL.shut + .1) / .45), mouth = J.base - 414;
      const jar = (f) => { g.save(); g.translate(J.x, J.base + hop); g.rotate(rot); f(); g.restore(); }, inn = (p) => TL.leave(p) + TL.FL;

      // 넣기 전: 그 나이대 이름이 모두 보인다
      const flyers = [];
      if (o.intro) for (let p = 0; p < M; p++) {
        const u = t - TL.leave(p);
        if (u >= 0) { if (u < TL.FL) flyers.push([p, u]); continue; }
        const a = back((t - .15 - (F.pos[spots[p]][1] + F.pos[spots[p]][2]) * .04) / .35);
        if (t > .15 && a > 0) { const [x, y] = slot(p); piece(g, p, x, y, ss * a, [-.03, .02, .012, -.02][p % 4], 1, 0); }
      }
      const pick = (i, u0) => {
        const u = u0 / TL.k, p = from + i, [tx, ty] = at(i), lean = [-.028, .022, .01, -.016, .03][i % 5], up = by + 226, near = Math.min(1.62, 400 / (244 * card[p].wx) * (card[p].wx > 1 ? 1.25 : 1));
        let x = J.x, y, s, q, air = 1; const f = io((u - .12) / .3);
        if (u < .32) { const v = back(u / .32); y = mix(mouth + 26, up, v); s = mix(.4, near, v); q = mix(-1.2, -.05, v); }
        else if (u < .74) { y = up; s = near; q = mix(-.05, .03, (u - .32) / .42); }
        else { const v = io((u - .74) / .44); x = mix(J.x, tx, v); y = tall ? mix(up, ty, v) : mix(mix(up, Math.max(ty, by + 402), io(cl((u - .74) / .44 * 1.45))), ty, v); s = mix(near, ns, v); q = mix(.03, lean, v); air = 1 - v; }
        piece(g, p, x, y, s, q, f, air, air);
      };
      // 항아리 뒷면과 입구
      jar(() => {
        g.strokeStyle = CLAY; g.lineWidth = 27; g.lineJoin = 'round';
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 70, -374); g.lineTo(s * 150, -392); g.lineTo(s * 186, -346); g.lineTo(s * 166, -258); g.stroke(); }
        g.fillStyle = DEEP; g.beginPath(); g.ellipse(0, -415, 84, 18, 0, 0, 7); g.fill();
        if (front > 0) [[-42, -420, -.4, 0], [-8, -432, .2, 1], [32, -424, -.2, 2]].slice(0, M - gone).forEach(([x, y, q, c], i) => {
          const jump = (wild + again) * Math.abs(Math.sin(t * 13 + i * 2)) * 54;
          g.save(); g.translate(x, y + 16 * gone / M - jump + (1 - back(front)) * 60); g.rotate(q + jump * .02); g.scale(.24, .4); g.fillStyle = PAPER[c]; poly(g, SHAPES[i]); g.restore();
        });
      });
      const early = .12 * TL.k;
      if (live >= 0 && t - TL.pick(live) < early) pick(live, t - TL.pick(live));
      jar(() => {
        if (front < 1) {
          g.fillStyle = DEEP; g.fill(body); g.save(); g.clip(body);
          TL.order.forEach((p) => { const v = t - inn(p); if (v < 0) return; const [x, y, q] = inside(p, t), d = cl(v / .3); piece(g, p, mix(0, x, d), mix(-400, y, d * d), small, mix(0, q, d), 1, -1); });
          g.lineWidth = 26; g.strokeStyle = CLAY; g.stroke(body); g.restore();
        }
        if (front > 0) { g.save(); g.clip(body); g.beginPath(); g.rect(-260, -430 + 440 * (1 - front), 520, 450); g.clip(); g.fillStyle = CLAY; g.fill(body); g.translate(2, -180); g.rotate(.06); leaf(g, 3, 104, 236, 36, BG); g.restore(); }
      });
      // 날아 들어가는 이름은 항아리 앞을 지나 입구로 들어간다
      for (const [p, u] of flyers) {
        const [x, y] = slot(p), v = u / TL.FL, e = io(v * .92 + .04);
        piece(g, p, mix(x, J.x + (seed(p) - .5) * 50, e), Math.max(46 + seed(p + 9) * 60, mix(y, mouth - 14, e) - Math.sin(v * Math.PI) * (150 + seed(p + 9) * 90)), mix(ss, small * .85, e), mix(0, (seed(p + 4) - .5) * 3, e), 1, .4);
      }
      for (let i = 0; i < n; i++) { const u = t - TL.pick(i); if (u >= (i === live ? early : 0)) pick(i, u); }
    } };
  }

  /* ---------- 소리. 음원 파일 없이 짧은 잡음을 겹쳐 만든다 ---------- */
  let audio = null;
  // t0초 지점부터 남은 소리를 모두 예약하고, 멎게 하는 함수를 돌려준다.
  function sound(o, TL, from) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio = audio || new AC();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const LOUD = 2.6, c = audio, t0 = c.currentTime + .02 - from, rnd = (a, b) => a + Math.random() * (b - a);
      const out = c.createGain(), soft = c.createBiquadFilter(), comp = c.createDynamicsCompressor();
      // 날카로운 높은 소리를 깎아 두툼한 종이와 흙 느낌을 낸다
      soft.type = 'lowpass'; soft.frequency.value = 2600; soft.Q.value = .5;
      out.gain.value = LOUD; out.connect(soft); soft.connect(comp); comp.connect(c.destination);
      const noise = c.createBuffer(1, c.sampleRate, c.sampleRate), data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      // 잡음 한 토막: at(초)부터 len초, type 필터가 freq에서 to로 움직이고, 크기 vol, 커지는 시간 rise
      const puff = (at, len, type, freq, q, vol, rise, to = freq) => {
        if (at < from) return;
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = t0 + at;
        s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, a); f.frequency.exponentialRampToValueAtTime(to, a + len);
        g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + rise); g.gain.exponentialRampToValueAtTime(.0001, a + len);
        s.connect(f); f.connect(g); g.connect(out); s.start(a, rnd(0, .9 - Math.min(.8, len)), len + .02);
      };
      const paper = (at, vol) => { puff(at, rnd(.04, .07), 'bandpass', rnd(480, 900), .9, vol, .005); puff(at, rnd(.025, .045), 'bandpass', rnd(1400, 2200), .8, vol * .4, .004); };
      // 흙그릇이 울리는 낮은 소리
      const clay = (at, vol, hz = 150) => {
        if (at < from) return;
        const s = c.createOscillator(), g = c.createGain(), a = t0 + at;
        s.frequency.setValueAtTime(hz * 1.35, a); s.frequency.exponentialRampToValueAtTime(hz, a + .05);
        g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + .006); g.gain.exponentialRampToValueAtTime(.0001, a + .2);
        s.connect(g); g.connect(out); s.start(a); s.stop(a + .22);
        puff(at, .06, 'bandpass', hz * 3, 1.2, vol * .8, .004);
      };
      // 흔들 때: 항아리가 바닥에 닿는 박자마다 쿵, 그 사이 종이가 부스럭거린다
      const shake = (a, b, speed, vol) => {
        for (let k = Math.ceil(a * speed / Math.PI); k * Math.PI / speed < b; k++) {
          const at = k * Math.PI / speed, e = Math.sin((at - a) / (b - a) * Math.PI);
          if (e < .05) continue;
          clay(at, vol * e, 130 + 25 * (k % 2)); puff(at + .02, .2, 'bandpass', 700, .6, .3 * vol * e, .07, 1100);
          for (let i = 0; i < 7; i++) paper(at + rnd(.01, Math.PI / speed), rnd(.15, .4) * e);
        }
      };
      if (o.intro) {
        const M = o.names.length;
        for (let i = 0; i < Math.min(M, 40); i++) paper(.18 + i / Math.min(M, 40) * .75 + rnd(0, .02), rnd(.1, .2));
        for (let p = 0; p < M; p++) { const a = TL.leave(p); puff(a, .3, 'bandpass', 500, .6, .07, .12, 1000); paper(a + TL.FL, rnd(.18, .34)); if (p % 3 === 0) clay(a + TL.FL + .12, rnd(.05, .1), rnd(170, 230)); }
        shake(TL.mix, TL.shut, 11.5, .42);
        puff(TL.shut - .05, .35, 'bandpass', 380, .7, .22, .2, 620); clay(TL.shut + .3, .4, 115);
      } else shake(.3, 1.6, 15, .34);
      // 제비 한 장: 쓱 뽑혀 올라오고, 자기 자리에 착 붙는다
      for (let i = 0; i < o.count; i++) {
        const a = TL.pick(i), k = TL.k;
        puff(a, .26 * k, 'bandpass', 420, .8, .5, .1 * k, 1500); paper(a + .3 * k, .32);
        puff(a + .76 * k, .34 * k, 'bandpass', 800, .6, .13, .16 * k, 500); paper(a + 1.14 * k, .6); clay(a + 1.14 * k, .2, 185);
      }
      return () => { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(LOUD, t); out.gain.linearRampToValueAtTime(0, t + .08); setTimeout(() => out.disconnect(), 200); };
    } catch (e) { return null; } // 소리가 안 되는 브라우저에서도 장면은 그대로 진행한다
  }

  /* 장면을 띄운다. 끝까지 가거나 건너뛰면 o.done을 부른다. skip은 한 번에 한 단계씩: 섞기 → 뽑기 → 결과 */
  function play(o) {
    const TL = timeline(o), layer = document.createElement('div');
    layer.className = 'jar';
    layer.innerHTML = '<canvas aria-hidden="true"></canvas><button data-act="next"></button>';
    document.body.append(layer);
    const cv = layer.firstChild, btn = layer.lastChild, g = cv.getContext('2d');
    let sc, k, raf = 0, base = 0, t = -.3, hush = null, over = false, label = '';
    const fitTo = () => {
      const w = layer.clientWidth, h = layer.clientHeight;
      k = Math.min(devicePixelRatio || 1, 2560 / w, 2); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      sc = scene(o, TL, w, h); btn.style.bottom = sc.shelf / 2 + 'px';
    };
    const paint = () => {
      const s = o.intro && t < TL.draw - .3 ? '건너뛰기' : '모두 보기';
      if (s !== label) btn.textContent = label = s;
      g.setTransform(sc.scale * k, 0, 0, sc.scale * k, 0, 0); sc.draw(g, t);
    };
    const start = (at) => { t = at; base = performance.now() - at * 1000; if (hush) hush(); hush = sound(o, TL, at); };
    const loop = (now) => {
      if (over) return;
      t = Math.max(t, (now - base) / 1000);
      if (t >= TL.end) { finish(); return; }
      try { paint(); } catch (e) { console.error(e); finish(); return; } // 그리다 잘못돼도 발표는 이어진다
      raf = requestAnimationFrame(loop);
    };
    const resize = () => { if (!over) { fitTo(); paint(); } };
    const stop = () => { if (over) return false; over = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); if (hush) hush(); layer.remove(); return true; };
    // 장면이 위로 걷히면서 결과 화면이 드러난다
    const finish = () => {
      if (over) return;
      over = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); if (hush) hush();
      btn.remove(); layer.style.pointerEvents = 'none';
      layer.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 480, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.then(() => layer.remove(), () => layer.remove());
      o.done();
    };
    window.addEventListener('resize', resize);
    fitTo(); paint();
    layer.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // 캔버스는 글꼴을 기다려 주지 않으므로, 이름에 쓰는 글자가 준비된 뒤에 시작한다.
    const all = o.names.join('') + o.lead.flat().join('');
    const ready = document.fonts ? Promise.all([font(72, 700), font(30, 500)].map((f) => document.fonts.load(f, all)).concat(document.fonts.load(big(72), o.title))) : Promise.resolve();
    Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => { if (over) return; fitTo(); start(-.3); raf = requestAnimationFrame(loop); });
    return { stop, skip() { if (over) return; if (base && o.intro && t < TL.draw - .3) start(TL.draw - .3); else finish(); } };
  }

  window.Jar = { play };
})();
