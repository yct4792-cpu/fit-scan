/* Fit Scan easy mode: one question per screen, one big button. */
{
  const A = window.FitApp, $ = id => document.getElementById(id), W = $('wiz');
  const L = {
    en: {
      back: 'Back', more: 'More ways', lang: '中文',
      h0: 'Find his t-shirt size', s0: 'Answer a few questions and film him for 15 seconds. Nothing leaves your phone.', start: 'Start',
      h1: 'How tall is he?', s1: 'Stand him against a wall and mark the top of his head, or use the Measure app.', next: 'Continue',
      h2: 'How do you want to measure him?', s2: 'Pick one.',
      o1: 'Film him turning', o1b: 'Most exact', o1s: 'One slow turn, about 15 seconds',
      o2: 'Take 2 photos', o2s: 'A front photo and a side photo',
      o3: 'Use his t-shirt', o3s: 'Measure a shirt that fits him now',
      hv: 'Set up the video', v1: 'Lean the phone upright at his belly height, 2 to 3 metres away.', v2: 'His whole body in the picture, head to feet.', v3: 'Hands behind his head, elbows out.', v4: 'Start recording, then he turns slowly once.',
      rec: 'Record video', pick: 'Choose a video',
      hf: 'Front photo', f1: 'Facing you, feet a little apart.', f2: 'Arms out and down, like the letter A.', takeF: 'Take front photo',
      hs: 'Side photo', s1p: 'Same spot, a quarter turn.', s2p: 'Arms straight down by his sides.', takeS: 'Take side photo',
      hw: 'Measuring', wait: 'Keep this page open. This takes about a minute.',
      hr: 'His size', retry: 'Try again', again: 'Measure again', shop: "Check a shop's sizes",
      chest: 'Chest', waist: 'Waist', length: 'Length',
      hsh: 'Measure his t-shirt', ssh: 'Lay a t-shirt that fits him well flat on a table. Use a tape measure.',
      shC: 'Across the chest, just below the arms', shL: 'Length, from the shoulder at the collar to the hem',
      hshop: "The shop's sizes", sshop: "Type the sizes from the product page. The best one lights up.",
      yrs: 'years', asia: 'Asian size',
      buy: 'Buy this size', grow: 'Room to grow', yourH: 'Height (you typed)', hair: 'Hair on top of his head', hairA: 'found from his face', hairM: 'set by you',
      hip: 'Hip', lenEst: 'estimate', where: 'Where the tape went', model: 'His 3D outline', drag: 'Drag to turn',
      hairS: 'Hair', hairTip: 'If his hair is thick, a swim cap or flattened hair makes this more exact.'
    },
    zh: {
      back: '返回', more: '更多方法', lang: 'English',
      h0: '找出他的 T 恤尺码', s0: '回答几个问题，再拍他 15 秒视频。资料不会离开你的手机。', start: '开始',
      h1: '他多高？', s1: '让他靠墙站，在头顶做记号量，或用“测距仪” App。', next: '继续',
      h2: '你想怎么量？', s2: '选一种。',
      o1: '拍他转一圈', o1b: '最准', o1s: '慢慢转一圈，约 15 秒',
      o2: '拍 2 张照片', o2s: '一张正面，一张侧面',
      o3: '用他的 T 恤', o3s: '量一件他现在穿着合身的衣服',
      hv: '准备拍视频', v1: '手机竖放在他肚子的高度，距离 2 到 3 米。', v2: '画面里要有他全身，从头到脚。', v3: '双手放在脑后，手肘向外。', v4: '开始录像，让他慢慢转一圈。',
      rec: '录视频', pick: '选择视频',
      hf: '正面照', f1: '面向你，双脚稍分开。', f2: '手臂向外向下张开，像字母 A。', takeF: '拍正面照',
      hs: '侧面照', s1p: '同一位置，转 90 度。', s2p: '手臂自然垂在两侧。', takeS: '拍侧面照',
      hw: '正在测量', wait: '请保持页面打开，约需一分钟。',
      hr: '他的尺码', retry: '再试一次', again: '重新测量', shop: '对照商店尺码',
      chest: '胸围', waist: '腰围', length: '衣长',
      hsh: '量他的 T 恤', ssh: '把一件他穿着合身的 T 恤平放在桌上，用软尺量。',
      shC: '胸宽：腋下稍下方，左右横量', shL: '衣长：领口旁的肩线量到下摆',
      hshop: '商店的尺码', sshop: '填入商品页上的尺寸，最合适的一行会亮起来。',
      yrs: '岁', asia: '亚洲尺码',
      buy: '建议购买', grow: '留点长大空间', yourH: '身高（你填的）', hair: '头顶的头发', hairA: '从脸部推算', hairM: '你设定的',
      hip: '臀围', lenEst: '估算', where: '量尺的位置', model: '他的 3D 轮廓', drag: '拖动可旋转',
      hairS: '头发', hairTip: '如果头发很厚，戴泳帽或把头发压平会更准。'
    }
  };
  const w = k => (L[A.lang()] || L.en)[k] || L.en[k];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* simple line drawings */
  const fig = (arms, extra) => `<svg viewBox="0 0 200 220" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" style="color:var(--a)"><circle cx="100" cy="38" r="20"/><path d="M100 60v78M100 138l-20 70M100 138l20 70"/>${arms}</g>${extra || ''}</svg>`;
  const ART = {
    turn: fig('<path d="M100 70 66 52 88 22M100 70l34-18-22-30"/>', '<path d="M40 150a60 18 0 1 0 120 0" fill="none" stroke="#ff9f0a" stroke-width="6" stroke-linecap="round"/><path d="M160 150l-12-9m12 9-14 4" fill="none" stroke="#ff9f0a" stroke-width="6" stroke-linecap="round"/>'),
    front: fig('<path d="M100 72 62 124M100 72l38 52"/>'),
    side: `<svg viewBox="0 0 200 220" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" style="color:var(--a)"><circle cx="100" cy="38" r="20"/><path d="M100 60v78M100 72l4 56M100 138l-4 70"/></g></svg>`,
    start: `<svg viewBox="0 0 220 200" aria-hidden="true"><path d="M60 40l30-16h40l30 16 28 30-24 20-14-12v98H70V78L56 90 32 70z" fill="var(--a)"/><path d="M92 24c4 12 32 12 36 0" fill="none" stroke="#fff" stroke-width="5"/><path d="M78 110h64" stroke="#ff9f0a" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 10"/></svg>`,
    shirt: `<svg viewBox="0 0 220 200" aria-hidden="true"><path d="M60 40l30-16h40l30 16 28 30-24 20-14-12v98H70V78L56 90 32 70z" fill="var(--a)"/><path d="M72 96h76M72 96l8-6M72 96l8 6M148 96l-8-6M148 96l-8 6M110 26v148M110 174l-6-8M110 174l6-8" stroke="#ff9f0a" stroke-width="5" stroke-linecap="round" fill="none"/></svg>`,
    height: `<svg viewBox="0 0 200 220" aria-hidden="true"><rect x="150" y="10" width="10" height="200" rx="3" fill="var(--l)"/><g fill="none" stroke="var(--a)" stroke-width="7" stroke-linecap="round"><circle cx="90" cy="52" r="20"/><path d="M90 74v66M90 86 68 120M90 86l22 34M90 140l-16 66M90 140l16 66"/></g><path d="M66 32h94" stroke="#ff9f0a" stroke-width="5" stroke-linecap="round"/></svg>`
  };
  const ICON = {
    video: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2.5l4-3v11l-4-3V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    photo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 4h6l1.5 2H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3.5zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/></svg>',
    shirt: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/></svg>'
  };

  const st = { h: '', path: null, hist: [], shirtC: '', shirtL: '' };
  let cur = 'start';
  try { const s = JSON.parse(sessionStorage.getItem('fitwiz') || '{}'); if (s.h) st.h = s.h; } catch (e) {}
  const save = () => { try { sessionStorage.setItem('fitwiz', JSON.stringify({ h: st.h })); } catch (e) {} };

  function go(name, push) { if (push !== false && cur !== name) st.hist.push(cur); cur = name; draw(); window.scrollTo(0, 0); }
  function back() { const p = st.hist.pop(); if (p) { cur = p; draw(); } }

  const top = (canBack) => `<div class="top"><span>${canBack ? `<button id="wzBack">‹ ${esc(w('back'))}</button>` : ''}</span><span><button id="wzLang">${esc(w('lang'))}</button></span></div>`;
  const pts = arr => `<ul class="pts">${arr.map((x, i) => `<li><i>${i + 1}</i><span>${esc(x)}</span></li>`).join('')}</ul>`;

  function draw() {
    W.classList.toggle('shirt', st.path === 'shirt');
    /* put the shop table back where it lives before redrawing */
    const shopCard = document.querySelector('#shopSec .card') || document.querySelector('#wiz .card');
    if (shopCard && shopCard.closest('#wiz')) $('shopSec').querySelector('.wrap').appendChild(shopCard);
    let h = '';
    const S = cur;
    if (S === 'start') h = `${top(false)}<div class="scr"><div class="art">${ART.start}</div><h1>${esc(w('h0'))}</h1><p class="sub">${esc(w('s0'))}</p><div class="grow"></div><button class="primary" id="wzGo">${esc(w('start'))}</button><button class="plain" id="wzMore">${esc(w('more'))}</button></div>`;
    else if (S === 'height') h = `${top(true)}<div class="scr"><h1>${esc(w('h1'))}</h1><p class="sub">${esc(w('s1'))}</p><div class="big"><input id="wzH" type="number" inputmode="decimal" min="60" max="200" step="0.5" placeholder="128" value="${esc(st.h)}" aria-label="${esc(w('h1'))}"><span>cm</span></div><div class="art">${ART.height}</div><div class="grow"></div><button class="primary${valid() ? '' : ' off'}" id="wzNext">${esc(w('next'))}</button></div>`;
    else if (S === 'way') h = `${top(true)}<div class="scr"><h1>${esc(w('h2'))}</h1><p class="sub">${esc(w('s2'))}</p><div class="list">
      <button class="opt" data-go="video"><span class="ic">${ICON.video}</span><span><b>${esc(w('o1'))}<span class="tag">${esc(w('o1b'))}</span></b><small>${esc(w('o1s'))}</small></span><span class="chev">›</span></button>
      <button class="opt" data-go="front"><span class="ic" style="background:#34c759">${ICON.photo}</span><span><b>${esc(w('o2'))}</b><small>${esc(w('o2s'))}</small></span><span class="chev">›</span></button>
      <button class="opt" data-go="shirt"><span class="ic" style="background:#ff9f0a">${ICON.shirt}</span><span><b>${esc(w('o3'))}</b><small>${esc(w('o3s'))}</small></span><span class="chev">›</span></button>
      </div></div>`;
    else if (S === 'video') h = `${top(true)}<div class="scr"><h1>${esc(w('hv'))}</h1><div class="art">${ART.turn}</div>${pts([w('v1'), w('v2'), w('v3'), w('v4')])}<div class="grow"></div>
      <label class="primary" for="wzVid">${esc(w('rec'))}</label><input class="file" id="wzVid" type="file" accept="video/*" capture="environment">
      <label class="plain" for="wzVid2">${esc(w('pick'))}</label><input class="file" id="wzVid2" type="file" accept="video/*"></div>`;
    else if (S === 'front') h = `${top(true)}<div class="scr"><h1>${esc(w('hf'))}</h1><div class="art">${ART.front}</div>${pts([w('v1'), w('v2'), w('f1'), w('f2')])}<div class="grow"></div>
      <label class="primary" for="wzF">${esc(w('takeF'))}</label><input class="file" id="wzF" type="file" accept="image/*"></div>`;
    else if (S === 'side') h = `${top(true)}<div class="scr"><h1>${esc(w('hs'))}</h1><div class="art">${ART.side}</div>${pts([w('s1p'), w('s2p')])}<div class="grow"></div>
      <label class="primary" for="wzS">${esc(w('takeS'))}</label><input class="file" id="wzS" type="file" accept="image/*"></div>`;
    else if (S === 'work') h = `${top(false)}<div class="scr"><h1>${esc(w('hw'))}</h1><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--l)" stroke-width="8"/><circle id="wzArc" cx="50" cy="50" r="42" fill="none" stroke="var(--a)" stroke-width="8" stroke-linecap="round" stroke-dasharray="264" stroke-dashoffset="${264 * (1 - (st.prog || 0))}" transform="rotate(-90 50 50)"/></svg><p id="wzMsg">${esc(st.msg || w('wait'))}</p></div>
      ${st.err ? `<p class="err">${esc(st.err)}</p><div class="grow"></div><button class="primary" id="wzRetry">${esc(w('retry'))}</button>` : ''}</div>`;
    else if (S === 'result') h = `${top(false)}<div class="scr">${resultHtml()}<div class="grow"></div><button class="primary" id="wzShop">${esc(w('shop'))}</button><button class="plain" id="wzAgain">${esc(w('again'))}</button></div>`;
    else if (S === 'shirt') h = `${top(true)}<div class="scr"><h1>${esc(w('hsh'))}</h1><p class="sub">${esc(w('ssh'))}</p><div class="art">${ART.shirt}</div>
      <label class="cap" for="wzSC">${esc(w('shC'))}</label><div class="big"><input id="wzSC" type="number" inputmode="decimal" step="0.5" placeholder="36" value="${esc(st.shirtC)}"><span>cm</span></div>
      <label class="cap" for="wzSL">${esc(w('shL'))}</label><div class="big"><input id="wzSL" type="number" inputmode="decimal" step="0.5" placeholder="50" value="${esc(st.shirtL)}"><span>cm</span></div>
      <div class="grow"></div><button class="primary${st.shirtC > 15 ? '' : ' off'}" id="wzShirtGo">${esc(w('next'))}</button></div>`;
    else if (S === 'shop') h = `${top(true)}<div class="scr"><h1>${esc(w('hshop'))}</h1><p class="sub">${esc(w('sshop'))}</p><div id="wzShopBox"></div></div>`;
    W.innerHTML = h;
    bind();
  }

  function valid() { const v = parseFloat(st.h); return v > 60 && v < 200; }

  function resultHtml() {
    const S = A.state.summary;
    if (!S) return '';
    const s = S.s, C = A.CHART, M = A.state.meas, pm = (A.state.manual && A.state.manual.pm) || {};
    const r = C[Math.min(s.pick, C.length - 1)], g = C[Math.min(s.pick + 1, C.length - 1)];
    const f1 = x => x ? x.toFixed(1) : '–';
    const row = (name, val, extra) => `<div class="lr"><span>${esc(name)}</span><span class="lv">${val}${extra || ''}</span></div>`;
    const pmTxt = k => pm[k] ? ` <small>± ${pm[k].toFixed(1)}</small>` : '';
    const bt = A.t('between').slice(0, 14), all = S.warn || [];
    const notes = all.filter(n => n.startsWith(bt)).concat(all.filter(n => !n.startsWith(bt))).slice(0, 2);
    return `<h1>${esc(w('hr'))}</h1>
      ${M ? `<div class="v3"><canvas id="wz3d"></canvas><div class="tags" id="wzTags"></div><span class="hint">${esc(w('drag'))}</span></div>` : ''}
      <div class="size"><div class="lbl">${esc(w('buy'))}</div><div class="n">${s.pick >= C.length ? '176+' : r[1]}</div><div class="a">${s.pick >= C.length ? '' : esc(r[0] + ' ' + w('yrs'))} · ${esc(w('asia'))} ${s.asia}</div>
        ${s.pick + 1 < C.length ? `<div class="b">${esc(w('grow'))}: ${g[1]} · ${esc(g[0] + ' ' + w('yrs'))}</div>` : ''}</div>
      <div class="list lrs">
        ${row(w('yourH'), f1(S.H) + ' cm')}
        ${M ? `<div class="lr"><span>${esc(w('hair'))}<small class="sm">${esc(M.hairAuto ? w('hairA') : w('hairM'))}</small></span><span class="step"><button id="wzHm" aria-label="less">−</button><b>${M.hair.toFixed(1)} cm</b><button id="wzHp" aria-label="more">+</button></span></div>` : ''}
        ${row(w('chest'), f1(S.C) + ' cm', pmTxt('C'))}
        ${row(w('waist'), f1(S.W) + ' cm', pmTxt('W'))}
        ${S.Hp ? row(w('hip'), f1(S.Hp) + ' cm', pmTxt('Hp')) : ''}
        ${S.torso ? row(w('length'), f1(S.torso + 2) + ' cm', ` <small>${esc(w('lenEst'))}</small>`) : ''}
      </div>
      ${M ? `<p class="note2">${esc(w('hairTip'))}</p><h2 class="h2">${esc(w('where'))}</h2><div class="pic"><canvas id="wzPic"></canvas></div>` : ''}
      ${notes.map(n => `<p class="note2">${esc(n)}</p>`).join('')}`;
  }

  /* ---------- 3D outline from the measurements ---------- */
  let gl = null;
  function draw3d() {
    const cv = $('wz3d'), M = A.state.meas, S = A.state.summary;
    if (!cv || !M || !window.THREE) return;
    if (gl) { cancelAnimationFrame(gl.raf); gl.ren.dispose(); gl = null; }
    let ren;
    try { ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { cv.parentNode.style.display = 'none'; return; }
    ren.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
    const H = M.H, Sc = (H + M.hair) / 100; /* metres per unit of outline height */
    const grp = new THREE.Group(); sc.add(grp);
    const acc = getComputedStyle(W).getPropertyValue('--a').trim() || '#007aff';
    const lineMat = new THREE.LineBasicMaterial({ color: 0x8fb8ff, transparent: true, opacity: 0.85 });
    const addLoop = (pts, y, mat) => { const a = []; for (const p of pts) a.push(p[0], y, p[1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); grp.add(new THREE.LineLoop(g, mat)); };
    /* shape of one slice: torso from the measured widths, other pieces round */
    const slice = (lv, fromSide) => {
      const out = [];
      for (const pc of lv.pieces) {
        const cx = pc.x * Sc, pts = [];
        for (let k = 0; k < 48; k++) {
          const ph = k / 48 * Math.PI * 2;
          let rx = pc.a * Sc, rz = rx;
          if (pc.c && lv.bins) {
            const d = ((ph * 180 / Math.PI) % 180 + 180) % 180, b = d / 15, i0 = Math.floor(b) % 12, i1 = (i0 + 1) % 12, t = b - Math.floor(b);
            const wv = (lv.bins[i0] * (1 - t) + lv.bins[i1] * t) * Sc / 2;
            pts.push([cx + Math.cos(ph) * wv, Math.sin(ph) * wv]); continue;
          }
          if (pc.c && fromSide) rz = fromSide * Sc / 2;
          pts.push([cx + Math.cos(ph) * rx, Math.sin(ph) * rz]);
        }
        out.push(pts);
      }
      return out;
    };
    let levels = [];
    if (M.kind === 'video') levels = M.r.model.map(l => ({ f: l.f, lv: l, side: 0 }));
    else {
      const F = M.r.front, Sd = M.r.side;
      for (let f = 0.005; f < 1; f += 1 / H) {
        const r = FitPhoto.rowAt(F, f), q = FitPhoto.rowAt(Sd, f);
        if (!r) continue;
        const pieces = r.rs.filter(x => x[1] - x[0] >= 2).map(x => ({ x: ((x[0] + x[1]) / 2 - F.ax) / F.px, a: (x[1] - x[0]) / 2 / F.px, c: x === r.c }));
        levels.push({ f, lv: { pieces, bins: null }, side: q && q.c ? (q.c[1] - q.c[0]) / Sd.px : 0 });
      }
    }
    for (const L of levels) for (const pts of slice(L.lv, L.side)) addLoop(pts, L.f * Sc, lineMat);
    /* tape rings with labels */
    const tags = [];
    const tape = (f, label) => {
      const L = levels.reduce((b, x) => Math.abs(x.f - f) < Math.abs(b.f - f) ? x : b, levels[0]);
      const pc = L.lv.pieces.findIndex(p => p.c); if (pc < 0) return;
      const pts = slice({ pieces: [L.lv.pieces[pc]], bins: L.lv.bins }, L.side)[0];
      const y = f * Sc, a = [], ix = [], n = pts.length;
      for (const p of pts) { const k = 1.03; a.push(p[0] * k, y - 0.006, p[1] * k, p[0] * k, y + 0.006, p[1] * k); }
      for (let i = 0; i < n; i++) { const p = i * 2, q = ((i + 1) % n) * 2; ix.push(p, q, p + 1, q, q + 1, p + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix);
      grp.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff9f0a, side: THREE.DoubleSide })));
      let mx = 0; for (const p of pts) mx = Math.max(mx, p[0]);
      tags.push({ p: new THREE.Vector3(mx * 1.05, y, 0), text: label });
    };
    const mm = A.state.manual;
    tape(M.r.chestF, `${w('chest')} ${mm.C.toFixed(1)}`);
    tape(M.r.waistF, `${w('waist')} ${mm.W.toFixed(1)}`);
    if (mm.Hp && M.r.hipF) tape(M.r.hipF, `${w('hip')} ${mm.Hp.toFixed(1)}`);
    /* height bar to the real top of his head, below the hair */
    const bx = -0.32, top = H / 100;
    const bar = (pts, color) => { const a = []; for (const p of pts) a.push(...p); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); grp.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }))); };
    bar([[bx, 0, 0], [bx, top, 0], [bx - 0.03, 0, 0], [bx + 0.03, 0, 0], [bx - 0.03, top, 0], [bx + 0.03, top, 0], [bx, top, 0], [0.1, top, 0]], 0xffffff);
    tags.push({ p: new THREE.Vector3(bx, top / 2, 0), text: `${H.toFixed(1)} cm`, left: true });
    if (M.hair > 0) tags.push({ p: new THREE.Vector3(0.02, top + M.hair / 200, 0), text: `${w("hairS")} ${M.hair.toFixed(1)}`, small: true });
    /* shirt length down the front */
    if (mm.torso) {
      const nb = (M.kind === 'video' ? M.r.neckF * H / 100 : M.r.neckBaseF * Sc), hem = nb - (mm.torso + 2) / 100, z = 0.13;
      bar([[0.05, nb, z], [0.05, hem, z], [0.02, nb, z], [0.08, nb, z], [0.02, hem, z], [0.08, hem, z]], 0x34c759);
      tags.push({ p: new THREE.Vector3(0.06, (nb + hem) / 2, z), text: `${w('length')} ${(mm.torso + 2).toFixed(0)}`, green: true });
    }
    sc.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1));
    const box = $('wzTags');
    box.innerHTML = tags.map((t, i) => `<div class="tg${t.left ? ' l' : ''}${t.small ? ' s' : ''}${t.green ? ' g' : ''}" id="tg${i}">${esc(t.text)}</div>`).join('');
    let th = 0.5, drag = null, spin = true;
    cv.onpointerdown = e => { drag = e.clientX; spin = false; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (drag !== null) { th += (e.clientX - drag) * 0.01; drag = e.clientX; } };
    cv.onpointerup = cv.onpointercancel = () => { drag = null; };
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    gl = { ren };
    const loop = () => {
      gl.raf = requestAnimationFrame(loop);
      const wd = cv.clientWidth, ht = cv.clientHeight; if (!wd) return;
      ren.setSize(wd, ht, false); cam.aspect = wd / ht; cam.updateProjectionMatrix();
      if (spin && !still) th += 0.006;
      grp.rotation.y = th;
      const d = Math.max(1.6, top * 2.2);
      cam.position.set(0, top * 0.55, d); cam.lookAt(0, top * 0.5, 0);
      ren.render(sc, cam);
      grp.updateMatrixWorld();
      tags.forEach((t, i) => {
        const v = t.p.clone().applyMatrix4(grp.matrixWorld).project(cam), el = $('tg' + i);
        if (el) { el.style.left = ((v.x + 1) / 2 * wd) + 'px'; el.style.top = ((1 - v.y) / 2 * ht) + 'px'; }
      });
    };
    loop();
  }

  /* the video frame or photo with the tape lines drawn on it */
  function drawPic() {
    const cv = $('wzPic'), M = A.state.meas, mm = A.state.manual;
    if (!cv || !M || !M.img) return;
    const P = M.r.front.P || M.r.front, img = M.img;
    /* crop to the child */
    const pad = P.px * 0.06, y0 = Math.max(0, P.top - pad), y1 = Math.min(img.height, P.bot + pad);
    let x0 = img.width, x1 = 0;
    for (let y = P.top; y <= P.bot; y += 4) for (const r of FitPhoto.runs(P.m, y)) { x0 = Math.min(x0, r[0]); x1 = Math.max(x1, r[1]); }
    x0 = Math.max(0, x0 - pad); x1 = Math.min(img.width, x1 + pad);
    const k = 2, cw = x1 - x0, ch = y1 - y0;
    cv.width = cw * k; cv.height = ch * k;
    const x = cv.getContext('2d');
    x.scale(k, k); x.drawImage(img, x0, y0, cw, ch, 0, 0, cw, ch);
    const lw = Math.max(2, cw / 120), fs = Math.max(11, cw / 18);
    x.font = `600 ${fs}px -apple-system, system-ui, sans-serif`; x.textBaseline = 'middle';
    const line = (f, label, col) => {
      const y = P.bot - f * P.px - y0, r = FitPhoto.rowAt(P, f);
      const a = r && r.c ? r.c[0] - x0 : 0, b = r && r.c ? r.c[1] - x0 : cw;
      x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke();
      const tw = x.measureText(label).width + 10, tx = Math.min(cw - tw - 2, b + 6);
      x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(tx, y - fs * 0.7, tw, fs * 1.4, 6) : x.rect(tx, y - fs * 0.7, tw, fs * 1.4); x.fill();
      x.fillStyle = '#000'; x.fillText(label, tx + 5, y);
    };
    line(M.r.chestF, `${w('chest')} ${mm.C.toFixed(1)}`, '#ff9f0a');
    line(M.r.waistF, `${w('waist')} ${mm.W.toFixed(1)}`, '#ff9f0a');
    if (mm.Hp && M.r.hipF) line(M.r.hipF, `${w('hip')} ${mm.Hp.toFixed(1)}`, '#ff9f0a');
    /* real top of the head, below the hair */
    const yt = P.top + (M.hair / (M.H + M.hair)) * P.px - y0;
    x.setLineDash([6, 5]); x.strokeStyle = '#34c759'; x.lineWidth = lw; x.beginPath(); x.moveTo(0, yt); x.lineTo(cw, yt); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#34c759'; x.fillText(`${M.H.toFixed(0)} cm`, 4, yt - fs * 0.7);
  }

  function work(msg) { st.prog = 0; st.err = null; st.msg = msg || ''; go('work'); }
  function bind() {
    const on = (id, ev, fn) => { const e = $(id); if (e) e.addEventListener(ev, fn); };
    on('wzBack', 'click', back);
    on('wzLang', 'click', () => $('lang').click());
    on('wzGo', 'click', () => go('height'));
    on('wzMore', 'click', () => { W.classList.add('hidden'); $('classic').classList.remove('hidden'); });
    on('wzH', 'input', e => { st.h = e.target.value; save(); $('wzNext').classList.toggle('off', !valid()); });
    on('wzH', 'keydown', e => { if (e.key === 'Enter' && valid()) go('way'); });
    on('wzNext', 'click', () => { if (valid()) { for (const id of ['vHt', 'pH', 'mH']) { const el = $(id) || $(id + 'a'); if (el) el.value = st.h; } go('way'); } });
    W.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { st.path = b.dataset.go === 'front' ? 'photo' : b.dataset.go; go(b.dataset.go); }));
    for (const id of ['wzVid', 'wzVid2']) on(id, 'change', e => { const f = e.target.files[0]; if (!f) return; $('vHt').value = st.h; work(); A.videoScan(f); });
    on('wzF', 'change', e => { const f = e.target.files[0]; if (!f) return; A.resetPhotos(); $('pH').value = st.h; A.takeShot(f, 'f', 'pfCv'); st.wantSide = true; });
    on('wzS', 'change', e => { const f = e.target.files[0]; if (!f) return; $('pH').value = st.h; A.takeShot(f, 's', 'psCv'); st.runAfter = true; work(); });
    on('wzRetry', 'click', () => { st.hist = st.hist.filter(x => x !== 'work'); cur = st.path === 'photo' ? 'front' : 'video'; draw(); });
    on('wzAgain', 'click', () => { st.hist = []; go('way', false); });
    on('wzShop', 'click', () => go('shop'));
    on('wzHm', 'click', () => { A.setHair((A.state.meas.hair || 0) - 0.5); if (A.state.meas) A.state.meas.hairAuto = false; });
    on('wzHp', 'click', () => { A.setHair((A.state.meas.hair || 0) + 0.5); if (A.state.meas) A.state.meas.hairAuto = false; });
    if (cur === 'result') { draw3d(); drawPic(); }
    on('wzSC', 'input', e => { st.shirtC = e.target.value; $('wzShirtGo').classList.toggle('off', !(parseFloat(st.shirtC) > 15)); });
    on('wzSL', 'input', e => { st.shirtL = e.target.value; });
    on('wzShirtGo', 'click', () => { $('nowC').value = st.shirtC; $('nowL').value = st.shirtL; A.shopCheck(); go('shop'); });
    const box = $('wzShopBox');
    if (box) {
      if (st.path !== 'shirt') { $('nowC').value = ''; $('nowL').value = ''; }
      box.appendChild(document.querySelector('#shopSec .card'));
      A.shopCheck();
    }
  }

  /* messages from the measuring code */
  A.hooks.status = x => { if (cur !== 'work') return; st.msg = x; const m = $('wzMsg'); if (m) m.textContent = x; };
  A.hooks.progress = f => { st.prog = f; const a = $('wzArc'); if (a) a.setAttribute('stroke-dashoffset', 264 * (1 - f)); };
  A.hooks.shot = key => {
    if (key === 'f' && st.wantSide) { st.wantSide = false; go('side'); }
    if (key === 's' && st.runAfter) { st.runAfter = false; A.runPhotos(); }
  };
  A.hooks.result = () => { if (cur === 'work') { st.prog = 1; go('result', false); } };
  A.hooks.lang = () => draw();
  /* a failed measurement leaves its message and no result */
  const watch = new MutationObserver(() => {
    if (cur !== 'work') return;
    const txt = (st.path === 'photo' ? $('pStatus') : $('vStatus')).textContent;
    const busy = /…/.test(txt);
    if (txt && !busy && !st.err) {
      setTimeout(() => { if (cur === 'work' && !st.done) { st.err = txt; draw(); } }, 400);
    }
  });
  watch.observe($('vStatus'), { childList: true, characterData: true, subtree: true });
  watch.observe($('pStatus'), { childList: true, characterData: true, subtree: true });
  A.hooks.result = () => { if (cur === 'work') { st.done = true; st.prog = 1; go('result', false); setTimeout(() => { st.done = false; }, 800); } else if (cur === 'result') { const y = window.scrollY; draw(); window.scrollTo(0, y); } };
  $('easy').addEventListener('click', () => { $('classic').classList.add('hidden'); W.classList.remove('hidden'); st.hist = []; cur = 'start'; draw(); });
  draw();
}
