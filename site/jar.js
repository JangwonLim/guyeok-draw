/* 항아리 제비뽑기: 구역을 처음 공개할 때 나오는 장면.
   누가 어느 구역인지는 이미 정해져 있고, 여기서는 그 결과를 하나씩 꺼내 보여주기만 한다.
   화면은 시각 t(초)만으로 그린다. 그래서 건너뛰거나 창 크기를 바꿔도 이어서 그릴 수 있다. */
(function () {
  const INK = '#2D2830', MUTE = '#6B605C', CLAY = '#BC5A3C', DEEP = '#5E2416', BG = '#F6F1E8', ARCH = ['#E6D8C3', '#D3BD9F'], GLOW = '#FFF8E8';
  const PAPER = ['#FFFDF8', '#F3E5D2', '#FFFDF8', '#EBC6B1'], BACK = '#D8C4AC', TAU = Math.PI * 2;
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
  // 네모 쪽으로 당겨서 삐뚤어진 정도를 줄인다
  SHAPES.forEach((s) => s.forEach((p) => [120, 50].forEach((edge, i) => { const v = Math.abs(p[i]); if (v > edge * .6) p[i] = Math.sign(p[i]) * mix(edge, v, .7); })));
  const PW = 254, PH = 117, LONG = 324; // 조각 하나가 차지하는 칸, 가장 긴 이름에 주는 글자 폭
  const BODY = 'M-84 -416 A84 18 0 0 0 84 -414 L76 -364 C176 -330 214 -240 192 -150 C176 -74 120 -28 82 2 L-78 0 C-130 -30 -186 -82 -198 -156 C-212 -250 -172 -334 -74 -366 Z';

  // 항아리에 새긴 교회 로고. 받은 그림의 윤곽을 따서 만들었고, 한가운데가 (0, 0), 폭 305, 높이 229다.
  const LOGO = 'M33.3 113.9L31.8 114.3L29.9 114.2L28.4 113.9L26.4 112.9L24.9 111.4L24.1 110.1L23.3 108.0L22.5 104.9L22.1 99.0L22.1 90.0L22.3 85.0L23.4 78.0L25.9 66.7L26.1 65.0L25.9 64.3L25.5 64.0L25.1 64.0L24.0 64.5L22.4 66.1L18.8 71.5L17.0 74.7L14.8 79.5L11.1 89.8L10.2 90.8L9.6 91.1L8.1 91.1L6.2 90.0L5.3 88.9L3.4 85.9L1.5 81.8L-0.1 76.4L-1.5 71.0L-2.1 70.0L-2.4 70.3L-3.8 74.9L-5.0 77.7L-6.3 80.3L-7.6 82.0L-9.3 83.4L-12.4 85.2L-15.2 85.8L-17.2 85.7L-18.8 85.1L-20.0 84.3L-22.1 82.4L-23.4 80.7L-24.5 78.8L-26.1 74.4L-27.8 66.2L-28.3 65.8L-29.0 65.8L-30.3 66.4L-31.4 67.3L-34.8 70.8L-38.3 75.3L-45.4 85.3L-48.9 88.7L-51.0 89.8L-53.2 90.3L-54.9 90.1L-56.9 89.2L-58.5 87.8L-60.1 85.4L-60.7 83.9L-61.4 80.9L-61.8 76.1L-62.4 75.4L-63.2 75.1L-64.2 75.2L-70.1 75.7L-70.9 75.9L-71.4 76.3L-74.3 80.4L-78.6 86.0L-82.6 90.1L-87.5 93.2L-90.3 94.3L-93.2 94.5L-95.8 94.0L-97.6 92.9L-98.5 91.8L-99.2 90.5L-99.6 89.0L-99.6 88.0L-98.4 84.2L-96.0 80.6L-93.4 78.2L-90.5 76.1L-89.2 75.4L-85.1 73.6L-82.1 72.6L-77.2 71.4L-75.8 70.8L-74.5 69.2L-70.3 62.4L-67.1 56.6L-66.2 54.4L-65.9 53.0L-66.1 52.3L-66.5 51.8L-67.2 51.7L-68.7 52.0L-73.6 54.0L-81.3 58.4L-82.1 58.6L-82.9 58.3L-83.4 57.8L-83.5 56.9L-83.2 54.4L-81.7 51.0L-77.1 44.6L-67.9 32.8L-66.9 30.8L-67.0 30.1L-67.4 29.6L-68.2 29.6L-69.5 30.1L-74.6 34.0L-77.6 37.0L-80.6 41.1L-82.6 45.1L-84.2 49.3L-85.2 52.5L-88.9 67.8L-89.8 69.8L-90.7 71.0L-91.3 71.3L-92.1 71.3L-92.7 71.0L-93.2 70.5L-93.7 69.0L-94.2 66.6L-94.3 56.0L-93.2 46.6L-93.2 45.0L-94.2 46.3L-99.0 57.7L-103.2 65.5L-105.9 69.8L-108.3 73.3L-112.9 78.8L-116.3 82.4L-120.4 86.3L-124.8 89.9L-130.8 93.9L-134.7 96.0L-136.9 96.8L-141.1 97.8L-146.2 98.5L-150.1 98.2L-151.4 97.7L-152.1 97.0L-151.9 96.7L-151.1 96.4L-145.3 96.2L-141.2 95.3L-137.3 94.2L-135.3 93.3L-132.7 92.0L-129.7 90.0L-127.6 88.0L-120.4 82.2L-118.4 80.3L-113.3 74.4L-109.8 69.8L-105.3 62.4L-100.0 52.6L-95.8 43.9L-93.0 37.7L-89.4 28.3L-88.6 27.1L-88.0 26.7L-87.3 26.7L-86.6 26.9L-86.1 27.4L-85.6 29.0L-85.3 32.0L-85.6 42.0L-85.4 42.8L-85.1 43.3L-84.6 43.1L-84.2 42.6L-81.5 38.2L-77.6 33.1L-75.0 30.6L-71.8 27.9L-68.7 26.0L-66.2 25.2L-64.2 25.3L-63.3 25.5L-62.2 26.4L-61.8 27.1L-61.2 29.4L-61.1 30.8L-62.0 35.7L-63.3 38.4L-68.1 45.5L-68.3 46.1L-68.3 46.7L-67.9 47.0L-64.3 46.8L-62.9 47.1L-61.5 47.8L-60.5 48.8L-59.9 50.1L-59.7 53.0L-60.2 55.6L-61.1 58.6L-63.3 63.3L-67.0 69.6L-67.3 70.7L-66.9 71.1L-62.2 71.3L-61.4 71.1L-60.8 70.7L-60.2 69.6L-59.2 66.4L-57.6 62.1L-55.2 57.5L-52.3 53.3L-47.9 48.8L-44.6 47.0L-43.1 46.6L-41.2 46.4L-39.4 46.8L-38.1 47.4L-37.5 47.8L-36.6 48.8L-35.6 51.0L-35.3 54.0L-35.6 56.0L-36.0 57.7L-37.6 61.0L-39.2 63.4L-41.2 65.5L-46.2 69.5L-51.5 72.1L-52.1 72.5L-52.8 73.9L-53.2 75.3L-53.5 78.0L-53.5 81.0L-53.3 82.7L-52.6 83.8L-52.0 84.1L-51.3 84.1L-50.7 83.9L-49.5 83.1L-48.5 82.2L-40.8 72.9L-36.4 68.3L-32.5 65.2L-29.8 63.8L-28.7 62.8L-28.4 61.9L-28.3 61.0L-28.5 57.0L-28.5 50.0L-28.0 41.0L-28.1 39.2L-28.5 38.8L-29.2 38.6L-33.2 39.4L-34.1 39.3L-34.4 38.9L-34.2 38.4L-33.6 38.0L-28.5 36.0L-28.0 35.6L-27.3 34.3L-27.2 33.7L-26.9 30.0L-27.0 29.2L-27.5 28.7L-28.2 28.6L-35.3 31.3L-41.9 32.9L-45.2 33.3L-48.1 33.2L-48.9 33.0L-49.4 32.7L-49.4 32.3L-49.1 32.0L-46.3 32.0L-42.2 31.5L-38.1 30.6L-32.3 28.3L-28.4 26.2L-26.7 25.0L-26.0 23.8L-23.5 9.0L-21.3 -0.7L-19.4 -6.8L-15.5 -15.8L-11.1 -23.4L-9.3 -25.7L-7.3 -27.6L-6.1 -28.4L-4.0 -29.3L-1.2 -29.8L0.8 -29.8L2.5 -29.2L4.7 -27.4L5.9 -25.6L6.9 -22.7L7.2 -20.0L7.0 -16.1L6.1 -11.1L5.2 -8.1L2.9 -2.4L0.9 1.6L-2.7 7.0L-4.8 9.8L-8.6 14.0L-17.0 21.7L-18.1 23.7L-18.5 26.0L-18.9 31.0L-18.8 31.9L-18.5 32.6L-18.1 32.9L-12.1 31.6L-10.5 31.7L-10.2 32.0L-11.1 32.6L-17.5 35.1L-18.8 35.8L-19.2 36.3L-19.5 38.0L-19.7 45.0L-20.3 51.1L-20.4 55.0L-20.3 57.9L-19.8 62.0L-19.5 67.9L-18.4 73.8L-17.9 75.1L-16.8 77.1L-14.9 79.2L-14.1 79.5L-13.2 79.6L-12.3 79.5L-11.0 78.7L-9.6 77.1L-8.8 75.8L-7.6 73.0L-5.1 66.6L-3.9 62.9L-3.3 59.0L-2.7 44.0L-2.4 40.0L-1.4 33.0L-0.5 28.0L0.5 24.0L1.7 20.3L2.7 18.3L4.2 15.9L5.4 14.1L6.9 12.6L9.3 11.0L10.8 10.4L13.0 9.8L14.8 9.7L17.2 10.0L19.4 10.9L20.5 11.8L21.7 13.5L22.3 15.0L22.7 18.0L22.3 23.0L20.8 28.5L18.2 34.9L16.5 38.1L12.9 43.6L7.3 51.0L5.6 54.2L5.4 56.0L5.5 60.0L6.8 71.5L7.6 75.9L8.6 79.7L9.3 81.0L9.9 81.4L10.6 81.3L11.5 80.1L13.8 74.5L18.0 66.7L22.4 61.1L23.5 60.1L24.7 59.4L26.9 58.6L29.6 58.8L30.3 59.0L31.3 60.0L32.0 61.2L32.4 63.0L32.5 69.0L31.9 76.8L30.5 88.0L29.7 101.0L29.7 102.8L30.3 105.9L30.5 106.7L31.0 107.2L31.7 107.2L32.3 106.9L33.3 105.9L34.0 104.7L35.7 101.4L38.2 94.9L39.8 91.4L41.9 87.6L43.8 84.7L43.7 83.5L42.6 81.7L41.4 77.9L40.9 73.2L40.9 69.0L41.5 64.0L42.3 61.0L43.9 57.5L46.1 54.8L47.8 53.5L49.1 52.8L51.7 52.1L53.2 52.0L54.7 52.5L56.0 53.3L57.2 55.1L58.0 57.2L58.4 60.0L58.4 63.0L58.1 64.9L57.3 67.9L56.2 70.8L54.8 73.5L50.8 79.3L50.7 79.9L50.8 80.5L51.7 81.6L52.9 82.4L55.0 83.1L57.4 83.0L59.6 82.2L62.0 80.6L63.0 79.7L66.5 75.2L71.4 68.1L71.9 66.8L71.9 66.1L70.7 58.9L70.2 51.0L70.6 44.0L71.5 38.0L72.7 33.3L74.8 28.5L76.0 26.6L77.4 25.1L78.4 24.1L79.9 23.5L81.8 23.5L83.3 24.0L84.9 25.4L86.1 27.2L86.8 28.5L87.4 31.0L88.0 35.0L88.1 38.0L88.0 41.0L87.6 45.0L86.2 50.9L84.1 55.8L80.8 61.4L80.4 63.0L80.4 64.0L81.8 68.4L84.5 73.8L86.4 76.9L90.6 81.7L93.3 84.0L95.1 85.2L97.1 86.2L101.5 87.8L106.8 88.6L112.8 88.5L117.2 87.9L119.6 87.2L122.2 85.9L129.6 81.3L134.8 77.4L135.8 77.0L136.0 77.3L135.9 78.6L135.1 79.7L129.6 84.3L126.2 86.9L123.1 88.8L119.0 90.7L113.8 92.5L109.8 93.3L105.8 93.5L100.9 93.1L96.1 92.1L91.0 90.3L84.8 86.5L80.7 82.6L78.0 79.2L76.5 76.8L74.8 73.5L73.9 71.3L73.5 70.9L73.0 70.8L72.5 71.2L69.8 77.4L66.8 82.4L63.7 86.4L62.1 87.8L60.3 89.0L57.5 90.1L55.8 90.4L54.9 90.3L51.1 89.2L47.3 87.1L46.8 86.9L45.9 87.5L43.8 91.5L40.8 98.5L38.5 106.0L37.0 109.7L35.9 111.6L35.0 112.7ZM-93.4 90.0L-92.1 89.5L-90.9 88.8L-88.7 87.0L-85.1 83.6L-81.3 79.3L-80.9 78.7L-80.9 78.0L-81.3 77.5L-82.2 77.3L-84.1 77.7L-88.4 79.3L-89.7 80.0L-93.6 83.0L-94.6 84.1L-95.7 86.0L-96.2 87.9L-95.8 89.0L-95.2 89.6L-94.6 89.9ZM50.5 76.2L51.0 75.7L52.1 73.8L53.7 70.3L54.8 67.4L55.2 65.0L55.6 62.0L55.2 59.0L54.6 57.6L53.6 56.9L52.2 57.0L51.1 57.7L50.6 58.3L49.6 60.2L48.7 63.2L48.4 67.0L48.5 72.0L48.6 73.9L49.0 75.3L49.4 75.9L49.9 76.3ZM152.3 73.8L151.7 74.4L150.8 74.6L149.9 74.4L148.6 73.7L147.5 72.8L136.6 62.6L115.1 43.2L113.1 41.2L110.9 39.4L103.6 32.7L97.2 27.1L94.2 24.1L76.8 8.5L70.6 2.7L52.1 -13.9L16.0 -46.7L1.2 -59.9L-0.8 -61.9L-1.9 -62.8L-3.2 -63.3L-3.9 -63.2L-4.5 -62.9L-49.9 -21.3L-60.5 -11.8L-66.6 -6.0L-72.5 -0.8L-75.0 1.6L-120.0 42.6L-124.7 47.0L-129.7 52.0L-144.8 65.9L-149.6 70.1L-150.8 70.9L-151.4 71.2L-152.1 71.3L-152.5 70.8L-152.5 70.2L-151.6 69.0L-148.7 65.9L-144.1 61.5L-86.6 8.1L-82.8 4.9L-72.5 -4.9L-70.9 -6.2L-40.3 -34.7L-15.8 -57.1L-5.5 -66.8L-5.1 -67.3L-5.0 -68.1L-4.9 -70.0L-4.9 -89.0L-5.1 -91.7L-5.5 -92.2L-7.2 -92.5L-18.1 -92.6L-18.9 -92.8L-19.5 -93.3L-19.7 -94.0L-19.6 -94.8L-19.0 -95.4L-18.2 -95.6L-6.2 -95.8L-5.5 -95.9L-5.1 -96.3L-4.9 -98.0L-4.8 -112.0L-4.3 -113.7L-3.9 -114.2L-3.2 -114.3L-2.5 -114.1L-2.1 -113.7L-1.6 -112.0L-1.5 -98.0L-1.3 -96.4L-0.8 -96.0L0.8 -95.7L11.8 -95.6L13.5 -95.2L13.8 -94.7L13.9 -94.0L13.8 -93.4L13.5 -92.9L11.8 -92.4L0.8 -92.3L-0.8 -92.0L-1.2 -91.6L-1.4 -90.9L-1.6 -89.0L-1.6 -70.0L-1.4 -68.1L-0.9 -66.8L27.9 -40.6L36.4 -33.1L65.8 -6.5L68.0 -4.7L69.5 -3.2L72.2 -0.9L119.5 41.9L130.6 51.7L142.0 62.3L150.6 69.8L151.5 70.8L152.3 72.1L152.5 73.0ZM-49.2 67.0L-46.4 65.3L-44.1 63.6L-42.5 62.1L-41.3 60.4L-39.9 57.8L-39.0 55.7L-38.9 53.1L-39.1 52.4L-39.6 51.9L-40.2 51.7L-41.0 51.7L-41.7 52.0L-43.3 53.4L-44.5 55.1L-46.4 58.2L-48.3 62.3L-49.6 66.0L-49.5 66.7ZM79.6 58.1L80.5 57.1L82.9 51.7L84.9 44.7L85.5 40.0L85.6 38.0L85.1 32.1L84.1 29.2L83.3 28.1L82.7 27.8L82.0 27.9L81.4 28.1L80.9 28.6L80.2 29.9L78.8 34.5L78.6 36.0L78.2 43.0L78.1 51.0L78.7 57.7L79.1 58.1ZM5.9 48.0L6.7 47.4L7.7 46.3L12.7 38.4L15.1 33.8L16.9 29.7L18.9 23.7L19.3 20.0L19.0 17.2L18.3 15.9L17.7 15.5L16.8 15.2L15.8 15.2L14.2 15.9L13.1 16.7L10.8 19.5L9.2 22.9L7.7 28.2L6.8 34.2L5.6 46.0L5.7 47.7ZM-16.2 17.9L-14.8 16.8L-9.2 10.4L-5.7 5.9L-3.0 1.7L-1.1 -1.5L0.8 -5.6L2.3 -10.1L3.1 -13.1L3.7 -17.0L3.8 -19.7L3.5 -22.0L2.8 -23.5L2.0 -24.7L0.2 -25.9L-0.3 -26.0L-1.3 -25.9L-2.7 -25.1L-5.5 -21.8L-6.3 -20.7L-8.3 -16.7L-10.5 -11.9L-12.9 -5.1L-14.3 1.2L-16.5 15.0L-16.5 16.9Z';

  function text(g, s, x, y, f, color, align = 'center', base = 'middle') { g.font = f; g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.fillText(s, x, y); }
  function poly(g, pts, k = 1) { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y)); g.closePath(); g.fill(); }
  function star(g, x, y, r, q) {
    g.save(); g.translate(x, y); g.rotate(q); g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .36 : r; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.fill(); g.restore();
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
    const scale = cssW / W, floor = H - 86, J = { x: tall ? W / 2 : 352, base: floor + 18 };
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

    const small = .36 * Math.min(1, Math.sqrt(60 / M)), body = new Path2D(BODY), logo = new Path2D(LOGO);
    // 항아리 속 자리: 먼저 들어간 것이 아래에 쌓인다
    const rest = (p) => { const l = TL.rank[p] / M, y = -38 - l * 240, hw = Math.max(30, 188 * Math.sqrt(Math.max(0, 1 - ((y + 185) / 192) ** 2)) - 44); return [(seed(p + 500) - .5) * 2 * hw, y, (seed(p + 600) - .5) * 1.5]; };
    const inside = (p, t) => {
      const [x, y, r] = rest(p), q = cl((t - TL.mix) / (TL.shut - TL.mix + .1));
      if (!q) return [x, y, r];
      const turn = (q < .12 ? q * q / .24 : q > .8 ? .75 + (1 - ((1 - q) / .2) ** 2) * .1 : .06 + (q - .12) / .68 * .69) / .85, a = (p % 5 ? 1 : -1) * TAU * (2.1 + seed(p + 700) * 1.5) * turn;
      const e = Math.sin(q * Math.PI), nx = x / 152, ny = (y + 180) / 152, m = 1 - .28 * e * (.5 + .5 * Math.sin(t * 6 + p * 1.7));
      return [(nx * Math.cos(a) - ny * Math.sin(a)) * 150 * m, -180 + (nx * Math.sin(a) + ny * Math.cos(a)) * 146 * m + Math.sin(t * 9 + p) * 8 * e, r + a * .6];
    };
    // 종이 한 장. flip 0은 뒷면, 1은 이름이 있는 앞면. air는 떠 있는 높이(그림자), -1이면 그림자 없음
    const piece = (g, p, x, y, s, rot, flip, air) => {
      const c = Math.cos(flip * Math.PI), col = PAPER[tone(p)], sh = SHAPES[form(p)], { wx, f } = card[p];
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * Math.max(.03, Math.abs(c)), s);
      if (air >= 0) { g.fillStyle = 'rgba(45,40,48,.2)'; g.save(); g.translate(5 + air * 9, 7 + air * 14); poly(g, sh, wx); g.restore(); }
      g.fillStyle = c > 0 ? BACK : col; poly(g, sh, wx);
      if (c < 0) text(g, names[p], 0, 0, font(f, 700), INK);
      g.restore();
    };
    const heading = (g, q) => {
      if (q <= 0) return;
      g.save(); g.beginPath(); g.rect(hx - 24, 0, (W - hx + 24) * q, H); g.clip();
      const k = tall ? .8 : 1;
      text(g, o.title, hx - tf * .03, top + 174 * k, big(tf), INK, 'left', 'alphabetic');
      g.translate(hx, top + 248 * k); g.scale(ls, ls);
      for (const [a, b, x, x2] of lead) { text(g, a, x, 0, font(30, 500), MUTE, 'left', 'alphabetic'); text(g, b, x2, 0, font(42, 700), INK, 'left', 'alphabetic'); }
      g.restore();
    };

    return { scale, draw(g, t) {
      const by = J.base - 832;
      g.fillStyle = BG; g.fillRect(0, 0, W, H);
      [[330, 60, ARCH[0]], [282, 108, ARCH[1]]].forEach(([w, y, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(J.x - w - 3, H); g.lineTo(J.x - w, by + y + w); g.arc(J.x, by + y + w, w, Math.PI, 0); g.lineTo(J.x + w + 3, H); g.fill(); });
      // 아치 안에서 몇 개만 은은하게 반짝인다. 저마다 다른 때에 밝아졌다 사라진다
      g.save(); g.fillStyle = GLOW;
      [[-214, 366, 27], [228, 326, 20], [152, 374, 15], [-92, 172, 21]].forEach(([x, y, r], i) => { const v = .5 + .5 * Math.sin(t * 1.7 + i * 1.9); g.globalAlpha = .12 + .88 * v * v; star(g, J.x + x, by + y, r * (.7 + .3 * v), Math.sin(t * .5 + i) * .12); });
      g.restore();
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
        if (t > .15 && a > 0) { const [x, y] = slot(p); piece(g, p, x, y, ss * a, [-.022, .015, .009, -.015][p % 4], 1, 0); }
      }
      const pick = (i, u0) => {
        const u = u0 / TL.k, p = from + i, [tx, ty] = at(i), lean = [-.021, .016, .008, -.012, .022][i % 5], up = by + 226, near = Math.min(1.62, 400 / (244 * card[p].wx) * (card[p].wx > 1 ? 1.25 : 1));
        let x = J.x, y, s, q, air = 1; const f = io((u - .12) / .3);
        if (u < .32) { const v = back(u / .32); y = mix(mouth + 26, up, v); s = mix(.4, near, v); q = mix(-1.2, -.05, v); }
        else if (u < .74) { y = up; s = near; q = mix(-.05, .03, (u - .32) / .42); }
        else { const v = io((u - .74) / .44); x = mix(J.x, tx, v); y = tall ? mix(up, ty, v) : mix(mix(up, Math.max(ty, by + 402), io(cl((u - .74) / .44 * 1.45))), ty, v); s = mix(near, ns, v); q = mix(.03, lean, v); air = 1 - v; }
        piece(g, p, x, y, s, q, f, air);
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
        if (front > 0) { g.save(); g.clip(body); g.beginPath(); g.rect(-260, -430 + 440 * (1 - front), 520, 450); g.clip(); g.fillStyle = CLAY; g.fill(body); g.translate(-3, -196); g.fillStyle = g.strokeStyle = BG; g.lineWidth = 1.2; g.lineJoin = 'round'; g.fill(logo, 'evenodd'); g.stroke(logo); g.restore(); } // 얇은 선이 멀리서도 보이게 조금 두껍게 한다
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

  /* 장면을 띄운다. 화면을 다 덮으면 o.covered, 끝까지 가거나 건너뛰면 o.done을 부른다. skip(→ 키)은 한 번에 한 단계씩: 섞기 → 뽑기 → 결과 */
  function play(o) {
    const TL = timeline(o), layer = document.createElement('div');
    layer.className = 'jar';
    layer.innerHTML = '<canvas aria-hidden="true"></canvas>';
    document.body.append(layer);
    const cv = layer.firstChild, g = cv.getContext('2d');
    let sc, k, raf = 0, base = 0, t = -.3, hush = null, over = false;
    const fitTo = () => {
      const w = layer.clientWidth, h = layer.clientHeight;
      k = Math.min(devicePixelRatio || 1, 2560 / w, 2); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      sc = scene(o, TL, w, h);
    };
    const paint = () => {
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
      layer.style.pointerEvents = 'none';
      layer.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 480, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished.then(() => layer.remove(), () => layer.remove());
      o.done();
    };
    window.addEventListener('resize', resize);
    fitTo(); paint();
    // 화면을 다 덮은 뒤에 알린다. 그 전에 결과 화면을 그리면 뽑기도 전에 이름이 비친다.
    layer.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => { if (!over) o.covered(); }, () => {});
    // 캔버스는 글꼴을 기다려 주지 않으므로, 이름에 쓰는 글자가 준비된 뒤에 시작한다.
    const all = o.names.join('') + o.lead.flat().join('');
    const ready = document.fonts ? Promise.all([font(72, 700), font(30, 500)].map((f) => document.fonts.load(f, all)).concat(document.fonts.load(big(72), o.title))) : Promise.resolve();
    Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => { if (over) return; fitTo(); start(-.3); raf = requestAnimationFrame(loop); });
    return { stop, skip() { if (over || !base) return; if (o.intro && t < TL.draw - .3) start(TL.draw - .3); else finish(); } };
  }

  window.Jar = { play };
})();
