/* 智能投放中台 · 日报页接去哪儿真实数据，月维度页保留演示数据 */

// ---------- 去哪儿日报（真实数据，来自 qunar-data.js）----------
const QD = (typeof window !== 'undefined' && window.QUNAR_DAILY) ? window.QUNAR_DAILY : null;
const qState = { group: '商店', month: 'all', day: 'all', slot: '全部' };

const Q_COLS = [
  { key: 'date', label: '日期', type: 'text' },
  { key: 'cost', label: '消耗', type: 'money' },
  { key: 'show', label: '展示', type: 'num' },
  { key: 'click', label: '点击', type: 'num' },
  { key: 'download', label: '下载', type: 'num' },
  { key: 'click_rate', label: '点击率', type: 'pct' },
  { key: 'download_cost', label: '下载成本', type: 'money' },
  { key: 'activate', label: '激活', type: 'num' },
  { key: 'activate_rate', label: '激活率', type: 'pct' },
  { key: 'activate_cost', label: '激活成本', type: 'money' },
  { key: 'pay', label: '付费', type: 'num' },
  { key: 'pay_cost', label: '付费成本', type: 'money' },
  { key: 'register', label: '注册', type: 'num' },
];
const nfQ = new Intl.NumberFormat('zh-CN');
const qNum = v => nfQ.format(Math.round(v || 0));
const qMoney = v => '¥' + nfQ.format(Math.round(v || 0));
const qPct = v => ((v || 0) * 100).toFixed(2) + '%';

function qSlots(group) {
  const slots = ((QD && QD.slots_by_group) || {})[group] || [];
  return slots.filter(s => s !== '商店'); // 过滤掉脏数据里的孤立"商店"槽
}
function qMonths() {
  if (!QD || !QD.meta) return [];
  const [y1, m1] = (QD.meta.date_min || '2026-01-01').slice(0, 7).split('-').map(Number);
  const [y2, m2] = (QD.meta.date_max || '2026-12-01').slice(0, 7).split('-').map(Number);
  const out = []; let y = y1, m = m1;
  while (y < y2 || (y === y2 && m <= m2)) {
    out.push(y + '-' + String(m).padStart(2, '0'));
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return out.reverse();
}

// 按 (日期, 资源位) 生成行：合计行(日) + 各资源位子行
function qBuildRows() {
  if (!QD) return [];
  const sel = QD.daily.filter(r =>
    r.group === qState.group &&
    (qState.day && qState.day !== 'all'
      ? String(r.date).slice(0, 10) === qState.day
      : (qState.month === 'all' || String(r.date).startsWith(qState.month))));
  const byDate = {};
  sel.forEach(r => {
    if (qState.slot !== '全部' && r.slot !== qState.slot) return;
    const d = r.date;
    const a = byDate[d] || (byDate[d] = {});
    const t = a['__total'] || (a['__total'] = { date: d, show: 0, click: 0, cost: 0, download: 0, activate: 0, register: 0, pay: 0, pay_j: 0 });
    ['show', 'click', 'cost', 'download', 'activate', 'register', 'pay', 'pay_j'].forEach(k => { t[k] += Number(r[k] || 0); });
    if (qState.slot === '全部') {
      const s = a[r.slot] || (a[r.slot] = { date: d, slot: r.slot, show: 0, click: 0, cost: 0, download: 0, activate: 0, register: 0, pay: 0, pay_j: 0 });
      ['show', 'click', 'cost', 'download', 'activate', 'register', 'pay', 'pay_j'].forEach(k => { s[k] += Number(r[k] || 0); });
    }
  });
  const rows = [];
  Object.keys(byDate).sort().forEach(d => {
    const a = byDate[d];
    const derive = o => {
      o.click_rate = o.show ? o.click / o.show : 0;
      o.download_cost = o.download ? o.cost / o.download : 0;
      o.activate_rate = o.download ? o.activate / o.download : 0;
      o.activate_cost = o.activate ? o.cost / o.activate : 0;
      o.pay_cost = o.pay ? o.cost / o.pay : 0;
      return o;
    };
    const total = derive(a['__total']);
    total.isTotal = true; total.resource = '合计';
    rows.push(total);
    if (qState.slot === '全部') {
      Object.keys(a).filter(k => k !== '__total').sort().forEach(slot => {
        const sub = derive(a[slot]);
        sub.isSub = true; sub.resource = slot;
        rows.push(sub);
      });
    }
  });
  return rows;
}

function qFmt(col, row) {
  const v = row[col.key];
  switch (col.type) {
    case 'money': return qMoney(v);
    case 'num': return qNum(v);
    case 'pct': return qPct(v);
    default: return v;
  }
}

function renderQunarTable() {
  const rows = qBuildRows();
  document.getElementById('qunarTableHead').innerHTML = Q_COLS.map(c => `<th>${c.label}</th>`).join('');
  document.getElementById('qunarTableBody').innerHTML = rows.length
    ? rows.map(r => '<tr class="' + (r.isTotal ? 'day-total' : (r.isSub ? 'slot-sub' : '')) + '">' +
        Q_COLS.map((c, i) => {
          if (i === 0) return `<td><b>${r.date}</b>${r.resource && r.resource !== '合计' ? ' · ' + r.resource : (r.isTotal ? ' · 合计' : '')}</td>`;
          return `<td>${qFmt(c, r)}</td>`;
        }).join('') + '</tr>').join('')
    : `<tr><td colspan="${Q_COLS.length}" style="text-align:center;color:#9aa3b2;padding:24px">没有匹配的日报数据</td></tr>`;
  const scopeLabel = qState.day && qState.day !== 'all' ? qState.day : qState.month;
  document.getElementById('qunarRowCount').textContent = `共 ${rows.length} 行 · ${qState.group} · ${scopeLabel} · ${qState.slot}`;
  document.getElementById('qunarTableTitle').textContent = `${qState.group}日报明细`;
}

function renderQunarKpis() {
  const rows = qBuildRows().filter(r => r.isTotal);
  const sum = k => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const kpis = [
    ['消耗合计', qMoney(sum('cost')), '元 · ' + rows.length + ' 天'],
    ['展示合计', qNum(sum('show')), '次'],
    ['激活合计', qNum(sum('activate')), '次'],
    ['付费合计', qNum(sum('pay')), '次'],
  ];
  document.getElementById('qunarKpis').className = 'daily-kpis';
  document.getElementById('qunarKpis').innerHTML = kpis.map(([l, v, m]) =>
    `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-meta">${m}</div></div>`).join('');
}

function renderQunarChart() {
  const rows = qBuildRows().filter(r => r.isTotal);
  const el = document.getElementById('qunarChart');
  if (!rows.length) { el.innerHTML = '<div style="color:#9aa3b2;padding:40px;text-align:center">暂无数据</div>'; return; }
  const W = 760, H = 240, L = 56, R = 52, T = 18, B = 40;
  const pw = W - L - R, ph = H - T - B;
  const maxCost = Math.max(...rows.map(r => r.cost)) || 1;
  const maxAct = Math.max(...rows.map(r => r.activate)) || 1;
  const band = pw / rows.length;
  const bw = Math.max(3, Math.min(26, band * 0.6));
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;
  for (let i = 0; i <= 4; i++) {
    const y = T + ph - ph * i / 4;
    svg += `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#eef0f4" stroke-width="1"/>`;
    svg += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#9aa3b2">${Math.round(maxCost * i / 4 / 1000)}k</text>`;
    svg += `<text x="${W - R + 8}" y="${y + 4}" font-size="10" fill="#9aa3b2">${Math.round(maxAct * i / 4)}</text>`;
  }
  const pts = [];
  rows.forEach((r, i) => {
    const cx = L + band * i + band / 2;
    const h = ph * (r.cost / maxCost);
    const y = T + ph - h;
    svg += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="2" fill="#4a78f5"/>`;
    if (rows.length <= 20) svg += `<text x="${cx}" y="${T + ph + 16}" text-anchor="middle" font-size="9" fill="#9aa3b2">${r.date.slice(5)}</text>`;
    const ay = T + ph - ph * (r.activate / maxAct);
    pts.push([cx, ay]);
  });
  svg += `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#e88a1a" stroke-width="1.8"/>`;
  pts.forEach(p => { svg += `<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="#e88a1a"/>`; });
  svg += '</svg>';
  el.innerHTML = svg;
  const scopeText = qState.day && qState.day !== 'all' ? ` · ${qState.day}` : '';
  document.getElementById('qunarChartSub').textContent = `${qState.group}${scopeText} · 按日消耗（柱）/ 激活（线） · ${rows.length} 天`;
}

function renderQunarAll() {
  if (!QD) {
    document.getElementById('qunarTableBody').innerHTML = '<tr><td colspan="14" style="text-align:center;padding:30px;color:#d94a4a">未找到 qunar-data.js，请先运行 account-hub/tools/aggregate_qunar.py 生成数据</td></tr>';
    return;
  }
  renderQunarKpis();
  renderQunarChart();
  renderQunarTable();
  const filled = (QD.meta && QD.meta.vivo_filled_dates) || [];
  const fillNote = filled.length ? ` · VIVO补数: ${filled.slice(-3).join(', ')}（付费J为0）` : '';
  document.getElementById('qunarDataSource').textContent =
    `${QD.meta ? QD.meta.date_min + ' ~ ' + QD.meta.date_max : ''} · ${QD.meta ? QD.meta.total_rows : 0} 行原始数据${fillNote}`;
}

function initQunar() {
  if (!QD) return;
  const mSel = document.getElementById('qunarMonth');
  mSel.innerHTML = '<option value="all">全部月份</option>' + qMonths().map(m => `<option value="${m}">${m}</option>`).join('');
  mSel.value = 'all';
  const dayInput = document.getElementById('qunarDay');
  if (dayInput && QD && QD.meta) {
    if (QD.meta.date_min) dayInput.min = QD.meta.date_min;
    if (QD.meta.date_max) dayInput.max = QD.meta.date_max;
  }
  const sSel = document.getElementById('qunarSlot');
  const fillSlots = () => {
    const slots = qSlots(qState.group);
    sSel.innerHTML = '<option value="全部">全部资源位</option>' + slots.map(s => `<option value="${s}">${s}</option>`).join('');
    sSel.value = '全部'; qState.slot = '全部';
  };
  fillSlots();

  document.getElementById('qunarGroupTabs').addEventListener('click', e => {
    const b = e.target.closest('.seg');
    if (!b) return;
    document.querySelectorAll('#qunarGroupTabs .seg').forEach(x => x.classList.toggle('active', x === b));
    qState.group = b.dataset.group;
    fillSlots();
    renderQunarAll();
  });
  mSel.addEventListener('change', e => {
    qState.month = e.target.value;
    if (qState.day && qState.day !== 'all') { qState.day = 'all'; dayInput.value = ''; }
    renderQunarAll();
  });
  dayInput.addEventListener('change', e => { qState.day = e.target.value || 'all'; renderQunarAll(); });
  document.getElementById('qunarDayClear').addEventListener('click', () => {
    qState.day = 'all'; dayInput.value = ''; renderQunarAll();
  });
  sSel.addEventListener('change', e => { qState.slot = e.target.value; renderQunarAll(); });
  document.getElementById('qunarDownloadBtn').addEventListener('click', () => {
    const rows = qBuildRows();
    const lines = [Q_COLS.map(c => c.label).join(',')];
    rows.forEach(r => lines.push(Q_COLS.map(c => {
      let v = r[c.key] ?? '';
      if (c.type === 'pct') v = ((v || 0) * 100).toFixed(2) + '%';
      return '"' + String(v).replace(/"/g, '""') + '"';
    }).join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const scopeName = qState.day && qState.day !== 'all' ? qState.day : qState.month;
    a.download = `去哪儿_${qState.group}日报_${scopeName}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  renderQunarAll();
}

// ==================== 去哪儿周报分析（真实数据）====================
const QW = (typeof window !== 'undefined' && window.QUNAR_WEEKLY) ? window.QUNAR_WEEKLY : null;
const QWRD = (typeof window !== 'undefined' && window.QUNAR_WEEKLY_RETURN_DIMS) ? window.QUNAR_WEEKLY_RETURN_DIMS : null;
const wState = { group: 'shop', week: 0 };
function curWeek() {
  if (!QW) return null;
  const weeks = QW.weeks || [];
  return weeks[wState.week] || weeks[0] || null;
}
const nfW = new Intl.NumberFormat('zh-CN');
const wInt = v => nfW.format(Math.round(v || 0));
const wMoney = v => '¥' + nfW.format(Math.round(v || 0));
const wBidMoney = v => '¥' + Number(v || 0).toFixed(2);   // 出价金额精确到小数点后两位
const wPct = v => ((v || 0) * 100).toFixed(2) + '%';
const wWan = v => (Number(v || 0) / 10000).toFixed(2) + 'w';

// 板块定义：每个板块 = {no,title,dim, cols:[{k,label,fmt}], note}
// fmt: money / wan / int / pct / ratio(环比，带颜色)
const SHOP_SECTIONS = [
  { no: '一', title: '整体数据（两周对比）', dim: 'overview',
    cols: [['cost','消耗','wan'],['show','展示','int'],['download','下载','int'],['activate','激活','int'],['register','注册','int'],['pay','付费','int'],['cpa','CPA(激活成本)','money'],['pay_cost','付费成本','money']],
    note: '口径：商店整体（分发+搜索）。消耗环比见每行末列。' },
  { no: '二', title: '按出价模型 / 版位（分发 · 搜索）', dim: 'slot',
    cols: [['cost','消耗','wan'],['show','展示','int'],['download','下载','int'],['activate','激活','int'],['cpa','CPA','money'],['download_rate','下载率','pct'],['activate_rate','激活率','pct']],
    note: '分发与搜索对比：本周搜索 CPA 优于分发时，关注搜索放量。' },
  { no: '三', title: '按定向人群', dim: 'target',
    cols: [['cost','消耗','wan'],['show','展示','int'],['activate','激活','int'],['cpa','CPA','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '通投/旅游出行意向/购机等人群成本对比，关停高成本尾部人群。' },
  { no: '四', title: '极速唤新', dim: 'jisuxinhuan',
    cols: [['cost','消耗','wan'],['show','展示','int'],['download','下载','int'],['activate','激活','int'],['cpa','CPA','money'],['pay_cost','付费成本','money']],
    note: '极速唤新 vs 常规计划，观察 nobid 开启后的挤压效应。' },
  { no: '五', title: '单付费：常规 vs 高峰时段提价（含环比）', dim: 'peak',
    cols: [['cost','消耗','wan'],['show','展示','int'],['activate','激活','int'],['cpa','CPA','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '常规计划与高峰时段提价计划的 CPA / 付费成本对比及环比。' },
  { no: '六', title: '新增权益资源（词包/文案/搜索三图/搜索提词/富媒体大三图）', dim: 'right_collect',
    cols: [['cost','消耗','wan'],['show','展示','int'],['download','下载','int'],['activate','激活','int'],['cpa','CPA','money'],['pay_cost','付费成本','money']],
    note: '常规账户权益资源，观察当日 CAC 是否优于考核线。' },
];
const NON_SECTIONS = [
  { no: '一', title: '非商店整体数据概览', dim: 'overview',
    cols: [['cost','消耗','wan'],['show','展示','int'],['click','点击','int'],['download','下载','int'],['activate','返数激活','int'],['register','注册','int'],['pay','账户付费','int'],['pay_cost','付费成本','money']],
    note: '口径：非商店整体。返数类指标（新客/付费）来自客户提供数据。' },
  { no: '二', title: '分账户数据', dim: 'account',
    cols: [['cost','消耗','wan'],['show','展示','int'],['activate','激活','int'],['cpa','激活成本','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: 'qunaeer 为主账户，占比约 89%，是效率核心观察对象。' },
  { no: '三', title: '素材版位数据（视频 / 图片）', dim: 'creative_form',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['show','展示','int'],['activate','激活','int'],['cpa','激活成本','money'],['pay_cost','付费成本','money']],
    note: '视频为主承接规格；图片版位小样本观察。' },
  { no: '四', title: '分业务线（活动 / 机票 / 酒店）', dim: 'biz',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['activate','激活','int'],['cpa','激活成本','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '机票通常是消耗主体，优先筛查其后段付费成本。' },
  { no: '五', title: '分素材类型（混剪/微动/图片/真人/AI/组合）', dim: 'creative_type',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['activate','激活','int'],['cpa','激活成本','money'],['pay_cost','付费成本','money']],
    note: '混剪通常为主素材类型，保留高效组合。' },
  { no: '六', title: '出价模型（激活 / 付费）', dim: 'model',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['activate','激活','int'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '付费模型是新客效率主口径；激活模型样本不足时单独观察。' },
  { no: '七', title: '人群定向（通投/购机2~4.5k/购机2k以下/旅游出行意向/近7天）', dim: 'target',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['activate','激活','int'],['cpa','激活成本','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '按广告层级全量统计（含测试计划）。' },
  { no: '八', title: '高峰时段计划对比', dim: 'peak',
    cols: [['cost','消耗','wan'],['show','展示','int'],['activate','激活','int'],['cpa','激活成本','money'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '高峰时段计划 vs 常规计划，控制变量验证双成本改善。' },
  { no: '九', title: '素材测试数据分析', dim: 'test',
    cols: [['cost','消耗','wan'],['cost_share','消耗占比','pct'],['show','展示','int'],['activate','激活','int'],['pay','付费','int'],['pay_cost','付费成本','money']],
    note: '素材测试计划单独观察，对比整体的新客/付费成本。' },
];

function wFmt(fmt, v, row, totalCost) {
  switch (fmt) {
    case 'wan': return wWan(v);
    case 'money': return wMoney(v);
    case 'int': return wInt(v);
    case 'pct': return wPct(v);
    case 'cost_share': return wPct(totalCost ? v / totalCost : 0);
    default: return v ?? '-';
  }
}
function wDelta(cur, prev) {
  if (!prev) return cur ? '<span class="wk-up">新增</span>' : '<span>—</span>';
  const r = (cur - prev) / Math.abs(prev);
  const cls = r >= 0 ? 'wk-up' : 'wk-down';
  const sign = r >= 0 ? '+' : '';
  return `<span class="${cls}">${sign}${(r * 100).toFixed(1)}%</span>`;
}

function renderWeeklySection(sec, payload) {
  const dim = payload.dimensions[sec.dim];
  if (!dim) return '';
  const cur = dim.current || [], prev = dim.previous || [];
  const prevMap = {};
  prev.forEach(r => prevMap[r.key] = r);
  const totalCost = cur.reduce((s, r) => s + (r.cost || 0), 0);
  // 合并：以本周为主，补上仅有上周的项
  const keys = [];
  cur.forEach(r => keys.push(r.key));
  prev.forEach(r => { if (!keys.includes(r.key)) keys.push(r.key); });
  const header = sec.cols.map(c => `<th>${c[1]}</th>`).join('') + '<th>消耗环比</th>';
  const body = keys.map(k => {
    const c = cur.find(r => r.key === k) || {};
    const p = prevMap[k] || {};
    const cells = sec.cols.map(col => `<td>${wFmt(col[2], c[col[0]], c, totalCost)}</td>`).join('');
    const delta = wDelta(c.cost || 0, p.cost || 0);
    return `<tr><td><b>${k}</b></td>${cells}<td>${delta}</td></tr>`;
  }).join('');
  return `<section class="card wk-section">
    <div class="card-head"><div class="wk-sec-title"><span class="wk-sec-no">${sec.no}、</span>${sec.title}</div></div>
    <div class="table-scroll"><table class="data-table wk-table">
      <thead><tr><th>维度</th>${header}</tr></thead>
      <tbody>${body || '<tr><td colspan="9" style="text-align:center;color:#9aa3b2;padding:16px">暂无数据</td></tr>'}</tbody>
    </table></div>
    <div class="wk-note">${sec.note}</div>
  </section>`;
}

function renderWeeklyTop5(payload) {
  const cur = payload.top5.current || [], prev = payload.top5.previous || [];
  const prevMap = {};
  prev.forEach((r, i) => prevMap[r.name] = r);
  const total = (payload.dimensions.overview.current[0] || {}).cost || 0;
  const body = cur.map((r, i) => {
    const share = total ? (r.cost / total * 100).toFixed(1) + '%' : '-';
    const p = prevMap[r.name];
    const delta = p ? wDelta(r.cost, p.cost) : '<span class="wk-up">新</span>';
    return `<tr><td>${i + 1}</td><td><b>${r.name}</b></td><td>${wMoney(r.cost)}</td><td>${share}</td><td>${wInt(r.activate)}</td><td>${wInt(r.pay)}</td><td>${wMoney(r.pay_cost)}</td><td>${delta}</td></tr>`;
  }).join('');
  return `<section class="card wk-section">
    <div class="card-head"><div class="wk-sec-title"><span class="wk-sec-no">十、</span>本周 Top5 素材</div></div>
    <div class="table-scroll"><table class="data-table wk-table">
      <thead><tr><th>#</th><th>素材</th><th>消耗</th><th>消耗占比</th><th>激活</th><th>付费</th><th>付费成本</th><th>消耗环比</th></tr></thead>
      <tbody>${body || '<tr><td colspan="8" style="text-align:center;padding:16px">暂无数据</td></tr>'}</tbody>
    </table></div>
    <div class="wk-note">按消耗排序。占全量比例基于本周非商店总消耗。</div>
  </section>`;
}

// 各维度结合返数的对比大表
function renderWeeklyRetDims(g) {
  if (!QWRD || !QWRD[g]) return '';
  const isShop = g === 'shop';
  const cols = isShop
    ? [['cost','消耗','wan'],['ra','返数激活量','int'],['__cpa','返数激活成本','money'],
       ['t0','当日新客量','int'],['__t0cac','当日cac','money'],['total','总新客量','int'],
       ['__tcac','总cac','money'],['activate','账户激活量','int'],['__actcost','账户激活成本','money'],
       ['pay','账户付费量','int'],['__paycost','账户付费成本','money']]
    : [['cost','消耗','wan'],['ra','返数激活量','int'],['__cpa','返数激活成本','money'],
       ['t0','当日新客量','int'],['__t0cac','当日新客成本','money'],['activate','账户激活量','int'],
       ['__actcost','账户激活成本','money'],['pay','账户付费量','int'],['__paycost','账户付费成本','money']];
  const derive = (v) => {
    const o = Object.assign({}, v || {}); const c = o.cost || 0;
    o.__cpa = o.ra ? c / o.ra : 0; o.__t0cac = o.t0 ? c / o.t0 : 0;
    o.__tcac = o.total ? c / o.total : 0; o.__actcost = o.activate ? c / o.activate : 0;
    o.__paycost = o.pay ? c / o.pay : 0; return o;
  };
  const fmtCell = (t, v) => {
    v = v || 0;
    if (t === 'wan') return wWan(v);
    if (t === 'money') return v ? '¥' + nfW.format(Math.round(v)) : '-';
    return v ? wInt(v) : '-';
  };
  const head = '<th>维度</th><th>周期</th>' + cols.map(c=>`<th>${c[1]}</th>`).join('');
  let body = '';
  Object.keys(QWRD[g]).forEach(dim => {
    const tbl = QWRD[g][dim];
    if (!tbl.rows || !tbl.rows.length) return;
    body += `<tr><td colspan="${cols.length+2}" style="background:#d9e2f3;color:#1f3864;font-weight:700;text-align:left">【${tbl.title || dim}】</td></tr>`;
    tbl.rows.forEach(item => {
      const cur = derive(item.cur), prev = derive(item.prev);
      [['本周',cur,'',false],['上周',prev,'',false],['环比',null,'',true]].forEach(([lbl, src, , isDelta]) => {
        let cells;
        if (isDelta) {
          cells = cols.map(([k]) => {
            const cp = derive(item.cur)[k] || 0, pp = derive(item.prev)[k] || 0;
            return pp ? wDelta(cp, pp) : (cp ? '<span class="wk-up">新增</span>' : '—');
          }).join('');
        } else {
          cells = cols.map(([k,,t])=>`<td>${fmtCell(t, src[k])}</td>`).join('');
        }
        body += `<tr><td>${isDelta?'':(item.key)}</td><td>${lbl}</td>${cells}</tr>`;
      });
    });
  });
  return `<section class="card wk-section"><div class="card-head"><div class="wk-sec-title">各维度结合返数分析（本周 / 上周 / 环比）</div></div>`+
    `<div class="table-scroll"><table class="data-table wk-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`+
    `<div class="wk-note">返数激活成本=消耗/返数激活；当日cac(当日新客成本)=消耗/当日新客；总cac=消耗/总新客（分母为该维度当周消耗）。商店返数来自「商店分计划转化数据」，非商店来自「非商-后端转化」。</div></section>`;
}

function renderWeekly() {
  if (!QW) {
    document.getElementById('weeklySections').innerHTML = '<div class="card" style="padding:30px;color:#d94a4a">未找到 qunar-weekly.js，请先运行 account-hub/tools/aggregate_weekly.py 生成数据</div>';
    return;
  }
  const wk = curWeek();
  if (!wk) {
    document.getElementById('weeklySections').innerHTML = '<div class="card" style="padding:30px;color:#d94a4a">未找到周报数据</div>';
    return;
  }
  const payload = wState.group === 'shop' ? wk.shop : wk.nonshop;
  const sections = wState.group === 'shop' ? SHOP_SECTIONS : NON_SECTIONS;
  const m = wk.meta;
  document.getElementById('weeklyRange').textContent =
    `本周 ${m.current.start} ~ ${m.current.end}　vs　上周 ${m.previous.start} ~ ${m.previous.end}　·　数据源：${m.source}`;

  // KPI：本周 vs 上周
  const curOv = (payload.dimensions.overview.current[0] || {});
  const prevOv = (payload.dimensions.overview.previous[0] || {});
  const kpis = [
    ['本周消耗', wWan(curOv.cost), wDelta(curOv.cost || 0, prevOv.cost || 0) + ' vs 上周'],
    ['本周激活', wInt(curOv.activate), wDelta(curOv.activate || 0, prevOv.activate || 0) + ' vs 上周'],
    ['本周下载', wInt(curOv.download), wDelta(curOv.download || 0, prevOv.download || 0) + ' vs 上周'],
    ['CPA / 付费成本', wMoney(curOv.cpa || curOv.pay_cost), wState.group === 'shop' ? '激活成本' : '付费成本 ' + wMoney(curOv.pay_cost)],
  ];
  const kbox = document.getElementById('weeklyKpis');
  kbox.className = 'kpi-grid';
  kbox.innerHTML = kpis.map(([l, v, meta]) =>
    `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div><div class="kpi-meta">${meta}</div></div>`).join('');

  // 客户返数四维度
  const ret = payload.retail || {}, rc = ret.current || {}, rp = ret.previous || {};
  const hasRet = (rc.cost || 0) > 0 || (rc.ret_act || 0) > 0;
  const retItems = [['ret_act','返数激活数','int'],['ret_act_cost','返数激活成本','money'],['new_cust','当日新客量','int'],['new_cust_cost','当日新客成本','money']];
  let retHtml = `<section class="card wk-section"><div class="card-head"><div class="wk-sec-title">客户返数核心指标${hasRet ? '' : ' <span style="font-size:11px;color:#b26a00">（本周暂无返数，待客户周日更新）</span>'}</div></div>`;
  retHtml += '<div class="table-scroll"><table class="data-table wk-table"><thead><tr><th>指标</th><th>本周</th><th>上周</th><th>环比</th></tr></thead><tbody>';
  retItems.forEach(([k, label, fmt]) => {
    const cv = rc[k] ?? 0, pv = rp[k] ?? 0;
    const showV = hasRet ? (fmt === 'money' ? wMoney(cv) : wInt(cv)) : '—';
    const showP = (pv || 0) > 0 ? (fmt === 'money' ? wMoney(pv) : wInt(pv)) : '—';
    const delta = (hasRet && pv) ? wDelta(cv, pv) : '—';
    retHtml += `<tr><td>${label}</td><td>${showV}</td><td>${showP}</td><td>${delta}</td></tr>`;
  });
  retHtml += '</tbody></table></div></section>';

  let html = retHtml + renderWeeklyRetDims(wState.group) + sections.map(s => renderWeeklySection(s, payload)).join('');
  if (wState.group === 'nonshop') html += renderWeeklyTop5(payload);
  document.getElementById('weeklySections').innerHTML = html;
}

function initWeekly() {
  if (!QW) return;
  // 周次下拉：由近到远
  const sel = document.getElementById('weeklyWeekSelect');
  if (sel && QW.weeks) {
    sel.innerHTML = QW.weeks.map((w, i) => {
      const m = w.meta;
      const label = `${m.current.start} ~ ${m.current.end}（对比 ${m.previous.start} ~ ${m.previous.end}）`;
      return `<option value="${i}">${i === 0 ? '最新 · ' : ''}${label}</option>`;
    }).join('');
    sel.addEventListener('change', () => { wState.week = parseInt(sel.value, 10) || 0; renderWeekly(); });
  }
  document.getElementById('weeklyGroupTabs').addEventListener('click', e => {
    const b = e.target.closest('.seg');
    if (!b) return;
    document.querySelectorAll('#weeklyGroupTabs .seg').forEach(x => x.classList.toggle('active', x === b));
    wState.group = b.dataset.group;
    renderWeekly();
  });
  document.getElementById('weeklyDownloadBtn').addEventListener('click', () => {
    const wk = curWeek();
    const payload = wState.group === 'shop' ? wk.shop : wk.nonshop;
    const sections = wState.group === 'shop' ? SHOP_SECTIONS : NON_SECTIONS;
    const lines = [];
    sections.forEach(sec => {
      const dim = payload.dimensions[sec.dim];
      if (!dim) return;
      lines.push(['板块', sec.title].join(','));
      lines.push(['维度'].concat(sec.cols.map(c => c[1])).concat(['消耗环比']).join(','));
      const prevMap = {}; (dim.previous || []).forEach(r => prevMap[r.key] = r);
      const totalCost = (dim.current || []).reduce((s, r) => s + (r.cost || 0), 0);
      (dim.current || []).forEach(r => {
        const cells = sec.cols.map(col => {
          let v = r[col[0]] ?? '';
          if (col[2] === 'pct') v = (v * 100).toFixed(2) + '%';
          if (col[2] === 'cost_share') v = (totalCost ? v / totalCost * 100 : 0).toFixed(2) + '%';
          return '"' + String(v).replace(/"/g, '""') + '"';
        });
        const p = prevMap[r.key];
        const ratio = p && p.cost ? ((r.cost - p.cost) / Math.abs(p.cost) * 100).toFixed(1) + '%' : '';
        lines.push(['"' + r.key + '"'].concat(cells).concat([ratio]).join(','));
      });
      lines.push('');
    });
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `去哪儿_${wState.group === 'shop' ? '商店' : '非商店'}周报.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  renderWeekly();
}

// ---------- 去哪儿时报 ----------
const QH = (typeof window !== 'undefined' && window.QUNAR_HOURLY) ? window.QUNAR_HOURLY : null;
const QHS = (typeof window !== 'undefined' && window.QUNAR_HOURLY_SNAPSHOTS) ? window.QUNAR_HOURLY_SNAPSHOTS : null;
const QB = (typeof window !== 'undefined' && window.QUNAR_BALANCE) ? window.QUNAR_BALANCE : null;
const hState = { node: '12', source: 'live' };
const H_COLS = [
  ['show','曝光量','int'],['download','下载量','int'],['spent','消耗金额','money'],
  ['click','点击量','int'],['download_rate','下载率','pct'],['download_cost','下载成本','money'],
  ['activate','激活量','int'],['activate_cost','激活成本','money'],['activate_rate','激活率','pct'],
  ['pay','付费量','int'],['pay_cost','付费成本','money'],
];
function hCell(fmt, v) {
  if (fmt === 'money') return wMoney(v);
  if (fmt === 'pct') return wPct(v);
  return wInt(v);
}
function hDeltaCell(d) {
  if (d === null || d === undefined) return '—';
  if (typeof d !== 'number' || isNaN(d)) return '—';
  const cls = d >= 0 ? 'wk-up' : 'wk-down';
  return `<span class="${cls}">${d >= 0 ? '+' : ''}${(d * 100).toFixed(2)}%</span>`;
}
function hBlock2(title, headers, rowsHtml) {
  return `<section class="card wk-section"><div class="card-head"><div class="wk-sec-title">${title}</div></div>
    <div class="table-scroll"><table class="data-table wk-table">
      <thead><tr>${headers.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody>
    </table></div></section>`;
}
function renderHourly() {
  const box = document.getElementById('hourlySections');
  const node = hState.node;
  if (!QH && !QHS) { box.innerHTML = '<div class="card" style="padding:30px;color:#d94a4a">未找到时报数据文件，请先运行 aggregate_hourly.py</div>'; return; }
  let m, nd, snapNote = '';
  let snap = null;
  if (hState.source && hState.source !== 'live' && QHS) {
    const [d, n] = hState.source.split('|');
    snap = (((QHS.snapshots || {})[d] || {})[n]) || null;
  }
  if (snap) {
    m = { date: snap.date, previous_date: snap.previous_date, latest_hour: snap.latest_hour };
    nd = { label: snap.label, overall: snap.overall || {}, bids: snap.bids || {} };
    snapNote = ` · 实时快照（${(snap.captured_at || '').replace('T',' ')} 捕获）`;
  } else {
    if (!QH) { box.innerHTML = '<div class="card" style="padding:30px;color:#d94a4a">未找到 qunar-hourly.js</div>'; return; }
    m = QH.meta;
    nd = QH.nodes[node] || QH.nodes['12'];
  }
  if (!nd || !nd.overall) { box.innerHTML = `<div class="card" style="padding:30px;color:#9aa3b2">暂无 ${node} 点数据</div>`; return; }
  const label = nd.label || `${node}点`;
  const reachNote = nd.fallback ? ' <span style="font-size:11px;color:#b26a00">（该节点未到，展示最近已达节点累计）</span>' : '';
  const prevSrc = !snap && nd.previous_source ? ` · 昨日数据：${nd.previous_source}` : '';
  document.getElementById('hourlyRange').textContent =
    `去哪儿旅行 · vivo分时数据 · ${label} · 今日 ${m.date} vs 昨日 ${m.previous_date} · 最新整点 ${m.latest_hour ?? '--'}:00${reachNote}${snapNote}${prevSrc}`;

  const metricHead = ['日期','时间','方向', ...H_COLS.map(c => c[1])];
  let h1 = '';
  for (const key of ['商店','非商店']) {
    const it = (nd.overall||{})[key] || {};
    h1 += `<tr><td>${m.date}</td><td>${node}</td><td>${key}</td>${H_COLS.map(c => `<td>${hCell(c[2], (it.current||{})[c[0]])}</td>`).join('')}</tr>`;
    h1 += `<tr><td>${m.previous_date}</td><td>${node}</td><td>${key}</td>${H_COLS.map(c => `<td>${hCell(c[2], (it.previous||{})[c[0]])}</td>`).join('')}</tr>`;
    h1 += `<tr class="slot-sub"><td>环比</td><td></td><td>${key}</td>${H_COLS.map(c => `<td>${hDeltaCell((it.delta||{})[c[0]])}</td>`).join('')}</tr>`;
  }
  let html = hBlock2('一、商店、非商店整体数据与环比', metricHead, h1);

  const blocks = [['二、商店（新老客）出价','商店（新老客）'],['三、商店（新客）出价','商店（新客）'],['四、非商店出价','非商店']];
  blocks.forEach(([title, key]) => {
    const bids = (nd.bids||{})[key] || {};
    const order = ['nobid','付费','激活','注册','其他'];
    const keys = order.filter(k => bids[k]).concat(Object.keys(bids).filter(k => !order.includes(k)));
    const headers = ['方向','时间','日期','出价', ...H_COLS.map(c => c[1])];
    let body = '';
    keys.forEach(b => {
      const it = bids[b] || {};
      const mk = (date, data, isDelta) => {
        const cells = H_COLS.map(c => isDelta ? hDeltaCell((it.delta||{})[c[0]]) : hCell(c[2], (data||{})[c[0]]));
        const cls = isDelta ? ' class="slot-sub"' : '';
        return `<tr${cls}><td>${key}</td><td>${node}</td><td>${date}</td><td>${b}</td>${cells.map(x=>`<td>${x}</td>`).join('')}</tr>`;
      };
      body += mk(m.date, it.current, false) + mk(m.previous_date, it.previous, false) + mk('环比', null, true);
    });
    if (!body) body = `<tr><td colspan="${headers.length}" style="text-align:center;color:#9aa3b2;padding:16px">暂无数据</td></tr>`;
    html += hBlock2(title, headers, body);
  });
  box.innerHTML = html;
}
function fillHourlySources() {
  const sel = document.getElementById('hourlySourceSel');
  if (!sel) return;
  const snaps = (QHS && QHS.snapshots) || {};
  const dates = Object.keys(snaps).sort().reverse();
  let opts = '<option value="live">实时数据（会回溯）</option>';
  dates.forEach(d => {
    Object.keys(snaps[d]).sort((a,b)=>Number(a)-Number(b)).forEach(n => {
      const t = (snaps[d][n].captured_at || '').replace('T',' ');
      opts += `<option value="${d}|${n}">快照 ${d} ${n}点（${t}）</option>`;
    });
  });
  sel.innerHTML = opts;
  sel.value = [...sel.options].some(o => o.value === hState.source) ? hState.source : 'live';
  hState.source = sel.value;
}
function initHourly() {
  if (!QH && !QHS) return;
  fillHourlySources();
  document.getElementById('hourlyNodeTabs').addEventListener('click', e => {
    const b = e.target.closest('.seg');
    if (!b) return;
    document.querySelectorAll('#hourlyNodeTabs .seg').forEach(x => x.classList.toggle('active', x === b));
    hState.node = b.dataset.node;
    renderHourly();
  });
  const srcSel = document.getElementById('hourlySourceSel');
  if (srcSel) srcSel.addEventListener('change', e => { hState.source = e.target.value; renderHourly(); });
  document.getElementById('hourlyDownloadBtn').addEventListener('click', () => {
    let date, prevDate, overall, bids;
    if (hState.source && hState.source !== 'live' && QHS) {
      const [d,n] = hState.source.split('|');
      const snap = ((QHS.snapshots||{})[d]||{})[n];
      if (!snap) { alert('该日期未保存此刻快照'); return; }
      date = snap.date; prevDate = snap.previous_date; overall = snap.overall||{}; bids = snap.bids||{};
    } else {
      if (!QH) return;
      const nd = QH.nodes[hState.node] || {};
      date = QH.meta.date; prevDate = QH.meta.previous_date;
      overall = nd.overall||{}; bids = nd.bids||{};
    }
    const lines = [['方向','日期','时间','出价', ...H_COLS.map(c=>c[1])].join(',')];
    for (const key of ['商店','非商店']) {
      const it = overall[key] || {};
      [['今日',date,it.current],['昨日',prevDate,it.previous]].forEach(([tag,d,data])=>{
        lines.push([key,d,hState.node,'',...H_COLS.map(c=>data?(data[c[0]]??''):'')].join(','));
      });
    }
    for (const key of ['商店（新老客）','商店（新客）','非商店']) {
      for (const [b,it] of Object.entries(bids[key]||{})) {
        [['今日',date,it.current],['昨日',prevDate,it.previous]].forEach(([tag,d,data])=>{
          lines.push([key,d,hState.node,b,...H_COLS.map(c=>data?(data[c[0]]??''):'')].join(','));
        });
      }
    }
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `去哪儿_时报_${hState.node}点_${date}${hState.source !== 'live' ? '_快照' : ''}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  renderHourly();
}

// ---------- 去哪儿账户余额监控 ----------
function bDaysHtml(d) {
  if (d === null || d === undefined) return '—';
  const color = d < 7 ? '#d92b2b' : (d < 15 ? '#c9801a' : '#1a9c5b');
  const tag = d < 7 ? ' 🔴' : (d < 15 ? ' 🟡' : '');
  return `<span style="color:${color};font-weight:600">${d} 天${tag}</span>`;
}
function initBalance() {
  const box = document.getElementById('balanceSections');
  const sumBox = document.getElementById('balanceSummary');
  if (!QB || !QB.available) {
    box.innerHTML = '<div class="card" style="padding:30px;color:#9aa3b2">余额数据未就绪，请先运行 aggregate_balance.py</div>';
    return;
  }
  const m = QB.meta || {};
  document.getElementById('balanceMeta').textContent =
    `账户范围：${m.account_scope || '去哪儿账户'} · 消耗窗口：${m.window || '-'} · 阈值 严重<${m.critical_days ?? 7}天 / 提示<${m.warn_days ?? 15}天 · 更新 ${m.generated_at || ''}`;
  const s = QB.summary || {};
  const kpis = [
    ['账户余额合计', '¥' + wMoney(s.total_balance || 0), `${s.account_count || 0} 个账户`],
    ['近7日日均消耗合计', '¥' + wMoney(s.total_avg7 || 0), m.window || ''],
    ['严重告警', String(s.high || 0), '可用 < ' + (m.critical_days ?? 7) + ' 天'],
    ['提示告警', String(s.medium || 0), '可用 < ' + (m.warn_days ?? 15) + ' 天'],
  ];
  sumBox.innerHTML = kpis.map(([l, v, mt]) =>
    `<section class="card wk-kpi-card" style="flex:1;min-width:150px"><div class="card-head"><div class="wk-sec-title">${l}</div></div>
     <div style="padding:0 18px 16px"><div class="wk-kpi-val">${v}</div><div class="wk-kpi-sub">${mt}</div></div></section>`).join('');

  const heads = ['账户', '业务方向', '账户余额', '近7日日均消耗', '预计可用天数', '状态', '资金快照'];
  const rows = (QB.accounts || []).map(a => {
    const lvl = a.level === 'high' ? '严重' : (a.level === 'medium' ? '提示' : '正常');
    const color = a.level === 'high' ? '#d92b2b' : (a.level === 'medium' ? '#c9801a' : '#1a9c5b');
    return `<tr>
      <td><b>${a.name}</b></td><td>${a.label || ''}</td>
      <td>¥${wMoney(a.balance || 0)}</td><td>¥${wMoney(a.avg7 || 0)}</td>
      <td>${bDaysHtml(a.days)}</td><td><span style="color:${color};font-weight:600">${lvl}</span></td>
      <td>${a.snapshot || '-'}</td>
    </tr>`;
  }).join('');
  const html = `<section class="card wk-section"><div class="card-head"><div class="wk-sec-title">去哪儿账户余额与可用天数</div></div>
    <div class="table-scroll"><table class="data-table wk-table">
      <thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead>
      <tbody>${rows || `<tr><td colspan="${heads.length}" style="text-align:center;padding:16px;color:#9aa3b2">暂无数据</td></tr>`}</tbody>
    </table></div></section>`;
  box.innerHTML = html;
}

// ---------- 确定性伪随机，保证每次打开数据一致 ----------
function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const MONTHS = ['9月', '10月', '11月', '12月'];
const ACCOUNTS = ['RTA', '关行为', '爱思奇', '新正报', 'rta高收入人群'];
const RESOURCES = ['分发', '搜索', '信息流'];

// 账户量级基准，用于让各账户数据有区分度
const ACCOUNT_SCALE = {
  'RTA': 1.0,
  '关行为': 0.78,
  '爱思奇': 0.62,
  '新正报': 0.48,
  'rta高收入人群': 0.34,
};
// 资源位占比
const RESOURCE_WEIGHT = { '分发': 0.46, '搜索': 0.31, '信息流': 0.23 };
// 月份趋势系数
const MONTH_TREND = { '9月': 0.92, '10月': 1.08, '11月': 1.0, '12月': 0.38 };

// ---------- 生成明细数据 ----------
function buildDetails() {
  const all = {}; // month -> rows[]
  MONTHS.forEach((month, mi) => {
    const rows = [];
    ACCOUNTS.forEach((account) => {
      const scale = ACCOUNT_SCALE[account];
      const trend = MONTH_TREND[month];
      let accShow = 0, accDl = 0, accCost = 0, accAct = 0, accPay = 0;

      RESOURCES.forEach((res) => {
        const rnd = seededRandom(hashStr(account + res + month));
        const w = RESOURCE_WEIGHT[res];
        const show = Math.round((3_600_000 + rnd() * 1_600_000) * scale * trend * w * (0.9 + rnd() * 0.2));
        const dlRate = 0.0028 + rnd() * 0.0035;
        const dl = Math.round(show * dlRate);
        const cost = Math.round((190_000 + rnd() * 60_000) * scale * trend * w * (0.92 + rnd() * 0.16));
        const actRate = 0.24 + rnd() * 0.2;
        const act = Math.round(dl * actRate);
        const payRate = 0.08 + rnd() * 0.08;
        const pay = Math.round(act * payRate);
        const roi = 0.38 + rnd() * 0.32 - (res === '信息流' ? 0.05 : 0);

        accShow += show; accDl += dl; accCost += cost; accAct += act; accPay += pay;
        rows.push({
          account, resource: res, isTotal: false,
          show, dl, cost, act, pay, roi,
        });
      });

      // 合计行：数值求和，比率重算
      rows.push({
        account, resource: '合计', isTotal: true,
        show: accShow, dl: accDl, cost: accCost, act: accAct, pay: accPay,
        roi: 0.46 + seededRandom(hashStr(account + month + 'roi'))() * 0.2,
        _accAct: accAct, _accCost: accCost,
      });
    });
    all[month] = rows;
  });
  return all;
}
const DETAILS = buildDetails();

// 计算派生指标
function derive(r, monthTotalCost) {
  const dlRate = r.dl / r.show;
  const dlCost = r.cost / r.dl;
  const actRate = r.act / r.dl;
  const actCost = r.cost / r.act;
  const payCost = r.cost / r.pay;
  const actShare = r.isTotal ? (r.act / monthTotalCost.act) : (r.act / (monthTotalCost.accMap[r.account] || r.act));
  const costShare = r.cost / monthTotalCost.cost;
  return { dlRate, dlCost, actRate, actCost, payCost, actShare, costShare, roi: r.roi };
}

function getMonthRows(month) {
  const rows = DETAILS[month];
  const totalCost = rows.filter(r => r.isTotal).reduce((s, r) => s + r.cost, 0);
  const totalAct = rows.filter(r => r.isTotal).reduce((s, r) => s + r.act, 0);
  const accMap = {};
  rows.filter(r => r.isTotal).forEach(r => { accMap[r.account] = r.act; });
  const ctx = { cost: totalCost, act: totalAct, accMap };

  const out = [];
  ACCOUNTS.forEach((acc) => {
    const total = rows.find(r => r.account === acc && r.isTotal);
    const d = derive(total, ctx);
    out.push({ ...r2obj(total), ...d });
    RESOURCES.forEach((res) => {
      const r = rows.find(x => x.account === acc && x.resource === res);
      const dd = derive(r, ctx);
      out.push({ ...r2obj(r), ...dd });
    });
  });
  return out;
}
function r2obj(r) {
  return {
    account: r.account, resource: r.resource, isTotal: r.isTotal,
    show: r.show, dl: r.dl, cost: r.cost, act: r.act, pay: r.pay, roi: r.roi,
  };
}

// ---------- 格式化 ----------
const nf = new Intl.NumberFormat('zh-CN');
const money = v => '¥' + nf.format(Math.round(v));
const num = v => nf.format(Math.round(v));
const pct = v => (v * 100).toFixed(2) + '%';
const dec2 = v => v.toFixed(2);

const COLS = [
  { key: 'account', label: '账户', type: 'text' },
  { key: 'resource', label: '资源位', type: 'text' },
  { key: 'show', label: '曝光量', type: 'num' },
  { key: 'dl', label: '下载量', type: 'num' },
  { key: 'cost', label: '消耗金额', type: 'money' },
  { key: 'dlRate', label: '下载率', type: 'pct' },
  { key: 'dlCost', label: '下载成本', type: 'money' },
  { key: 'act', label: '激活量', type: 'num' },
  { key: 'actCost', label: '激活成本', type: 'money' },
  { key: 'pay', label: '付费量', type: 'num' },
  { key: 'payCost', label: '付费成本', type: 'money' },
  { key: 'actRate', label: '激活率', type: 'pct' },
  { key: 'actShare', label: '激活占比', type: 'pct' },
  { key: 'costShare', label: '消耗占比', type: 'pct' },
  { key: 'roi', label: '偏差ROI', type: 'roi' },
];

function fmtCell(col, row) {
  const v = row[col.key];
  switch (col.type) {
    case 'money': return money(v);
    case 'num': return num(v);
    case 'pct': return pct(v);
    case 'roi': return `<span class="${v >= 0.5 ? 'roi-good' : 'roi-bad'}">${dec2(v)}</span>`;
    default: return v;
  }
}

// ---------- 表格渲染 ----------
let sortKey = null, sortDir = 1;
function renderTable() {
  const month = document.getElementById('monthSelect').value;
  let rows = getMonthRows(month);

  if (sortKey) {
    const groups = [];
    let cur = null;
    rows.forEach(r => {
      if (r.isTotal) { cur = { total: r, children: [] }; groups.push(cur); }
      else if (cur) cur.children.push(r);
    });
    groups.forEach(g => g.children.sort((a, b) => (a[sortKey] - b[sortKey]) * sortDir));
    if (sortKey !== 'account' && sortKey !== 'resource') groups.sort((a, b) => (a.total[sortKey] - b.total[sortKey]) * sortDir);
    rows = [];
    groups.forEach(g => { rows.push(g.total, ...g.children); });
  }

  document.getElementById('tableHead').innerHTML = COLS.map(c =>
    `<th data-key="${c.key}">${c.label}${sortKey === c.key ? `<span class="sort-ind">${sortDir > 0 ? '▲' : '▼'}</span>` : ''}</th>`
  ).join('');

  document.getElementById('tableBody').innerHTML = rows.map(r => {
    const cells = COLS.map((c, i) => {
      if (i === 0) return `<td><span class="account-cell"><span class="caret">${r.isTotal ? '▾' : ''}</span>${r.account}</span></td>`;
      if (i === 1) return `<td>${r.resource}</td>`;
      return `<td>${fmtCell(c, r)}</td>`;
    }).join('');
    return `<tr class="${r.isTotal ? 'group-total' : ''}">${cells}</tr>`;
  }).join('');

  document.getElementById('rowCount').textContent = `共 ${rows.length} 行 · ${ACCOUNTS.length} 个账户 × ${RESOURCES.length} 个资源位`;
}

// ---------- 图表 ----------
function renderChart() {
  const totals = MONTHS.map(m => {
    const rows = DETAILS[m].filter(r => r.isTotal);
    return {
      month: m,
      cost: rows.reduce((s, r) => s + r.cost, 0) / 10000, // 万元
      roi: rows.reduce((s, r) => s + r.roi, 0) / rows.length,
    };
  });
  const maxCost = 260; // 万元
  const minRoi = 0, maxRoi = 0.8;
  const W = 700, H = 240, L = 56, R = 52, T = 18, B = 34;
  const plotW = W - L - R, plotH = H - T - B;
  const band = plotW / totals.length;
  const bw = 58;

  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;
  // 横网格 + 左轴
  for (let i = 0; i <= 4; i++) {
    const y = T + plotH - (plotH * i / 4);
    const val = Math.round(maxCost * i / 4);
    svg += `<line x1="${L}" y1="${y}" x2="${W - R}" y2="${y}" stroke="#eef0f4" stroke-width="1"/>`;
    svg += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#9aa3b2">${val}万</text>`;
    const rval = (minRoi + (maxRoi - minRoi) * i / 4).toFixed(2);
    svg += `<text x="${W - R + 8}" y="${y + 4}" font-size="10" fill="#9aa3b2">${rval}</text>`;
  }
  const pts = [];
  totals.forEach((d, i) => {
    const cx = L + band * i + band / 2;
    const h = plotH * (d.cost / maxCost);
    const y = T + plotH - h;
    svg += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="2" fill="#4a78f5"/>`;
    svg += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${Math.min(10, h)}" rx="2" fill="#f0a93b" opacity="0.9"/>`;
    svg += `<text x="${cx}" y="${T + plotH + 18}" text-anchor="middle" font-size="11" fill="#6b7280">${d.month}</text>`;
    const ry = T + plotH - plotH * ((d.roi - minRoi) / (maxRoi - minRoi));
    pts.push([cx, ry, d.roi]);
  });
  svg += `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="#374151" stroke-width="1.6" stroke-dasharray="5 4"/>`;
  pts.forEach((p, i) => {
    svg += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#374151"/>`;
    svg += `<text x="${p[0]}" y="${p[1] - 10}" text-anchor="middle" font-size="10" fill="#374151">${p[2].toFixed(2)}</text>`;
  });
  svg += `</svg>`;
  document.getElementById('chart').innerHTML = svg;

  const status = ['部分', '部分', '预期代码', '预期代码'];
  document.getElementById('summaryBody').innerHTML = totals.map((d, i) => {
    const tagCls = i === 3 ? 'tag-forecast' : 'tag-partial';
    const n = 20 + i * 2;
    return `<tr>
      <td>${d.month}</td>
      <td><span class="tag ${tagCls}">${status[i]}</span></td>
      <td>${n}/30</td>
      <td class="num">${money(d.cost * 10000)}</td>
      <td class="num">${100 + i * 4}/${19 + i}</td>
    </tr>`;
  }).join('');
}

// ---------- 出价版位（真实数据，来自 qunar-plan-bid.js）----------
const QBID = (typeof window !== 'undefined' && window.QUNAR_PLAN_BID) ? window.QUNAR_PLAN_BID : null;
const bidState = { account: 'all', slot: '全部', bid: '全部', status: 'all', search: '' };
const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function bidFillSelect(id, values, current, allLabel) {
  const el = document.getElementById(id);
  const opts = ['全部'].concat(values.filter(v => v && v !== '全部'));
  const sig = opts.join('|');
  if (el.dataset.sig !== sig) {
    el.innerHTML = opts.map(v => `<option value="${esc(v)}">${esc(v === '全部' ? allLabel : (v + '（' + values.filter(x => x === v).length + '）'))}</option>`).join('');
    el.dataset.sig = sig;
  }
  el.value = opts.includes(current) ? current : '全部';
}
function bidRowsFiltered() {
  const rows = (QBID && QBID.rows) || [];
  const kw = bidState.search.trim().toLowerCase();
  return rows.filter(r =>
    (bidState.account === 'all' || r.account === bidState.account) &&
    (bidState.slot === '全部' || r.slot === bidState.slot) &&
    (bidState.bid === '全部' || r.bid === bidState.bid) &&
    (bidState.status === 'all' || (bidState.status === 'active' ? r.active === 1 : r.active !== 1)) &&
    (!kw || String(r.plan || '').toLowerCase().includes(kw) || String(r.campaign_id || '').includes(kw) ||
      (r.creative_ids || []).some(c => String(c).includes(kw)))
  );
}
function renderBid() {
  if (!QBID) {
    document.getElementById('bidInfo').innerHTML = '<span style="color:#d94a4a">未找到出价版位数据文件，请先运行 aggregate_plan_bid.py</span>';
    return;
  }
  const meta = QBID.meta || {};
  const allRows = QBID.rows || [];
  const rows = bidRowsFiltered();

  document.getElementById('bidInfo').innerHTML =
    `<b>数据时间：</b>${esc(meta.generated_at || '-')}　｜　<b>口径：</b>在投计划 = 投放中 + 到达计划日限额　｜　<b>账户：</b>qunaer(商店) / qunaeer(非商店) / qunara(非商店-vpush)` +
    (meta.note ? `<br><span style="color:#b26a00">${esc(meta.note)}</span>` : '');

  bidFillSelect('bidSlot', allRows.map(r => r.slot), bidState.slot, '全部版位');
  bidFillSelect('bidType', allRows.map(r => r.bid), bidState.bid, '全部出价');

  const accounts = new Set(rows.map(r => r.account)).size;
  const slots = new Set(rows.map(r => r.slot)).size;
  const bids = new Set(rows.map(r => r.bid)).size;
  const budget = rows.reduce((a, r) => a + (Number(r.daily_budget) || 0), 0);
  const amtRows = rows.filter(r => r.bid_amount > 0);
  const amtAvg = amtRows.length ? amtRows.reduce((a, r) => a + Number(r.bid_amount), 0) / amtRows.length : 0;
  const kpis = [
    ['在投计划数', wInt(rows.length), '按当前筛选'],
    ['涉及账户', wInt(accounts), '共 3 个监控账户'],
    ['平均出价', wBidMoney(amtAvg), amtRows.length + '/' + rows.length + ' 条有关联出价'],
    ['创意ID总数', wInt(rows.reduce((a, r) => a + (r.creative_count || 0), 0)), rows.filter(r => r.creative_count > 0).length + ' 条计划有创意'],
    ['日预算合计', wMoney(budget), '在投计划日预算之和'],
  ];
  document.getElementById('bidKpis').innerHTML = kpis.map(([l, v, m]) =>
    `<section class="card wk-kpi-card" style="flex:1;min-width:150px"><div class="card-head"><div class="wk-sec-title">${esc(l)}</div></div>
     <div style="padding:0 18px 16px"><div class="wk-kpi-val">${v}</div><div class="wk-kpi-sub">${esc(m)}</div></div></section>`
  ).join('');

  const crossAll = (QBID.summary && QBID.summary.by_account_slot_bid) || [];
  const cross = crossAll.filter(x =>
    (bidState.account === 'all' || x.account === bidState.account) &&
    (bidState.slot === '全部' || x.slot === bidState.slot) &&
    (bidState.bid === '全部' || x.bid === bidState.bid));
  document.querySelector('#bidCrossTable thead tr').innerHTML = '<th>账户</th><th>版位</th><th>出价方式</th><th>在投计划数</th><th>平均出价</th>';
  document.querySelector('#bidCrossTable tbody').innerHTML = cross.length
    ? cross.map(x => {
        const grp = rows.filter(r => r.account === x.account && r.slot === x.slot && r.bid === x.bid && r.bid_amount > 0);
        const avg = grp.length ? grp.reduce((a, r) => a + r.bid_amount, 0) / grp.length : 0;
        return `<tr><td>${esc(x.account)}</td><td>${esc(x.slot)}</td><td>${esc(x.bid)}</td><td>${wInt(x.count)}</td>
        <td style="color:#c0392b;font-weight:600">${avg ? wBidMoney(avg) : '-'}</td></tr>`;
      }).join('')
    : '<tr><td colspan="5" style="text-align:center;color:#9aa3b2;padding:14px">当前筛选无数据</td></tr>';

  document.querySelector('#bidTable thead tr').innerHTML = '<th>账户</th><th>版位</th><th>出价方式</th><th>出价金额</th><th>状态</th><th>日预算</th><th>计划名</th><th>计划ID</th><th>创意ID</th>';
  document.getElementById('bidRowCount').textContent = rows.length + ' 条';
  document.querySelector('#bidTable tbody').innerHTML = rows.length
    ? rows.map(r => {
        const ids = r.creative_ids || [];
        const creativeCell = ids.length
          ? `<div class="bid-creative"><span class="bid-creative-cnt">${ids.length}个</span>${esc(ids.join(', '))}</div>`
          : '<span style="color:#b7bec9">-</span>';
        return `<tr${r.active === 0 ? ' style="color:#9aa3b2"' : ''}>
        <td>${esc(r.account)}</td><td>${esc(r.slot)}</td><td>${esc(r.bid)}</td>
        <td style="color:#c0392b;font-weight:600">${r.bid_amount ? wBidMoney(r.bid_amount) : '-'}</td>
        <td>${esc(r.status)}</td><td>${r.daily_budget ? wMoney(r.daily_budget) : '-'}</td>
        <td style="text-align:left;max-width:520px;white-space:normal">${esc(r.plan)}</td>
        <td>${esc(r.campaign_id)}</td>
        <td style="text-align:left">${creativeCell}</td></tr>`;
      }).join('')
    : '<tr><td colspan="9" style="text-align:center;color:#9aa3b2;padding:14px">当前筛选无数据</td></tr>';
}
function downloadBidCSV() {
  const rows = bidRowsFiltered();
  const head = ['账户', '账户标签', '版位', '出价方式', '出价金额(元)', '状态', '日预算', '计划名', '计划ID', '创意ID数', '创意ID列表'];
  const lines = [head.join(',')].concat(rows.map(r => [
    r.account, r.account_label, r.slot, r.bid, r.bid_amount ? Number(r.bid_amount).toFixed(2) : '', r.status, r.daily_budget, r.plan, r.campaign_id,
    r.creative_count || 0, (r.creative_ids || []).join(' '),
  ].map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')));
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '去哪儿-出价版位-在投计划.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function initBid() {
  if (!QBID) { renderBid(); return; }
  document.querySelectorAll('#bidAccountTabs .seg').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#bidAccountTabs .seg').forEach(x => x.classList.toggle('active', x === b));
    bidState.account = b.dataset.account;
    renderBid();
  }));
  document.getElementById('bidSlot').addEventListener('change', e => { bidState.slot = e.target.value; renderBid(); });
  document.getElementById('bidType').addEventListener('change', e => { bidState.bid = e.target.value; renderBid(); });
  document.getElementById('bidStatus').addEventListener('change', e => { bidState.status = e.target.value; renderBid(); });
  document.getElementById('bidSearch').addEventListener('input', e => { bidState.search = e.target.value; renderBid(); });
  document.getElementById('bidDownloadBtn').addEventListener('click', downloadBidCSV);
  renderBid();
}

// ---------- 交互 ----------
function init() {
  const sel = document.getElementById('monthSelect');
  sel.innerHTML = MONTHS.map(m => `<option value="${m}">${m}</option>`).join('');
  sel.value = '11月';
  renderChart();
  renderTable();

  sel.addEventListener('change', renderTable);

  document.getElementById('tableHead').addEventListener('click', e => {
    const th = e.target.closest('th');
    if (!th) return;
    const key = th.getAttribute('data-key');
    if (sortKey === key) sortDir *= -1;
    else { sortKey = key; sortDir = 1; }
    renderTable();
  });

  document.getElementById('downloadBtn').addEventListener('click', () => {
    const month = sel.value;
    const rows = getMonthRows(month);
    const lines = [COLS.map(c => c.label).join(',')];
    rows.forEach(r => {
      lines.push(COLS.map(c => {
        const raw = r[c.key];
        let v = raw;
        if (c.type === 'pct') v = (raw * 100).toFixed(2) + '%';
        if (c.type === 'money') v = Math.round(raw);
        return '"' + String(v).replace(/"/g, '""') + '"';
      }).join(','));
    });
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `分月分资源_${month}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  const mask = document.getElementById('modalMask');
  document.getElementById('detailBtn').addEventListener('click', () => {
    const month = sel.value;
    document.getElementById('modalMonth').textContent = month;
    document.getElementById('detailHead').innerHTML = COLS.map(c => `<th data-key="${c.key}">${c.label}</th>`).join('');
    document.getElementById('detailBody').innerHTML = getMonthRows(month).map(r =>
      '<tr>' + COLS.map((c, i) => {
        if (i === 0) return `<td><span class="account-cell">${r.account}</span></td>`;
        return `<td>${fmtCell(c, r)}</td>`;
      }).join('') + '</tr>'
    ).join('');
    mask.classList.add('show');
  });
  document.getElementById('modalClose').addEventListener('click', () => mask.classList.remove('show'));
  mask.addEventListener('click', e => { if (e.target === mask) mask.classList.remove('show'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') mask.classList.remove('show'); });

  // 导航：日报周报/周报分析 -> 真实数据页；其它 -> 月维度演示页
  const crumbs = {
    daily: ['日报周报', '去哪儿旅行'],
    weekly: ['周报分析', '商店 / 非商店'],
    hourly: ['去哪儿数据', '去哪儿时报'],
    balance: ['去哪儿数据', '账户余额监控'],
    bid: ['去哪儿数据', '出价版位'],
    monthly: ['月维度分析', '分月分资源'],
  };
  const PAGES = ['daily', 'weekly', 'hourly', 'balance', 'bid', 'monthly'];
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
      item.classList.add('active');
      const dp = item.dataset.page;
      const page = PAGES.includes(dp) ? dp : 'monthly';
      PAGES.forEach(p => {
        const el = document.getElementById('page-' + p);
        if (el) el.style.display = page === p ? '' : 'none';
      });
      const c = crumbs[page];
      if (c) document.getElementById('crumb').innerHTML = c[0] + ' <span class="crumb-sep">/</span> ' + c[1];
      const tag = document.getElementById('dataTag');
      if (tag) tag.textContent = page === 'monthly' ? '示意数据' : '去哪儿真实数据';
      if (page === 'balance') initBalance();
      if (page === 'bid' && !window.__bidReady) { initBid(); window.__bidReady = true; }
      if (page === 'monthly' && !window.__monthlyReady) { renderChart(); renderTable(); window.__monthlyReady = true; }
    });
  });

  // 默认进入日报周报页
  initQunar();
  initWeekly();
  initHourly();
  PAGES.forEach(p => {
    const el = document.getElementById('page-' + p);
    if (el) el.style.display = p === 'daily' ? '' : 'none';
  });
}

document.addEventListener('DOMContentLoaded', init);
