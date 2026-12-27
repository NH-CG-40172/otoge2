/* =========================================================
   PANDRISE — main.js
   ・スクロール1回 = 魔法陣トランジション付きページ移動
   ・TOPへ戻るときはアニメーションなしで即切替
   ・ストーリーはページ内で2段階演出
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer:fine)').matches;
  const wait = ms => new Promise(r => setTimeout(r, reduce ? Math.min(ms, 80) : ms));

  /* ---------- 文字分割 ---------- */
  function split(el) {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.innerHTML = [...text].map((c, i) =>
      `<span class="ch" aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  }
  $$('.js-split').forEach(split);

  /* ---------- パーティクル ---------- */
  function sprinkle(box, n, cls, min = 2, max = 5) {
    if (!box) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      if (cls) s.className = cls;
      const size = min + Math.random() * (max - min);
      s.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${6 + Math.random() * 8}s;animation-delay:${-Math.random() * 12}s;--dx:${(Math.random() - .5) * 160}px`;
      box.appendChild(s);
    }
  }
  $$('.embers').forEach(b => sprinkle(b, 16, 'ember'));
  sprinkle($('.chara__particles'), 26, '', 3, 8);

  /* TOPのルーン文字 */
  const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  const kvRunes = $('#kvRunes');
  for (let i = 0; i < 18; i++) {
    const r = document.createElement('i');
    r.textContent = runes[Math.floor(Math.random() * runes.length)];
    const ang = Math.random() * Math.PI * 2, rad = 26 + Math.random() * 16;
    r.style.cssText = `left:${50 + Math.cos(ang) * rad}%;top:${50 + Math.sin(ang) * rad}%;animation-delay:${-Math.random() * 6}s;font-size:${12 + Math.random() * 10}px`;
    kvRunes.appendChild(r);
  }

  /* 人口比のピクトグラム */
  const person = '<svg viewBox="0 0 20 32" aria-hidden="true"><circle cx="10" cy="6" r="5"/><path d="M2 32V19a8 8 0 0 1 16 0v13z"/></svg>';
  const demon = '<svg viewBox="0 0 20 32" aria-hidden="true"><path d="M4 0l3 4h6l3-4v7a6 6 0 1 1-12 0z"/><path d="M2 32V19a8 8 0 0 1 16 0v13z"/></svg>';
  $('#ratioPeople').innerHTML = Array.from({ length: 10 }, (_, i) =>
    `<li class="${i < 7 ? 'h' : 'd'}" style="--i:${i}">${i < 7 ? person : demon}</li>`).join('');

  /* =========================================================
     カーソル & クリック魔法陣
     ========================================================= */
  const fx = $('#fxLayer');
  function burst(x, y, color = 'mc--pink') {
    if (reduce) return;
    const b = document.createElement('div');
    b.className = 'fx-burst';
    b.innerHTML = `<div class="mc ${color}"></div>`;
    b.style.left = x + 'px'; b.style.top = y + 'px';
    fx.appendChild(b);
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('span');
      s.className = 'fx-spark';
      const a = Math.PI * 2 * i / 8, d = 40 + Math.random() * 30;
      s.style.cssText = `left:${x}px;top:${y}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px`;
      fx.appendChild(s);
      setTimeout(() => s.remove(), 750);
    }
    setTimeout(() => b.remove(), 850);
  }
  addEventListener('pointerdown', e => {
    if (e.target.closest('#rgField,#rush')) return;     // リズムゲーム内は専用演出
    burst(e.clientX, e.clientY);
  });

  /* =========================================================
     フルページ制御
     ========================================================= */
  const pages = $$('.page');
  const trans = $('#trans');
  const tNum = $('#transNum'), tEn = $('#transEn'), tTitle = $('#transTitle');
  const pagerBtns = $$('#pager button');
  const navLinks = $$('.header__nav > a');
  let current = 0, busy = false;
  pages.forEach(p => (p.dataset.step = 0));

  function setIndicators(i) {
    pagerBtns.forEach((b, k) => b.classList.toggle('is-current', k === i));
    navLinks.forEach(a => a.classList.toggle('is-current', +a.dataset.target === i));
    const id = pages[i].id;
    document.body.classList.toggle('on-light', (id === 'character' && innerWidth > 768) || id === 'top');
    document.body.classList.toggle('on-pink', id === 'start');
    history.replaceState(null, '', '#' + id);
  }

  function show(i) {
    pages.forEach((p, k) => {
      p.classList.toggle('is-active', k === i);
      if (k !== i) { p.classList.remove('is-shown'); p.dataset.step = 0; }
    });
    $('.page__inner', pages[i]).scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => pages[i].classList.add('is-shown')));
    current = i;
    setIndicators(i);
    if (pages[i].id !== 'rhythm') rhythm.stop();
    if (pages[i].id === 'game') { setSlide(0); auto(); }
  }

  async function goTo(i) {
    if (busy || i === current || i < 0 || i >= pages.length) return;

    /* TOPへはアニメーションなしで切り替え */
    if (i === 0) { show(0); return; }

    busy = true;
    const dirUp = i < current;
    const p = pages[i];
    tNum.textContent = String(i).padStart(2, '0');       // ストーリー = 01
    tEn.textContent = p.dataset.en;
    tTitle.textContent = p.dataset.title;
    split(tTitle);

    trans.className = 'trans is-run' + (dirUp ? ' dir-up' : '');
    void trans.offsetWidth;
    trans.classList.add('phase-in');                     // 魔法陣が描かれる
    await wait(700);
    trans.classList.add('show-title');                   // 次ページの見出し
    await wait(950);
    show(i);
    if (dirUp && p.dataset.steps) p.dataset.step = p.dataset.steps;
    trans.classList.add('hide-title');
    await wait(250);
    trans.classList.remove('phase-in');
    trans.classList.add('phase-out');                    // 魔法陣が弾けて開く
    await wait(1000);
    trans.className = 'trans';
    await wait(120);
    busy = false;
  }

  function step(dir) {
    const p = pages[current];
    const max = +(p.dataset.steps || 0), s = +p.dataset.step;
    if (dir > 0 && s < max) { p.dataset.step = s + 1; lock(1100); return true; }
    if (dir < 0 && s > 0) { p.dataset.step = s - 1; lock(1100); return true; }
    return false;
  }
  async function lock(ms) { busy = true; await wait(ms); busy = false; }
  function move(dir) {
    if (busy || !pages[current].classList.contains('is-shown')) return;
    if (step(dir)) return;
    goTo(current + dir);
  }

  let lastInnerScroll = 0;
  $$('.page__inner').forEach(el => el.addEventListener('scroll', () => (lastInnerScroll = Date.now()), { passive: true }));
  function canInnerScroll(dir) {
    const el = $('.page__inner', pages[current]);
    if (getComputedStyle(el).overflowY === 'hidden' || el.scrollHeight - el.clientHeight < 4) return false;
    return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
  }

  let wheelAcc = 0, wheelTimer;
  addEventListener('wheel', e => {
    const dir = Math.sign(e.deltaY);
    if (!dir || e.target.closest('input[type=range]')) return;
    if (rhythm.isPlaying()) { e.preventDefault(); return; }
    if (canInnerScroll(dir)) return;
    if (Date.now() - lastInnerScroll < 350) return;
    e.preventDefault();
    if (busy) { wheelAcc = 0; return; }
    wheelAcc += e.deltaY;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => (wheelAcc = 0), 200);
    if (Math.abs(wheelAcc) > 40) { wheelAcc = 0; move(dir); }
  }, { passive: false });

  let tY = null, tStart = 0;
  addEventListener('touchstart', e => {
    if (e.target.closest('input[type=range],#rgField,#rush')) { tY = null; return; }
    tY = e.touches[0].clientY; tStart = $('.page__inner', pages[current]).scrollTop;
  }, { passive: true });
  addEventListener('touchend', e => {
    if (tY === null) return;
    const dy = tY - e.changedTouches[0].clientY; tY = null;
    if (Math.abs(dy) < 50) return;
    const dir = dy > 0 ? 1 : -1;
    if ($('.page__inner', pages[current]).scrollTop !== tStart || canInnerScroll(dir)) return;
    move(dir);
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (pages[current].id === 'rhythm' && (e.key === ' ' || e.key === 'Enter' || rhythm.isPlaying())) return; // ゲーム操作
    const k = e.key;
    if (['ArrowDown', 'PageDown', ' '].includes(k)) { if (!canInnerScroll(1)) { e.preventDefault(); move(1); } }
    else if (['ArrowUp', 'PageUp'].includes(k)) { if (!canInnerScroll(-1)) { e.preventDefault(); move(-1); } }
    else if (k === 'Home') goTo(0);
    else if (k === 'End') goTo(pages.length - 1);
  });

  const gnav = $('#gnav'), burger = $('#burger');
  $$('.js-nav, #pager button, .cta__nav button').forEach(el => el.addEventListener('click', e => {
    e.preventDefault();
    gnav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false');
    goTo(+el.dataset.target);
  }));
  burger.addEventListener('click', () => burger.setAttribute('aria-expanded', gnav.classList.toggle('is-open')));

  const langBtn = $('#langBtn'), langList = $('#langList');
  langBtn.addEventListener('click', e => { e.stopPropagation(); langBtn.setAttribute('aria-expanded', langList.classList.toggle('is-open')); });
  $$('button', langList).forEach(b => b.addEventListener('click', () => {
    if (b.dataset.lang === 'EN') toast('English version is coming soon.');
  }));
  document.addEventListener('click', () => { langList.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false'); });

  const toastEl = $('#toast'); let toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-show'), 2200);
  }
  $$('.js-share').forEach(btn => btn.addEventListener('click', async () => {
    const data = { title: document.title, url: location.href.split('#')[0] };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url); toast('URLをコピーしました');
    } catch (_) {}
  }));
  $$('.store').forEach(a => a.addEventListener('click', e => {
    if (a.getAttribute('href') === '#') { e.preventDefault(); toast('ストアURLを設定してください'); }
  }));

  /* =========================================================
     02 世界観：魔力ゲージ
     ========================================================= */
  const corrupt = $('#corrupt'), range = $('#manaRange'), out = $('#manaOut');
  const state = $('#corruptState'), disp = $('#corruptDisp'), purifyBtn = $('#purifyBtn');
  const STATES = [
    [0, '魔人 ― 理性を保っている'],
    [35, '侵食 ― 魔力が体を蝕みはじめた…'],
    [40, '変貌 ― 姿が黒い影にのまれ、足元がうごめく…'],
    [75, '暴走寸前 ― 意識が遠のいていく…'],
    [100, '魔物化 ― 理性を失い、魔物になってしまった']
  ];
  function setMana(v) {
    v = Math.max(0, Math.min(100, +v || 0));
    corrupt.style.setProperty('--p', v);
    out.textContent = v;
    disp.setAttribute('scale', (v / 100) * 28);
    state.textContent = STATES.filter(s => v >= s[0]).pop()[1];
    corrupt.classList.toggle('is-monster', v >= 100);
    purifyBtn.disabled = v < 100;
  }
  range.addEventListener('input', () => setMana(range.value));

  /* 魔物化ビジュアル：元絵はそのまま黒いシルエットに。スカートからタコ足＋赤い眼（プラスアルファ） */
  const girl = $('#corruptImg');
  const NS = 'http://www.w3.org/2000/svg';
  const mkTent = (box, defs) => defs.map(d => { const p = document.createElementNS(NS, 'path'); box.appendChild(p); return { el: p, ...d }; });
  // 画像座標（671×758）でスカートの裾から生える
  const TENTS = mkTent($('#octoTent'), [
    { x: 250, y: 495, ang: 2.55, len: 190, curl: 1.0, w: 15, ph: 0 },
    { x: 290, y: 512, ang: 2.1, len: 165, curl: -.9, w: 13, ph: 1.3 },
    { x: 428, y: 512, ang: 1.05, len: 165, curl: .9, w: 13, ph: 2.1 },
    { x: 468, y: 495, ang: .6, len: 190, curl: -1.0, w: 15, ph: 3.2 }
  ]).concat(mkTent($('#octoTentBack'), [
    { x: 320, y: 520, ang: 1.85, len: 200, curl: 1.2, w: 15, ph: .6 },
    { x: 400, y: 520, ang: 1.3, len: 200, curl: -1.2, w: 15, ph: 2.6 }
  ]));
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  function tentacle(t, grow, time) {
    const N = 18, L = t.len * grow, segs = [];
    let x = t.x, y = t.y, a = t.ang;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      segs.push([x, y, a, Math.max(.6, t.w * Math.pow(1 - s, .9))]);
      a = t.ang + t.curl * s * s * 1.6 + Math.sin(time * 2 + t.ph + s * 4) * .3 * s;
      x += Math.cos(a) * L / N; y += Math.sin(a) * L / N;
    }
    const l = segs.map(([x, y, a, w]) => [x + Math.cos(a - 1.5708) * w, y + Math.sin(a - 1.5708) * w]);
    const r = segs.map(([x, y, a, w]) => [x + Math.cos(a + 1.5708) * w, y + Math.sin(a + 1.5708) * w]).reverse();
    return 'M' + l.concat(r).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  }
  function octoFrame(now) {
    requestAnimationFrame(octoFrame);
    if (!pages[current] || pages[current].id !== 'world') return;
    const v = +range.value, time = now / 1000;
    const dark = ease(clamp01((v - 10) / 55));          // 元絵 → 黒いシルエット（消えずに残す）
    girl.style.filter = `url(#corruptFilter) brightness(${1 - dark * .97}) saturate(${1 - dark}) drop-shadow(0 0 ${2 + dark * 14}px rgba(255,40,90,${dark * .85}))`;
    const grow = ease(clamp01((v - 35) / 60));
    TENTS.forEach(t => { t.el.style.opacity = clamp01((v - 35) / 10); if (grow > 0) t.el.setAttribute('d', tentacle(t, grow, time)); });
  }
  requestAnimationFrame(octoFrame);
  purifyBtn.addEventListener('click', () => {
    corrupt.classList.remove('is-purifying'); void corrupt.offsetWidth;
    corrupt.classList.add('is-purifying');
    state.textContent = '浄化 ― 主人公の力が魔物を魔人に戻していく…';
    purifyBtn.disabled = true;
    let v = 100;
    const t = setInterval(() => {
      v -= 4; range.value = Math.max(v, 0); setMana(range.value);
      if (v <= 0) { clearInterval(t); state.textContent = '魔人 ― 理性を取り戻した！'; }
    }, 40);
  });
  setMana(0);

  /* =========================================================
     03 キャラクター
     ========================================================= */
  const CHARAS = [
    { name: 'タールズ', en: 'TARLES', role: '「主人公の味方」',
      desc: '男性キャラクターとしては最初の仲間。飄々としており、主人公を導く立場。先輩、身近にいる強者のようなポジション。重要な情報を握っている…<br>軽薄なように見えるが、基本的には主人公の思想に賛同しており、主人公の味方をしている。<br>５キャラクターの中で唯一第三形態になっても理性を保っているキャラクター。',
      spec: [['身長', '181cm'], ['年齢', '青年'], ['性別', '男']],
      img: 'img/chara_tarles.png', icon: 'img/icon_1.png', mc: 'tarles', theme: '#109463', theme2: '#65b796', bgL: '#f0fff9' },
    { name: 'オクトメル', en: 'OCTOMEL', role: '「等身大の少女のようなキャラ性」',
      desc: '元気いっぱいな女の子。新しいものや楽しいことがすき。よくいたずらをして大人に怒られているようなキャラクター。シリウスと仲が良い。<br>流されやすい性格で、少々危険を顧みず危なっかしいところがある。戦いを遊びととらえており、戦いや魔法に対するあまり抵抗がない。',
      spec: [['身長', '160cm'], ['年齢', '少女'], ['性別', '女']],
      img: 'img/chara_octomel.png', icon: 'img/icon_2.png', mc: 'octomel', theme: '#ac20d7', theme2: '#c25ae2', bgL: '#fcf2ff' },
    { name: 'ピィ・グランド', en: 'PII GRAND', role: '「由緒正しい絵柄の男性」',
      desc: 'その家の中では落ちこぼれであり、伝統としてその家の男性に与えられる宝石も粗削りなものしか与えられなかった。<br>争いは好まず、主人公たちにも敵対していない。<br>自身の力をふるうことは好まないが、魔法とそれに伴う音楽を愛している。',
      spec: [['身長', '174cm'], ['年齢', '青年'], ['性別', '男']],
      img: 'img/chara_pii.png', icon: 'img/icon_3.png', mc: 'pii', theme: '#864b3f', theme2: '#884d42', bgL: '#fff3f1' },
    { name: 'シリウス', en: 'SIRIUS', role: '「最初に仲間になるキャラクター」',
      desc: '魔法を使うことを楽しんでおり、天性の魔法の才能がある。まだあまり魔法についても詳しくなく、魔法を使うリスクについて理解が薄い。少し人見知りをする傾向はありつつも元気いっぱいな性格。<br>主人公の相棒として一緒に戦う、ヒロインポジションのキャラクター。',
      spec: [['身長', '153cm'], ['年齢', '幼い'], ['性別', '女']],
      img: 'img/chara_sirius.png', icon: 'img/icon_4.png', mc: 'sirius', theme: '#f20e0e', theme2: '#f20404', bgL: '#fff0f0' },
    { name: 'ハヤ・ジュリー', en: 'HAYA JULIE', role: '「癖の化身」',
      desc: '今後展開予定・・・・',
      spec: [['身長', '203cm'], ['年齢', '少姉'], ['性別', '女']],
      img: 'img/chara_haya.png', icon: 'img/icon_5.png', mc: 'haya', theme: '#111111', theme2: '#59989f', bgL: '#eaf2f3' }
  ];
  // 画像の先読み
  CHARAS.forEach(c => { [c.img, `img/mc_${c.mc}.png`].forEach(s => { if (s) { const i = new Image(); i.src = s; } }); });

  const chara = $('#chara'), list = $('#charaList');
  const cName = $('#charaName'), cRole = $('#charaRole'), cDesc = $('#charaDesc'), cSpec = $('#charaSpec');
  const cImg = $('#charaImg'), cShadow = $('#charaShadow'), cBig = $('#charaBig'), cWrap = $('#charaWrap');
  let cIdx = 0, cBusy = false;

  list.innerHTML = CHARAS.map((c, i) =>
    `<li><button type="button" data-i="${i}" aria-label="${c.name}">${c.icon ? `<img src="${c.icon}" alt="">` : ''}</button></li>`).join('');
  const cBtns = $$('button', list);

  function renderChara(c) {
    cName.textContent = c.name; cRole.textContent = c.role; cDesc.innerHTML = c.desc;
    cSpec.innerHTML = c.spec.map(([k, v]) => `<dt>${k}</dt><dd>：${v}</dd>`).join('');
    cBig.textContent = c.en;
    chara.style.setProperty('--theme', c.theme);
    chara.style.setProperty('--theme2', c.theme2);
    chara.style.setProperty('--bgL', c.bgL);
    chara.style.setProperty('--mcimg', `url(${new URL(`img/mc_${c.mc}.png`, location.href).href})`);
    chara.style.setProperty('--emblem', `url(${new URL(`img/emblem_${c.mc}.png`, location.href).href})`);
    if (c.img) { cImg.src = c.img; cShadow.src = c.img; }
    cImg.alt = c.name;
    cWrap.classList.toggle('is-card', !!c.card);
    cWrap.classList.toggle('is-unknown', !c.img);
    cBtns.forEach((b, k) => { b.classList.toggle('is-current', k === cIdx); b.setAttribute('aria-pressed', k === cIdx); });
  }
  async function setChara(i) {
    i = (i + CHARAS.length) % CHARAS.length;
    if (cBusy || i === cIdx) return;
    cBusy = true;
    chara.classList.add('is-changing');
    await wait(420);
    cIdx = i; renderChara(CHARAS[i]);
    chara.classList.remove('is-summon'); void chara.offsetWidth;
    chara.classList.add('is-summon');                    // 足元に魔法陣を召喚
    await wait(160);
    chara.classList.remove('is-changing');
    await wait(1200);
    chara.classList.remove('is-summon');
    cBusy = false;
  }
  renderChara(CHARAS[0]);
  cBtns.forEach(b => b.addEventListener('click', () => setChara(+b.dataset.i)));
  $('#charaPrev').addEventListener('click', () => setChara(cIdx - 1));
  /* スワイプでキャラクター切り替え */
  let sx = null, sy = 0;
  chara.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  chara.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) setChara(cIdx + (dx < 0 ? 1 : -1));
  }, { passive: true });
  $('#charaNext').addEventListener('click', () => setChara(cIdx + 1));

  const visual = $('#charaVisual'), bigmc = $('.chara__bigmc'), rays = $('.chara__rays');
  if (fine && !reduce) {
    chara.addEventListener('mousemove', e => {
      const r = chara.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      visual.style.translate = `${x * -18}px ${y * -10}px`;
      cShadow.style.translate = `${x * 14}px ${y * 8}px`;
      bigmc.style.marginLeft = `${x * 30}px`;
      rays.style.translate = `${x * 12}px ${y * 8}px`;
    });
    chara.addEventListener('mouseleave', () => {
      visual.style.translate = cShadow.style.translate = rays.style.translate = ''; bigmc.style.marginLeft = '';
    });
  }

  /* =========================================================
     04 ゲーム画面スライド
     ========================================================= */
  const slides = $$('#slides li'), thumbs = $$('#thumbs button');
  let sIdx = 0, sTimer;
  function setSlide(i) {
    sIdx = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('is-current', k === sIdx));
    thumbs.forEach((t, k) => t.classList.toggle('is-current', k === sIdx));
  }
  function auto() { clearInterval(sTimer); sTimer = setInterval(() => setSlide(sIdx + 1), 5000); }
  thumbs.forEach(t => t.addEventListener('click', () => { setSlide(+t.dataset.i); auto(); }));
  auto();

  /* =========================================================
     05 魔法陣リズム体験
     ========================================================= */
  const rhythm = (() => {
    const root = $('#rg'), field = $('#rgField'), box = $('#rgNote'), hintEl = $('#rgHint');
    const judgeEl = $('#rgJudge'), comboEl = $('#rgCombo'), startBtn = $('#rgStart');
    const elScore = $('#rgScore'), elMax = $('#rgMax'), elPerfect = $('#rgPerfect'), elMiss = $('#rgMiss');
    const guides = $$('.ng');
    const SVG = {};
    guides.forEach(g => (SVG[g.dataset.type] = $('.n', g).outerHTML));

    const BEAT = 500, APPROACH = 950, WIN = 160, PERF = 70;
    const RUSH_DUR = 2800, RUSH_REQ = 12, SKILL_TIME = 1900;
    const rushEl = $('#rush'), rushLit = $('#rushLit'), rushRing = $('#rushRing');
    const rushCount = $('#rushCount'), rushGauge = $('#rushGauge'), rushTime = $('#rushTime');
    const skillEl = $('#skill'), skillChara = $('#skillChara'), skillName = $('#skillName');
    $('#rushReq').textContent = RUSH_REQ;
    let rushNote = null, skillIdx = 0, skillTimer = 0;
    const ALL = ['square', 'flick', 'hold:2', 'star'];   // 各ノーツ1回ずつ
    const _OLD = ['star', 'square', 'star', 'square', 'hold:2', 'flick', 'star', 'flick', 'hold:1', 'square',
      'star', 'square', 'flick', 'flick', 'hold:2', 'star', 'square', 'star', 'flick', 'hold:1'];
    let notes = [], t0 = 0, raf = 0, playing = false;
    let score = 0, combo = 0, max = 0, perfect = 0, miss = 0, startY = 0;
    let ctx = null;

    function tone(freq, dur = .12, type = 'sine', vol = .14) {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dur);
        o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
      } catch (_) {}
    }
    const SCALE = [523, 587, 659, 784, 880, 1047];

    function makeChart(only) {
      const list = only ? [only === 'hold' ? 'hold:2' : only] : ALL;   // 練習は1回だけ
      let beat = 3;
      return list.map(s => {
        const [type, len] = s.split(':');
        const dur = type === 'star' ? RUSH_DUR : len ? +len * BEAT * 2 : 0;
        const n = { type, t: beat * BEAT, dur, state: 'wait', el: null, pd: 0, taps: 0 };
        beat += 2.2 + (dur ? dur / BEAT : 0) + (type === 'star' ? SKILL_TIME / BEAT : 0);
        return n;
      });
    }

    function showJudge(text) {
      judgeEl.textContent = text;
      judgeEl.classList.remove('pop'); void judgeEl.offsetWidth; judgeEl.classList.add('pop');
      comboEl.textContent = combo > 1 ? `${combo} COMBO` : '';
      elScore.textContent = score; elMax.textContent = max; elPerfect.textContent = perfect; elMiss.textContent = miss;
    }
    function finishNote(n, good) {
      n.state = 'done';
      if (n.el) {
        n.el.classList.add(good ? 'is-out' : 'is-miss');
        const el = n.el; setTimeout(() => el.remove(), 420);
      }
    }
    function judge(n, diff) {
      if (diff == null) { combo = 0; miss++; showJudge('MISS'); finishNote(n, false); tone(160, .15, 'sawtooth', .05); return; }
      combo++; max = Math.max(max, combo);
      if (diff < PERF) { perfect++; score += 300 + combo * 10; showJudge('PERFECT'); }
      else { score += 100 + combo * 5; showJudge('GOOD'); }
      tone(SCALE[combo % SCALE.length], .18);
      field.classList.remove('is-hit'); void field.offsetWidth; field.classList.add('is-hit');
      finishNote(n, true);
    }

    function render(n, now) {
      if (!n.el) {
        const w = document.createElement('div'); w.innerHTML = SVG[n.type];
        n.el = w.firstElementChild; box.appendChild(n.el);
      }
      const p = Math.max(0, Math.min(1, 1 - (n.t - now) / APPROACH)), q = 1 - p;
      n.el.style.opacity = Math.min(1, p * 4);
      const $n = s => $(s, n.el);
      if (n.type === 'star') $n('.n-star__b').style.transform = `rotate(${180 * q}deg) scale(${1 + 1.2 * q})`;
      if (n.type === 'square') $n('.n-sq__b').style.transform = `rotate(${45 * q}deg) scale(${1 + .42 * q})`;
      if (n.type === 'flick') $n('.n-flick__fill').style.transform = `translateY(${55 * q}px)`;
      if (n.type === 'hold') {
        $n('.n-hold__ring').style.transform = `scale(${1 + .9 * q})`;
        $n('.n-hold__ring').style.opacity = n.state === 'holding' ? 0 : 1;
        const hp = n.state === 'holding' ? Math.min(1, (now - n.t) / n.dur) : 0;
        $n('.n-hold__arc').style.strokeDashoffset = 100 * (1 - hp);
      }
    }

    function hint(n, now) {
      let t = '';
      if (n) {
        if (n.state === 'holding') t = now > n.t + n.dur - 280 ? '離す！' : '長押し';
        else if (n.state === 'flicking') t = '上フリック！';
        else if (n.type === 'star') t = '';
        else if (Math.abs(n.t - now) < 140) t = n.type === 'flick' ? '押す！→上フリック' : '押す！';
      }
      hintEl.textContent = t; hintEl.classList.toggle('is-on', !!t);
    }

    function frame() {
      const now = performance.now() - t0;
      notes.forEach(n => {
        if (n.state === 'done') return;
        if (n.type === 'star') { rushFrame(n, now); return; }
        if (n.t - now < APPROACH) render(n, now);
        if (n.state === 'wait' && now > n.t + WIN) judge(n, null);
        else if (n.state === 'holding' && now > n.t + n.dur + WIN) judge(n, PERF + 1);   // 離し遅れ
        else if (n.state === 'flicking' && now > n.pressAt + 320) judge(n, null);        // フリックせず
      });
      hint(notes.find(n => n.state !== 'done'), now);
      if (rushNote) litStep();
      if (notes.every(n => n.state === 'done') && !rushNote) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }

    /* ---- 星形：スキル魔法陣（連打） ---- */
    function rushActive(n, now) { return n.state === 'wait' && now >= n.t - WIN && now <= n.t + n.dur; }
    function rushFrame(n, now) {
      const d = n.t - now;
      if (d > APPROACH) return;
      if (rushNote !== n) {                         // 出現
        rushNote = n; n.taps = 0;
        rushEl.classList.remove('is-skill', 'is-fail'); rushEl.classList.add('is-on');
        setLit(0);
      }
      const appear = Math.min(1, 1 - d / APPROACH);
      rushEl.style.setProperty('--appear', appear);
      rushEl.classList.toggle('is-live', rushActive(n, now));
      const remain = Math.max(0, Math.min(1, (n.t + n.dur - now) / n.dur));
      rushTime.style.transform = `scaleX(${now < n.t ? 1 : remain})`;
      if (now > n.t + n.dur) {                       // 時間切れ
        const rate = n.taps / RUSH_REQ;
        if (rate >= .6) { judge(n, PERF + 1); castSkill(true); }
        else { judge(n, null); rushFail(); }
      }
    }
    let litNow = 0, litTarget = 0;
    function litStep() {
      litNow += (litTarget - litNow) * .3;
      if (Math.abs(litTarget - litNow) < .2) litNow = litTarget;
      rushLit.style.setProperty('--lit', litNow.toFixed(2) + '%');
    }
    function setLit(rate) {
      litTarget = rate * 78; if (rate === 0) { litNow = 0; litStep(); }
      rushEl.style.setProperty('--rate', rate);
      rushCount.textContent = Math.min(rushNote ? rushNote.taps : 0, RUSH_REQ);
      rushGauge.style.transform = `scaleX(${rate})`;
    }
    function rushTap() {
      const n = rushNote, now = performance.now() - t0;
      if (!n || !rushActive(n, now)) return false;
      n.taps++;
      const rate = Math.min(1, n.taps / RUSH_REQ);
      setLit(rate);
      rushRing.classList.remove('pulse'); void rushRing.offsetWidth; rushRing.classList.add('pulse');
      tone(392 * Math.pow(2, n.taps / 12), .08, 'triangle', .07);
      if (n.taps >= RUSH_REQ) { judge(n, 0); castSkill(false); }
      return true;
    }
    function castSkill(weak) {
      const c = CHARAS[skillIdx++ % CHARAS.length];
      skillChara.src = c.img; skillName.textContent = c.name;
      rushEl.style.setProperty('--skill', c.theme2);
      setLit(1);
      litNow = litTarget; litStep();
      rushEl.classList.remove('is-live'); rushEl.classList.add('is-skill');
      rushEl.classList.toggle('is-weak', !!weak);
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .25, 'sawtooth', .05), i * 70));
      setTimeout(() => tone(196, .6, 'sine', .2), 380);
      clearTimeout(skillTimer);
      skillTimer = setTimeout(rushHide, SKILL_TIME);
    }
    function rushFail() {
      rushEl.classList.remove('is-live'); rushEl.classList.add('is-fail');
      clearTimeout(skillTimer); skillTimer = setTimeout(rushHide, 700);
    }
    function rushHide() {
      rushEl.classList.remove('is-on', 'is-live', 'is-skill', 'is-fail', 'is-weak');
      rushNote = null;
    }
    rushEl.addEventListener('pointerdown', e => { e.preventDefault(); if (playing) rushTap(); });

    /* ---- 入力 ---- */
    function findNote() {
      const now = performance.now() - t0;
      return [now, notes.find(n => n.state === 'wait' && Math.abs(n.t - now) < WIN)];
    }
    function press() {
      if (!playing) return;
      if (rushTap()) return;
      const [now, n] = findNote();
      if (!n) return;
      n.pd = Math.abs(n.t - now);
      if (n.type === 'hold') { n.state = 'holding'; tone(659, .1, 'triangle', .08); }
      else if (n.type === 'flick') { n.state = 'flicking'; n.pressAt = now; }
      else judge(n, n.pd);
    }
    function release() {
      if (!playing) return;
      const now = performance.now() - t0;
      const h = notes.find(n => n.state === 'holding');
      if (h) {
        const d = Math.abs(now - (h.t + h.dur));
        if (d < WIN) judge(h, Math.max(d, h.pd)); else judge(h, null);   // 早すぎる離し
      }
      const f = notes.find(n => n.state === 'flicking');
      if (f) judge(f, null);
    }
    function flick() {
      if (!playing) return;
      let f = notes.find(n => n.state === 'flicking');
      if (!f) { press(); f = notes.find(n => n.state === 'flicking'); }
      if (f) {
        const el = f.el && $('.n-flick__fill', f.el);
        if (el) { el.style.transition = 'transform .25s ease-out'; el.style.transform = 'translateY(-60px)'; }
        judge(f, f.pd);
      }
    }

    field.addEventListener('pointerdown', e => {
      if (e.target.closest('.rg__startbox')) return;
      e.preventDefault();
      try { field.setPointerCapture(e.pointerId); } catch (_) {}
      startY = e.clientY; press();
    });
    field.addEventListener('pointermove', e => {
      if (startY && startY - e.clientY > 28 && notes.some(n => n.state === 'flicking')) { flick(); startY = 0; }
    });
    ['pointerup', 'pointercancel'].forEach(t => field.addEventListener(t, () => { startY = 0; release(); }));

    addEventListener('keydown', e => {
      if (!pages[current] || pages[current].id !== 'rhythm') return;
      if (e.key === ' ' || e.key === 'ArrowUp' || (e.key === 'Enter' && !playing)) e.preventDefault();
      if (e.repeat) return;
      if (!playing) { if (e.key === 'Enter') start(); return; }
      if (e.key === ' ') press();
      else if (e.key === 'ArrowUp') flick();
    });
    addEventListener('keyup', e => { if (e.key === ' ' && playing) release(); });

    function start(only) {
      stop();
      notes = makeChart(only);
      score = combo = max = perfect = miss = 0; showJudge(only ? 'PRACTICE' : 'READY');
      guides.forEach(g => g.classList.toggle('is-active', g.dataset.type === only));
      playing = true; root.classList.add('is-playing');
      t0 = performance.now();
      [0, 1, 2].forEach(i => setTimeout(() => playing && tone(i === 2 ? 1320 : 880, .07), i * BEAT));
      raf = requestAnimationFrame(frame);
      field.focus({ preventScroll: true });
    }
    function finish() {
      playing = false; root.classList.remove('is-playing');
      if (notes.length === 1) showJudge(miss ? 'FAILED…' : 'CLEAR!');
      else {
        const rank = perfect === notes.length ? 'S' : miss === 0 ? 'A' : miss <= 1 ? 'B' : 'C';
        showJudge(`RANK ${rank}`);
      }
      startBtn.textContent = 'もう一度 ALL NOTES';
      hint(null); guides.forEach(g => g.classList.remove('is-active'));
      tone(1047, .3); setTimeout(() => tone(1319, .4), 150);
    }
    function stop() {
      cancelAnimationFrame(raf); playing = false; root.classList.remove('is-playing');
      clearTimeout(skillTimer); rushHide();
      box.innerHTML = ''; hint(null);
    }
    startBtn.addEventListener('click', e => { e.stopPropagation(); start(); });
    // いつでもやめられる
    const quitBtn = $('#rgQuit');
    function quit() {
      if (!playing && !rushNote) return;
      stop(); showJudge('');
      comboEl.textContent = ''; guides.forEach(g => g.classList.remove('is-active'));
    }
    quitBtn.addEventListener('pointerdown', e => e.stopPropagation());
    quitBtn.addEventListener('click', e => { e.stopPropagation(); quit(); });
    addEventListener('keydown', e => { if (e.key === 'Escape') quit(); });
    guides.forEach(g => g.addEventListener('click', () => {
      start(g.dataset.type);
      if (innerWidth <= 1100) field.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
    return { stop, isPlaying: () => playing };
  })();

  /* =========================================================
     オープニング
     ========================================================= */
  const loader = $('#loader'), pct = $('#loaderPct');
  const imgs = ['img/logo_color.png', 'img/mc_pink.png', 'img/top_kv.jpg', 'img/chara_tarles.png'];
  let loaded = 0;
  const minTime = wait(1700);
  const loads = Promise.all(imgs.map(src => new Promise(r => {
    const im = new Image(); im.onload = im.onerror = () => { loaded++; r(); }; im.src = src;
  })));
  let shown = 0;
  const pctT = setInterval(() => {
    const target = Math.round(loaded / imgs.length * 100);
    shown = Math.min(target, shown + 3 + Math.random() * 6 | 0); pct.textContent = shown;
  }, 40);
  Promise.all([minTime, loads]).then(async () => {
    clearInterval(pctT); pct.textContent = 100;
    await wait(250);
    loader.classList.add('is-done');
    document.body.classList.remove('is-loading');
    const start = Math.max(0, pages.findIndex(p => '#' + p.id === location.hash));
    show(start);
  });
  // 初期状態（ローダー裏で）
  pages.forEach((p, k) => p.classList.toggle('is-active', k === 0));
  setIndicators(0);
})();
