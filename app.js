/* 智能投放中台 · 演示数据版（纯前端，无后端、无真实数据） */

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

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
      item.classList.add('active');
    });
  });
}

document.addEventListener('DOMContentLoaded', init);
