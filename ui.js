'use strict';
// Every button, card and list of the game, as a page over the 3D picture. Buttons press the keys the game already knows,
// so the mouse, fingers and the keyboard all drive the same rules in index.html. UI.sync() runs after each frame and
// touches the page only where something changed.
const UI = (() => {
  const root = document.getElementById('ui'), slots = {}, esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const I = { // small drawings on the buttons
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>', left: '<path d="M4 11a8 5 0 1 1 5 5M4 11l-1.500-4M4 11l4-1"/>', right: '<path d="M20 11a8 5 0 1 0-5 5M20 11l1.500-4M20 11l-4-1"/>', undo: '<path d="M9 14 4 9l5-5M4 9h9.500a5.500 5.500 0 0 1 0 11H8"/>',
    plan: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', eye: '<path d="m3 11 9-7.500 9 7.500M5.500 9.500V20h13V9.500M10 20v-5.500h4V20"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', clock: '<circle cx="12" cy="12.500" r="8"/><path d="M12 8v4.500l3 2"/>',
    coin: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v9M14.800 9.500c-1.300-1.500-5.300-1.400-5.300.7 0 2.300 5.500 1.200 5.500 3.700 0 2.100-4.200 2.300-5.700.6"/>', bin: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500"/>', turn: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3.500V8h-4.500"/>',
    walk: '<circle cx="13" cy="4.500" r="1.800"/><path d="m8 12 3-4 3.500 2.500L18 12M11.500 9.500 11 14l3 3 .5 4M11 14l-1.500 3.500L7 21"/>', hammer: '<path d="m13 9-8.500 8.500 2 2L15 11M11.500 6.500 15 3l6 6-3.500 3.500z"/>', sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
    down: '<path d="m6 9.500 6 6 6-6"/>', full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>', phone: '<path d="M6 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4 5.700 2 2 0 0 1 6 3.500z"/>', home: '<path d="m3 11 9-7.500 9 7.500M5.500 9.500V20h13V9.500"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', hand: '<path d="M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 10.500V5a1.500 1.500 0 0 1 3 0v6M14 11V6.500a1.500 1.500 0 0 1 3 0V14a6.500 6.500 0 0 1-12 3.500L3.500 14a1.500 1.500 0 0 1 2.500-1.500L8 15"/>' };
  const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const STAR = '<path d="M12 2.600c.6 0 1 .4 1.300 1l2 4.300 4.700.6c1.300.2 1.700 1.500.8 2.400l-3.400 3.300.9 4.700c.2 1.200-1 2-2 1.400L12 18l-4.300 2.300c-1 .6-2.200-.2-2-1.400l.9-4.700-3.400-3.300c-.9-.9-.5-2.200.8-2.400l4.700-.6 2-4.300c.3-.6.700-1 1.300-1z"/>';
  const stars = (n, of = 3) => `<span class="stars" aria-label="${n} trên ${of} sao">${Array.from({ length: of }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}">${STAR}</svg>`).join('')}</span>`;
  // a button: key is the key it presses, act a line of ACT below; o: cls, icon, tip (its name when it shows only a picture), on, sub
  const btn = (label, key, o = {}) => `<button type="button" class="b ${o.cls || ''}${o.on ? ' on' : ''}" ${key ? `data-k="${key}"` : ''}${o.act ? ` data-a="${o.act}"` : ''}${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}${o.tip ? ` title="${esc(o.tip)}" aria-label="${esc(o.tip)}"` : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''}>${o.icon ? ic(o.icon) : ''}${label ? `<span>${label}${o.sub ? `<small>${o.sub}</small>` : ''}</span>` : ''}</button>`;
  const PIC = {}; let pics = null; // pictures of the pieces: taken from the 3D models, one a frame; drawn ones until then
  const pic = t => PIC[t] || (t === 'erase' ? '' : `assets/icons/${t}.png`);
  function takePictures() {
    if (!W3.ok || (pics && !pics.length)) return; if (!pics) pics = SHELF.flatMap(q => q[1]).filter(t => t !== 'paint' && t !== 'erase');
    const t = pics.shift(); try { PIC[t] = W3.icon(t); } catch (e) { pics = []; } root.querySelectorAll(`img[data-p="${t}"]`).forEach(m => { m.src = PIC[t]; });
  }
  const img = t => `<img src="${pic(t)}" data-p="${t}" alt="" draggable="false">`;
  const brush = c => `<svg class="brush" viewBox="0 0 48 48"><rect x="7" y="9" width="30" height="13" rx="6" fill="${c || '#fffaf2'}" stroke="#cbb8a2" stroke-width="1.500"/><path d="M37 15h4v9H24v6" fill="none" stroke="#8d7f74" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="20.500" y="29" width="7" height="13" rx="3.500" fill="#d99b62"/></svg>`;
  const eraser = '<svg class="brush" viewBox="0 0 48 48"><g transform="rotate(-38 24 24)"><rect x="8" y="16" width="32" height="17" rx="6" fill="#f3a193"/><path d="M8 22a6 6 0 0 1 6-6h9v17h-9a6 6 0 0 1-6-6z" fill="#fffaf2"/></g></svg>';
  const styleSwitch = () => `<div class="seg" role="group" aria-label="Kiểu nhà">${[['modern', 'Hiện đại'], ['japan', 'Mái Nhật']].map(([v, l]) => btn(l, '', { act: 'style', v, on: roofStyle === v })).join('')}</div>`;
  const dearer = t => (PRICE[t] || 1) > 1 ? ' up' : (PRICE[t] || 1) < 1 ? ' dn' : '', small = () => innerHeight < 560;

  // ---- What each part shows. A slot is written again only when its words change; LIVE numbers are filled in apart. -----
  const say = o => esc(tk(o.say)).replace(/ ?\((nút|bấm)[^)]*\)/g, '');
  const SLOT = {
    title() {
      if (scene !== 'title') return ''; const s = state, L = ['orders', 'free', 'guest'].filter(m => s.saves[m]), K = { orders: 'KeyC', free: 'KeyV', guest: 'KeyJ' };
      return `<div class="left"><h1>Nhà Xinh</h1><p class="tag">Dựng nhà cho khách trước khi hết giờ và hết tiền</p>
        ${L.length ? `<div class="go">${L.map((m, i) => btn('Chơi tiếp', K[m], { cls: i ? 'soft' : 'main', sub: esc(saveLine(s.saves[m])) })).join('')}</div>` : ''}
        <div class="orders">${ORDERS.map((o, i) => `<button type="button" class="b order" data-k="${i ? 'Digit' + (i + 1) : 'Enter'}"><span><small>Đơn ${i + 1}</small>${esc(o.name)}</span>${stars(s.best[i])}</button>`).join('')}</div>
        <div class="row">${btn('Khách lạ', 'KeyK', { cls: 'soft', sub: s.bestRun.n ? `Kỷ lục ${s.bestRun.n} khách` : 'Mỗi khách một yêu cầu' })}${btn('Xây tự do', 'KeyF', { cls: 'soft', sub: 'Không giới hạn tiền, giờ' })}</div></div>
        <div class="tr">${btn('Cách chơi', '', { act: 'how', cls: 'soft' })}${document.documentElement.requestFullscreen ? btn('', '', { act: 'full', cls: 'rd', icon: 'full', tip: 'Toàn màn hình' }) : ''}${btn('', 'KeyM', { cls: 'rd', icon: muted ? 'mute' : 'sound', tip: 'Bật hoặc tắt tiếng (M)' })}</div>
        <div class="br">${styleSwitch()}</div>`;
    },
    build() { // the clock, the money and the buttons round the edge
      if (!building()) return ''; const s = state, free = s.mode === 'free', w = s.walk;
      if (w) return `<div class="foot card"><b>Bạn đang đi trong nhà</b><p>${esc(tk('Mũi tên hoặc click để đi · T hoặc V để ra ngoài · đồng hồ đang dừng'))}</p></div><div class="tr">${btn('Ra ngoài', 'KeyT', { cls: 'main' })}</div>`;
      const pv = s.preview, ck = s.ck || [], ok = ck.filter(l => l.ok).length, open = reqOpen();
      return `<div class="tl">${btn('', 'KeyP', { cls: 'rd', icon: 'pause', tip: 'Tạm dừng (P)' })}${free ? '<div class="chip">Xây tự do</div>' : btn(`Khách cần ${ok}/${ck.length}`, '', { act: 'req', cls: 'chip', on: open, icon: 'down' })}</div>
        ${free ? '' : `<div class="mid"><div class="stat" data-w="money">${ic('coin')}<b data-l="money"></b></div><div class="stat" data-w="time">${ic('clock')}<b data-l="time"></b></div></div>`}
        <div class="tr">${pv ? '' : btn('Xem nhà', 'KeyV', { cls: 'soft', icon: 'eye', tip: 'Xem nhà hoàn thành (V)' })}${free ? '' : btn('Nộp nhà', 'Enter', { cls: 'main', icon: 'check', tip: 'Nộp nhà cho khách (Enter)' })}</div>
        ${pv ? `<div class="foot view">${btn('Xây tiếp', 'KeyV', { cls: 'main' })}${btn('Vào trong nhà', 'KeyT', { cls: 'soft', icon: 'walk' })}${btn('Xây tay', '', { act: 'craft', cls: 'soft', icon: 'hammer', tip: 'Tự tay dựng nhà ở góc nhìn thứ nhất (H)' })}${styleSwitch()}</div>`
          : `<div class="side">${btn('', 'KeyQ', { cls: 'rd', icon: 'left', tip: 'Xoay khung nhìn sang trái (Q)' })}${btn('', 'KeyE', { cls: 'rd', icon: 'right', tip: 'Xoay khung nhìn sang phải (E)' })}${btn('', 'KeyZ', { cls: 'rd', icon: 'undo', tip: 'Hoàn tác (Z)' })}${free || s.run ? '' : btn('', 'KeyB', { cls: 'rd', icon: 'plan', on: s.showPlan, tip: 'Bản vẽ của khách (B)' })}${btn('', '', { act: 'hand', cls: 'rd', icon: 'hand', on: s.tool === 'hand', tip: 'Kéo để dịch khung nhìn' })}</div>`}
        ${s.multi && !pv ? `<div class="floors seg">${[0, 1].map(l => btn('Tầng ' + (l + 1), '', { act: 'lvl', v: l, on: s.lvl === l })).join('')}</div>` : ''}`;
    },
    req() { // what the client wants
      if (!building() || state.mode === 'free' || state.walk || !reqOpen()) return ''; const s = state, o = jobAt(s.order);
      return `<div class="card req"><h2>${esc(o.name)}</h2><small>${s.run ? `Khách thứ ${s.run.n + 1}, ${esc(GUEST.job.twist)}` : `Đơn ${s.order + 1} trên ${ORDERS.length}`}</small><p>${say(o)}</p><ul>${(s.ck || []).map(l => `<li class="${l.ok ? 'ok' : ''}"><i>${l.ok ? ic('check') : ''}</i>${esc(l.label)}<b>${reqText(l)}</b></li>`).join('')}</ul></div>`;
    },
    wish() {
      const s = state, w = s.wish; if (!building() || s.walk || s.preview || !w || w.st === 'late' || (w.st === 'done' && small())) return ''; const ok = wishPaid(s), nm = PIECE[w.t].name;
      return w.st === 'open' ? `<button type="button" class="b card wish" data-a="tool" data-v="${w.t}">${img(w.t)}<span><b>Khách gọi điện <em data-l="wish"></em></b>${small() ? `Thêm ${nm.toLowerCase()} giúp em nhé!` : esc(WISH_SAY[w.t])}<small>Kịp giờ được thêm ${money(wishPay(w.t))}</small></span></button>`
        : `<div class="card wish done">${img(w.t)}<span><b>Quà của khách</b><small>${ok ? 'Đã thưởng ' + money(wishPay(w.t)) : 'Đặt lại món này để giữ quà'}</small></span></div>`;
    },
    tray() {
      const s = state; if (!building() || s.walk || s.preview) return ''; const asked = s.wish && s.wish.st === 'open' ? s.wish.t : '', obj = PIECE[s.tool] && PIECE[s.tool].layer === 'obj';
      return `<div class="tabs">${SHELF.map(([n, l], i) => btn(n, '', { act: 'tab', v: i, on: s.tab === i, cls: asked && l.includes(asked) ? 'ask' : '' })).join('')}</div><div class="tiles">${SHELF[s.tab][1].map(t => `<button type="button" class="b tile${s.tool === t ? ' on' : ''}${t === asked ? ' ask' : ''}" data-a="tool" data-v="${t}" aria-pressed="${s.tool === t}"${KEYOF[t] ? ` title="Phím ${KEYOF[t]}"` : ''}>${t === 'paint' ? brush(s.paintCol) : t === 'erase' ? eraser : img(t)}<b>${t === 'erase' ? 'Xoá' : PIECE[t].name}</b><small class="${dearer(t)}">${t === 'erase' ? 'Lấy lại tiền' : money(unit(t))}</small></button>`).join('')}</div>${obj ? btn('Xoay', 'KeyR', { cls: 'tile turn', icon: 'turn', tip: 'Xoay món sắp đặt (R)' }) : ''}`;
    },
    paint() {
      const s = state; if (!building() || s.walk || s.preview || s.tool !== 'paint') return ''; const sw = (c, n) => `<button type="button" class="sw${c === s.paintCol ? ' on' : ''}${c ? '' : ' none'}" data-a="col" data-v="${c || ''}" style="--c:${c || '#fffaf2'}" aria-label="${esc(n || c || 'gỡ sơn')}"></button>`;
      const all = small() ? s.palAll : true, own = PAINTS.some(p => p.col === s.paintCol) || !small() ? PAINTS : [...PAINTS, { col: s.paintCol, name: 'màu đang chọn' }]; // a phone shows the short row and opens the rest on request
      return `<div class="card pal${all ? '' : ' strip'}">${all ? '<b>Màu sơn</b><p>Chạm vào một bức tường để sơn cả đoạn</p>' : ''}<div class="own">${own.map(p => sw(p.col, p.name)).join('')}${small() ? btn(all ? 'Thu gọn' : 'Màu khác', '', { act: 'pal' }) : ''}</div>${all ? `<div class="grid">${PK.swatches.filter(q => q.r < 5).map(q => sw(q.col)).join('')}</div>` : ''}</div>`;
    },
    bar() {
      const s = state, S = curB(s); if (!building() || s.sel === null || !S.obj[s.sel] || (s.drag && s.drag.rec.length)) return '';
      return `<b>${PIECE[S.obj[s.sel].t].name}</b>${btn('Xoay', '', { act: 'turn', icon: 'turn' })}${btn('Cất đi', '', { act: 'stow', icon: 'bin' })}${btn('Xong', '', { act: 'drop', cls: 'main' })}`;
    },
    toast() { const s = state; return building() && s.msgT > 0 && s.msg ? esc(s.msg) : ''; },
    modal() {
      const s = state;
      if (s.how) return `<div class="card box how"><h2>Cách chơi</h2><ul><li>Chọn một món ở khay dưới, rồi chạm vào ô để đặt. Giữ và kéo để xây tường, lát sàn cho nhanh.</li><li>Chạm vào món đã đặt để chọn, rồi kéo đi chỗ khác, xoay hoặc cất đi.</li><li>${TOUCH ? 'Hai ngón: kéo để dịch khung, chụm để phóng to.' : 'Cuộn chuột để phóng to, W A S D để dịch khung.'}</li><li>Đủ yêu cầu thì được 2 sao. Còn dư tiền thì được 3 sao.</li></ul>
        ${TOUCH ? '' : '<p class="keys"><kbd>Q</kbd><kbd>E</kbd> xoay khung nhìn, <kbd>R</kbd> xoay đồ, <kbd>Z</kbd> hoàn tác, <kbd>B</kbd> bản vẽ, <kbd>G</kbd> sơn, <kbd>X</kbd> xoá, <kbd>Tab</kbd> đổi tầng, <kbd>V</kbd> xem nhà, <kbd>T</kbd> vào trong nhà, <kbd>H</kbd> xây tay, <kbd>Enter</kbd> nộp nhà, <kbd>P</kbd> tạm dừng</p>'}<div class="row">${btn('Đã hiểu', '', { act: 'how', cls: 'main' })}</div></div>`;
      if (scene === 'title' && s.ask) return `<div class="card box"><h2>Bạn đang có một căn nhà xây dở</h2><p>${esc(saveLine(s.saves[s.ask.mode]))}. Chơi mới sẽ xoá bản này${s.ask.mode !== 'free' ? ', kỷ lục vẫn giữ' : ''}.</p><div class="row">${btn('Chơi tiếp', 'KeyC', { cls: 'main' })}${btn('Chơi mới', 'KeyN', { cls: 'soft' })}${btn('Quay lại', 'Escape', { cls: 'soft' })}</div></div>`;
      if (scene === 'pause') return `<div class="card box"><h2>Tạm dừng</h2><p>${saveOk ? 'Nhà của bạn đã được lưu trên máy này.' : 'Trình duyệt đang chặn lưu game, tải lại trang sẽ mất nhà.'}</p><div class="col">${btn('Chơi tiếp', 'KeyP', { cls: 'main' })}<div class="row">${btn('Cách chơi', '', { act: 'how', cls: 'soft' })}${btn(muted ? 'Bật tiếng' : 'Tắt tiếng', 'KeyM', { cls: 'soft', icon: muted ? 'mute' : 'sound' })}${btn('Màn hình chính', 'KeyT', { cls: 'soft', icon: 'home' })}</div></div></div>`;
      return '';
    },
    review() {
      const s = state, g = s.review; if (scene !== 'review') return '';
      const words = g.stars === 3 ? 'Tuyệt vời! Đúng ý em luôn, lại còn tiết kiệm.' : g.stars === 2 ? 'Nhà đẹp, đủ yêu cầu. Lần sau tiết kiệm hơn nhé.' : g.stars === 1 ? 'Tạm được, nhưng còn thiếu vài thứ em cần.' : s.run ? 'Chưa được rồi, hẹn bạn dịp khác nhé.' : 'Chưa được rồi, làm lại giúp em nhé.';
      return `<div class="card marks"><small>${esc(jobAt(g.order).name)}${s.run ? ', ' + esc(GUEST.job.twist) : ''}${g.timeUp ? ', hết giờ' : ''}</small>${stars(s.shown)}<h2 class="${s.rt > 1.6 ? '' : 'wait'}">${words}</h2><p class="${s.rt > 1.6 ? '' : 'wait'}">${g.left >= 0 ? `Còn dư ${money(g.left)} trong ngân sách` : 'Vượt ngân sách'}${g.record ? '<b class="new">Kỷ lục mới!</b>' : ''}</p>
        <ul>${g.list.map(l => `<li class="${l.ok ? 'ok' : 'no'}"><i>${ic(l.ok ? 'check' : 'x')}</i>${esc(l.label)}<b>${reqText(l)}</b></li>`).join('')}${g.wish ? `<li class="${g.wish.ok ? 'ok' : ''}"><i>${ic('phone')}</i>Nhờ thêm ${PIECE[g.wish.t].name.toLowerCase()}<b>${g.wish.ok ? '+' + money(wishPay(g.wish.t)) : 'bỏ qua'}</b></li>` : ''}</ul>${btn(nextLabel(g), 'Enter', { cls: 'main' + (s.rt > 1.2 ? '' : ' wait') })}</div>`;
    },
    results() {
      if (scene !== 'results') return ''; const s = state, foot = `<div class="row">${btn('Chơi lại', 'Enter', { cls: 'main' })}${btn('Màn hình chính', 'KeyT', { cls: 'soft', icon: 'home' })}</div>`;
      if (s.run) { const b = readRun(); return `<div class="card box"><h2 class="huge">${s.run.n} khách</h2><p>hài lòng liên tiếp, được ${s.run.stars} sao</p><p>${b.n && b.n === s.run.n && b.stars === s.run.stars ? 'Đây là kỷ lục của bạn!' : b.n ? `Kỷ lục: ${b.n} khách, ${b.stars} sao` : 'Khách tiếp theo đang chờ bạn'}</p>${foot}</div>`; }
      const done = s.score >= tune.stars_goal;
      return `<div class="card box wide"><h2 class="huge">${s.score} trên ${ORDERS.length * 3} sao</h2><p>${done ? 'Bạn là kiến trúc sư được khách tin cậy!' : `Cần ${tune.stars_goal} sao để hoàn thành. Chơi lại để lấy thêm sao nhé.`}</p><div class="sum">${ORDERS.map((o, i) => `<div><small>Đơn ${i + 1}</small>${esc(o.name)}${stars(s.stars[i] || 0)}</div>`).join('')}</div>${foot}</div>`;
    },
  };
  const building = () => scene === 'play' && !state.tour;
  const reqOpen = () => !state.preview && (state.reqOpen === null ? !small() && innerWidth >= 1180 : state.reqOpen);
  const LIVE = { money: () => money(state.budget - spentAll(state)), time: () => clockText(state.timeLeft), wish: () => state.wish ? clockText(state.wish.left) : '' };
  const LOW = { money: () => state.budget - spentAll(state) < state.budget * 0.1, time: () => state.timeLeft < tune.low_time };
  const ACT = {
    style: v => setStyle(v), how: () => { state.how = !state.how; }, req: () => { state.reqOpen = !reqOpen(); }, tab: v => { state.tab = +v; }, lvl: v => { const s = state; s.lvl = +v; s.hover = null; s.sel = null; s.drag = null; },
    tool: v => { const s = state; s.tool = s.tool === v ? 'hand' : v; s.sel = null; const t = SHELF.findIndex(q => q[1].includes(v)); if (t >= 0) s.tab = t; if (small()) s.reqOpen = false; }, hand: () => { state.tool = state.tool === 'hand' ? 'wall' : 'hand'; }, col: v => { state.paintCol = v || null; state.palAll = false; }, pal: () => { state.palAll = !state.palAll; },
    turn: () => turnPiece(1), stow: () => stowPiece(), drop: () => { state.sel = null; }, craft: () => { state.preview = false; startCraft(); },
    full: () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* no lock */ } }).catch(() => {}); } catch (e) { /* no full screen here */ } },
  };
  let armed = false;
  for (const ev of ['pointerdown', 'click', 'contextmenu']) root.addEventListener(ev, e => {
    e.stopPropagation(); if (ev === 'contextmenu') { e.preventDefault(); return; } startAudio(); if (ev !== 'click') { armed = true; return; }
    const b = e.target.closest('button'), mine = armed || !e.detail; armed = false; if (!b || !mine) return; // a press that began on a button that has just gone is not a press on the one behind it
    b.blur(); if (b.classList.contains('wait')) return;
    if (b.dataset.k) hit.add(b.dataset.k); if (b.dataset.a) { ACT[b.dataset.a](b.dataset.v); sfx.tick(); }
  });
  root.addEventListener('keydown', e => { if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest('button')) e.stopPropagation(); }); // the button takes it, not the game
  for (const k in SLOT) { const el = document.createElement('div'); el.className = 's-' + k; root.appendChild(el); slots[k] = { el, html: '' }; }
  let lastTool = '';
  function sync() {
    root.dataset.scene = scene; root.dataset.tool = state.tool; root.classList.toggle('dragging', !!(state.drag || state.stroke)); if (state.tool !== lastTool) { lastTool = state.tool; const t = SHELF.findIndex(q => q[1].includes(lastTool)); if (t >= 0 && !SHELF[state.tab][1].includes(lastTool)) state.tab = t; }
    for (const k in SLOT) {
      const q = slots[k], h = SLOT[k](); if (h === q.html) continue; const sc = q.el.querySelector('.tiles,ul'), at = sc && [sc.scrollLeft, sc.scrollTop];
      if (k === 'toast' && !h) { q.el.classList.remove('show'); q.html = h; continue; }
      q.el.innerHTML = h; q.html = h; q.el.classList.toggle('show', !!h); const n = q.el.querySelector('.tiles,ul'); if (n && at) { n.scrollLeft = at[0]; n.scrollTop = at[1]; }
    }
    root.querySelectorAll('[data-l]').forEach(el => { const v = LIVE[el.dataset.l](); if (el.textContent !== v) el.textContent = v; }); root.querySelectorAll('[data-w]').forEach(el => el.classList.toggle('low', LOW[el.dataset.w]()));
    if (slots.bar.html) placeBar(); if (scene !== 'title' || state.t > 0.8) takePictures();
  }
  function placeBar() { // the little bar follows the chosen piece, clear of the edges and the tray
    const s = state, el = slots.bar.el, r = canvas.getBoundingClientRect(), S = curB(s), ob = S.obj[s.sel], j = ob.tail === undefined ? s.sel : ob.tail, k = r.width / W; let x, y;
    const gx = (s.sel % N + j % N + 1) / 2, gz = (((s.sel / N) | 0) + ((j / N) | 0) + 1) / 2;
    if (W3.ok) [x, y] = W3.onScreen(gx, s.lvl * FLOOR_H + W3.baked(ob.t).h + 0.25, gz); else { const c = toViewF(gx, gz, s.cam); [x, y] = P(c[0], c[1], 60); }
    const w = el.offsetWidth / 2 + 8, top = el.offsetHeight + 60; el.style.transform = `translate(${Math.round(clamp(r.left + x * k, w, innerWidth - w))}px,${Math.round(clamp(r.top + y * k, top, innerHeight - 130))}px) translate(-50%,-100%)`;
  }
  return { root, sync };
})();
