'use strict';
// Every button, card and list of the game, as a page over the 3D picture. Buttons press the keys the game already knows,
// so the mouse, fingers and the keyboard all drive the same rules in index.html. UI.sync() runs after each frame and
// touches the page only where something changed.
const UI = (() => {
  const root = document.getElementById('ui'), slots = {}, esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const I = { // small drawings on the buttons
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>', left: '<path d="M4 11a8 5 0 1 1 5 5M4 11l-1.500-4M4 11l4-1"/>', right: '<path d="M20 11a8 5 0 1 0-5 5M20 11l1.500-4M20 11l-4-1"/>', undo: '<path d="M9 14 4 9l5-5M4 9h9.500a5.500 5.500 0 0 1 0 11H8"/>',
    plan: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', eye: '<path d="m3 11 9-7.500 9 7.500M5.500 9.500V20h13V9.500M10 20v-5.500h4V20"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', clock: '<circle cx="12" cy="12.500" r="8"/><path d="M12 8v4.500l3 2"/>',
    worker: '<path d="M5 11a7 7 0 0 1 14 0M3.500 11h17M10 4.500V8M14 4.500V8M7.500 11.500v1a4.500 4.500 0 0 0 9 0v-1M5 21c.6-2.600 3.500-4 7-4s6.400 1.400 7 4"/>', coin: '<circle cx="12" cy="12" r="8.500"/><circle cx="11.300" cy="13.300" r="2.500"/><path d="M13.800 7.500v8.300M11.600 9.300h4.200"/>', wallet: '<path d="M4 7.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7.500a2.500 2.500 0 0 1 2-2.500l9-1.500v4M20 11.500h-4a2 2 0 0 0 0 4h4"/>', medal: '<circle cx="12" cy="14.500" r="5"/><path d="M9 10 6 3.500M15 10l3-6.500M10 3.500l2 4 2-4"/>', bin: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500"/>', turn: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3.500V8h-4.500"/>',
    walk: '<circle cx="13" cy="4.500" r="1.800"/><path d="m8 12 3-4 3.500 2.500L18 12M11.500 9.500 11 14l3 3 .5 4M11 14l-1.500 3.500L7 21"/>', hammer: '<path d="m13 9-8.500 8.500 2 2L15 11M11.500 6.500 15 3l6 6-3.500 3.500z"/>', sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>',
    down: '<path d="m6 9.500 6 6 6-6"/>', full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>', phone: '<path d="M6 3.500h3l1.500 4.500-2 1.500a12 12 0 0 0 6 6l1.500-2 4.500 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4 5.700 2 2 0 0 1 6 3.500z"/>', home: '<path d="m3 11 9-7.500 9 7.500M5.500 9.500V20h13V9.500"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', hand: '<path d="M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 10.500V5a1.500 1.500 0 0 1 3 0v6M14 11V6.500a1.500 1.500 0 0 1 3 0V14a6.500 6.500 0 0 1-12 3.500L3.500 14a1.500 1.500 0 0 1 2.500-1.500L8 15"/>' };
  const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
  const STAR = '<path d="M12 2.600c.6 0 1 .4 1.300 1l2 4.300 4.700.6c1.300.2 1.700 1.500.8 2.400l-3.400 3.300.9 4.700c.2 1.200-1 2-2 1.400L12 18l-4.300 2.300c-1 .6-2.200-.2-2-1.400l.9-4.700-3.400-3.300c-.9-.9-.5-2.200.8-2.400l4.700-.6 2-4.300c.3-.6.700-1 1.300-1z"/>';
  const stars = (n, of = 3) => `<span class="stars" aria-label="${n} trên ${of} sao">${Array.from({ length: of }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}">${STAR}</svg>`).join('')}</span>`;
  // a button: key is the key it presses, act a line of ACT below; o: cls, icon, tip (its name when it shows only a picture), on, sub
  const sign = (key, o) => TOUCH || o.nokey || !(o.kb || key) ? '' : `<kbd>${o.kb || keyName(key)}</kbd>`; // on a computer every button shows its key
  const btn = (label, key, o = {}) => `<button type="button" class="b ${o.cls || ''}${o.on ? ' on' : ''}" ${key ? `data-k="${key}"` : ''}${o.act ? ` data-a="${o.act}"` : ''}${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}${o.tip ? ` title="${esc(o.tip)}" aria-label="${esc(o.tip)}"` : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''}>${o.icon ? ic(o.icon) : ''}${label ? `<span>${label}${o.sub ? `<small>${o.sub}</small>` : ''}</span>` : ''}${sign(key, o)}</button>`;
  const PIC = {}; let pics = null; // pictures of the pieces: taken from the 3D models, one a frame; drawn ones until then
  const pic = t => PIC[t] || (t === 'erase' ? '' : `assets/icons/${t}.png`);
  function takePictures() {
    if (!W3.ok || (pics && !pics.length)) return; if (!pics) pics = SHELF.flatMap(q => q[1]).filter(t => t !== 'paint' && t !== 'erase');
    const t = pics.shift(); try { PIC[t] = W3.icon(t); } catch (e) { pics = []; } root.querySelectorAll(`img[data-p="${t}"]`).forEach(m => { m.src = PIC[t]; });
  }
  const img = t => `<img src="${pic(t)}" data-p="${t}" alt="" draggable="false">`;
  const brush = c => `<svg class="brush" viewBox="0 0 48 48"><rect x="7" y="9" width="30" height="13" rx="6" fill="${c || '#fffaf2'}" stroke="#cbb8a2" stroke-width="1.500"/><path d="M37 15h4v9H24v6" fill="none" stroke="#8d7f74" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="20.500" y="29" width="7" height="13" rx="3.500" fill="#d99b62"/></svg>`;
  const eraser = '<svg class="brush" viewBox="0 0 48 48"><g transform="rotate(-38 24 24)"><rect x="8" y="16" width="32" height="17" rx="6" fill="#f3a193"/><path d="M8 22a6 6 0 0 1 6-6h9v17h-9a6 6 0 0 1-6-6z" fill="#fffaf2"/></g></svg>';
  const styleSwitch = () => `<div class="seg" role="group" aria-label="Kiểu nhà">${ROOFS.map(r => btn(r.name, '', { act: 'style', v: r.k, on: roofStyle === r.k })).join('')}</div>`;
  const dearer = t => (PRICE[t] || 1) > 1 ? ' up' : (PRICE[t] || 1) < 1 ? ' dn' : '', small = () => innerHeight < 560;

  // ---- What each part shows. A slot is written again only when its words change; LIVE numbers are filled in apart. -----
  const say = o => esc(tk(o.say)).replace(/ ?\((nút|bấm)[^)]*\)/g, '');
  const purseChips = () => `<div class="purse"><span title="Ví của bạn">${ic('wallet')}<b>${vnd(purse.money)}</b></span><span title="Uy tín">${ic('medal')}<b>${purse.rep}</b> uy tín</span></div>`;
  const bg = f => `<svg viewBox="${f.v}" class="blue" aria-hidden="true">${f.d}</svg>`, minis = {};
  const miniPlan = i => minis[i] || (minis[i] = PLANS[i].map(planBoard).filter(hasUpper).map(S => { // the job's drawing in miniature, one picture a floor
    const at = PLANS[i].flatMap(Q => Q.struct.map((w, k) => w ? k : -1).filter(k => k >= 0)), xs = at.map(k => k % N), ys = at.map(k => (k / N) | 0), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const d = [], box = (k, f, j = k) => d.push(`<rect x="${Math.min(k % N, j % N)}" y="${(Math.min(k, j) / N) | 0}" width="${Math.abs(j % N - k % N) + 1.02}" height="${Math.abs(((j / N) | 0) - ((k / N) | 0)) + 1.02}" ${f}/>`);
    for (let k = 0; k < N * N; k++) { if (S.ground[k]) box(k, 'fill="#ecd2a8"'); const w = S.struct[k]; if (w) box(k, `fill="${w === 'wall' ? '#6b5a52' : w === 'door' ? '#c98f5e' : '#8ecbe6'}"`); }
    S.obj.forEach((o, k) => { if (o && o.head === undefined) box(k, `fill="${TINT[o.t] || '#ddd'}" rx=".25"`, o.tail === undefined ? k : o.tail); });
    return bg({ v: `${x0 - 0.15} ${y0 - 0.15} ${Math.max(...xs) - x0 + 1.3} ${Math.max(...ys) - y0 + 1.3}`, d: d.join('') });
  }).join(''));
  const dots = n => `<span class="dots" aria-label="${n} trên 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  const jobCard = (i, k) => {
    const o = ORDERS[i], why = jobGate(i), again = purse.done[i], dep = depositOf(i), low = purse.rep < repFor(i);
    return `<article class="job${low ? ' lock' : ''}"><div class="pics">${miniPlan(i)}</div><div class="what"><h3>${esc(o.name)}</h3><p>${esc(o.brief)}</p></div>
      <dl><div><dt>Tiền công</dt><dd class="pay">${money(wageOf(i))}${again ? '<small>làm lại</small>' : ''}</dd></div><div><dt>Thời gian</dt><dd>${clockText(timeAt(i))}</dd></div><div><dt>Độ khó</dt><dd>${dots(o.hard)}</dd></div>${dep ? `<div><dt>Tiền cọc</dt><dd>${money(dep)}</dd></div>` : ''}<div><dt>Điều kiện</dt><dd class="${low ? 'no' : ''}">${repFor(i) ? repFor(i) + ' uy tín' : 'Không có'}</dd></div></dl>
      <div class="end">${stars(state.best[i])}${why ? `<span class="why">${why}</span>` : btn(again ? 'Làm lại' : 'Nhận đơn', 'Digit' + (k + 1), { cls: again ? 'soft' : 'main' })}</div></article>`;
  };
  const guestCard = () => `<article class="job guest"><div class="what"><h3>Khách lạ</h3><p>Khách ngẫu nhiên, tự vẽ bản thiết kế. Làm bao nhiêu lần cũng được trả đủ công.</p></div><dl><div><dt>Tiền công</dt><dd class="pay">tuỳ nhà</dd></div><div><dt>Điều kiện</dt><dd>Không có</dd></div></dl><div class="end"><small>${state.bestRun.n ? `Kỷ lục ${state.bestRun.n} khách` : ''}</small>${btn('Đón khách', 'KeyK', { cls: 'soft' })}</div></article>`;
  const signed = v => (v < 0 ? '−' : '+') + vnd(Math.abs(v));
  const TIPS = {
    wallet: () => `<h2>Đây là ví tiền của bạn</h2>${purseChips()}<ul class="tips"><li>Làm xong đơn thì khách trả <b>tiền công</b> vào ví. Nhiều sao và xong sớm thì được thưởng thêm.</li><li>Tiền mua vật liệu là <b>ngân sách của khách</b>, còn dư thì khách giữ, không vào ví.</li><li>Mỗi sao tăng <b>uy tín</b>. Đủ uy tín thì mở đơn mới.</li></ul>`,
    big: () => `<h2>Đơn lớn phải đặt cọc</h2><ul class="tips"><li>Nhà 2 tầng nhiều phòng, tiền công cao gấp mấy lần.</li><li>Lúc nhận đơn, tiền cọc trừ khỏi ví.</li><li>Được 1 sao trở lên thì lấy lại đủ cọc. Hỏng đơn hoặc bỏ dở thì mất một nửa.</li></ul>`,
  };
  const crewBox = s => { // hire, give work, rest: one column for each trade
    const one = (r, n) => { const w = manOf(s, r.k), m = w && s.tour.craft.men.find(q => q.w === w), stat = g => g ? r.k === 'carry' ? `mang ${tune.good_carry} ván, đi nhanh` : 'đóng nhanh gần gấp đôi' : r.k === 'carry' ? `mang ${tune.plain_carry} ván, đi chậm` : 'đóng chậm mà chắc';
      const offer = (g, k) => { const p = hirePrice(s, r.k, g); return `<button type="button" class="b hire${p > purse.money ? ' dear' : ''}" data-k="Digit${k}"><span>${w ? 'Đổi thợ giỏi' : g ? 'Thợ giỏi' : 'Thợ thường'}<small>${stat(g)}</small></span><b>${p ? money(p) : 'Miễn phí'}</b>${sign('Digit' + k, {})}</button>`; };
      return `<section><h3><i style="--c:${r.vest}"></i>${r.name}${w && w.good ? ' giỏi' : ''}</h3>${w ? `<p>${w.off || s.crewStop ? 'Đang nghỉ' : esc(m && m.say || 'Sẵn sàng')}</p><div class="tasks">${r.tasks.map(k => btn(TASK_NAME[k], '', { act: 'task', v: r.k + ':' + k, on: w.task === k })).join('')}</div>${btn(w.off ? 'Cho làm tiếp' : 'Cho nghỉ tay', '', { act: 'task', v: r.k + ':off', icon: w.off ? 'hammer' : 'pause' })}${w.good ? '' : offer(true, n + 1)}` : `<p>${r.does}</p>${offer(false, n)}${offer(true, n + 1)}`}</section>`; };
    return `<div class="card box wide crew"><header><h2>Thuê thợ</h2>${purseChips()}</header><p>${purse.seen.crew ? '' : 'Có thợ thì xong nhanh hơn, nhưng tiền công của bạn còn ít lại. Tự làm thì để dành được nhiều. '}${s.mode === 'home' ? 'Trả một lần, thợ làm tới khi xong bản vẽ.' : s.mode === 'free' ? 'Xây tự do nên thợ không lấy tiền.' : 'Trả một lần cho cả đơn này, trừ vào ví.'} Đồng hồ đang dừng.</p><div class="two">${one(ROLES[0], 1)}${one(ROLES[1], 3)}</div><div class="row">${s.crew.length > 1 ? btn(s.crewStop ? 'Tất cả làm tiếp' : 'Tất cả nghỉ tay', 'KeyH', { cls: 'soft' }) : ''}${btn(s.crew.length ? 'Xong' : 'Tự làm', 'KeyG', { cls: 'main' })}</div></div>`; };
  const askBox = s => { const h = s.ask.mode === 'orders' && purse.hold; return `<div class="card box"><h2>Bạn đang có một căn nhà xây dở</h2><p>${esc(saveLine(s.saves[s.ask.mode]))}. Chơi mới sẽ xoá bản này${!noClient(s.ask) ? ', kỷ lục vẫn giữ' : ''}.${h ? ` Đơn đó đang giữ cọc ${money(h.amount)}, bỏ dở thì mất ${money(h.amount - halfBack(h.amount))}.` : ''}</p><div class="row">${btn('Chơi tiếp', 'KeyC', { cls: 'main' })}${btn('Chơi mới', 'KeyN', { cls: 'soft' })}${btn('Quay lại', 'Escape', { cls: 'soft' })}</div></div>`; };
  const SLOT = {
    jobs() {
      if (scene !== 'jobs') return ''; const L = jobsIn(boardTab);
      return `<div class="board"><header>${btn('', 'Escape', { cls: 'rd', icon: 'left', tip: 'Màn hình chính' })}<h2>Bảng nhận đơn</h2><div class="seg">${TIERS.map((q, i) => btn(q.name, '', { act: 'tier', v: i, on: i === boardTab, kb: i === (boardTab + 1) % TIERS.length ? 'Tab' : '' })).join('')}</div>${purseChips()}</header><p class="note">${TIERS[boardTab].note}</p><div class="tiles list">${L.map(jobCard).join('')}${boardTab ? '' : guestCard()}</div></div>`;
    },
    title() {
      if (scene !== 'title') return ''; const s = state, L = ['orders', 'free', 'guest'].filter(m => s.saves[m] && !s.saves[m].done), K = { orders: 'KeyC', free: 'KeyV', guest: 'KeyJ' };
      return `<div class="left"><h1>Nhà Xinh</h1><p class="tag">Dựng nhà cho khách trước khi hết giờ và hết tiền</p>
        ${L.length ? `<div class="go">${L.map((m, i) => btn('Chơi tiếp', K[m], { cls: i ? 'soft' : 'main', sub: esc(saveLine(s.saves[m])) })).join('')}</div>` : ''}
        <div class="go">${btn('Nhận đơn', 'Enter', { cls: L.length ? 'soft' : 'main', icon: 'hammer', sub: 'Làm nhà cho khách, kiếm tiền' })}${btn('Nhà của mình', 'KeyH', { cls: 'soft', icon: 'home', sub: purse.land ? s.saves.home ? 'Xây tiếp, vào chơi' : PLOTS[purse.land - 1].name + ' đang trống' : 'Mua đất, xây dần' })}</div><div class="go">${purseChips()}</div>
        <div class="row">${btn('Khách lạ', 'KeyK', { cls: 'soft', sub: s.bestRun.n ? `Kỷ lục ${s.bestRun.n} khách` : 'Mỗi khách một yêu cầu' })}${btn('Xây tự do', 'KeyF', { cls: 'soft', sub: 'Không giới hạn tiền, giờ' })}</div></div>
        <div class="tr">${btn('Cách chơi', '', { act: 'how', cls: 'soft' })}${document.documentElement.requestFullscreen ? btn('', '', { act: 'full', cls: 'rd', icon: 'full', tip: 'Toàn màn hình' }) : ''}${btn('', 'KeyM', { cls: 'rd', icon: muted ? 'mute' : 'sound', tip: 'Bật hoặc tắt tiếng (M)' })}</div>
        <div class="br">${styleSwitch()}</div>`;
    },
    build() { // the clock, the money and the buttons round the edge
      if (!building()) return ''; const s = state, free = noClient(s), w = s.walk;
      if (w) return `<div class="foot card"><b>Bạn đang đi trong nhà</b><p>${esc(tk('Mũi tên hoặc click để đi · T hoặc V để ra ngoài · đồng hồ đang dừng'))}</p></div><div class="tr">${btn('Ra ngoài', 'KeyT', { cls: 'main' })}</div>`;
      const pv = s.preview, ck = s.ck || [], ok = ck.filter(l => l.ok).length, open = reqOpen();
      return `<div class="tl">${btn('', 'KeyP', { cls: 'rd', icon: 'pause', tip: 'Tạm dừng (P)' })}${s.drawing ? '<div class="chip paper">Bàn vẽ</div>' : ''}${free ? s.drawing ? '' : `<div class="chip">${s.mode === 'home' ? 'Nhà của mình' : 'Xây tự do'}</div>` : btn(`Khách cần ${ok}/${ck.length}`, '', { act: 'req', cls: 'chip', on: open, icon: 'down' })}</div>
        ${s.mode === 'home' && !pv ? `<div class="mid"><div class="stat">${ic('wallet')}<small>Ví</small><b data-l="purse"></b></div><div class="stat">${ic('plan')}<small>Bản vẽ</small><b data-l="cost"></b></div></div>` : ''}
        ${free ? '' : `<div class="mid"><div class="stat" data-w="money" title="Ngân sách của khách">${ic('coin')}<small>Khách</small><b data-l="money"></b></div><div class="stat${s.drawing ? ' held' : ''}" data-w="time">${ic('clock')}<b data-l="time"></b></div></div>`}
        <div class="tr">${s.mode === 'home' && s.drawing && !pv && purse.land < PLOTS.length ? btn('Mở rộng đất', '', { act: 'land', cls: 'soft' }) : ''}${pv ? '' : btn('Xem nhà', 'KeyV', { cls: 'soft', icon: 'eye', tip: 'Xem nhà hoàn thành (V)' })}${s.drawing ? btn('Ra xây', 'Enter', { cls: 'main', icon: 'hammer', tip: 'Cầm bản vẽ ra bãi đất xây (Enter)' }) : free || pv ? '' : btn('Nộp nhà', 'Enter', { cls: 'main', icon: 'check', tip: 'Nộp nhà cho khách (Enter)' })}</div>
        ${pv ? `<div class="foot view">${btn('Xây tiếp', 'KeyV', { cls: 'main' })}${s.drawing || !W3.ok || free ? btn('Vào trong nhà', 'KeyT', { cls: 'soft', icon: 'walk' }) : ''}${styleSwitch()}</div>`
          : `<div class="side">${btn('', 'KeyQ', { cls: 'rd', icon: 'left', tip: 'Xoay khung nhìn sang trái (Q)' })}${btn('', 'KeyE', { cls: 'rd', icon: 'right', tip: 'Xoay khung nhìn sang phải (E)' })}${btn('', 'KeyZ', { cls: 'rd', icon: 'undo', tip: 'Hoàn tác (Z)' })}${free || s.run ? '' : btn('', 'KeyB', { cls: 'rd', icon: 'plan', on: s.showPlan, tip: 'Bản vẽ của khách (B)' })}${btn('', '', { act: 'hand', cls: 'rd', icon: 'hand', on: s.tool === 'hand', tip: 'Kéo để dịch khung nhìn', kb: '`' })}</div>`}
        ${s.multi && !pv ? `<div class="floors seg">${[0, 1].map(l => btn('Tầng ' + (l + 1), '', { act: 'lvl', v: l, on: s.lvl === l, kb: s.lvl === l ? '' : 'Tab' })).join('')}</div>` : ''}`;
    },
    req() { // what the client wants
      if (!(building() || (onSite() && !cover())) || noClient(state) || state.walk || !reqOpen()) return ''; const s = state, o = jobAt(s.order);
      return `<div class="card req"><h2>${esc(o.name)}</h2><small>${s.run ? `Khách thứ ${s.run.n + 1}, ${esc(GUEST.job.twist)}` : `Đơn ${TIERS[tierOf(s.order)].name.toLowerCase()}, tiền công ${money(wageOf(s.order))}`}</small><p>${say(o)}</p><ul>${(s.ck || []).map(l => `<li class="${l.ok ? 'ok' : ''}"><i>${l.ok ? ic('check') : ''}</i>${esc(l.label)}<b>${reqText(l)}</b></li>`).join('')}</ul></div>`;
    },
    wish() {
      const s = state, w = s.wish; if (!(building() || (onSite() && !cover())) || s.walk || s.preview || !w || w.st === 'late' || (w.st === 'done' && small())) return ''; const ok = wishPaid(s), nm = PIECE[w.t].name;
      return w.st === 'open' ? `<button type="button" class="b card wish" data-a="tool" data-v="${w.t}">${img(w.t)}<span><b>Khách gọi điện <em data-l="wish"></em></b>${small() ? `Thêm ${nm.toLowerCase()} giúp em nhé!` : esc(WISH_SAY[w.t])}<small>Kịp giờ được thêm ${money(wishPay(w.t))}</small></span></button>`
        : `<div class="card wish done">${img(w.t)}<span><b>Quà của khách</b><small>${ok ? 'Đã thưởng ' + money(wishPay(w.t)) : 'Đặt lại món này để giữ quà'}</small></span></div>`;
    },
    tray() {
      const s = state; if (!building() || s.walk || s.preview) return ''; const asked = s.wish && s.wish.st === 'open' ? s.wish.t : '', obj = PIECE[s.tool] && PIECE[s.tool].layer === 'obj';
      return `<div class="tabs">${SHELF.map(([n, l], i) => btn(n, '', { act: 'tab', v: i, on: s.tab === i, cls: asked && l.includes(asked) ? 'ask' : '' })).join('')}</div><div class="tiles">${SHELF[s.tab][1].map(t => `<button type="button" class="b tile${s.tool === t ? ' on' : ''}${t === asked ? ' ask' : ''}" data-a="tool" data-v="${t}" aria-pressed="${s.tool === t}">${KEYOF[t] ? sign('', { kb: KEYOF[t] }) : ''}${t === 'paint' ? brush(s.paintCol) : t === 'erase' ? eraser : img(t)}<b>${t === 'erase' ? 'Xoá' : PIECE[t].name}</b><small class="${dearer(t)}">${t === 'erase' ? 'Lấy lại tiền' : money(unit(t))}</small></button>`).join('')}</div>${obj ? btn('Xoay', 'KeyR', { cls: 'tile turn', icon: 'turn', tip: 'Xoay món sắp đặt (R)' }) : ''}`;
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
    toast() { const s = state; return (building() || onSite() || scene === 'jobs' || (scene === 'title' && s.landAsk)) && s.msgT > 0 && s.msg ? esc(s.msg) : ''; },
    modal() {
      const s = state;
      if (s.how) return `<div class="card box how"><h2>Cách chơi</h2><ul><li>Lấy ván ở đống ván, đem tới chỗ xanh rồi đặt xuống. Giữ nút để đóng búa.</li><li>${TOUCH ? 'Cần bên trái để đi, kéo bên phải để nhìn. Nút lớn tự đổi thành Lấy, Đặt hoặc Đóng búa.' : 'W A S D để đi, chuột để nhìn, giữ E hoặc giữ chuột để làm việc.'}</li><li>Mở Bản vẽ để xem còn thiếu gì, lúc đó đồng hồ dừng. Chạm vào chỗ thiếu để đánh dấu ngoài bãi đất.</li><li>Bận tay thì thuê thợ (nút hình mũ thợ). Thợ khuân ván đặt ván, thợ đóng búa đóng chặt lại.</li><li>Đủ yêu cầu thì được 2 sao. Ngân sách của khách còn dư thì được 3 sao.</li><li>Tiền công và tiền thưởng vào ví của bạn. Đủ uy tín và tiền cọc thì nhận được đơn lớn.</li></ul>
        ${TOUCH ? '' : '<p class="keys"><b>Khi xây:</b> <kbd>E</kbd> làm việc, <kbd>B</kbd> bản vẽ, <kbd>N</kbd> ghim bản nhỏ, <kbd>1</kbd> đến <kbd>7</kbd> chọn đồ, <kbd>X</kbd> gỡ, <kbd>Q</kbd> cất, <kbd>R</kbd> xoay đồ, <kbd>V</kbd> xem nhà, <kbd>L</kbd> ngày đêm, <kbd>Shift</kbd> chạy, <kbd>Enter</kbd> nộp nhà<br><b>Ở bàn vẽ:</b> <kbd>Q</kbd><kbd>E</kbd> xoay khung nhìn, <kbd>R</kbd> xoay đồ, <kbd>Z</kbd> hoàn tác, <kbd>G</kbd> sơn, <kbd>X</kbd> xoá, <kbd>Tab</kbd> đổi tầng, <kbd>Enter</kbd> ra xây</p>'}<div class="row">${btn('Đã hiểu', '', { act: 'how', cls: 'main' })}</div></div>`;
      if (onSite() && s.roofAsk) return `<div class="card box roofs"><h2>Chọn mái cho căn nhà</h2><div class="row">${ROOFS.map((r, i) => `<button type="button" class="b" data-a="roof" data-v="${r.k}">${roofPic(r.k)}<span>${r.name}<small>${r.note}</small></span>${sign('Digit' + (i + 1), {})}</button>`).join('')}</div></div>`;
      if (onSite() && s.handAsk) { const c = s.tour.craft, n = siteLeft(c) + siteStuck(c) || paintNeed(c), bad = (s.ck || []).filter(l => !l.ok).length; return `<div class="card box"><h2>Nhà chưa xong đâu</h2><p>Bản vẽ còn ${n} món chưa làm${bad ? `, khách còn ${bad} yêu cầu chưa đạt` : ''}. Nộp luôn thì dễ bị ít sao.</p><div class="row">${btn('Xây tiếp', 'Escape', { cls: 'main' })}${btn('Nộp luôn', 'Enter', { cls: 'soft' })}</div></div>`; }
      if ((scene === 'title' || scene === 'jobs') && s.ask) return askBox(s);
      if (s.landAsk && (scene === 'title' || scene === 'play')) return `<div class="card box wide"><h2>${purse.land ? 'Mở rộng đất' : 'Mua đất xây nhà của mình'}</h2><p>${purse.land ? 'Chỉ trả thêm phần chênh lệch.' : 'Nhà này của bạn: không giới hạn giờ, xây dần, lưu mãi.'} Ví đang có ${vnd(purse.money)}.</p><div class="lands">${PLOTS.map((q, k) => { const own = k < purse.land, p = own ? 0 : landPrice(k), low = p > purse.money; return `<div class="${own ? 'own' : ''}"><svg viewBox="0 0 14 14" aria-hidden="true"><rect width="14" height="14" rx="1.5" fill="#cfe5b4"/><rect x="${(14 - q.size) / 2 + 0.3}" y="${(14 - q.size) / 2 + 0.3}" width="${q.size - 0.6}" height="${q.size - 0.6}" rx=".6" fill="#a4cc82" stroke="#fffaf2" stroke-width=".6"/></svg><b>${q.name}, ${q.size} x ${q.size} ô</b><small>${q.note}</small>${own ? '<span class="why">Đã có</span>' : low ? `<span class="why">${money(p)}, thiếu ${money(p - purse.money)}</span>` : btn('Mua ' + money(p), 'Digit' + (k + 1), { cls: 'main' })}</div>`; }).join('')}</div>${btn('Để sau', 'Escape', { cls: 'soft' })}</div>`;
      if (onSite() && s.crewOpen) return crewBox(s);
      if (scene === 'jobs' && s.tip) return `<div class="card box">${TIPS[s.tip]()}${btn('Đã hiểu', 'Enter', { cls: 'main' })}</div>`;
      if (scene === 'jobs' && s.sure !== null) { const i = s.sure, d = depositOf(i); return `<div class="card box"><h2>${esc(ORDERS[i].name)}</h2><p>Đặt cọc ${vnd(d)}, trong ví còn ${vnd(purse.money - d)}.<br>Được 1 sao trở lên thì lấy lại đủ cọc. Hỏng hoặc bỏ dở thì mất ${vnd(d - halfBack(d))}.</p><div class="row">${btn('Đặt cọc, nhận đơn', 'Enter', { cls: 'main' })}${btn('Để sau', 'Escape', { cls: 'soft' })}</div></div>`; }
      if (scene === 'pause') return `<div class="card box"><h2>Tạm dừng</h2><p>${saveOk ? 'Nhà của bạn đã được lưu trên máy này.' : 'Trình duyệt đang chặn lưu game, tải lại trang sẽ mất nhà.'}</p><div class="col">${btn('Chơi tiếp', 'KeyP', { cls: 'main' })}<div class="row">${btn('Cách chơi', '', { act: 'how', cls: 'soft' })}${btn(muted ? 'Bật tiếng' : 'Tắt tiếng', 'KeyM', { cls: 'soft', icon: muted ? 'mute' : 'sound' })}${btn('Màn hình chính', 'KeyT', { cls: 'soft', icon: 'home' })}</div></div></div>`;
      return '';
    },
    site() { // on the lot: clock, money and the few buttons round the edge
      if (!onSite()) return ''; const s = state, c = s.tour.craft, free = noClient(s), ck = s.ck || [], ok = ck.filter(l => l.ok).length; if (s.crewOpen || s.planOpen || s.roofAsk || s.tour.show > 0) return ''; const done = !siteLeft(c) && ck.every(l => l.ok), g = c.goal;
      const said = s.handAsk || s.how ? '' : c.learn >= 0 ? `<b>${c.learn + 1}/${LEARN.length}</b>${LEARN[c.learn].say()}` : g && g.say;
      return `<div class="tl">${btn('', 'KeyP', { cls: 'rd', icon: 'pause', tip: 'Tạm dừng (P)' })}${free ? '' : btn(`Khách cần ${ok}/${ck.length}`, '', { act: 'req', cls: 'chip', on: reqOpen(), icon: 'down' })}${c.learn >= 0 ? '' : btn('', 'KeyG', { cls: 'rd crewb' + (s.crew.length ? ' has' : ''), icon: 'worker', tip: 'Thuê thợ, giao việc (G)' })}${s.crew.length ? btn('', 'KeyH', { cls: 'rd', icon: s.crewStop ? 'hammer' : 'hand', on: s.crewStop, tip: s.crewStop ? 'Cho thợ làm tiếp (H)' : 'Cho thợ nghỉ tay (H)' }) : ''}</div>
        ${s.mode === 'home' ? `<div class="mid"><div class="stat">${ic('wallet')}<small>Ví</small><b data-l="purse"></b></div></div>` : ''}${free ? '' : `<div class="mid"><div class="stat" data-w="money" title="Ngân sách của khách">${ic('coin')}<small>Khách</small><b data-l="money"></b></div><div class="stat${c.learn >= 0 ? ' held' : ''}" data-w="time">${ic('clock')}<b data-l="time"></b></div></div>`}
        <div class="tr">${s.mode === 'orders' ? '' : btn('Bàn vẽ', 'KeyT', { cls: 'soft', icon: 'plan', tip: 'Về bàn vẽ để sửa bản vẽ (T)' })}${free ? btn('Xem nhà', 'KeyV', { cls: 'soft', icon: 'eye' }) : btn('Nộp nhà', 'Enter', { cls: done ? 'main ready' : 'soft', icon: 'check', tip: 'Nộp nhà cho khách (Enter)' })}</div>
        ${said ? `<p class="say${c.learn >= 0 ? ' learn' : ''}">${said}</p>` : ''}`;
    },
    keys() { // the small round buttons beside the big one
      if (!onSite() || cover() || state.tour.rest) return ''; const s = state, c = s.tour.craft, h = c.hand;
      return `${c.rm ? btn('Gỡ', 'KeyX', { cls: 'pad', tip: 'Gỡ ' + c.rm.name }) : ''}${h && h.k === 'obj' && c.target && c.target.extra ? btn('Xoay', 'KeyR', { cls: 'pad' }) : ''}${h ? btn('Cất', 'KeyQ', { cls: 'pad', tip: 'Cất món đang cầm' }) : ''}${btn('Bản vẽ', 'KeyB', { cls: 'pad plan' + (c.learn === 4 ? ' ready' : ''), icon: 'plan' })}`;
    },
    pick() {
      if (!onSite() || cover()) return ''; const L = sitePicks(); if (!L || !L.length) return '';
      return `<div class="tiles">${L.map((p, i) => `<button type="button" class="b tile${p.on ? ' on' : ''}${p.hot ? ' hot' : ''}" data-a="pick" data-v="${p.k}">${sign('', { kb: p.k === '>' ? '0' : i + 1 })}${p.col ? `<i class="dab" style="--c:${p.col}"></i>` : p.k === '>' ? '<i class="more">•••</i>' : p.img === 'paint' ? brush(state.paintCol) : img(p.img)}<b>${esc(p.name.replace(' (gỡ sơn)', ''))}</b>${p.sub ? `<small>${p.sub}</small>` : ''}</button>`).join('')}</div>`;
    },
    mini() { return onSite() && state.pin && !cover() ? `<button type="button" class="b mini" data-k="KeyB" aria-label="Mở to bản vẽ">${planPic(state.tour.lv, false)}</button>` : ''; },
    plan() {
      const s = state; if (!onSite() || !s.planOpen) return ''; const c = s.tour.craft, lv = s.planLv, m = s.mark, J = c.jobs[lv], two = hasUpper(planOf(s)[1]) || hasUpper(s.b2), need = m && m.lv === lv && (HAULS.find(k => J[k].has(m.i)) || (J.obj.has(m.i) && 'obj'));
      return `<div class="sheet"><div class="paperwrap">${planPic(lv, true)}</div><div class="info"><h2>Bản vẽ</h2>${two ? `<div class="seg">${[0, 1].map(l => btn('Tầng ' + (l + 1), '', { act: 'plv', v: l, on: lv === l, kb: lv === l ? '' : 'Tab' })).join('')}</div>` : ''}<ul>${planLines(c, lv)}</ul>
        <p>${need ? `Đã đánh dấu. Chỗ đó đang sáng ngoài bãi đất, cần ${need === 'obj' ? nameOf(J.obj.get(m.i).t) : need === 'open' ? nameOf(J.open.get(m.i)) : HAUL[need].name}.` : siteLeft(c) ? 'Chạm vào chỗ xanh để đánh dấu ngoài bãi đất. Đồng hồ đang dừng.' : 'Đã xây đủ theo bản vẽ.'}</p>${s.roof ? styleSwitch() : ''}
        <div class="foots">${btn(s.pin ? 'Bỏ ghim' : 'Ghim bản nhỏ', 'KeyN', { cls: 'soft', on: s.pin })}${s.mode === 'orders' ? '' : btn('Sửa bản vẽ', 'KeyT', { cls: 'soft' })}${btn('Xây tiếp', 'KeyB', { cls: 'main' })}</div></div></div>`;
    },
    review() {
      const s = state, g = s.review; if (scene !== 'review') return ''; if (s.tally) { const p = g.pay, inn = p.rows.filter(r => r.v > 0), out = p.rows.filter(r => r.v < 0), line = r => `<li><span>${r.label}</span><b class="${r.v < 0 ? 'out' : 'in'}">${signed(r.v)}</b></li>`;
        return `<div class="card marks tally"><h2>Tổng kết đơn hàng</h2><ul><li class="sum0"><span>Ví lúc nhận đơn</span><b>${vnd(p.start)}</b></li>${out.length ? `<li class="cap">Chi</li>${out.map(line).join('')}` : ''}<li class="cap">Thu</li>${inn.map(line).join('') || '<li><span>Đơn chưa đạt, chưa có tiền công</span><b>0đ</b></li>'}<li class="total"><span>Còn lại trong ví</span><b>${vnd(p.end)}</b></li></ul>
          ${p.lost ? `<p class="bad">Mất ${vnd(p.lost)} tiền cọc</p>` : ''}${p.rep ? `<p>${ic('medal')}<b>+${p.rep} uy tín</b>${p.opened.length ? `, mở đơn mới: ${esc(p.opened.join(', '))}` : ''}</p>` : ''}<p class="theirs">Ngân sách của khách: đã dùng ${money(g.spent)} trên ${money(g.budget)}, không tính vào ví.</p>
          <div class="row">${btn(nextLabel(g), 'Enter', { cls: 'main' })}${!s.run && g.stars < 3 && !jobGate(g.order) ? btn('Làm lại', 'KeyR', { cls: 'soft' }) : ''}</div></div>`; }
      const words = g.stars === 3 ? 'Tuyệt vời! Đúng ý em luôn, lại còn tiết kiệm.' : g.stars === 2 ? 'Nhà đẹp, đủ yêu cầu. Lần sau tiết kiệm hơn nhé.' : g.stars === 1 ? 'Tạm được, nhưng còn thiếu vài thứ em cần.' : s.run ? 'Chưa được rồi, hẹn bạn dịp khác nhé.' : 'Chưa được rồi, làm lại giúp em nhé.';
      return `<div class="card marks"><small>${esc(jobAt(g.order).name)}${s.run ? ', ' + esc(GUEST.job.twist) : ''}${g.timeUp ? ', hết giờ' : ''}</small>${stars(s.shown)}<h2 class="${s.rt > 1.6 ? '' : 'wait'}">${words}</h2><p class="${s.rt > 1.6 ? '' : 'wait'}">${g.left >= 0 ? `Còn dư ${money(g.left)} ngân sách của khách` : 'Vượt ngân sách'}${g.record ? '<b class="new">Kỷ lục mới!</b>' : ''}</p>
        <ul>${g.list.map(l => `<li class="${l.ok ? 'ok' : 'no'}"><i>${ic(l.ok ? 'check' : 'x')}</i>${esc(l.label)}<b>${reqText(l)}</b></li>`).join('')}${g.wish ? `<li class="${g.wish.ok ? 'ok' : ''}"><i>${ic('phone')}</i>Nhờ thêm ${PIECE[g.wish.t].name.toLowerCase()}<b>${g.wish.ok ? '+' + money(wishPay(g.wish.t)) : 'bỏ qua'}</b></li>` : ''}</ul>${btn(nextLabel(g), 'Enter', { cls: 'main' + (s.rt > 1.2 ? '' : ' wait') })}</div>`;
    },
    results() {
      if (scene !== 'results') return ''; const s = state, foot = `<div class="row">${btn('Chơi lại', 'Enter', { cls: 'main' })}${btn('Màn hình chính', 'KeyT', { cls: 'soft', icon: 'home' })}</div>`;
      if (s.run) { const b = readRun(); return `<div class="card box"><h2 class="huge">${s.run.n} khách</h2><p>hài lòng liên tiếp, được ${s.run.stars} sao</p><p>${b.n && b.n === s.run.n && b.stars === s.run.stars ? 'Đây là kỷ lục của bạn!' : b.n ? `Kỷ lục: ${b.n} khách, ${b.stars} sao` : 'Khách tiếp theo đang chờ bạn'}</p>${foot}</div>`; }
      return '';
    },
  };
  const building = () => scene === 'play' && !state.tour, onSite = () => scene === 'play' && !!state.tour && !!state.tour.craft;
  const cover = () => state.crewOpen || state.planOpen || state.roofAsk || state.handAsk || state.tour.show > 0; // something larger is in front of the lot
  const roofPic = k => `<svg class="roofpic" viewBox="0 0 120 84" aria-hidden="true"><rect x="22" y="40" width="76" height="38" rx="4" fill="#fbf5ea"/><rect x="32" y="50" width="26" height="17" rx="2.500" fill="#a9d6ea"/><path d="M45 50v17" stroke="${roofOf(k).frame}" stroke-width="2"/><rect x="70" y="50" width="15" height="28" rx="2.500" fill="#c98f5e"/>${k === 'japan' ? '<path d="M10 43Q26 36 38 17h44q12 19 28 26-50 5-100 0z" fill="#59616e"/><path d="M36 17h48" stroke="#424955" stroke-width="5" stroke-linecap="round"/><path d="M24 35h72M31 27h58" stroke="#6f7886" stroke-width="2.500" stroke-linecap="round"/>' : '<rect x="13" y="31" width="94" height="10" rx="4" fill="#fffdf8" stroke="#dccdb9" stroke-width="1.500"/><rect x="52" y="24" width="32" height="5" rx="2" fill="#355a86" transform="rotate(-6 68 26)"/>'}</svg>`;
  // ---- The drawing, from above: solid where it stands, dashed blue where it is still missing. big: with names, to tap on ----
  const TINT = { bed: '#f3b9a8', sofa: '#f0a48c', table: '#d9b48a', plant: '#a5cf9b', lamp: '#f7d88c', stairs: '#d8b48c', tv: '#a9b4c4', wardrobe: '#d7a878', bookshelf: '#cfa070', fridge: '#c3d7e0', rug: '#e6c0c9', chair: '#e2b98d', stove: '#b9bfc9', sink: '#b5d6e6', counter: '#e0d3c2', tub: '#bfe0ec', toilet: '#e6ecef', basin: '#cfe5ee' };
  const planBox = P => { let a = N, b = N, c = 0, d = 0; for (const S of [...P, state.b, state.b2]) for (let i = 0; i < N * N; i++) if (S.struct[i] || S.ground[i] || S.obj[i]) { a = Math.min(a, i % N); c = Math.max(c, i % N); b = Math.min(b, (i / N) | 0); d = Math.max(d, (i / N) | 0); } return c < a ? [2, 2, 10, 10] : [a - 0.6, b - 0.6, c - a + 2.2, d - b + 2.2]; };
  function planPic(lv, big) {
    const s = state, c = s.tour.craft, P = planOf(s), B = P[lv], S = lv ? s.b2 : s.b, J = c.jobs[lv], v = planBox(P); const out = [], label = [], loose = new Set(c.loose.filter(p => p.lv === lv).map(p => p.i));
    const tile = (i, f, o = 1) => { const x = i % N, y = (i / N) | 0; return `<rect x="${x + 0.04 * o}" y="${y + 0.04 * o}" width="${1 - 0.08 * o}" height="${1 - 0.08 * o}" rx=".12" ${f}/>`; }, todo = 'class="todo"', hit = i => big ? ` data-a="mark" data-v="${i}"` : '';
    for (let i = 0; i < N * N; i++) if (S.ground[i]) out.push(tile(i, 'fill="#ecd2a8"', 0)); else if (J.floor.has(i)) out.push(tile(i, todo + hit(i))); else if (loose.has(i)) out.push(tile(i, 'fill="#ecd2a8" opacity=".6"', 0));
    for (let i = 0; i < N * N; i++) {
      const w = S.struct[i], q = B.struct[i], x = i % N, y = (i / N) | 0; if (!w && !q) continue; const t = w || q, miss = J.wall.has(i) || J.open.has(i) || loose.has(i), ax = alongX(w ? S : B, i);
      if (w) out.push(tile(i, `fill="${w === 'wall' ? '#6b5a52' : w === 'door' ? '#c98f5e' : '#8ecbe6'}"`, 0)); if (miss) out.push(tile(i, 'class="todo hard"' + hit(i))); if (J.stuck.has(i)) out.push(tile(i, 'class="stuck"'));
      if (t !== 'wall') { out.push(ax ? `<path d="M${x + 0.12} ${y + 0.5}h.76" class="sill ${t}"/>` : `<path d="M${x + 0.5} ${y + 0.12}v.76" class="sill ${t}"/>`); if (big) label.push([x + 0.5, y + 0.5, t === 'door' ? ['Cửa'] : t === 'window' ? ['Cửa', 'sổ'] : ['Cửa', 'sổ lớn'], w ? (w === 'door' ? '#fff' : '#24506a') : '#2b6ea6', 0.21]); }
    }
    const piece = (i, o, done) => { const j = o.tail === undefined || o.tail < 0 ? i : o.tail, x = Math.min(i % N, j % N), y = Math.min((i / N) | 0, (j / N) | 0), w = Math.abs(i % N - j % N) + 1, h = Math.abs(((i / N) | 0) - ((j / N) | 0)) + 1; out.push(`<rect x="${x + 0.1}" y="${y + 0.1}" width="${w - 0.2}" height="${h - 0.2}" rx=".22" ${done ? `fill="${TINT[o.t] || '#ddd'}" stroke="rgba(74,63,58,.35)" stroke-width=".04"` : 'class="todo"' + hit(i)}/>`); if (big) { const nm = PIECE[o.t].name; label.push([x + w / 2, y + h / 2, w === 1 && nm.length > 5 && nm.includes(' ') ? nm.split(/ (.*)/).filter(Boolean) : [nm], done ? '#4a3f3a' : '#2b6ea6', 0.25]); } };
    S.obj.forEach((o, i) => { if (o && o.head === undefined) piece(i, o, true); }); J.obj.forEach((o, i) => piece(i, o, false));
    if (big) label.forEach(([x, y, l, f, z]) => l.forEach((q, k) => out.push(`<text x="${x}" y="${y + (k - (l.length - 1) / 2) * z * 1.05}" fill="${f}" font-size="${z}">${q}</text>`)));
    const L = c.L[lv], prop = (p, col, n) => p && big ? `<circle cx="${p.x}" cy="${p.z}" r=".34" fill="${col}"/>${big ? `<text x="${p.x}" y="${p.z + 0.55}" font-size=".24" fill="#4a3f3a">${n}</text>` : ''}` : ''; out.push(prop(L.pile, '#d6a874', 'Đống ván'), prop(L.crate, '#f0a48c', 'Thùng đồ'));
    const m = s.mark; if (m && m.lv === lv) out.push(`<rect x="${m.i % N - 0.04}" y="${((m.i / N) | 0) - 0.04}" width="1.08" height="1.08" rx=".2" class="mark"/>`);
    if (s.tour.lv === lv) out.push('<g class="me" data-me><path d="M0 0L-.75-1.500A1.700 1.700 0 0 1 .75-1.500z"/><circle r=".27"/></g>');
    for (const p of [L.pile, L.crate]) if (p && big) { v[2] = Math.max(v[2], Math.min(N, p.x + 0.7) - v[0]); v[3] = Math.max(v[3], Math.min(N + 0.3, p.z + 0.9) - v[1]); }
    return `<svg viewBox="${v.map(q => +q.toFixed(2)).join(' ')}" class="blue${big ? ' big' : ''}">${out.join('')}</svg>`;
  }
  const planLines = (c, lv) => { const P = planOf(state)[lv], J = c.jobs[lv], n = f => P.struct.filter(f).length, all = { floor: P.ground.reduce((a, b) => a + b, 0), wall: n(t => t === 'wall'), open: n(t => t && t !== 'wall'), obj: P.obj.filter(o => o && o.head === undefined).length }; return [['floor', 'Sàn'], ['wall', 'Tường'], ['open', 'Cửa'], ['obj', 'Đồ đạc']].filter(([k]) => all[k]).map(([k, l]) => `<li class="${J[k].size ? '' : 'ok'}"><i>${J[k].size ? '' : ic('check')}</i>${l}<b>${all[k] - J[k].size - (J.loose[k] || 0)}/${all[k]}</b></li>`).join(''); };
  const reqOpen = () => !state.preview && (state.reqOpen === null ? !onSite() && !small() && innerWidth >= 1180 : state.reqOpen);
  const LIVE = { purse: () => money(purse.money), cost: () => money(spentAll(state)), money: () => money(state.budget - spentAll(state)), time: () => clockText(state.timeLeft), wish: () => state.wish ? clockText(state.wish.left) : '' };
  const LOW = { money: () => state.budget - spentAll(state) < state.budget * 0.1, time: () => state.timeLeft < tune.low_time };
  const ACT = {
    task: v => crewTask(v), land: () => { state.landAsk = true; },
    tier: v => { if (state.tip === null) boardTurn(+v); },
    style: v => { if (state.tour && state.tour.craft) siteRestyle(v); else { setStyle(v); if (state.roof) state.roof = v; } }, roof: v => siteRoof(v), pick: v => sitePick(v), plv: v => { state.planLv = +v; }, mark: v => { const m = state.mark, i = +v; state.mark = m && m.i === i && m.lv === state.planLv ? null : { lv: state.planLv, i }; },
    how: () => { state.how = !state.how; }, req: () => { state.reqOpen = !reqOpen(); }, tab: v => { state.tab = +v; }, lvl: v => { const s = state; s.lvl = +v; s.hover = null; s.sel = null; s.drag = null; },
    tool: v => { const s = state; s.tool = s.tool === v ? 'hand' : v; s.sel = null; const t = SHELF.findIndex(q => q[1].includes(v)); if (t >= 0) s.tab = t; if (small()) s.reqOpen = false; }, hand: () => { state.tool = state.tool === 'hand' ? 'wall' : 'hand'; }, col: v => { state.paintCol = v || null; state.palAll = false; }, pal: () => { state.palAll = !state.palAll; },
    turn: () => turnPiece(1), stow: () => stowPiece(), drop: () => { state.sel = null; },
    full: () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* no lock */ } }).catch(() => {}); } catch (e) { /* no full screen here */ } },
  };
  // A click counts only on the button the press began on: buttons come and go, and a late click must not land on the one behind.
  // On the lot a finger may be on the stick already, and phones make no click then, so there a press acts at once.
  const same = b => b && [b.dataset.k, b.dataset.a, b.dataset.v].join(), run = b => { if (b.classList.contains('wait')) return; if (b.dataset.k) hit.add(b.dataset.k); if (b.dataset.a) { ACT[b.dataset.a](b.dataset.v); sfx.tick(); } };
  let mine = null; const btnAt = e => e.target.closest('button,[data-a]');
  root.addEventListener('contextmenu', e => { e.stopPropagation(); e.preventDefault(); });
  root.addEventListener('pointerdown', e => { e.stopPropagation(); startAudio(); const b = btnAt(e); mine = same(b); if (b && onSite() && !cover()) { mine = ''; run(b); } });
  root.addEventListener('click', e => { e.stopPropagation(); startAudio(); const b = btnAt(e), ok = !e.detail || (mine && mine === same(b)); mine = null; if (!b || !ok) return; if (b.blur) b.blur(); run(b); });
  root.addEventListener('keydown', e => { if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest('button')) e.stopPropagation(); }); // the button takes it, not the game
  for (const k in SLOT) { const el = document.createElement('div'); el.className = 's-' + k; root.appendChild(el); slots[k] = { el, html: '' }; }
  // the big round button stays the same element all the time, so a finger can rest on it while its word changes
  const big = document.createElement('div'); big.className = 'act'; big.innerHTML = '<span></span><small></small><kbd>E</kbd>'; root.appendChild(big); let bigId = null, bigSig = '', bigX = 0, bigY = 0;
  big.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); startAudio(); bigId = e.pointerId; bigX = e.clientX; bigY = e.clientY; hit.add('Act'); down.add('Act'); big.classList.add('prs'); });
  addEventListener('pointermove', e => { if (e.pointerId !== bigId || !state.tour) return; const t = state.tour; t.yaw -= (e.clientX - bigX) * 0.006; t.pitch = clamp(t.pitch - (e.clientY - bigY) * 0.006, -1.2, 1.2); bigX = e.clientX; bigY = e.clientY; }, true); // sliding that finger looks around too
  const letGo = e => { if (e.pointerId !== bigId) return; bigId = null; down.delete('Act'); big.classList.remove('prs'); }; addEventListener('pointerup', letGo, true); addEventListener('pointercancel', letGo, true);
  function syncBig() {
    const on = onSite() && !cover(), a = on && state.tour.craft.act, sig = on ? a ? a.k + a.label + (a.sub || '') : '-' : ''; if (sig === bigSig) return; bigSig = sig; big.style.display = on ? '' : 'none'; if (!on) { bigId = null; down.delete('Act'); big.classList.remove('prs'); return; }
    big.dataset.k2 = a ? a.k : ''; big.classList.toggle('idle', !a); big.children[0].textContent = a ? a.label : state.tour.craft.hand ? 'Đi tiếp' : 'Tới mũi tên'; big.children[1].textContent = a && a.sub || '';
  }
  big.style.display = 'none';
  let lastTool = '';
  function sync() {
    root.dataset.scene = scene; root.dataset.site = onSite() ? '1' : ''; root.dataset.tool = state.tool; root.classList.toggle('dragging', !!(state.drag || state.stroke)); if (state.tool !== lastTool) { lastTool = state.tool; const t = SHELF.findIndex(q => q[1].includes(lastTool)); if (t >= 0 && !SHELF[state.tab][1].includes(lastTool)) state.tab = t; }
    for (const k in SLOT) {
      const q = slots[k], h = SLOT[k](); if (h === q.html) continue; const sc = q.el.querySelector('.tiles,ul'), at = sc && [sc.scrollLeft, sc.scrollTop];
      if (k === 'toast' && !h) { q.el.classList.remove('show'); q.html = h; continue; }
      q.el.innerHTML = h; q.html = h; q.el.classList.toggle('show', !!h); const n = q.el.querySelector('.tiles,ul'); if (n && at) { n.scrollLeft = at[0]; n.scrollTop = at[1]; }
    }
    root.querySelectorAll('[data-l]').forEach(el => { const v = LIVE[el.dataset.l](); if (el.textContent !== v) el.textContent = v; }); root.querySelectorAll('[data-w]').forEach(el => el.classList.toggle('low', LOW[el.dataset.w]()));
    syncBig(); const me = onSite() && root.querySelectorAll('[data-me]'); if (me) me.forEach(el => el.setAttribute('transform', `translate(${state.tour.x.toFixed(2)} ${state.tour.z.toFixed(2)}) rotate(${(-state.tour.yaw * 180 / Math.PI).toFixed(0)})`));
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
