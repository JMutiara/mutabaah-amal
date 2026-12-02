/* ════════════════════════════════════════════════════════════════════
   MUTABAAH AMAL — js/admin.js
   Halaman admin: Dashboard, Analisis Individu, Urus Amalan, Urus Ahli, Laporan, Tetapan
   ════════════════════════════════════════════════════════════════════ */
'use strict';
// ════════ 11. ADMIN: DASHBOARD KESELURUHAN ════════
function loadUsers(force) {
  if (S.adm.users && !force && Date.now() - S.adm.usersAt < 120000) return Promise.resolve(S.adm.users);
  return api('admin.ahli.senarai').then(res => {
    if (!res.success) throw new Error(res.message);
    S.adm.users = res.data.ahli; S.adm.usersAt = Date.now(); S.adm.kumpulan = res.data.kumpulan;
    return S.adm.users;
  });
}
function initDbRange() {
  const f = S.adm.db;
  if (!f.y) { f.y = +S.today.slice(0, 4); f.m = +S.today.slice(5, 7); }
  if (!f.custom) { const ym = D.ym(f.y, f.m); f.from = ym + '-01'; f.to = D.last(ym); }
}
const dbKey = () => { const f = S.adm.db; return f.from + '|' + f.to + '|' + f.g; };
function renderDashboard() {
  initDbRange();
  const f = S.adm.db, c = (S.adm.db.last && S.adm.db.last.counts) || {};
  const cnt = k => c[k] === undefined ? '' : `<span class="cnt">${c[k]}</span>`;
  $('#dbFilter').innerHTML = `<div class="seg" id="dbG">${[['', 'Semua', 'S'], ['L', 'Lelaki', 'L'], ['P', 'Perempuan', 'P']].map(([v, l, k]) => `<button class="${f.g === v ? 'on' : ''}" data-act="db-g" data-v="${v}">${l} ${cnt(k)}</button>`).join('')}</div>
    <select class="select select--sm" id="dbMonth" aria-label="Bulan"></select><select class="select select--sm" id="dbYear" aria-label="Tahun"></select>
    <span class="spacer"></span>
    <button class="btn btn-ghost btn-sm" data-act="db-adv">${ic('sliders', 'ic--sm')}Penapis Lanjut</button>
    <button class="btn btn-solid btn-sm" data-act="db-csv">${ic('download', 'ic--sm')}Eksport CSV</button>
    <div class="adv ${f.custom ? 'open' : ''}" id="dbAdv">
      <div class="field"><label for="dbFrom">Dari</label><input type="date" class="input" id="dbFrom" value="${f.from}" max="${S.today}"></div>
      <div class="field"><label for="dbTo">Hingga</label><input type="date" class="input" id="dbTo" value="${f.to}"></div>
      <button class="btn btn-ghost btn-sm" data-act="db-preset" data-n="7">7 hari</button><button class="btn btn-ghost btn-sm" data-act="db-preset" data-n="30">30 hari</button><button class="btn btn-ghost btn-sm" data-act="db-preset" data-n="90">90 hari</button>
      <span class="spacer"></span><button class="btn btn-ghost btn-sm" data-act="db-adv-clear">Set semula</button><button class="btn btn-primary btn-sm" data-act="db-adv-apply">Terapkan</button>
    </div>`;
  fillMonthYear($('#dbMonth'), $('#dbYear'), f.y, f.m, { disableMonth: false });
  $('#dbMonth').disabled = f.custom; $('#dbYear').disabled = f.custom;
  fetchDash(false);
}
/** Stale-while-revalidate: papar cache serta-merta, segarkan di latar belakang. */
function fetchDash(force, silent) {
  const key = dbKey(), f = S.adm.db, hit = f.cache[key];
  if (hit && !silent) paintDash(hit.data);
  if (hit && !force && Date.now() - hit.t < 120000) return;
  const body = $('#dbBody');
  if (!silent && !hit) { if (body.children.length && body.dataset.key) body.classList.add('dim'); else body.innerHTML = skelCards(4) + '<div class="card mt-24"><div class="sk sk-block" style="height:240px"></div></div>'; }
  api('admin.dashboard', { from: f.from, to: f.to, g: f.g, fresh: !!force }).then(res => {
    body.classList.remove('dim');
    if (!res.success) { toast(res.message, 'error'); return; }
    f.cache[key] = { t: Date.now(), data: res.data }; f.last = res.data;
    if (S.view === 'dashboard' && dbKey() === key) { paintDash(res.data); updateDbCounts(res.data.counts); }
    if (force) toast('Data dashboard dikemas kini.', 'success');
  }).catch(e => { body.classList.remove('dim'); if (!silent) toast(e.message, 'error'); });
}
function updateDbCounts(c) { $$('#dbG button').forEach(b => { const k = b.dataset.v || 'S'; const lbl = { S: 'Semua', L: 'Lelaki', P: 'Perempuan' }[k]; b.innerHTML = `${lbl} <span class="cnt">${c[k]}</span>`; }); }
function paintDash(x) {
  const body = $('#dbBody'); body.dataset.key = dbKey(); CHARTS.length = 0;
  const k = x.kpi, sg = x.sasaran, mn = +S.cfg.SasaranMinima || 50;
  const monthMode = !S.adm.db.custom, lblTempoh = monthMode ? BULAN[S.adm.db.m - 1] + ' ' + S.adm.db.y : D.short(x.from) + ' – ' + D.short(x.to);
  $('#dbUpdated').innerHTML = `${ic('clock', 'ic--sm')}<span>Dikemas kini: ${esc(D.dt(x.dikemaskini))}</span> <button class="icon-btn" data-act="db-refresh" aria-label="Muat semula">${ic('refresh', 'ic--sm')}</button>`;
  $('#dbUpdated').style.display = 'flex'; $('#dbUpdated').style.alignItems = 'center'; $('#dbUpdated').style.gap = '6px';
  const delta = k.deltaHarian === null ? '' : `<span class="delta ${k.deltaHarian >= 0 ? 'delta--up' : 'delta--down'}">${ic(k.deltaHarian >= 0 ? 'trendUp' : 'trendDown')}${k.deltaHarian >= 0 ? '+' : ''}${k.deltaHarian}%</span>`;
  let h = `<div class="grid-cards g4">
    <div class="card stat"><div class="stat-top"><span class="stat-lbl">Jumlah Ahli</span><span class="kpi-ico tile--soft">${ic('users')}</span></div><span class="stat-num">${k.jumlah}</span><div class="stat-sub"><span><span class="dot dot--ok"></span> Aktif: <b>${k.aktif}</b></span><span><span class="dot" style="background:var(--faint)"></span> Nyahaktif: ${k.nyahaktif}</span></div></div>
    <div class="card stat"><div class="stat-top"><span class="stat-lbl">Aktif Minggu Ini</span><span class="kpi-ico tile--soft">${ic('zap')}</span></div><span class="stat-num">${k.aktifMinggu}<small>/${k.aktif}</small></span><div class="bar bar--solid"><span style="width:${k.aktif ? k.aktifMinggu / k.aktif * 100 : 0}%"></span></div></div>
    <div class="card stat"><div class="stat-top"><span class="stat-lbl">Purata Harian</span><span class="kpi-ico tile--success">${ic('calCheck')}</span></div><div class="stat-row" style="margin-top:0;justify-content:flex-start;gap:10px"><span class="stat-num">${fmtPct(k.purataHarian, 1)}</span>${delta}</div><span class="stat-meta">Purata 7 hari · berbanding minggu lalu</span></div>
    <div class="card stat"><div class="stat-top"><span class="stat-lbl">${monthMode ? 'Purata Bulanan' : 'Purata Tempoh'}</span><span class="kpi-ico tile--amber">${ic('calGrid')}</span></div><div class="stat-row" style="margin-top:0;justify-content:flex-start;gap:10px"><span class="stat-num">${fmtPct(k.purataTempoh, 1)}</span><span class="stat-meta">vs sasaran ${sg}%</span></div><div class="bar bar--solid"><span style="width:${k.purataTempoh || 0}%"></span><i class="mark" style="left:${sg}%"></i></div></div>
  </div>
  <div class="grid-cards g-8-4 mt-24">
    <div class="card"><div class="card-head"><div><div class="h-card">Trend Purata Peratus Kumpulan</div><div class="sub">Prestasi harian sepanjang ${esc(lblTempoh)}</div></div><div class="legend"><span><i class="ln" style="background:var(--primary-ink)"></i>Purata Kumpulan</span><span><i class="ln ln--dash"></i>Sasaran ${sg}%</span></div></div><div class="chart" id="dbTrend"></div></div>
    <div class="card"><div class="card-head"><div><div class="h-card">Pecahan Mengikut Jantina</div><div class="sub">Komposisi &amp; purata konsistensi</div></div></div>
      <div class="donut-wrap">${donutHtml([{ cls: 'seg-l', v: x.jantina.L.n, tip: 'Lelaki|' + x.jantina.L.n + ' ahli aktif · ' + fmtPct(x.jantina.L.pct, 1) }, { cls: 'seg-p', v: x.jantina.P.n, tip: 'Perempuan|' + x.jantina.P.n + ' ahli aktif · ' + fmtPct(x.jantina.P.pct, 1) }], x.jantina.L.n + x.jantina.P.n, 'AKTIF')}</div>
      <div class="leg-row"><span><i style="background:var(--g-l)"></i>Lelaki (${x.jantina.L.n})</span><b>${fmtPct(x.jantina.L.pct, 1)}</b></div>
      <div class="leg-row"><span><i style="background:var(--g-p)"></i>Perempuan (${x.jantina.P.n})</span><b>${fmtPct(x.jantina.P.pct, 1)}</b></div></div>
  </div>
  <div class="card mt-24"><div class="card-head"><div><div class="h-card">Purata Peratus Mengikut Amalan</div><div class="sub">Pencapaian ${x.amalan.length} amalan harian sepanjang ${esc(lblTempoh)}</div></div><span class="chip chip--primary">${x.amalan.length} AMALAN AKTIF</span></div>
    <div class="vbars2">${x.amalan.map(a => `<div class="pbar ${a.pct !== null && a.pct < mn ? 'low' : ''}" data-tip="${esc(a.nama)}|${fmtPct(a.pct, 1)}${a.pct !== null && a.pct < mn ? ' · bawah sasaran minima ' + mn + '%' : ''}"><div class="pb-top"><span>${esc(a.nama)}</span><b>${fmtPct(a.pct)}</b></div><div class="bar"><span style="width:${a.pct || 0}%"></span></div></div>`).join('') || '<div class="muted">Tiada data.</div>'}</div></div>
  <div class="grid-cards g2 mt-24">
    <div class="card"><div class="card-head"><div style="display:flex;gap:12px;align-items:center"><span class="kpi-ico tile--soft">${ic('trophy')}</span><div><div class="h-card">Kedudukan Prestasi Teratas</div><div class="sub">5 ahli paling konsisten ${monthMode ? 'bulan ini' : 'dalam tempoh'}</div></div></div></div>
      ${x.jadual.filter(r => r.pct !== null).slice(0, 5).map((r, i) => `<div class="rank"><span class="no">${i + 1}</span><span class="nm"><span>${esc(r.nama)}</span><span class="chip chip--primary sx">${r.jantina === 'P' ? 'Perempuan' : 'Lelaki'}</span></span><span class="pc">${fmtPct(r.pct, 1)}</span></div>`).join('') || '<div class="empty">Belum ada data.</div>'}</div>
    <div class="card"><div class="card-head"><div style="display:flex;gap:12px;align-items:center"><span class="kpi-ico tile--amber">${ic('alert')}</span><div><div class="h-card">Ahli Perlu Pemantauan Segera</div><div class="sub">Tidak mengisi rekod melebihi ${x.ambang} hari</div></div></div>${x.pantau.length ? `<span class="chip chip--danger chip--plain">${x.pantau.length} Ahli</span>` : ''}</div>
      ${x.pantau.slice(0, 5).map(r => `<div class="watch"><div class="info"><b>${esc(r.nama)}</b><span class="chip chip--primary sx">${r.jantina === 'P' ? 'Perempuan' : 'Lelaki'}</span><small>Terakhir: ${r.terakhir ? D.short(r.terakhir) : 'Belum pernah menanda'}</small></div><span class="days">${r.hari} hari</span><button class="btn btn-ghost btn-sm" data-act="go-ind" data-uid="${r.id}">Lihat</button></div>`).join('') || `<div class="empty"><span class="tile tile--success tile--sm">${ic('checkCircle')}</span>Semua ahli aktif menanda dalam ${x.ambang} hari lepas.</div>`}
      ${x.pantau.length ? `<button class="btn btn-ghost btn-block mt-16" data-act="db-remind">${ic('bellRing', 'ic--sm')}Peringatan Automatik (${x.pantau.filter(p => p.emel).length} emel)</button>` : ''}</div>
  </div>
  <div class="card mt-24" id="dbTable"></div>
  <div class="card mt-24 mobile-only" style="display:block"><div class="h-card" style="margin-bottom:14px">Modul Pentadbir</div><div class="mod-grid">
    <button class="on" data-go="dashboard">${ic('dashboard')}Dashboard</button><button data-go="individu">${ic('userSearch')}Analisis Individu</button><button data-go="amalan">${ic('listChecks')}Urus Amalan</button>
    <button data-go="ahli">${ic('users')}Urus Ahli</button><button data-go="laporan">${ic('fileText')}Laporan</button><button class="danger" data-act="logout">${ic('logout')}Log Keluar</button></div></div>`;
  body.innerHTML = h;
  const n = x.trend.length, step = n > 40 ? Math.ceil(n / 6) : 6;
  const ticks = []; for (let i = 0; i < n; i += step) ticks.push(i); if (ticks[ticks.length - 1] !== n - 1) { if (ticks.length > 1 && n - 1 - ticks[ticks.length - 1] < step / 2) ticks.pop(); ticks.push(n - 1); }
  lineChart($('#dbTrend'), x.trend.map(t => ({ lbl: D.dm(t.d), v: t.d > S.today ? null : t.pct, tip: [D.long(t.d), t.d > S.today ? 'Masa hadapan' : 'Purata kumpulan: ' + fmtPct(t.pct, 1), 'Sasaran: ' + sg + '%'] })), { target: sg, ticks, h: 250, name: 'Trend purata kumpulan' });
  renderDbTable();
}
function renderDbTable() {
  const x = S.adm.db.last; if (!x || !$('#dbTable')) return;
  const t = S.adm.db.tbl, q = t.q.toLowerCase();
  let rows = x.jadual.filter(r => !q || r.nama.toLowerCase().indexOf(q) >= 0 || r.nick.toLowerCase().indexOf(q) >= 0);
  rows.sort((a, b) => { const va = a[t.sort], vb = b[t.sort]; const r = (va === null ? -1 : va) > (vb === null ? -1 : vb) ? 1 : (va === null ? -1 : va) < (vb === null ? -1 : vb) ? -1 : 0; return r * t.dir; });
  const per = 10, pages = Math.max(1, Math.ceil(rows.length / per)); t.page = clamp(t.page, 1, pages);
  const th = (k, l, cls = '') => `<th class="sortable ${cls}" data-act="db-sort" data-k="${k}">${l}${t.sort === k ? ic(t.dir > 0 ? 'chevU' : 'chevD') : ''}</th>`;
  const keep = document.activeElement && document.activeElement.id === 'dbQ';
  $('#dbTable').innerHTML = `<div class="card-head" style="flex-wrap:wrap"><div><div class="h-card">Jadual Prestasi Ahli</div><div class="sub">Klik pengepala lajur untuk menyusun</div></div><div class="search"><svg class="ic" viewBox="0 0 24 24">${IC.search}</svg><input class="input" id="dbQ" placeholder="Cari nama ahli…" value="${esc(t.q)}" aria-label="Cari ahli"></div></div>
    <div class="tbl-wrap inset"><table class="tbl"><thead><tr><th>#</th>${th('nama', 'Ahli')}<th>Jantina</th>${th('pct', 'Peratus')}${th('hariTanda', 'Hari Ditanda', 'r')}${th('tanda', 'Tanda', 'r')}${th('streak', 'Streak', 'r')}${th('terakhir', 'Terakhir')}<th class="r">Tindakan</th></tr></thead><tbody>
    ${rows.slice((t.page - 1) * per, t.page * per).map((r, i) => `<tr><td class="num muted">${(t.page - 1) * per + i + 1}</td><td><div class="who"><span class="avatar avatar--sq">${esc(initials(r.nama))}</span><div><b>${esc(r.nama)}</b><small>@${esc(r.nick)}</small></div></div></td><td><span class="chip chip--sm ${r.jantina === 'P' ? 'chip--primary' : 'chip--info'}">${r.jantina === 'P' ? 'Perempuan' : 'Lelaki'}</span></td>
      <td style="min-width:150px"><div style="display:flex;align-items:center;gap:10px"><div class="bar" style="flex:1"><span style="width:${r.pct || 0}%"></span></div><b class="num" style="width:48px;text-align:right">${fmtPct(r.pct, 1)}</b></div></td>
      <td class="r num">${r.hariTanda}/${r.hari}</td><td class="r num">${r.tanda}</td><td class="r num">${r.streak ? r.streak + ' hari' : '–'}</td><td class="num muted">${r.terakhir ? D.short(r.terakhir) : '—'}</td><td class="r"><button class="act-link" data-act="go-ind" data-uid="${r.id}">Lihat</button></td></tr>`).join('') || '<tr><td colspan="9" class="empty">Tiada ahli sepadan.</td></tr>'}
    </tbody></table></div><div class="tbl-foot"><span>${rows.length} ahli</span>${pagerHtml(t.page, pages, 'db-page')}</div>`;
  if (keep) { const i = $('#dbQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
function dbCsv() {
  const x = S.adm.db.last; if (!x) return toast('Tiada data untuk dieksport.', 'error');
  downloadCsv(`Dashboard_${x.from}_${x.to}${x.g ? '_' + x.g : ''}.csv`, [['Kedudukan', 'UserID', 'Nama', 'Nama Panggilan', 'Jantina', 'Peratus (%)', 'Hari Ditanda', 'Hari Dikira', 'Jumlah Tanda', 'Streak', 'Terakhir Menanda']]
    .concat(x.jadual.map((r, i) => [i + 1, r.id, r.nama, r.nick, r.jantina === 'P' ? 'Perempuan' : 'Lelaki', r.pct === null ? '' : r.pct, r.hariTanda, r.hari, r.tanda, r.streak, r.terakhir])));
}
async function dbRemind() {
  const x = S.adm.db.last; if (!x) return;
  const list = x.pantau.filter(p => p.emel);
  if (!list.length) return toast('Tiada ahli dalam senarai yang mempunyai emel & melanggan peringatan.', 'info');
  const ok = await confirmBox({ title: 'Hantar peringatan emel?', msg: `Emel peringatan mesra akan dihantar kepada ${list.length} ahli yang tidak menanda melebihi ${x.ambang} hari.`, ok: 'Hantar Sekarang' });
  if (!ok) return;
  const btn = $('[data-act="db-remind"]'); if (btn) btnBusy(btn, true, 'Menghantar…');
  api('admin.peringatan', { ids: list.map(p => p.id) }).then(res => { if (btn) btnBusy(btn, false); toast(res.message, res.success ? 'success' : 'error'); }).catch(e => { if (btn) btnBusy(btn, false); toast(e.message, 'error'); });
}

// ════════ 12. ADMIN: ANALISIS INDIVIDU ════════
function comboHtml(id, label, ph) {
  return `<div class="combo" id="${id}"><div class="input-wrap"><span class="lead">${ic('search', 'ic--sm')}</span><input class="input has-lead" value="${esc(label)}" placeholder="${esc(ph)}" autocomplete="off" role="combobox" aria-expanded="false" aria-label="${esc(ph)}"></div><div class="combo-list" role="listbox" hidden></div></div>`;
}
function bindCombo(id, items, onPick, current) {
  const root = $('#' + id); if (!root) return;
  const inp = root.querySelector('input'), list = root.querySelector('.combo-list');
  let hl = 0, shown = [];
  const draw = q => {
    q = (q || '').toLowerCase();
    shown = items.filter(it => !q || it.label.toLowerCase().indexOf(q) >= 0 || (it.sub || '').toLowerCase().indexOf(q) >= 0).slice(0, 60);
    hl = 0;
    list.innerHTML = shown.length ? shown.map((it, i) => `<button type="button" role="option" class="${i === hl ? 'hl' : ''}" data-i="${i}"><span class="avatar avatar--sq" style="width:30px;height:30px;font-size:12px">${esc(initials(it.label))}</span>${esc(it.label)}<small>${esc(it.sub || '')}</small></button>`).join('') : '<div class="empty" style="padding:16px">Tiada padanan.</div>';
    list.hidden = false; inp.setAttribute('aria-expanded', 'true');
  };
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); const cur = items.find(it => it.v === current()); inp.value = cur ? cur.label : ''; };
  inp.addEventListener('focus', () => { inp.select(); draw(''); });
  inp.addEventListener('input', () => draw(inp.value));
  inp.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hl = clamp(hl + (e.key === 'ArrowDown' ? 1 : -1), 0, shown.length - 1); $$('button', list).forEach((b, i) => b.classList.toggle('hl', i === hl)); const b = $$('button', list)[hl]; if (b) b.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[hl]) { onPick(shown[hl].v); inp.blur(); } }
    else if (e.key === 'Escape') { inp.blur(); }
  });
  inp.addEventListener('blur', () => setTimeout(close, 160));
  list.addEventListener('mousedown', e => e.preventDefault());
  list.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) { onPick(shown[+b.dataset.i].v); inp.blur(); } });
}
function renderIndividu() {
  const st = S.adm.ind;
  if (!st.y) { st.y = +S.today.slice(0, 4); st.m = +S.today.slice(5, 7); }
  if (!S.adm.users) { $('#indFilter').innerHTML = skel(2, 40); $('#indBody').innerHTML = skelCards(2); loadUsers().then(() => S.view === 'individu' && renderIndividu()).catch(e => toast(e.message, 'error')); return; }
  const users = S.adm.users.slice().sort((a, b) => a.nama.localeCompare(b.nama));
  if (!st.uid) { const u = users.find(u => u.status === 'aktif' && u.role !== 'admin') || users[0]; st.uid = u ? u.id : ''; }
  const cur = users.find(u => u.id === st.uid);
  $('#indFilter').innerHTML = `<div class="field"><label>Pilih Ahli</label>${comboHtml('indCombo', cur ? cur.nama + ' (' + cur.id + ')' : '', 'Cari nama atau ID ahli…')}</div>
    <div class="field"><label>Mod Paparan</label><div class="seg seg--full">${['bulanan', 'tahunan'].map(v => `<button class="${st.mode === v ? 'on' : ''}" data-act="ind-mode" data-v="${v}">${v === 'bulanan' ? 'Bulanan' : 'Tahunan'}</button>`).join('')}</div></div>
    <div class="field"><label for="indMonth">Bulan</label><select class="select" id="indMonth"></select></div>
    <div class="field"><label for="indYear">Tahun</label><select class="select" id="indYear"></select></div>`;
  fillMonthYear($('#indMonth'), $('#indYear'), st.y, st.m, { disableMonth: st.mode === 'tahunan' });
  bindCombo('indCombo', users.map(u => ({ v: u.id, label: u.nama + ' (' + u.id + ')', sub: '@' + u.nick + (u.status !== 'aktif' ? ' · nyahaktif' : '') })), v => { st.uid = v; renderIndividu(); }, () => st.uid);
  if (!st.uid) { $('#indBody').innerHTML = '<div class="card empty">Belum ada ahli berdaftar.</div>'; return; }
  const key = st.uid + '|' + st.y, hit = st.cache[key];
  if (hit) paintIndividu(hit);
  else {
    $('#indBody').innerHTML = '<div class="grid-cards g-8-4"><div class="card"><div class="sk" style="height:200px"></div></div><div class="card"><div class="sk" style="height:200px"></div></div></div>';
    api('admin.individu', { uid: st.uid, year: st.y }).then(res => {
      if (!res.success) { toast(res.message, 'error'); return; }
      st.cache[key] = res.data;
      if (S.view === 'individu' && st.uid + '|' + st.y === key) paintIndividu(res.data);
    }).catch(e => toast(e.message, 'error'));
  }
}
function paintIndividu(x) {
  const st = S.adm.ind, u = x.user, start = startOf(u, x.marks), P = makeStats(x.marks, start, S.today);
  const bul = st.mode === 'bulanan', ym = D.ym(st.y, st.m), mm = pad(st.m);
  const R = bul ? P.range(ym + '-01', D.last(ym)) : P.range(st.y + '-01-01', st.y + '-12-31');
  const Y = P.range(st.y + '-01-01', st.y + '-12-31');
  let prev = null;
  if (bul && st.m > 1) prev = P.range(D.ym(st.y, st.m - 1) + '-01', D.last(D.ym(st.y, st.m - 1))).pct;
  const dPrev = prev !== null && R.pct !== null ? R.pct - prev : null;
  const mv = BULAN.map((_, i) => { const y2 = D.ym(st.y, i + 1); if (y2 > S.today.slice(0, 7) || D.last(y2) < start) return null; return P.range(y2 + '-01', D.last(y2)).pct; });
  const curIdx = bul ? st.m - 1 : (st.y === +S.today.slice(0, 4) ? +S.today.slice(5, 7) - 1 : 11);
  const grpAm = bul ? (x.grp.amalanBulan[mm] || {}) : x.grp.amalan;
  let h = `<div class="grid-cards g-8-4">
    <div class="card prof-card"><div class="prof-top"><span class="avatar avatar--xl">${esc(initials(u.nama))}</span><div style="min-width:0">
      <div class="chips"><span class="chip chip--sm ${u.jantina === 'P' ? 'chip--primary' : 'chip--info'}">${u.jantina === 'P' ? 'PEREMPUAN' : 'LELAKI'}</span><span class="chip chip--primary chip--sm">${u.role === 'admin' ? 'ADMIN' : 'AHLI BIASA'}</span><span class="chip chip--sm ${u.status === 'aktif' ? 'chip--success' : 'chip--slate'}">${u.status === 'aktif' ? '<span class="dot dot--ok"></span>AKTIF' : 'NYAHAKTIF'}</span></div>
      <h2>${esc(u.nama)}</h2><div class="muted">${esc(u.emel || 'Tiada emel')}</div></div></div>
      <div class="tiles"><div class="mini-tile"><span>Nama Panggilan / ID</span><b title="@${esc(u.nick)} · ${esc(u.id)}">@${esc(u.nick)} · ${esc(u.id)}</b></div><div class="mini-tile"><span>Tarikh Pendaftaran</span><b>${D.short(u.dibuat)}</b></div><div class="mini-tile"><span>Log Masuk Terakhir</span><b>${esc(D.dt(u.login))}</b></div><div class="mini-tile"><span>Kumpulan</span><b title="${esc(x.kumpulan)}">${esc(x.kumpulan || '—')}</b></div></div></div>
    <div class="side-stats">
      <div class="card side-stat"><div><div class="stat-lbl">${bul ? 'Peratus ' + BULAN[st.m - 1] : 'Peratus Tahun ' + st.y}</div><div style="display:flex;align-items:baseline;gap:10px;margin-top:6px;flex-wrap:wrap"><span class="stat-num stat-num--primary">${fmtPct(R.pct)}</span>${dPrev !== null ? `<span class="small strong" style="color:${dPrev >= 0 ? 'var(--success-ink)' : 'var(--danger)'}">${dPrev >= 0 ? '+' : ''}${dPrev}% drp bln lalu</span>` : ''}</div></div><span class="tile tile--soft">${ic('calGrid')}</span></div>
      <div class="card side-stat"><div><div class="stat-lbl">Peratus Tahun Ini</div><div style="display:flex;align-items:baseline;gap:10px;margin-top:6px;flex-wrap:wrap"><span class="stat-num">${fmtPct(Y.pct)}</span><span class="small muted">Purata kumpulan: ${fmtPct(x.grp.tahun)}</span></div></div><span class="tile tile--soft">${ic('trendUp')}</span></div>
      <div class="card side-stat"><div><div class="stat-lbl">Hari Aktif Ditanda</div><div style="display:flex;align-items:baseline;gap:6px;margin-top:6px"><span class="stat-num">${R.hariTanda}</span><span class="muted">/ ${R.hari} hari</span></div></div><span class="tile tile--success">${ic('checkCircle')}</span></div>
    </div></div>
  <div class="grid-cards g-5-7 mt-24">`;
  if (bul) {
    const today = P.day(S.today);
    h += `<div class="card"><div class="card-head"><div><div class="h-card">Kalendar Amalan Harian</div><div class="sub">${BULAN[st.m - 1]} ${st.y} · Halakan pada tarikh untuk perincian</div></div>${ym === S.today.slice(0, 7) && today.pct !== null ? `<span class="chip chip--primary chip--plain">Hari ini: ${today.pct}%</span>` : ''}</div>${calendarHtml(ym, P, { start, mini: true })}<div class="cal-foot">${calLegend()}</div></div>`;
  } else {
    h += `<div class="card"><div class="card-head"><div><div class="h-card">Konsistensi Bulanan</div><div class="sub">Hari ditanda setiap bulan · ${st.y}</div></div></div><div class="hbars">${BULAN.map((b, i) => { const y2 = D.ym(st.y, i + 1); if (y2 > S.today.slice(0, 7)) return ''; const r = P.range(y2 + '-01', D.last(y2)); return `<div class="hbar lv3" data-tip="${b}|${r.hariTanda}/${r.hari} hari ditanda · ${fmtPct(r.pct)}"><span class="nm">${b}</span><div class="bar"><span style="width:${r.hari ? r.hariTanda / r.hari * 100 : 0}%"></span></div><span class="v">${r.hariTanda}/${r.hari}</span></div>`; }).join('')}</div></div>`;
  }
  h += `<div class="card"><div class="card-head"><div><div class="h-card">Peratus Mengikut Bulan</div><div class="sub">Prestasi bulanan sepanjang tahun ${st.y}</div></div>${mv[curIdx] !== null && mv[curIdx] !== undefined ? `<span class="chip chip--primary chip--plain">${BLN[curIdx]}: ${fmtPct(mv[curIdx])}</span>` : ''}</div>${mbarsHtml(mv, curIdx, (i, v) => BULAN[i] + ' ' + st.y + '|Individu: ' + fmtPct(v) + ' · Kumpulan: ' + fmtPct(x.grp.bulan[i]))}</div></div>
  <div class="card mt-24"><div class="card-head" style="flex-wrap:wrap"><div><div class="h-card">Prestasi Mengikut Amalan</div><div class="sub">Perbandingan pencapaian individu berbanding purata kumpulan · ${bul ? BULAN[st.m - 1] + ' ' + st.y : 'Tahun ' + st.y}</div></div>
    <div class="legend"><span><i style="background:var(--primary)"></i>${esc(u.nama.split(' ').slice(0, 2).join(' '))} (Individu)</span><span><i style="background:var(--bar-cmp)"></i>Purata Kumpulan</span></div></div>
    <div class="vbars2">${S.amalan.filter(a => R.am[a.id]).map(a => { const p = Math.round(R.am[a.id].n / R.am[a.id].den * 100), g = grpAm[a.id]; return `<div class="pbar" data-tip="${esc(a.nama)}|Individu: ${p}% · Kumpulan: ${fmtPct(g)}"><div class="pb-top"><span>${esc(a.nama)}</span><span class="small"><b>${p}%</b><span class="vs">vs ${fmtPct(g)}</span></span></div><div class="bar bar--solid"><span style="width:${p}%"></span></div><div class="bar bar--cmp bar--sm cmp"><span style="width:${g || 0}%"></span></div></div>`; }).join('') || '<div class="muted">Tiada data untuk tempoh ini.</div>'}</div></div>`;
  $('#indBody').innerHTML = h;
}
function indDownload(fmt) {
  const st = S.adm.ind; if (!st.uid) return toast('Pilih ahli dahulu.', 'error');
  const btn = $(`[data-act="ind-${fmt === 'pdf' ? 'pdf' : 'sheet'}"]`); btnBusy(btn, true, 'Menjana…');
  api('admin.laporan.jana', { skop: 'individu', uid: st.uid, mod: st.mode, bulan: st.m, tahun: st.y, format: [fmt] }).then(res => {
    btnBusy(btn, false);
    if (!res.success) return toast(res.message, 'error');
    S.adm.lp.list = null;
    toast(res.message, 'success');
    if (res.data.dijana[0]) openReport(res.data.dijana[0]);
  }).catch(e => { btnBusy(btn, false); toast(e.message, 'error'); });
}

// ════════ 13. ADMIN: URUS AMALAN ════════
function renderAmalanAdmin() {
  const f = S.adm.am, all = S.amalan.slice().sort((a, b) => (a.status === 'arkib') - (b.status === 'arkib') || a.urutan - b.urutan);
  const nA = all.filter(a => a.status === 'aktif').length, nR = all.length - nA;
  const keep = document.activeElement && document.activeElement.id === 'amQ';
  $('#amToolbar').innerHTML = `<div class="pills">${[['semua', 'Tunjuk Semua', all.length], ['aktif', 'Aktif Sahaja', nA], ['arkib', 'Arkib', nR]].map(([v, l, n]) => `<button class="pill-btn ${f.f === v ? 'on' : ''}" data-act="am-f" data-v="${v}">${l} (${n})</button>`).join('')}</div>
    <div class="search search--white"><svg class="ic" viewBox="0 0 24 24">${IC.search}</svg><input class="input" id="amQ" placeholder="Cari nama amalan…" value="${esc(f.q)}" aria-label="Cari amalan"></div>`;
  if (keep) { const i = $('#amQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  const rank = {}; all.forEach((a, i) => { rank[a.id] = i + 1; });
  const rows = all.filter(a => (f.f === 'semua' || a.status === f.f) && (!f.q || a.nama.toLowerCase().indexOf(f.q.toLowerCase()) >= 0));
  const canDrag = !f.q && f.f !== 'arkib';
  $('#amTable').innerHTML = `<div class="tbl-wrap"><table class="tbl" id="amTbl"><thead><tr><th style="width:44px"></th><th>Urutan</th><th>Nama Amalan</th><th>Kategori</th><th>Tarikh Berkuat Kuasa</th><th>Status</th><th class="r">Tindakan</th></tr></thead><tbody>
    ${rows.map(a => { const ark = a.status === 'arkib'; return `<tr data-id="${a.id}" ${canDrag && !ark ? 'draggable="true"' : ''} class="${ark ? 'muted-row' : ''}">
      <td><span class="drag" title="Seret untuk susun" aria-hidden="true">${ic('grip', 'ic--sm')}</span>${!ark && canDrag ? `<span class="mv"><button class="icon-btn" style="width:32px;height:32px" data-act="am-mv" data-id="${a.id}" data-dv="-1" aria-label="Naik">${ic('chevU', 'ic--sm')}</button><button class="icon-btn" style="width:32px;height:32px" data-act="am-mv" data-id="${a.id}" data-dv="1" aria-label="Turun">${ic('chevD', 'ic--sm')}</button></span>` : ''}</td>
      <td class="num">${pad(rank[a.id])}</td>
      <td><b class="strike" style="font-weight:600">${esc(a.nama)}</b>${a.unit ? `<div class="small muted">Kiraan: ${esc(a.unit)}</div>` : ''}</td>
      <td><span class="cat cat--up cat--${esc(a.kategori)}">${esc(a.kategori)}</span></td>
      <td class="num">${D.short(a.mula)}${ark && a.arkib ? `<div class="small">Diarkib ${D.short(a.arkib)}</div>` : ''}</td>
      <td>${ark ? '<span class="status status--off">ARKIB</span>' : '<span class="status status--on">AKTIF</span>'}</td>
      <td class="r" style="white-space:nowrap">${ark ? `<button class="btn btn-solid btn-sm" data-act="am-status" data-id="${a.id}" data-v="aktif">Aktifkan Semula</button>` : `<button class="act-link" data-act="am-edit" data-id="${a.id}">Ubah</button> <button class="act-muted" data-act="am-status" data-id="${a.id}" data-v="arkib" style="margin-left:14px">Arkibkan</button>`}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">Tiada amalan sepadan.</td></tr>'}
    </tbody></table></div>`;
  if (canDrag) bindDrag();
}
function bindDrag() {
  const tb = $('#amTbl tbody'); let src = null;
  tb.addEventListener('dragstart', e => { src = e.target.closest('tr'); if (!src) return; src.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', src.dataset.id); } catch (x) { } });
  tb.addEventListener('dragover', e => { e.preventDefault(); const tr = e.target.closest('tr'); $$('tr', tb).forEach(r => r.classList.toggle('drop-above', r === tr && r !== src)); });
  tb.addEventListener('dragleave', e => { if (!tb.contains(e.relatedTarget)) $$('tr', tb).forEach(r => r.classList.remove('drop-above')); });
  tb.addEventListener('drop', e => {
    e.preventDefault(); const tr = e.target.closest('tr'); $$('tr', tb).forEach(r => r.classList.remove('drop-above', 'dragging'));
    if (!src || !tr || tr === src || !tr.dataset.id) return;
    const ids = activeOrder(); const from = ids.indexOf(src.dataset.id); ids.splice(from, 1); ids.splice(ids.indexOf(tr.dataset.id), 0, src.dataset.id);
    saveOrder(ids);
  });
  tb.addEventListener('dragend', () => $$('tr', tb).forEach(r => r.classList.remove('drop-above', 'dragging')));
}
const activeOrder = () => S.amalan.slice().sort((a, b) => (a.status === 'arkib') - (b.status === 'arkib') || a.urutan - b.urutan).map(a => a.id);
function saveOrder(ids) {
  const before = S.amalan.map(a => ({ id: a.id, u: a.urutan }));
  ids.forEach((id, i) => { const a = S.amalan.find(x => x.id === id); if (a) a.urutan = i + 1; }); // optimistic
  resetAct(); renderAmalanAdmin(); saveBootSoon();
  api('admin.amalan.susun', { ids }).then(res => {
    if (!res.success) throw new Error(res.message);
    S.amalan = res.data.amalan; resetAct(); saveBootSoon(); toast('Susunan disimpan.', 'success');
  }).catch(e => { before.forEach(b => { const a = S.amalan.find(x => x.id === b.id); if (a) a.urutan = b.u; }); resetAct(); renderAmalanAdmin(); toast(e.message, 'error'); });
}
function amalanModal(id) {
  const a = id ? S.amalan.find(x => x.id === id) : null;
  const m = modal({
    title: a ? 'Ubah Amalan' : 'Tambah Amalan Baharu',
    body: `<div class="field"><label for="amNama">Nama Amalan</label><input class="input" id="amNama" maxlength="80" value="${esc(a ? a.nama : '')}" placeholder="Contoh: Solat Sunat Dhuha"><div class="err" data-err="nama"></div></div>
      <div class="grid-2"><div class="field"><label for="amKat">Kategori</label><select class="select" id="amKat">${S.kategori.map(k => `<option ${a && a.kategori === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></div>
      <div class="field"><label for="amUnit">Unit Kiraan <span class="muted small">(pilihan)</span></label><input class="input" id="amUnit" maxlength="20" value="${esc(a ? a.unit : '')}" placeholder="cth: Juzuk, Bab, Muka"><div class="hint">Jika diisi, ahli boleh merekod nilai (cth: Juzuk 14).</div></div></div>
      <div class="field"><label for="amMula">Tarikh Berkuat Kuasa</label><input type="date" class="input" id="amMula" value="${esc(a ? a.mula : S.today)}" ${a && a.tempoh && a.tempoh.length > 1 ? 'disabled' : ''}><div class="hint">Amalan hanya dikira dalam peratus mulai tarikh ini. Peratus hari-hari sebelumnya tidak berubah.</div></div>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" id="amSave">${a ? 'Simpan Perubahan' : 'Tambah Amalan'}</button>`
  });
  m.el.querySelector('#amSave').addEventListener('click', () => {
    const nama = $('#amNama').value.trim();
    if (nama.length < 2) { showFieldErrors('.modal', { nama: 'Nama amalan terlalu pendek.' }, { nama: '#amNama' }); return; }
    const btn = $('#amSave'); btnBusy(btn, true, 'Menyimpan…');
    api('admin.amalan.simpan', { id: a ? a.id : '', nama, kategori: $('#amKat').value, unit: $('#amUnit').value.trim(), mula: $('#amMula').value }).then(res => {
      btnBusy(btn, false);
      if (!res.success) { if (res.field) showFieldErrors('.modal', { [res.field]: res.message }, { nama: '#amNama' }); else toast(res.message, 'error'); return; }
      S.amalan = res.data.amalan; resetAct(); saveBootSoon(); S.adm.db.cache = {}; S.adm.ind.cache = {};
      m.close(); renderAmalanAdmin(); toast(res.message, 'success');
    }).catch(e => { btnBusy(btn, false); toast(e.message, 'error'); });
  });
}
async function amalanStatus(id, v) {
  const a = S.amalan.find(x => x.id === id); if (!a) return;
  const ok = await confirmBox(v === 'arkib'
    ? { title: 'Arkibkan amalan?', msg: `“${a.nama}” tidak lagi dipaparkan kepada ahli selepas hari ini. Sejarah penandaan dan peratus lama kekal tidak berubah. Anda boleh mengaktifkannya semula bila-bila masa.`, ok: 'Arkibkan', danger: true }
    : { title: 'Aktifkan semula amalan?', msg: `“${a.nama}” akan dipaparkan semula kepada semua ahli mulai hari ini.`, ok: 'Aktifkan Semula' });
  if (!ok) return;
  api('admin.amalan.status', { id, status: v }).then(res => {
    if (!res.success) return toast(res.message, 'error');
    S.amalan = res.data.amalan; resetAct(); saveBootSoon(); S.adm.db.cache = {}; S.adm.ind.cache = {};
    renderAmalanAdmin(); toast(res.message, 'success');
  }).catch(e => toast(e.message, 'error'));
}

// ════════ 14. ADMIN: URUS AHLI ════════
function renderAhli() {
  const f = S.adm.ah;
  if (!$('#ahFilter').dataset.ready) {
    $('#ahFilter').innerHTML = `<div class="search"><svg class="ic" viewBox="0 0 24 24">${IC.search}</svg><input class="input" id="ahQ" placeholder="Cari nama atau @nama_panggilan…" aria-label="Cari ahli"></div>
      <select class="select select--sm" id="ahG" aria-label="Jantina"><option value="">Jantina</option><option value="L">Lelaki</option><option value="P">Perempuan</option></select>
      <select class="select select--sm" id="ahS" aria-label="Status"><option value="">Status</option><option value="aktif">Aktif</option><option value="nyahaktif">Nyahaktif</option></select>
      <select class="select select--sm" id="ahR" aria-label="Peranan"><option value="">Peranan</option><option value="admin">Admin</option><option value="member">Ahli</option></select>
      <button class="icon-btn" style="background:var(--surface-2)" data-act="ah-refresh" aria-label="Muat semula">${ic('refresh', 'ic--sm')}</button>`;
    $('#ahFilter').dataset.ready = '1';
  }
  if (!S.adm.users) { $('#ahTable').innerHTML = '<div style="padding:20px">' + skel(8, 28) + '</div>'; loadUsers().then(() => S.view === 'ahli' && paintAhli()).catch(e => toast(e.message, 'error')); return; }
  paintAhli();
  if (Date.now() - S.adm.usersAt > 120000) loadUsers(true).then(() => S.view === 'ahli' && paintAhli()).catch(() => { });
}
function ahliFiltered() {
  const f = S.adm.ah, q = f.q.toLowerCase().replace(/^@/, '');
  return S.adm.users.filter(u => (!q || u.nama.toLowerCase().indexOf(q) >= 0 || u.nick.toLowerCase().indexOf(q) >= 0 || (u.emel || '').toLowerCase().indexOf(q) >= 0) && (!f.g || u.jantina === f.g) && (!f.s || u.status === f.s) && (!f.r || u.role === f.r))
    .sort((a, b) => (a.status !== 'aktif') - (b.status !== 'aktif') || (b.role === 'admin') - (a.role === 'admin') || a.nama.localeCompare(b.nama));
}
function paintAhli() {
  const f = S.adm.ah, all = S.adm.users, rows = ahliFiltered(), per = 10, pages = Math.max(1, Math.ceil(rows.length / per));
  f.page = clamp(f.page, 1, pages);
  $('#ahCount').textContent = all.length + ' AHLI BERDAFTAR';
  const view = rows.slice((f.page - 1) * per, f.page * per);
  $('#ahTable').innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ahli</th><th>Jantina</th><th>E-mel</th><th>Peranan</th><th>Status</th><th class="r">Tindakan</th></tr></thead><tbody>
    ${view.map(u => { const off = u.status !== 'aktif'; return `<tr class="${off ? 'muted-row' : ''}"><td><div class="who"><span class="avatar avatar--sq" style="${u.jantina === 'P' ? '' : 'background:var(--info-soft);color:var(--info-ink)'}">${esc(initials(u.nama))}</span><div><b style="${off ? 'color:var(--faint)' : ''}">${esc(u.nama)}</b><small>@${esc(u.nick)}</small></div></div></td>
      <td><span class="chip chip--sm ${u.jantina === 'P' ? 'chip--primary' : 'chip--info'}">${u.jantina === 'P' ? 'PEREMPUAN' : 'LELAKI'}</span></td>
      <td>${esc(u.emel || '—')}</td><td><span class="chip chip--sm ${u.role === 'admin' ? 'chip--primary' : 'chip--slate'}">${u.role === 'admin' ? 'ADMIN' : 'AHLI'}</span></td>
      <td>${off ? '<span class="status status--off">NYAHAKTIF</span>' : '<span class="status status--on">AKTIF</span>'}</td>
      <td class="r" style="white-space:nowrap"><button class="act-link" data-act="ah-edit" data-id="${u.id}">Ubah</button><button class="icon-btn" data-act="ah-menu" data-id="${u.id}" aria-label="Pilihan akaun ${esc(u.nama)}" aria-haspopup="menu">${ic('more', 'ic--sm')}</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">Tiada ahli sepadan dengan tapisan.</td></tr>'}
    </tbody></table></div>
    <div class="tbl-foot"><span>Menunjukkan <b>${rows.length ? (f.page - 1) * per + 1 : 0}</b> - <b>${Math.min(rows.length, f.page * per)}</b> daripada <b>${rows.length}</b> ahli</span>${pagerHtml(f.page, pages, 'ah-page')}</div>`;
}
function ahliMenu(btn) {
  const u = S.adm.users.find(x => x.id === btn.dataset.id); if (!u) return;
  const self = u.id === S.me.id;
  openMenu(btn, `<div class="mh">PILIHAN AKAUN</div>
    <button data-act="ah-reset" data-id="${u.id}">${ic('key')}Set Semula Kata Laluan</button>
    ${u.role === 'admin' ? `<button data-act="ah-role" data-id="${u.id}" data-v="member" ${self ? 'disabled style="opacity:.5"' : ''}>${ic('shieldMinus')}Gugur Akses Admin</button>` : `<button data-act="ah-role" data-id="${u.id}" data-v="admin">${ic('shieldPlus')}Jadikan Admin</button>`}
    ${u.status === 'aktif' ? `<button class="danger" data-act="ah-status" data-id="${u.id}" data-v="nyahaktif" ${self ? 'disabled style="opacity:.5"' : ''}>${ic('userX')}Nyahaktifkan Akaun</button>` : `<button class="primary" data-act="ah-status" data-id="${u.id}" data-v="aktif">${ic('userCheck')}Aktifkan Semula Akaun</button>`}
    <hr><button class="primary" data-act="go-ind" data-uid="${u.id}">${ic('lineChart')}Lihat Analisis</button>`);
}
function patchUser(u) { const i = S.adm.users.findIndex(x => x.id === u.id); if (i >= 0) S.adm.users[i] = Object.assign({}, S.adm.users[i], u); if (u.id === S.me.id) { S.me = Object.assign({}, S.me, u); renderUserChrome(); saveBootSoon(); } S.adm.db.cache = {}; }
function ahliEdit(id) {
  const u = S.adm.users.find(x => x.id === id); if (!u) return;
  const m = modal({
    title: 'Ubah Maklumat Ahli',
    body: `<div class="field"><label for="aeNama">Nama Penuh</label><input class="input" id="aeNama" value="${esc(u.nama)}" maxlength="80"><div class="err" data-err="nama"></div></div>
      <div class="field"><label for="aeNick">Nama Panggilan</label><input class="input" id="aeNick" value="${esc(u.nick)}" maxlength="30" autocapitalize="none"><div class="err" data-err="nick"></div></div>
      <div class="field"><span class="label">Jantina</span><div class="radio-cards"><label class="radio-card"><input type="radio" name="aeJ" value="L" ${u.jantina !== 'P' ? 'checked' : ''}><span>Lelaki</span><span class="rdot"></span></label><label class="radio-card"><input type="radio" name="aeJ" value="P" ${u.jantina === 'P' ? 'checked' : ''}><span>Perempuan</span><span class="rdot"></span></label></div></div>
      <div class="field"><label for="aeEmel">Emel</label><input class="input" id="aeEmel" type="email" value="${esc(u.emel)}"><div class="err" data-err="emel"></div></div>`,
    foot: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" id="aeSave">Simpan</button>`
  });
  m.el.querySelector('#aeSave').addEventListener('click', () => {
    const btn = $('#aeSave'); btnBusy(btn, true, 'Menyimpan…');
    const map = { nama: '#aeNama', nick: '#aeNick', emel: '#aeEmel' };
    api('admin.ahli.simpan', { id, nama: $('#aeNama').value.trim(), nick: $('#aeNick').value.trim(), jantina: $('input[name="aeJ"]:checked').value, emel: $('#aeEmel').value.trim() }).then(res => {
      btnBusy(btn, false);
      if (!res.success) { if (res.field) showFieldErrors('.modal', { [res.field]: res.message }, map); else toast(res.message, 'error'); return; }
      patchUser(res.data.ahli); m.close(); paintAhli(); toast(res.message, 'success');
    }).catch(e => { btnBusy(btn, false); toast(e.message, 'error'); });
  });
}
async function ahliReset(id) {
  const u = S.adm.users.find(x => x.id === id); if (!u) return;
  const ok = await confirmBox({ title: 'Set semula kata laluan?', msg: `Kata laluan sementara akan dijana untuk ${u.nama} (@${u.nick}). Semua sesi aktif ahli ini akan ditamatkan.`, ok: 'Jana Kata Laluan' });
  if (!ok) return;
  api('admin.ahli.reset', { id }).then(res => {
    if (!res.success) return toast(res.message, 'error');
    const m = modal({
      title: 'Kata Laluan Sementara',
      body: `<p>Berikan kata laluan ini kepada <b>${esc(u.nama)}</b> secara peribadi. Ia hanya dipaparkan <b>sekali</b>.</p><div class="secret"><span id="tmpPass">${esc(res.data.sementara)}</span><button class="btn btn-soft btn-sm" id="cpPass">${ic('copy', 'ic--sm')}Salin</button></div><p class="small muted">Nasihatkan ahli menukar kata laluan di halaman Profil selepas log masuk.</p>`,
      foot: '<button class="btn btn-primary" data-close>Selesai</button>'
    });
    m.el.querySelector('#cpPass').addEventListener('click', () => copyText(res.data.sementara));
  }).catch(e => toast(e.message, 'error'));
}
async function ahliStatus(id, v) {
  const u = S.adm.users.find(x => x.id === id); if (!u) return;
  const ok = await confirmBox(v === 'nyahaktif'
    ? { title: 'Nyahaktifkan akaun?', msg: `${u.nama} tidak lagi boleh log masuk. Sejarah penandaan kekal dan akaun boleh diaktifkan semula.`, ok: 'Nyahaktifkan', danger: true }
    : { title: 'Aktifkan semula akaun?', msg: `${u.nama} boleh log masuk semula dengan kata laluan sedia ada.`, ok: 'Aktifkan' });
  if (!ok) return;
  const prev = u.status; u.status = v; paintAhli(); // optimistic
  api('admin.ahli.status', { id, status: v }).then(res => {
    if (!res.success) { u.status = prev; paintAhli(); return toast(res.message, 'error'); }
    patchUser(res.data.ahli); paintAhli(); toast(res.message, 'success');
  }).catch(e => { u.status = prev; paintAhli(); toast(e.message, 'error'); });
}
async function ahliRole(id, v) {
  const u = S.adm.users.find(x => x.id === id); if (!u) return;
  const ok = await confirmBox(v === 'admin'
    ? { title: 'Jadikan admin?', msg: `${u.nama} akan mendapat akses penuh kepada analisis, pengurusan ahli, amalan dan laporan.`, ok: 'Jadikan Admin' }
    : { title: 'Gugur akses admin?', msg: `${u.nama} akan kembali sebagai ahli biasa.`, ok: 'Gugur Akses', danger: true });
  if (!ok) return;
  const prev = u.role; u.role = v; paintAhli();
  api('admin.ahli.peranan', { id, role: v }).then(res => {
    if (!res.success) { u.role = prev; paintAhli(); return toast(res.message, 'error'); }
    patchUser(res.data.ahli); paintAhli(); toast(res.message, 'success');
  }).catch(e => { u.role = prev; paintAhli(); toast(e.message, 'error'); });
}
function ahliCsv() {
  if (!S.adm.users) return;
  downloadCsv('Senarai_Ahli.csv', [['UserID', 'Nama Penuh', 'Nama Panggilan', 'Jantina', 'Emel', 'Peranan', 'Status', 'Tarikh Daftar', 'Log Masuk Terakhir', 'Terakhir Menanda', 'Emel Mingguan']]
    .concat(ahliFiltered().map(u => [u.id, u.nama, u.nick, u.jantina === 'P' ? 'Perempuan' : 'Lelaki', u.emel, u.role === 'admin' ? 'Admin' : 'Ahli', u.status, u.dibuat, u.login, u.terakhir || '', u.optin ? 'Ya' : 'Tidak'])));
}

// ════════ 15. ADMIN: LAPORAN ════════
function renderLaporan() {
  const L = S.adm.lp;
  if (!L.y) { L.y = +S.today.slice(0, 4); L.m = +S.today.slice(5, 7); }
  if (!S.adm.users) loadUsers().then(() => S.view === 'laporan' && paintLapSteps()).catch(() => { });
  paintLapSteps();
  if (!L.list) {
    $('#lpArchive').innerHTML = skel(6, 24);
    api('admin.laporan.senarai').then(res => {
      if (!res.success) return toast(res.message, 'error');
      L.list = res.data.laporan; L.quota = { n: res.data.bulanIni, had: res.data.had }; L.drive = res.data.drive;
      if (S.view === 'laporan') { paintLapArchive(); paintLapInfo(); }
    }).catch(e => toast(e.message, 'error'));
  } else paintLapArchive();
  paintLapInfo();
}
function lapLabel() {
  const L = S.adm.lp, u = S.adm.users && S.adm.users.find(x => x.id === L.uid);
  const sk = { semua: 'Keseluruhan Kumpulan', L: 'Lelaki Sahaja', P: 'Perempuan Sahaja', individu: 'Individu' + (u ? ' — ' + u.nama : '') }[L.skop];
  return 'Laporan ' + sk + ' - ' + (L.mod === 'bulanan' ? BULAN[L.m - 1] + ' ' + L.y : 'Tahun ' + L.y);
}
function paintLapSteps() {
  const L = S.adm.lp, us = S.adm.users || [], aktif = us.filter(u => u.status === 'aktif');
  const nL = aktif.filter(u => u.jantina === 'L').length, nP = aktif.filter(u => u.jantina === 'P').length;
  const hari = L.mod === 'bulanan' ? +D.last(D.ym(L.y, L.m)).slice(8) : ((L.y % 4 === 0 && L.y % 100 !== 0) || L.y % 400 === 0 ? 366 : 365);
  const u = us.find(x => x.id === L.uid);
  const opt = (v, icn, t, sub) => `<button class="opt ${L.skop === v ? 'on' : ''}" data-act="lp-skop" data-v="${v}" role="radio" aria-checked="${L.skop === v}"><span class="oi">${ic(icn)}</span><b>${t}</b><small>${sub}</small><span class="mark"></span></button>`;
  const fopt = (v, icn, tag, tcls, t, sub) => `<button class="opt chkbox ${L.fmt[v] ? 'on' : ''}" data-act="lp-fmt" data-v="${v}" role="checkbox" aria-checked="${!!L.fmt[v]}"><div style="display:flex;gap:10px;align-items:center;margin-bottom:6px"><span class="ficon ficon--${v === 'sheets' ? 'SHEETS' : v === 'pdf' ? 'PDF' : 'CSV'}">${ic(icn)}</span><span class="chip chip--sm ${tcls}">${tag}</span></div><b>${t}</b><small>${sub}</small><span class="mark"></span></button>`;
  $('#lpSteps').innerHTML = `<div class="step"><div class="step-h"><h3><span class="step-no">1</span>Langkah 1: Pilih Skop</h3><span class="eyebrow">PILIHAN KUMPULAN</span></div>
      <div class="opts opts--4">${opt('semua', 'users', 'Keseluruhan', `Semua ${aktif.length || '–'} ahli aktif`)}${opt('L', 'male', 'Lelaki Sahaja', `${nL} ahli berdaftar`)}${opt('P', 'female', 'Perempuan Sahaja', `${nP} ahli berdaftar`)}${opt('individu', 'user', 'Ahli Individu', 'Carian profil spesifik')}</div>
      <div class="mt-16" style="display:flex;gap:10px;align-items:center;${L.skop === 'individu' ? '' : 'opacity:.55;pointer-events:none'}"><div class="grow">${comboHtml('lpCombo', u ? u.nama + ' (' + u.id + ')' : '', "Cari nama atau ID ahli (aktif apabila 'Ahli Individu' dipilih)…")}</div><span class="chip chip--white chip--sm">${u ? 1 : 0} DIPILIH</span></div></div>
    <div class="step"><div class="step-h"><h3><span class="step-no">2</span>Langkah 2: Tempoh</h3><span class="chip chip--primary chip--sm">${hari} HARI TERPILIH</span></div>
      <div class="grid-cards" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));align-items:end">
        <div class="field" style="margin:0"><label class="eyebrow" style="margin-bottom:6px">MOD TEMPOH</label><div class="seg seg--full seg--light">${['bulanan', 'tahunan'].map(v => `<button class="${L.mod === v ? 'on' : ''}" data-act="lp-mod" data-v="${v}">${v === 'bulanan' ? 'Bulanan' : 'Tahunan'}</button>`).join('')}</div></div>
        <div class="field" style="margin:0"><label class="eyebrow" for="lpMonth" style="margin-bottom:6px">BULAN</label><select class="select" id="lpMonth"></select></div>
        <div class="field" style="margin:0"><label class="eyebrow" for="lpYear" style="margin-bottom:6px">TAHUN</label><select class="select" id="lpYear"></select></div></div></div>
    <div class="step"><div class="step-h"><h3><span class="step-no">3</span>Langkah 3: Format</h3><span class="eyebrow">PILIH SATU ATAU LEBIH</span></div>
      <div class="opts opts--3">${fopt('sheets', 'fileSheet', 'AWAN', 'chip--success', 'Google Sheets', 'Eksport terus ke Drive dengan jadual pangsi sedia ada; muat turun sebagai Excel.')}${fopt('pdf', 'fileText', 'CETAK', 'chip--danger', 'PDF', 'Susun atur rasmi berserta ringkasan untuk pembentangan.')}${fopt('csv', 'fileCsv', 'MENTAH', 'chip--primary', 'CSV', 'Data mentah berstruktur untuk analisis lanjutan atau pangkalan data.')}</div></div>
    <div class="cfg-sum"><span class="tile">${ic('fileText')}</span><div class="grow"><span>RINGKASAN KONFIGURASI</span><b>${esc(lapLabel())}</b></div><button class="btn btn-white btn-sm" data-act="lp-reset">Tetapkan Semula</button><button class="btn btn-solid" data-act="lp-gen" id="lpGen" ${L.busy ? 'disabled' : ''}>${L.busy ? '<span class="spin"></span>Menjana… (10–30 saat)' : ic('zap', 'ic--sm') + 'Jana Laporan Sekarang'}</button></div>`;
  fillMonthYear($('#lpMonth'), $('#lpYear'), L.y, L.m, { disableMonth: L.mod === 'tahunan' });
  bindCombo('lpCombo', us.map(x => ({ v: x.id, label: x.nama + ' (' + x.id + ')', sub: '@' + x.nick })), v => { L.uid = v; paintLapSteps(); }, () => L.uid);
}
function paintLapArchive() {
  const L = S.adm.lp, list = L.list || [], per = 6, pages = Math.max(1, Math.ceil(list.length / per)); L.page = clamp(L.page, 1, pages);
  const fi = f => f === 'PDF' ? 'fileText' : f === 'SHEETS' ? 'fileSheet' : 'fileCsv';
  $('#lpArchive').innerHTML = `<div class="card-head"><div><div class="h-card">Arkib Laporan Yang Telah Dijana</div><div class="sub">Senarai laporan terdahulu yang disimpan secara automatik dalam Google Drive</div></div><span class="chip chip--white chip--sm">${ic('folder')}${list.length} FAIL ARKIB</span></div>
    <div class="tbl-wrap inset"><table class="tbl"><thead><tr><th>Nama Laporan</th><th>Skop</th><th>Tempoh</th><th>Format</th><th>Tarikh Dijana</th><th>Saiz</th><th></th></tr></thead><tbody>
    ${list.slice((L.page - 1) * per, L.page * per).map(r => `<tr class="${r.fresh ? 'fresh' : ''}"><td><div class="who" style="min-width:240px"><span class="ficon ficon--${esc(r.format)}">${ic(fi(r.format), 'ic--sm')}</span><b style="font-weight:600;word-break:break-all">${esc(r.nama)}</b></div></td><td>${esc(r.skop)}</td><td>${esc(r.tempoh)}</td><td><span class="fbadge fbadge--${esc(r.format)}">${esc(r.format)}</span></td><td class="num small">${esc(D.dt(r.dijana))}<div class="muted">oleh ${esc(r.oleh)}</div></td><td class="num">${esc(r.saiz)}</td><td class="r"><button class="btn btn-solid btn-sm" data-act="lp-open" data-id="${esc(r.id)}">${ic('download', 'ic--sm')}Muat Turun</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Belum ada laporan dijana.</td></tr>'}
    </tbody></table></div><div class="tbl-foot"><span>Menunjukkan ${list.length ? (L.page - 1) * per + 1 : 0} hingga ${Math.min(list.length, L.page * per)} daripada ${list.length} laporan</span>${pagerHtml(L.page, pages, 'lp-page')}</div>`;
  list.forEach(r => { delete r.fresh; });
}
function paintLapInfo() {
  const q = S.adm.lp.quota;
  $('#lpInfo').innerHTML = `<div class="card info-card"><span class="tile tile--soft tile--sm">${ic('shield')}</span><div><b>Polisi Pengesahan Data</b><p>Semua laporan mengandungi cap masa rasmi dan nama penjana, dikira terus daripada data mentah terkini sebelum disimpan ke folder Google Drive organisasi. Fail tidak dikongsi secara awam.</p></div></div>
    <div class="card info-card"><span class="tile tile--amber tile--sm">${ic('gauge')}</span><div><b>Had Muat Turun &amp; Kuota</b><p>Pentadbir boleh menjana sehingga ${q ? q.had : 50} laporan sebulan${q ? ` — <b style="display:inline;color:var(--text)">${q.n} telah dijana</b> bulan ini` : ''}. Sandaran pangkalan data disalin automatik setiap minggu.</p></div></div>`;
  if (S.adm.lp.drive === false) $('#lpDrive').innerHTML = ic('cloudOff') + 'Drive belum dipasang';
}
function lapGenerate() {
  const L = S.adm.lp, fmt = Object.keys(L.fmt).filter(k => L.fmt[k]);
  if (!fmt.length) return toast('Pilih sekurang-kurangnya satu format.', 'error');
  if (L.skop === 'individu' && !L.uid) return toast('Pilih ahli untuk laporan individu.', 'error');
  L.busy = true; paintLapSteps();
  api('admin.laporan.jana', { skop: L.skop, uid: L.uid, mod: L.mod, bulan: L.m, tahun: L.y, format: fmt }).then(res => {
    L.busy = false; paintLapSteps();
    if (!res.success) return toast(res.message, 'error');
    res.data.dijana.forEach(r => { r.fresh = true; });
    L.list = res.data.dijana.concat(L.list || []); L.page = 1;
    if (L.quota) L.quota.n += res.data.dijana.length;
    paintLapArchive(); paintLapInfo();
    toast(res.message, 'success', 'Laporan siap');
  }).catch(e => { L.busy = false; paintLapSteps(); toast(e.message, 'error'); });
}
function b64ToBlob(b64, mime) { const bin = atob(b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: mime }); }
/** Pratonton laporan dalam modal (tidak membuka tab baharu — selamat dalam iframe). */
function openReport(r) {
  const m = modal({
    title: r.nama, size: 'lg',
    body: `<div class="empty"><span class="spin" style="width:28px;height:28px;color:var(--primary)"></span><p class="mt-16">Menyediakan fail…</p></div>`,
    foot: `<button class="btn btn-ghost" data-close>Tutup</button>${r.url ? `<a class="btn btn-white" href="${esc(r.url)}" target="_blank" rel="noopener">${ic('external', 'ic--sm')}Buka di Drive</a>` : ''}<button class="btn btn-primary" id="rpDl" disabled>${ic('download', 'ic--sm')}Muat Turun</button>`
  });
  let url = null;
  m.onClose = () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 2000); };
  api('admin.laporan.muat', { id: r.id }).then(res => {
    if (!res.success) { m.body.innerHTML = `<div class="alert alert--danger">${ic('alert')}<span>${esc(res.message)}</span></div>`; return; }
    const blob = b64ToBlob(res.data.b64, res.data.mime); url = URL.createObjectURL(blob);
    const dl = m.el.querySelector('#rpDl'); dl.disabled = false; dl.onclick = () => downloadBlob(blob, res.data.nama);
    if (/pdf/.test(res.data.mime)) m.body.innerHTML = `<object class="preview-frame" data="${url}" type="application/pdf"><div class="empty"><span class="tile tile--danger">${ic('fileText', 'ic--lg')}</span><p>Pratonton PDF tidak disokong pelayar ini. Klik <b>Muat Turun</b>.</p></div></object>`;
    else if (/csv|text/.test(res.data.mime)) {
      const txt = new TextDecoder('utf-8').decode(new Uint8Array(atob(res.data.b64).split('').map(c => c.charCodeAt(0)))).replace(/^﻿/, '');
      const lines = parseCsv(txt).slice(0, 31);
      m.body.innerHTML = `<p class="small muted mb-16">Pratonton 30 baris pertama.</p><div class="tbl-wrap inset"><table class="tbl"><thead><tr>${(lines[0] || []).map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${lines.slice(1).map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else m.body.innerHTML = `<div class="empty"><span class="tile tile--success">${ic('fileSheet', 'ic--lg')}</span><p class="mt-16"><b>${esc(res.data.nama)}</b></p><p>Fail Excel (.xlsx) sedia dimuat turun. Salinan Google Sheets asal juga tersimpan dalam Drive.</p></div>`;
  }).catch(e => { m.body.innerHTML = `<div class="alert alert--danger">${ic('alert')}<span>${esc(e.message)}</span></div>`; });
}
function parseCsv(t) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

// ════════ 16. ADMIN: TETAPAN ════════
function renderTetapan() {
  if (!S.adm.tt) {
    $('#ttBody').innerHTML = skel(8, 40);
    api('admin.tetapan').then(res => { if (!res.success) return toast(res.message, 'error'); S.adm.tt = res.data; if (S.view === 'tetapan') renderTetapan(); }).catch(e => toast(e.message, 'error'));
    return;
  }
  const t = S.adm.tt, v = k => t.tetapan[k] ? t.tetapan[k].nilai : '', h = k => t.tetapan[k] ? t.tetapan[k].ket : '';
  const num = (k, l, min, max) => `<div class="field"><label for="tt_${k}">${l}</label><input class="input" type="number" id="tt_${k}" min="${min}" max="${max}" value="${esc(v(k))}"><div class="hint">${esc(h(k))}</div></div>`;
  $('#ttBody').innerHTML = `<div class="pf-sec"><div class="pf-sec-h"><h3>Identiti &amp; Sasaran</h3></div>
      <div class="grid-2"><div class="field"><label for="tt_NamaKumpulan">Nama Kumpulan</label><input class="input" id="tt_NamaKumpulan" maxlength="60" value="${esc(v('NamaKumpulan'))}"><div class="hint">${esc(h('NamaKumpulan'))}</div></div>
      <div class="field"><label for="tt_ZonMasa">Zon Masa</label><input class="input" id="tt_ZonMasa" value="${esc(v('ZonMasa'))}"><div class="hint">${esc(h('ZonMasa'))}</div></div>
      ${num('Sasaran', 'Sasaran Bulanan (%)', 1, 100)}${num('SasaranMinima', 'Sasaran Minima Harian (%)', 1, 100)}</div></div>
    <div class="pf-sec"><div class="pf-sec-h"><h3>Emel Peringatan Mingguan</h3><span class="muted small">Kuota emel baki hari ini: <b>${t.kuotaEmel}</b></span></div>
      <div class="grid-2"><div class="field"><label for="tt_HariEmel">Hari Penghantaran</label><select class="select" id="tt_HariEmel">${HARI.map((d, i) => `<option value="${i}" ${String(i) === String(v('HariEmel')) ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label for="tt_JamEmel">Jam Penghantaran</label><select class="select" id="tt_JamEmel">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${String(i) === String(v('JamEmel')) ? 'selected' : ''}>${pad(i)}:00</option>`).join('')}</select></div>
      <div class="field" style="grid-column:1/-1"><label for="tt_AppUrl">URL Frontend (GitHub Pages) untuk Pautan Emel</label><input class="input" id="tt_AppUrl" type="url" value="${esc(v('AppUrl') || frontUrl())}" placeholder="https://nama.github.io/mutabaah-amal/"><div class="hint">${v('AppUrl') ? esc(h('AppUrl')) : 'Dicadangkan daripada alamat halaman ini — klik Simpan Tetapan untuk mengesahkan.'}</div></div></div></div>
    <div class="pf-sec"><div class="pf-sec-h"><h3>Akaun &amp; Sesi</h3></div>
      <div class="toggle-card mb-16"><span class="tile">${ic('userPlus')}</span><div><b>Benarkan pendaftaran sendiri</b><small>Ahli baharu boleh mendaftar melalui pautan aplikasi</small></div><label class="switch"><input type="checkbox" id="tt_PendaftaranDibuka" ${String(v('PendaftaranDibuka')).toUpperCase() !== 'TIDAK' ? 'checked' : ''} aria-label="Benarkan pendaftaran"><span></span></label></div>
      <div class="grid-2">${num('HadAhli', 'Had Bilangan Ahli', 1, 5000)}${num('HariTidakAktif', 'Ambang Pemantauan (hari)', 1, 60)}${num('SesiJam', 'Sesi Tamat Selepas (jam tanpa aktiviti)', 1, 168)}${num('SesiIngatHari', '"Ingat Sesi Saya" (hari)', 1, 90)}${num('HadLaporanBulanan', 'Had Laporan Sebulan', 1, 500)}</div></div>
    <div class="note">${ic('info')}<div><b>URL API (Apps Script):</b> <span class="small" style="word-break:break-all">${esc(t.execUrl || GAS_URL || '—')}</span> <button class="link" data-act="copy" data-v="${esc(t.execUrl || GAS_URL)}">Salin</button><br><span class="small">Versi backend ${esc(t.versi)} · frontend ${esc((window.APP_CONFIG && APP_CONFIG.VERSI) || '')}. Rahsia (SESSION_SECRET, ID fail) disimpan dalam Script Properties dan tidak dipaparkan di sini.</span></div></div>
    <div class="pf-actions mt-24"><button class="btn btn-ghost" data-act="tt-reset">Batal</button><button class="btn btn-primary" data-act="tt-save" id="ttSave">Simpan Tetapan</button></div>`;
}
/** Alamat frontend semasa (tanpa hash/query) — cadangan untuk AppUrl. */
function frontUrl() { return /^https:/.test(location.href) ? location.origin + location.pathname.replace(/index\.html$/, '') : ''; }
function saveTetapan() {
  const keys = ['NamaKumpulan', 'ZonMasa', 'Sasaran', 'SasaranMinima', 'HariEmel', 'JamEmel', 'AppUrl', 'HadAhli', 'HariTidakAktif', 'SesiJam', 'SesiIngatHari', 'HadLaporanBulanan'];
  const t = {}; keys.forEach(k => { const el = $('#tt_' + k); if (el) t[k] = el.value.trim(); });
  t.PendaftaranDibuka = $('#tt_PendaftaranDibuka').checked ? 'YA' : 'TIDAK';
  const btn = $('#ttSave'); btnBusy(btn, true, 'Menyimpan…');
  api('admin.tetapan.simpan', { tetapan: t }).then(res => {
    btnBusy(btn, false);
    if (!res.success) return toast(res.message, 'error');
    S.cfg = res.data.cfg; saveBootSoon(); S.adm.tt = null; S.adm.db.cache = {}; renderTetapan(); toast(res.message, 'success');
  }).catch(e => { btnBusy(btn, false); toast(e.message, 'error'); });
}
