/* 数据中台统一交互：总览 / 项目 / 我的平台 / 运营管理 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const isLocal = ['127.0.0.1', 'localhost'].includes(location.hostname);
  let DATA = window.HUB_SNAPSHOT || {};
  let state = {
    nav: 'overview', project: 'all', top5Dim: 'account', top5Metric: 'cost',
    curProject: 'tencent-map', curPlatform: 'VIVO'
  };
  const DIR_KEY = 'hub_metric_direction_v1';
  let dirs = {};
  try { dirs = JSON.parse(localStorage.getItem(DIR_KEY) || '{}'); } catch (e) { dirs = {}; }

  const fmtMoney = v => (v === null || v === undefined || isNaN(v)) ? '—' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = v => (v === null || v === undefined || isNaN(v) || v === 0) ? '—' : Math.round(Number(v)).toLocaleString('zh-CN');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const moneyFields = new Set(['cost', 'cpa', 'cac', 'new_user_cost', 'pay_cost', 'balance', 'activate_cost', 'download_cost']);
  const fmtVal = (v, kind) => kind === 'amount' || kind === 'cost' ? fmtMoney(v) : fmtInt(v);

  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.json());
  }
  async function reload() {
    if (isLocal) {
      try {
        const r = await fetch('/api/hub/bootstrap');
        if (r.ok) DATA = await r.json();
      } catch (e) { DATA = window.HUB_SNAPSHOT || DATA; }
    }
  }
  function projects() { return DATA.projects || []; }
  function projectById(id) { return projects().find(p => p.id === id) || null; }
  function metricCfg(key) { return (DATA.metric_config || []).find(m => m.key === key) || { key, label: key, kind: 'amount', good_when: 'up' }; }
  function goodWhen(key) { return dirs[key] || metricCfg(key).good_when || 'up'; }
  function crumb(parts) { $('#crumb').innerHTML = parts.map(esc).join(' <span>/</span> '); }

  function clock() {
    try {
      $('#hubClock').textContent = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date());
    } catch (e) { $('#hubClock').textContent = ''; }
  }

  function sparkline(points, color) {
    if (!points || points.length < 2) return '';
    const vals = points.map(p => p.value).filter(v => v !== null && v !== undefined);
    if (vals.length < 2) return '';
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    const w = 220, h = 34, step = w / (points.length - 1);
    let d = '';
    points.forEach((p, i) => {
      if (p.value == null) return;
      const x = (i * step).toFixed(1), y = (h - 4 - ((p.value - min) / span) * (h - 8)).toFixed(1);
      d += (d ? ' L' : 'M') + x + ' ' + y;
    });
    return `<svg class="hub-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }

  function trendChart(trend) {
    if (!trend || !trend.length) return '<div class="hub-empty"><b>暂无趋势数据</b>上传数据或配置采集后自动生成</div>';
    const maxCost = Math.max(...trend.map(t => t.cost || 0), 1);
    const maxAct = Math.max(...trend.map(t => t.activate || 0), 1);
    const w = 980, h = 210, pad = 28, bw = (w - pad * 2) / trend.length;
    let bars = '', line = '', labels = '';
    trend.forEach((t, i) => {
      const x = pad + i * bw, bh = (t.cost || 0) / maxCost * (h - 70);
      bars += `<rect x="${(x + bw * 0.18).toFixed(1)}" y="${(h - 32 - bh).toFixed(1)}" width="${Math.max(2, bw * 0.5).toFixed(1)}" height="${Math.max(1, bh).toFixed(1)}" rx="2" fill="#93c5fd"><title>${esc(t.date)} 消耗 ¥${fmtMoney(t.cost)}</title></rect>`;
      const y = h - 32 - (t.activate || 0) / maxAct * (h - 70);
      line += (i ? ' L' : 'M') + (x + bw * 0.5).toFixed(1) + ' ' + y.toFixed(1);
      if (i % Math.ceil(trend.length / 8) === 0 || i === trend.length - 1)
        labels += `<text x="${(x + bw * 0.5).toFixed(1)}" y="${h - 10}" font-size="10" fill="#66758a" text-anchor="middle">${esc((t.date || '').slice(5))}</text>`;
    });
    return `<svg class="hub-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <line x1="${pad}" y1="${h - 32}" x2="${w - pad}" y2="${h - 32}" stroke="#e2e8f0"/>
      ${bars}<path d="${line}" fill="none" stroke="#2563eb" stroke-width="2"/>${labels}
    </svg><div class="hub-note">蓝色柱：消耗（左轴自动缩放） · 蓝色折线：激活量（独立缩放）</div>`;
  }

  function renderKpis(container, ov) {
    const ms = ov.metrics || [];
    if (!ms.length) { $(container).innerHTML = '<div class="hub-empty">暂无核心指标</div>'; return; }
    const noData = !ov.latest_complete_date;
    $(container).innerHTML = ms.map(m => {
      const dir = goodWhen(m.key);
      const val = noData ? null : m.current;
      let chg = '<span class="hub-kpi-chg flat">— 无对比</span>';
      if (m.change_pct !== null && m.change_pct !== undefined) {
        const good = dir === 'up' ? m.change_pct >= 0 : m.change_pct <= 0;
        const cls = m.change_pct === 0 ? 'flat' : (good ? 'good' : 'bad');
        const arrow = m.change_pct > 0 ? '↑' : (m.change_pct < 0 ? '↓' : '→');
        chg = `<span class="hub-kpi-chg ${cls}">${arrow} ${Math.abs(m.change_pct).toFixed(1)}% <span style="color:var(--muted);font-weight:400">较前一日</span></span>`;
      }
      const color = dir === 'down' ? '#dc2626' : '#16a34a';
      return `<div class="hub-kpi">
        <div class="hub-kpi-label"><span>${esc(m.label)}</span><button class="hub-kpi-dir" data-dir="${esc(m.key)}" title="点击切换涨跌判定">${dir === 'down' ? '降为好' : '升为好'}</button></div>
        <div class="hub-kpi-val">${fmtVal(val, m.kind)}${m.unit === '元' && val != null ? '<span style="font-size:12px;color:var(--muted);font-weight:400"> 元</span>' : ''}</div>
        ${chg}
        ${sparkline(m.spark, color)}
      </div>`;
    }).join('');
    $$(`${container} .hub-kpi-dir`).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.dir;
      dirs[k] = goodWhen(k) === 'down' ? 'up' : 'down';
      localStorage.setItem(DIR_KEY, JSON.stringify(dirs));
      renderKpis(container, ov);
    }));
  }

  function renderOverview() {
    const ov = (DATA.overview || {})[state.project] || {};
    const parts = ['总览'];
    if (state.project !== 'all') parts.push((projectById(state.project) || {}).name || state.project);
    crumb(parts);
    const prev = ov.previous_date ? `和前一天（${ov.previous_date}）比` : '暂无前一日对比';
    $('#ovTopStrip').innerHTML = `
      <span>最近完整日期：<strong>${esc(ov.latest_complete_date || '—')}</strong></span>
      <span>数据来源：<strong>${esc(ov.data_source || '—')}</strong></span>
      <span>${esc(prev)}</span>
      <span>生成时间：<strong>${esc((DATA.generated_at || '').replace('T', ' ').slice(0, 19))}</strong>（北京时间）</span>`;
    $('#ovSourceText').textContent = ov.latest_complete_date ? `对比基准 ${ov.previous_date || '—'}` : '';
    const sel = $('#ovProject');
    if (!sel.options.length) {
      const opts = [{ id: 'all', name: '全部项目', platform: '' }].concat(projects().map(p => ({
        id: p.id, name: p.name + ' · ' + p.group.replace('项目-', '')
      })));
      sel.innerHTML = opts.map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('');
    }
    sel.value = state.project;
    renderKpis('#ovKpis', ov);
    renderTop5(ov);
    renderTodos(ov.todos || []);
    renderFreshness(ov.freshness || DATA.freshness || { projects: [], platforms: [] });
  }

  function renderTop5(ov) {
    const items = ((ov.top5 || {})[state.top5Dim] || []).slice().sort((a, b) => (b[state.top5Metric] || 0) - (a[state.top5Metric] || 0));
    $('#top5Sub').textContent = `最近完整日期 ${ov.latest_complete_date || '—'} · ${state.top5Metric === 'cost' ? '按消耗' : '按激活产出'}`;
    if (!items.length) {
      $('#ovTop5').innerHTML = `<div class="hub-empty"><b>暂无${state.top5Dim === 'plan' ? '计划级' : ''}明细</b>可在「数据源管理」上传包含该维度的数据，或配置采集地址</div>`;
      return;
    }
    const max = Math.max(...items.map(x => x[state.top5Metric] || 0), 1);
    $('#ovTop5').innerHTML = `<table class="hub-table"><thead><tr><th>#</th><th>${state.top5Dim === 'account' ? '账户' : state.top5Dim === 'channel' ? '渠道' : '计划'}</th><th>平台</th><th class="num">消耗</th><th class="num">激活</th><th class="num">激活成本</th><th style="width:110px">占比</th></tr></thead><tbody>` +
      items.map((x, i) => `<tr>
        <td><span class="hub-rank ${i < 3 ? 'top' : ''}">${i + 1}</span></td>
        <td><b>${esc(x.name)}</b></td><td>${esc(x.platform)}</td>
        <td class="num">${fmtMoney(x.cost)}</td><td class="num">${fmtInt(x.activate)}</td><td class="num">${fmtMoney(x.cpa)}</td>
        <td><span class="hub-bar" style="width:${Math.max(6, (x[state.top5Metric] || 0) / max * 100).toFixed(0)}%"></span></td></tr>`).join('') + '</tbody></table>';
  }

  function renderTodos(todos) {
    $('#todoSub').textContent = `${todos.length} 项 · 按严重程度排序`;
    if (!todos.length) { $('#ovTodos').innerHTML = '<div class="hub-empty"><b>今日无异常</b>所有监控项正常</div>'; return; }
    $('#ovTodos').innerHTML = todos.map((t, i) => `<div class="hub-todo ${esc(t.severity || 'info')}" data-todo="${i}">
      <span class="hub-todo-dot"></span><div><div class="hub-todo-title">${esc(t.title)}</div>
      <div class="hub-todo-detail">${esc(t.detail || '')}</div></div></div>`).join('');
    $$('#ovTodos .hub-todo').forEach(el => el.addEventListener('click', () => {
      const t = todos[Number(el.dataset.todo)];
      if (t && t.target) go(t.target);
    }));
  }

  function renderFreshness(f) {
    const rows = (f.projects || []).map(x => ({ ...x, scope: '项目' }))
      .concat((f.platforms || []).map(x => ({ ...x, name: x.platform, scope: '平台', id: null })));
    if (!rows.length) { $('#ovFreshness').innerHTML = '<div class="hub-empty">暂无数据更新状态</div>'; return; }
    $('#ovFreshness').innerHTML = `<table class="hub-table"><thead><tr><th>范围</th><th>平台</th><th>名称</th><th>最近数据日期</th><th>间隔</th><th>状态</th><th>数据来源</th></tr></thead><tbody>` +
      rows.map(r => `<tr>
        <td>${r.scope}</td><td>${esc(r.platform)}</td><td><b>${esc(r.name || r.project)}</b></td>
        <td>${esc(r.last_date || '—')}</td><td>${r.gap_days == null ? '—' : r.gap_days + ' 天'}</td>
        <td><span class="hub-status ${esc(r.status)}">${esc(r.label || (r.status === 'ok' ? '正常' : r.status === 'pending' ? '待接入' : '缺数'))}</span></td>
        <td class="hub-card-sub">${esc(r.source || '—')}</td></tr>`).join('') + '</tbody></table>';
  }

  function renderKgHourly() {
    crumb(['项目-vivo', '酷狗直播', '时报']);
    const KG = window.KG_HOURLY || {};
    const dates = Object.keys(KG.dates || {}).sort().reverse();
    const dSel = $('#kgDate');
    if (!dates.length) {
      $('#kgSub').textContent = '暂无时报数据';
      $('#kgCaliber').textContent = '';
      $('#kgHours').innerHTML = '';
      $('#kgImage').removeAttribute('src');
      $('#kgTable').innerHTML = '<div class="hub-empty"><b>暂无时报数据</b>运行 tools/kg_hourly.py 后自动生成</div>';
      return;
    }
    if (!state.kgDate || !dates.includes(state.kgDate)) state.kgDate = KG.latest_date || dates[0];
    const day = KG.dates[state.kgDate];
    const okHours = KG_HOURS.filter(h => day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
    if (!state.kgHour || !KG_HOURS.includes(state.kgHour)) state.kgHour = KG.latest_hour || okHours[okHours.length - 1] || KG_HOURS[0];
    dSel.innerHTML = dates.map(d => `<option value="${esc(d)}"${d === state.kgDate ? ' selected' : ''}>${esc(d)}</option>`).join('');
    $('#kgHours').innerHTML = KG_HOURS.map(h => {
      const has = !!(day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
      return `<button class="hub-tab${h === state.kgHour ? ' active' : ''}" data-kgh="${h}"${has ? '' : ' disabled style="opacity:.45;cursor:not-allowed"'}>${h}点</button>`;
    }).join('');
    $('#kgCaliber').textContent = day.caliber || KG.caliber || '';
    const node = (day.nodes || {})[String(state.kgHour)];
    if (!node || node.status !== 'ok') {
      $('#kgSub').textContent = `${state.kgDate} ${state.kgHour}点 尚未到达或未出数`;
      $('#kgImage').removeAttribute('src');
      $('#kgTable').innerHTML = '<div class="hub-empty"><b>该时点暂无数据</b>10 / 14 / 18 / 22 点自动出图</div>';
      return;
    }
    const hh = String(state.kgHour).padStart(2, '0');
    $('#kgSub').textContent = `统计区间 ${state.kgDate} 00:00~${hh}:00（不含 ${hh} 点时段，环比前一日同时段）`;
    $('#kgImgSub').textContent = `统计日 ${state.kgDate} · ${hh}点 · 与钉钉群推送样式一致`;
    $('#kgImage').src = node.image + '?v=' + encodeURIComponent((KG.generated_at || '').replace(/[^0-9]/g, ''));
    const rows = [];
    (node.blocks || []).forEach(b => {
      const slot = (b.slot_lines || []).length
        ? (b.slot_lines || []).map(esc).join('<br>')
        : '—';
      [['y', ''], ['t', '']].forEach(([k]) => {
        const r = b[k] || [];
        rows.push(`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td><b>${esc(b.biz)}</b></td>` +
          r.slice(3, 13).map(v => `<td class="num">${esc(v)}</td>`).join('') +
          `<td rowspan="2" class="slot-cell" style="vertical-align:middle;text-align:right;font-size:11.5px">${slot}</td>` +
          `<td rowspan="2" style="vertical-align:middle;text-align:center"><b>${esc(b.budget || '—')}</b></td></tr>`);
      });
      const chg = b.chg || [];
      rows.push(`<tr class="hub-env-row"><td colspan="3"><b>${esc(b.biz)}环比</b></td>` +
        chg.map(v => `<td class="num">${esc(v)}</td>`).join('') + '<td></td><td></td></tr>');
    });
    $('#kgTable').innerHTML = `<table class="hub-table wide"><thead><tr>
      <th>日期</th><th>时间</th><th>业务类型</th><th class="num">消耗</th><th class="num">曝光量</th>
      <th class="num">下载量</th><th class="num">激活量</th><th class="num">首日付费数</th>
      <th class="num">激活成本</th><th class="num">付费成本</th><th class="num">下载成本</th>
      <th class="num">激活率</th><th class="num">付费率</th><th>投放时段</th><th>预算</th>
      </tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  function renderProject(subLabel) {
    const p = projectById(state.curProject);
    if (!p) { crumb(['项目']); return; }
    crumb(subLabel ? [p.group, p.name, subLabel] : [p.group, p.name]);
    const ov = (DATA.overview || {})[p.id] || {};
    $('#projTitle').textContent = `${p.name} · ${p.platform}`;
    $('#projSub').textContent = `最近完整日期 ${ov.latest_complete_date || '—'} · 数据来源：${ov.data_source || '—'}`;
    renderKpis('#projKpis', ov);
    const plat = (DATA.platforms || {})[p.platform] || {};
    const trend = (plat.trend || []).filter(t => ov.latest_complete_date && t.date <= ov.latest_complete_date).slice(-14);
    $('#projTrendSub').textContent = trend.length ? `${trend[0].date} ~ ${trend[trend.length - 1].date}` : '—';
    $('#projTrend').innerHTML = trendChart(trend);
    const rows = (DATA.freshness?.projects || []).find(x => x.id === p.id);
    if (!rows || !rows.last_date) {
      $('#projRowSub').textContent = '待接入';
      $('#projTable').innerHTML = `<div class="hub-empty"><b>该项目尚未接入数据</b>请到「数据源管理」上传 CSV/Excel，或配置本机浏览器登录态采集地址。</div>`;
      return;
    }
    $('#projRowSub').textContent = `最近数据 ${rows.last_date} · 来源 ${rows.source || '—'}`;
    $('#projTable').innerHTML = `<div class="hub-empty"><b>本页仅展示 ${esc(p.name)} 的数据与趋势</b>明细按「日期 × 账户 × 对象」统一口径入库，可在本地中台导出；线上快照呈现汇总视图。</div>`;
  }

  function renderPlatform() {
    const plat = (DATA.platforms || {})[state.curPlatform] || {};
    crumb(['我的平台', state.curPlatform]);
    $('#platTitle').textContent = `${state.curPlatform} · 平台专属页`;
    $('#platSub').textContent = `最近数据 ${plat.latest_date || '—'}${plat.partial_today ? '（当日进行中）' : ''} · 只展示 ${state.curPlatform} 平台数据与趋势`;
    const related = projects().filter(p => p.platform === state.curPlatform);
    $('#platLinks').innerHTML = related.map(p => `<button class="hub-btn sm" data-goproj="${esc(p.id)}">${esc(p.name)}</button>`).join('') || '<span class="hub-card-sub">暂无项目</span>';
    $$('#platLinks [data-goproj]').forEach(b => b.addEventListener('click', () => {
      state.curProject = b.dataset.goproj; go('project', state.curProject);
    }));
    const cur = plat.current || {};
    const cfg = DATA.metric_config || [];
    $('#platKpis').innerHTML = cfg.map(m => {
      const v = cur[m.key];
      return `<div class="hub-kpi"><div class="hub-kpi-label">${esc(m.label)}</div><div class="hub-kpi-val">${fmtVal(v, m.kind)}</div><div class="hub-note">${esc(plat.latest_date || '—')} · ${esc(state.curPlatform)}</div></div>`;
    }).join('');
    $('#platTrend').innerHTML = trendChart(plat.trend || []);
    const accs = plat.accounts || [];
    $('#platAccSub').textContent = `${accs.length} 个账户 · ${plat.latest_date || '—'}`;
    $('#platAccounts').innerHTML = accs.length ? `<table class="hub-table"><thead><tr><th>项目</th><th>账户</th><th class="num">消耗</th><th class="num">激活</th><th class="num">激活成本</th></tr></thead><tbody>` +
      accs.map(a => `<tr><td>${esc(a.project)}</td><td><b>${esc(a.account)}</b></td><td class="num">${fmtMoney(a.cost)}</td><td class="num">${fmtInt(a.activate)}</td><td class="num">${fmtMoney(a.cpa)}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="hub-empty"><b>暂无账户数据</b>该平台尚未导入数据</div>';
  }

  function renderSources() {
    crumb(['运营管理', '数据源管理']);
    $('#staticNotice').style.display = isLocal ? 'none' : '';
    const projSel = $('#upProject');
    if (!projSel.options.length) {
      projSel.innerHTML = '<option value="">（默认按平台）</option>' + projects().map(p => `<option value="${esc(p.name)}">${esc(p.name)} · ${esc(p.platform)}</option>`).join('');
    }
    const ups = DATA.uploads || [];
    $('#uploadCount').textContent = `${ups.length} 条上传记录`;
    $('#uploadTable').innerHTML = ups.length ? `<table class="hub-table"><thead><tr><th>时间</th><th>文件</th><th>平台</th><th>项目</th><th class="num">总行数</th><th class="num">新增</th><th class="num">覆盖</th><th>说明</th></tr></thead><tbody>` +
      ups.map(u => `<tr><td>${esc((u.uploaded_at || '').replace('T', ' '))}</td><td>${esc(u.filename)}</td><td>${esc(u.platform)}</td><td>${esc(u.project || '—')}</td><td class="num">${u.rows_total}</td><td class="num">${u.rows_inserted}</td><td class="num">${u.rows_updated}</td><td class="hub-card-sub">${esc(u.message || '')}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="hub-empty"><b>暂无上传记录</b>选择 CSV / Excel 文件上传，系统按业务键覆盖入库</div>';
    const cfgs = DATA.column_configs || [];
    $('#cfgList').innerHTML = cfgs.length ? `<table class="hub-table"><thead><tr><th>数据源</th><th>列配置</th><th>更新时间</th></tr></thead><tbody>` +
      cfgs.map(c => `<tr><td>${esc(c.label || c.source_key)}</td><td class="hub-card-sub">${esc(c.column_map)}</td><td>${esc((c.updated_at || '').replace('T', ' '))}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="hub-note">尚无保存的列配置；留空上传时会自动识别常见列名。</div>';
    const st = DATA.collector_state || [];
    $('#collectorTable').innerHTML = st.length ? `<table class="hub-table"><thead><tr><th>Profile</th><th>平台</th><th>项目</th><th>采集状态</th><th>提示</th><th>最近成功</th><th>浏览器</th></tr></thead><tbody>` +
      st.map(c => `<tr>
        <td>${esc(c.profile)}</td><td>${esc(c.platform)}</td><td>${esc(c.project || '—')}</td>
        <td><span class="hub-status ${esc(c.status)}">${c.status === 'login_required' ? '需要你点一下去登录' : esc(c.status === 'ok' ? '正常' : c.status === 'pending' ? '待配置' : c.status === 'profile_in_use' ? '浏览器占用' : c.status)}</span></td>
        <td>${esc(c.message || '—')}</td><td class="hub-card-sub">${esc((c.last_success_at || '').replace('T', ' '))}</td>
        <td>${c.browser_closed ? '已关闭' : '运行中'}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="hub-empty">暂无采集配置</div>';
  }

  function renderAlerts() {
    crumb(['运营管理', '预警设置']);
    const rules = DATA.alert_rules || [];
    $('#alTable').innerHTML = rules.length ? `<table class="hub-table"><thead><tr><th>规则</th><th>指标</th><th>条件</th><th class="num">阈值</th><th>级别</th><th>跳转页面</th><th>启用</th><th></th></tr></thead><tbody>` +
      rules.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.metric)}</td><td>${esc(r.operator)}</td><td class="num">${fmtMoney(r.threshold)}</td><td><span class="hub-status ${r.level === 'critical' ? 'missing' : 'pending'}">${r.level === 'critical' ? '严重' : '提示'}</span></td><td>${esc(r.target_page)}</td><td>${r.enabled ? '是' : '否'}</td><td>${isLocal ? `<button class="hub-btn sm" data-rule-del="${r.id}">删除</button>` : '—'}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="hub-empty">暂无预警规则</div>';
    $$('#alTable [data-rule-del]').forEach(b => b.addEventListener('click', () => {
      post('/api/hub/alert-rule', { action: 'delete', id: Number(b.dataset.ruleDel) }).then(reload).then(renderAlerts);
    }));
    const cfg = DATA.metric_config || [];
    $('#dirTable').innerHTML = `<table class="hub-table"><thead><tr><th>指标</th><th>类型</th><th>当前涨跌判定</th></tr></thead><tbody>` +
      cfg.map(m => `<tr><td><b>${esc(m.label)}</b></td><td>${m.kind === 'cost' || m.kind === 'amount' ? '金额类（两位小数）' : '数量类'}</td><td>${goodWhen(m.key) === 'down' ? '降了算好（绿）' : '升了算好（绿）'}</td></tr>`).join('') + '</tbody></table>' +
      '<div class="hub-note">在总览每张核心指标卡右上角可单独切换「升为好 / 降为好」，设置保存在浏览器本地。</div>';
  }

  const TM_HOURS = [10, 14, 16, 17, 18, 22];
  const KG_HOURS = [10, 14, 18, 22];
  function tmFmtInt(v) { return (v === null || v === undefined) ? '—' : Math.round(Number(v)).toLocaleString('zh-CN'); }
  function tmFmtDec(v) { return (v === null || v === undefined) ? '—' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function tmFmtPct(v) { return (v === null || v === undefined) ? '—' : (Number(v) * 100).toFixed(2) + '%'; }
  function tmFmtEnv(v) { return (v === null || v === undefined) ? '—' : (Number(v) * 100 >= 0 ? '+' : '') + (Number(v) * 100).toFixed(2) + '%'; }

  function renderTmHourly() {
    crumb(['项目-vivo', '腾讯地图', '时报']);
    const TM = window.TM_HOURLY || {};
    const dates = Object.keys(TM.dates || {}).sort().reverse();
    const dSel = $('#tmDate');
    if (!dates.length) {
      $('#tmSub').textContent = '暂无时报数据';
      $('#tmCaliber').textContent = '';
      $('#tmHours').innerHTML = '';
      $('#tmImage').removeAttribute('src');
      $('#tmTable').innerHTML = '<div class="hub-empty"><b>暂无时报数据</b>运行 tools/tm_hourly.py 后自动生成</div>';
      return;
    }
    if (!state.tmDate || !dates.includes(state.tmDate)) state.tmDate = TM.latest_date || dates[0];
    const day = TM.dates[state.tmDate];
    const okHours = TM_HOURS.filter(h => day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
    if (!state.tmHour || !TM_HOURS.includes(state.tmHour)) state.tmHour = TM.latest_hour || okHours[okHours.length - 1] || TM_HOURS[0];
    dSel.innerHTML = dates.map(d => `<option value="${esc(d)}"${d === state.tmDate ? ' selected' : ''}>${esc(d)}</option>`).join('');
    $('#tmHours').innerHTML = TM_HOURS.map(h => {
      const has = !!(day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
      return `<button class="hub-tab${h === state.tmHour ? ' active' : ''}" data-tmh="${h}"${has ? '' : ' disabled style="opacity:.45;cursor:not-allowed"'}>${h}点</button>`;
    }).join('');
    $('#tmCaliber').textContent = day.caliber || TM.caliber || '';
    const node = (day.nodes || {})[String(state.tmHour)];
    if (!node || node.status !== 'ok') {
      $('#tmSub').textContent = `${state.tmDate} ${state.tmHour}点 尚未到达或未出数`;
      $('#tmImage').removeAttribute('src');
      $('#tmTable').innerHTML = '<div class="hub-empty"><b>该时点暂无数据</b>10 / 14 / 16 / 17 / 18 / 22 点自动出图</div>';
      return;
    }
    $('#tmSub').textContent = `统计时段 ${state.tmDate} 00:00~${String(node.hour).padStart(2, '0')}:00（环比昨日同时段）` + (node.note ? ' · ' + node.note : '');
    $('#tmImgSub').textContent = `统计日 ${state.tmDate} · ${String(node.hour).padStart(2, '0')}点 · 与飞书群推送样式一致`;
    $('#tmImage').src = node.image + '?v=' + encodeURIComponent((TM.generated_at || '').replace(/[^0-9]/g, ''));
    const rows = [];
    (node.blocks || []).forEach(b => {
      [['y', ''], ['t', ''], ['env', '环比']].forEach(([k, tag]) => {
        const r = k === 'env' ? b.env : b[k];
        const isEnv = k === 'env';
        const base = isEnv ? b.t : r;
        const dt = isEnv ? '环比' : (r.date || '').replace(/-/g, '/');
        const hour = isEnv ? '' : String(node.hour).padStart(2, '0');
        const name = isEnv ? b.label : b.name;
        const cells = isEnv
          ? [tmFmtEnv(r.show), tmFmtEnv(r.download), tmFmtEnv(r.spent), tmFmtEnv(r.dl_cost),
             tmFmtEnv(r.back_activate), tmFmtEnv(r.act_cost), tmFmtEnv(r.retain),
             tmFmtEnv(r.denom), tmFmtEnv(r.rate)]
          : [tmFmtInt(r.show), tmFmtInt(r.download), tmFmtDec(r.spent), tmFmtDec(r.dl_cost),
             tmFmtInt(r.back_activate), tmFmtDec(r.act_cost), tmFmtInt(r.retain),
             tmFmtInt(r.denom), tmFmtPct(r.rate)];
        rows.push(`<tr class="${isEnv ? 'hub-env-row' : ''}"><td>${esc(dt)}</td><td>${esc(hour)}</td><td><b>${esc(name)}</b></td>${cells.map(c => `<td class="num">${esc(c)}</td>`).join('')}</tr>`);
      });
    });
    $('#tmTable').innerHTML = `<table class="hub-table wide"><thead><tr>
      <th>日期</th><th>时间</th><th>账户</th><th class="num">曝光</th><th class="num">下载</th>
      <th class="num">消耗</th><th class="num">下载均价</th><th class="num">回传激活</th>
      <th class="num">回传激活成本</th><th class="num">留存</th><th class="num">昨日总激活</th>
      <th class="num">t-1实时次留率</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  const XM_HOURS = [10, 14, 16, 18];
  function renderXmHourly() {
    crumb(['项目-vivo', '喜马拉雅极速版', '时报']);
    const XM = window.XM_HOURLY || {};
    const dates = Object.keys(XM.dates || {}).sort().reverse();
    if (!dates.length) {
      $('#xmSub').textContent = '暂无时报数据';
      $('#xmCaliber').textContent = '';
      $('#xmHours').innerHTML = '';
      $('#xmImage').removeAttribute('src');
      $('#xmTable').innerHTML = '<div class="hub-empty"><b>暂无时报数据</b>运行 tools/xm_hourly.py 后自动生成</div>';
      return;
    }
    if (!state.xmDate || !dates.includes(state.xmDate)) state.xmDate = XM.latest_date || dates[0];
    const day = XM.dates[state.xmDate];
    const okHours = XM_HOURS.filter(h => day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
    if (!state.xmHour || !XM_HOURS.includes(state.xmHour)) state.xmHour = XM.latest_hour || okHours[okHours.length - 1] || XM_HOURS[0];
    $('#xmDate').innerHTML = dates.map(d => `<option value="${esc(d)}"${d === state.xmDate ? ' selected' : ''}>${esc(d)}</option>`).join('');
    $('#xmHours').innerHTML = XM_HOURS.map(h => {
      const has = !!(day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
      return `<button class="hub-tab${h === state.xmHour ? ' active' : ''}" data-xmh="${h}"${has ? '' : ' disabled style="opacity:.45;cursor:not-allowed"'}>${h}点</button>`;
    }).join('');
    $('#xmCaliber').textContent = day.caliber || XM.caliber || '';
    const node = (day.nodes || {})[String(state.xmHour)];
    if (!node || node.status !== 'ok') {
      $('#xmSub').textContent = `${state.xmDate} ${state.xmHour}点 尚未到达或未出数`;
      $('#xmImage').removeAttribute('src');
      $('#xmTable').innerHTML = '<div class="hub-empty"><b>该时点暂无数据</b>10 / 14 / 16 / 18 点自动出图</div>';
      return;
    }
    const hh = String(node.hour).padStart(2, '0');
    $('#xmSub').textContent = `统计时段 ${state.xmDate} 00:00~${hh}:00（同比上周同日 · 环比昨日同时段）` + (node.note ? ' · ' + node.note : '');
    $('#xmImgSub').textContent = `统计日 ${state.xmDate} · ${hh}点 · 出价 ${node.bid || '—'} · 推送至飞书群「去哪数据」`;
    $('#xmImage').src = node.image + '?v=' + encodeURIComponent((XM.generated_at || '').replace(/[^0-9]/g, ''));
    const rows = [];
    (node.rows || []).forEach((r, idx) => {
      const bidCell = idx === 0 ? `<td rowspan="${node.rows.length}" style="vertical-align:middle;text-align:center"><b>${esc(node.bid || '—')}</b></td>` : '';
      rows.push(`<tr><td>${esc(r.date)}</td><td>${esc(hh)}</td>${bidCell}` +
        [tmFmtDec(r.spent), tmFmtInt(r.show), tmFmtInt(r.download), tmFmtDec(r.dl_cost),
         tmFmtPct(r.dl_rate), tmFmtInt(r.back_activate), tmFmtDec(r.act_cost),
         tmFmtInt(r.retain), tmFmtPct(r.rate)].map(c => `<td class="num">${esc(c)}</td>`).join('') + '</tr>');
    });
    [['同比', node.tb || {}], ['环比', node.hb || {}]].forEach(([label, e]) => {
      rows.push(`<tr class="hub-env-row"><td><b>${label}</b></td><td></td><td></td>` +
        [tmFmtEnv(e.spent), tmFmtEnv(e.show), tmFmtEnv(e.download), tmFmtEnv(e.dl_cost),
         tmFmtEnv(e.dl_rate), tmFmtEnv(e.back_activate), tmFmtEnv(e.act_cost),
         tmFmtEnv(e.retain), tmFmtEnv(e.rate)].map(c => `<td class="num">${esc(c)}</td>`).join('') + '</tr>');
    });
    $('#xmTable').innerHTML = `<table class="hub-table wide"><thead><tr>
      <th>日期</th><th>时间</th><th>出价</th><th class="num">账户消费</th><th class="num">曝光量</th>
      <th class="num">下载量</th><th class="num">下载成本</th><th class="num">下载率</th>
      <th class="num">激活量</th><th class="num">激活成本</th><th class="num">实时次留</th>
      <th class="num">实时次留率</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  const HK_HOURS = [10, 14, 16, 18, 22];
  function hkNum(v, dec) {
    if (v === null || v === undefined) return '-';
    return Number(v).toLocaleString('zh-CN', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function hkEnv(v) {
    if (v === null || v === undefined) return '-';
    return (Number(v) >= 0 ? '+' : '') + Number(v).toFixed(2) + '%';
  }
  function renderHkHourly() {
    crumb(['项目-荣耀', '酷狗直播', '时报']);
    const HK = window.HK_HOURLY || {};
    const dates = Object.keys(HK.dates || {}).sort().reverse();
    if (!dates.length) {
      $('#hkSub').textContent = '暂无时报数据';
      $('#hkCaliber').textContent = '';
      $('#hkHours').innerHTML = '';
      $('#hkImage').removeAttribute('src');
      $('#hkTable').innerHTML = '<div class="hub-empty"><b>暂无时报数据</b>运行 tools/hk_hourly.py 后自动生成</div>';
      return;
    }
    if (!state.hkDate || !dates.includes(state.hkDate)) state.hkDate = HK.latest_date || dates[0];
    const day = HK.dates[state.hkDate];
    const okHours = HK_HOURS.filter(h => day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status !== 'pending');
    if (!state.hkHour || !HK_HOURS.includes(state.hkHour)) state.hkHour = HK.latest_hour || okHours[okHours.length - 1] || HK_HOURS[0];
    $('#hkDate').innerHTML = dates.map(d => `<option value="${esc(d)}"${d === state.hkDate ? ' selected' : ''}>${esc(d)}</option>`).join('');
    $('#hkHours').innerHTML = HK_HOURS.map(h => {
      const has = !!(day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status !== 'pending');
      return `<button class="hub-tab${h === state.hkHour ? ' active' : ''}" data-hkh="${h}"${has ? '' : ' disabled style="opacity:.45;cursor:not-allowed"'}>${h}点</button>`;
    }).join('');
    $('#hkCaliber').textContent = day.caliber || HK.caliber || '';
    const node = (day.nodes || {})[String(state.hkHour)];
    if (!node || !node.image) {
      $('#hkSub').textContent = `${state.hkDate} ${state.hkHour}点 尚未到达或未出数`;
      $('#hkImage').removeAttribute('src');
      $('#hkTable').innerHTML = '<div class="hub-empty"><b>该时点暂无数据</b>10 / 14 / 16 / 18 / 22 点自动出图</div>';
      return;
    }
    const hh = String(node.hour || state.hkHour).padStart(2, '0');
    $('#hkSub').textContent = `统计时段 ${state.hkDate} 00:00~${hh}:00（今日 vs 昨日同期）`;
    $('#hkImgSub').textContent = `统计日 ${state.hkDate} · ${hh}点 · 推送至飞书群「去哪数据」`;
    $('#hkImage').src = node.image + '?v=' + encodeURIComponent((HK.generated_at || '').replace(/[^0-9]/g, ''));
    if (node.status === 'image_only' || !(node.accounts || []).length) {
      $('#hkTable').innerHTML = '<div class="hub-empty"><b>历史时点仅存图卡</b>明细数据自接入中台起逐时点累积</div>';
      return;
    }
    const rows = (node.accounts || []).map(a => {
      const t = a.today || {}, y = a.yesterday_same_period || {}, m = a.mom || {};
      return `<tr><td><b>${esc(a.name)}</b></td><td>${esc(a.advertiser_id)}</td><td class="num">${hkNum(a.budget, 2)}</td>` +
        [hkNum(y.cost, 2), hkNum(t.cost, 2), hkEnv(m.cost),
         hkNum(y.activate), hkNum(t.activate), hkEnv(m.activate),
         hkNum(y.paid), hkNum(t.paid), hkEnv(m.paid)].map(c => `<td class="num">${esc(c)}</td>`).join('') + '</tr>';
    });
    $('#hkTable').innerHTML = `<table class="hub-table wide"><thead><tr>
      <th>投放类型</th><th>账户ID</th><th class="num">日预算</th>
      <th class="num">昨日同期消耗</th><th class="num">今日消耗</th><th class="num">消耗环比</th>
      <th class="num">昨日同期激活</th><th class="num">今日激活</th><th class="num">激活环比</th>
      <th class="num">昨日同期付费</th><th class="num">今日付费</th><th class="num">付费环比</th>
      </tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  const XH_HOURS = [10, 14, 16, 18];
  function xhPct(v) {
    if (v === null || v === undefined) return '-';
    return (Number(v) * 100).toFixed(2) + '%';
  }
  function renderXhOverview() {
    crumb(['项目-荣耀', '喜马拉雅极速版', '账户总览']);
    const XH = window.XH_HOURLY || {};
    const img = XH.overview_image || 'assets/xh/honor_report_latest.png';
    const latest = XH.latest_date ? (XH.dates || {})[XH.latest_date] : null;
    const node = latest && latest.nodes ? latest.nodes[String(XH.latest_hour)] : null;
    $('#xhOvSub').textContent = '广告主ID 641523 · 荣耀 · 原荣耀喜马拉雅界面'
      + (XH.latest_date ? ` · 最新数据 ${XH.latest_date} ${String(XH.latest_hour || '').padStart(2, '0')}点` : '');
    $('#xhOvCaliber').textContent = XH.caliber || '';
    if (node && node.summary) {
      const s = node.summary;
      $('#xhOvImgSub').textContent = `今日消耗 ${hkNum(s.cost, 2)} · 激活 ${hkNum(s.act)} · 今日次留率 ${xhPct(s.rate)} · 昨日次留率 ${xhPct(s.y_rate)}`;
    } else {
      $('#xhOvImgSub').textContent = '原「喜马拉雅极速版荣耀」对话界面';
    }
    $('#xhOvImage').src = img + '?v=' + encodeURIComponent((XH.generated_at || '').replace(/[^0-9]/g, ''));
  }
  function renderXhHourly() {
    crumb(['项目-荣耀', '喜马拉雅极速版', '时报']);
    const XH = window.XH_HOURLY || {};
    const dates = Object.keys(XH.dates || {}).sort().reverse();
    if (!dates.length) {
      $('#xhSub').textContent = '暂无时报数据';
      $('#xhCaliber').textContent = '';
      $('#xhHours').innerHTML = '';
      $('#xhImage').removeAttribute('src');
      $('#xhTable').innerHTML = '<div class="hub-empty"><b>暂无时报数据</b>运行 tools/xh_hourly.py 后自动生成</div>';
      return;
    }
    if (!state.xhDate || !dates.includes(state.xhDate)) state.xhDate = XH.latest_date || dates[0];
    const day = XH.dates[state.xhDate];
    const okHours = XH_HOURS.filter(h => day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
    if (!state.xhHour || !XH_HOURS.includes(state.xhHour)) state.xhHour = XH.latest_hour || okHours[okHours.length - 1] || XH_HOURS[0];
    $('#xhDate').innerHTML = dates.map(d => `<option value="${esc(d)}"${d === state.xhDate ? ' selected' : ''}>${esc(d)}</option>`).join('');
    $('#xhHours').innerHTML = XH_HOURS.map(h => {
      const has = !!(day.nodes && day.nodes[String(h)] && day.nodes[String(h)].status === 'ok');
      return `<button class="hub-tab${h === state.xhHour ? ' active' : ''}" data-xhh="${h}"${has ? '' : ' disabled style="opacity:.45;cursor:not-allowed"'}>${h}点</button>`;
    }).join('');
    $('#xhCaliber').textContent = day.caliber || XH.caliber || '';
    const node = (day.nodes || {})[String(state.xhHour)];
    if (!node || node.status !== 'ok') {
      $('#xhSub').textContent = `${state.xhDate} ${state.xhHour}点 尚未到达或未出数`;
      $('#xhImage').removeAttribute('src');
      $('#xhTable').innerHTML = '<div class="hub-empty"><b>该时点暂无数据</b>10 / 14 / 16 / 18 点自动出图</div>';
      return;
    }
    const hh = String(node.hour).padStart(2, '0');
    $('#xhSub').textContent = `统计时段 ${state.xhDate} 00:00~${hh}:00（同比上周同日 · 环比昨日同时段）`;
    $('#xhImgSub').textContent = `统计日 ${state.xhDate} · ${hh}点 · 出价 ${node.price || '—'} · 推送至飞书群「去哪数据」`;
    $('#xhImage').src = node.image + '?v=' + encodeURIComponent((XH.generated_at || '').replace(/[^0-9]/g, ''));
    const rows = (node.rows || []).map(r => `<tr><td>${esc(r.date)}</td><td>${esc(hh)}</td><td>${esc(r.price || '—')}</td>` +
      [hkNum(r.cost, 2), hkNum(r.imp), hkNum(r.dl), hkNum(r.dl_cost, 2), xhPct(r.dl_rate),
       hkNum(r.act), hkNum(r.act_cost, 2), hkNum(r.ret), xhPct(r.ret_rate)]
        .map(c => `<td class="num">${esc(c)}</td>`).join('') + '</tr>');
    [['同比', node.yoy || {}], ['环比', node.mom || {}]].forEach(([label, e]) => {
      rows.push(`<tr class="hub-env-row"><td><b>${label}</b></td><td></td><td></td>` +
        [hkEnv(e.cost), hkEnv(e.imp), hkEnv(e.dl), hkEnv(e.dl_cost), hkEnv(e.dl_rate),
         hkEnv(e.act), hkEnv(e.act_cost), hkEnv(e.ret), hkEnv(e.ret_rate)]
          .map(c => `<td class="num">${esc(c)}</td>`).join('') + '</tr>');
    });
    $('#xhTable').innerHTML = `<table class="hub-table wide"><thead><tr>
      <th>日期</th><th>时间</th><th>出价</th><th class="num">账户消费</th><th class="num">曝光量</th>
      <th class="num">下载量</th><th class="num">下载成本</th><th class="num">下载率</th>
      <th class="num">激活量</th><th class="num">激活成本</th><th class="num">实时次留</th>
      <th class="num">实时次留率</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  const QUNAR_MAP = {
    'qunar-daily': 'daily', 'qunar-weekly': 'weekly', 'qunar-hourly': 'hourly',
    'qunar-balance': 'balance', 'qunar-bid': 'bid'
  };
  const QUNAR_NAMES = {
    'qunar-daily': '日报周报', 'qunar-weekly': '周报分析', 'qunar-hourly': '去哪儿时报',
    'qunar-balance': '账户余额监控', 'qunar-bid': '出价版位'
  };

  function hideAllPages() {
    $$('.hub-page').forEach(el => el.style.display = 'none');
    ['daily', 'weekly', 'hourly', 'balance', 'bid'].forEach(p => {
      const el = document.getElementById('page-' + p);
      if (el) el.style.display = 'none';
    });
  }
  function setActive(nav) {
    $$('#hubNav .hub-nav-item').forEach(el => el.classList.toggle('active', el.dataset.nav === nav && (nav !== 'project' || el.dataset.project === state.curProject) && (nav !== 'platform' || el.dataset.platform === state.curPlatform)));
  }
  function go(nav, arg) {
    if (!nav) return;
    hideAllPages();
    state.nav = nav;
    setActive(nav);
    if (nav in QUNAR_MAP) {
      const legacy = document.querySelector(`#legacyNav .nav-item[data-page="${QUNAR_MAP[nav]}"]`);
      if (legacy) legacy.click();
      const el = document.getElementById('page-' + QUNAR_MAP[nav]);
      if (el) el.style.display = 'block';
      crumb(['项目-vivo', '去哪儿旅行', QUNAR_NAMES[nav]]);
      setActive(nav);
      return;
    }
    if (nav === 'qunar') { go('qunar-daily'); return; }
    const OVERVIEW_PROJ = { 'tm-overview': 'tencent-map', 'kg-overview': 'kugou-vivo', 'xm-overview': 'ximalaya-vivo', 'hk-overview': 'kugou-honor', 'xh-overview': 'ximalaya-honor' };
    const PROJ_OVERVIEW = { 'tencent-map': 'tm-overview', 'kugou-vivo': 'kg-overview', 'ximalaya-vivo': 'xm-overview', 'kugou-honor': 'hk-overview', 'ximalaya-honor': 'xh-overview' };
    if (nav === 'project' && PROJ_OVERVIEW[arg]) {
      go(PROJ_OVERVIEW[arg]); return;
    }
    if (nav === 'tm-overview' || nav === 'kg-overview' || nav === 'xm-overview' || nav === 'hk-overview') {
      state.curProject = OVERVIEW_PROJ[nav];
      $('#hub-page-project').style.display = '';
      renderProject('总览');
    } else if (nav === 'xh-overview') {
      state.curProject = 'ximalaya-honor';
      $('#hub-page-xh-overview').style.display = '';
      renderXhOverview();
    } else if (nav === 'tm-hourly') { $('#hub-page-tm-hourly').style.display = ''; renderTmHourly(); }
    else if (nav === 'kg-hourly') { $('#hub-page-kg-hourly').style.display = ''; renderKgHourly(); }
    else if (nav === 'xm-hourly') { $('#hub-page-xm-hourly').style.display = ''; renderXmHourly(); }
    else if (nav === 'hk-hourly') { $('#hub-page-hk-hourly').style.display = ''; renderHkHourly(); }
    else if (nav === 'xh-hourly') { $('#hub-page-xh-hourly').style.display = ''; renderXhHourly(); }
    else if (nav === 'project') { state.curProject = arg || state.curProject; $('#hub-page-project').style.display = ''; renderProject(); }
    else if (nav === 'platform') { state.curPlatform = arg || state.curPlatform; $('#hub-page-platform').style.display = ''; renderPlatform(); }
    else if (nav === 'overview') { $('#hub-page-overview').style.display = ''; renderOverview(); }
    else if (nav === 'sources') { $('#hub-page-sources').style.display = ''; renderSources(); }
    else if (nav === 'alerts') { $('#hub-page-alerts').style.display = ''; renderAlerts(); }
    const target = OVERVIEW_PROJ[nav] ? 'project=' + OVERVIEW_PROJ[nav] : nav;
    history.replaceState(null, '', '#' + target + (arg && !OVERVIEW_PROJ[nav] ? '=' + encodeURIComponent(arg) : ''));
    window.scrollTo(0, 0);
  }

  function bindEvents() {
    $$('#hubNav .hub-nav-item').forEach(el => el.addEventListener('click', () => go(el.dataset.nav, el.dataset.project || el.dataset.platform)));
    $$('[data-nav]').forEach(el => {
      if (!el.closest('#hubNav')) el.addEventListener('click', () => go(el.dataset.nav));
    });
    $('#ovProject').addEventListener('change', e => { state.project = e.target.value; renderOverview(); });
    $('#tmDate').addEventListener('change', e => { state.tmDate = e.target.value; renderTmHourly(); });
    $('#tmHours').addEventListener('click', e => {
      const b = e.target.closest('[data-tmh]');
      if (b && !b.disabled) { state.tmHour = Number(b.dataset.tmh); renderTmHourly(); }
    });
    $('#kgDate').addEventListener('change', e => { state.kgDate = e.target.value; renderKgHourly(); });
    $('#kgHours').addEventListener('click', e => {
      const b = e.target.closest('[data-kgh]');
      if (b && !b.disabled) { state.kgHour = Number(b.dataset.kgh); renderKgHourly(); }
    });
    $('#xmDate').addEventListener('change', e => { state.xmDate = e.target.value; renderXmHourly(); });
    $('#xmHours').addEventListener('click', e => {
      const b = e.target.closest('[data-xmh]');
      if (b && !b.disabled) { state.xmHour = Number(b.dataset.xmh); renderXmHourly(); }
    });
    $('#hkDate').addEventListener('change', e => { state.hkDate = e.target.value; renderHkHourly(); });
    $('#hkHours').addEventListener('click', e => {
      const b = e.target.closest('[data-hkh]');
      if (b && !b.disabled) { state.hkHour = Number(b.dataset.hkh); renderHkHourly(); }
    });
    $('#xhDate').addEventListener('change', e => { state.xhDate = e.target.value; renderXhHourly(); });
    $('#xhHours').addEventListener('click', e => {
      const b = e.target.closest('[data-xhh]');
      if (b && !b.disabled) { state.xhHour = Number(b.dataset.xhh); renderXhHourly(); }
    });
    $$('#top5Dim .hub-tab').forEach(b => b.addEventListener('click', () => {
      $$('#top5Dim .hub-tab').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); state.top5Dim = b.dataset.dim; renderTop5((DATA.overview || {})[state.project] || {});
    }));
    $('#top5Metric').addEventListener('change', e => { state.top5Metric = e.target.value; renderTop5((DATA.overview || {})[state.project] || {}); });
    $('#upSubmit').addEventListener('click', () => {
      if (!isLocal) { $('#upResult').textContent = '线上页为只读快照，请在本地中台上传。'; return; }
      const file = $('#upFile').files[0];
      if (!file) { $('#upResult').textContent = '请先选择 CSV 或 Excel 文件。'; return; }
      const reader = new FileReader();
      reader.onload = () => {
        let cmap = {};
        try { cmap = $('#upColumnMap').value.trim() ? JSON.parse($('#upColumnMap').value) : {}; }
        catch (e) { $('#upResult').textContent = '列配置不是合法 JSON。'; return; }
        const body = {
          filename: file.name, platform: $('#upPlatform').value, project: $('#upProject').value,
          account: $('#upAccount').value, stat_date: $('#upDate').value, column_map: cmap,
          content_b64: btoa(String.fromCharCode(...new Uint8Array(reader.result)))
        };
        $('#upResult').textContent = '正在写入…';
        post('/api/hub/upload', body).then(r => {
          $('#upResult').textContent = r.error ? '上传失败：' + r.error : `完成：共 ${r.rows_total} 行，新增 ${r.inserted}，覆盖 ${r.updated}（业务键去重不累加）`;
          return reload();
        }).then(renderSources).catch(e => { $('#upResult').textContent = '上传失败：' + e; });
      };
      reader.readAsArrayBuffer(file);
    });
    $('#cfgSave').addEventListener('click', () => {
      if (!isLocal) { $('#cfgList').textContent = '请在本地中台保存列配置。'; return; }
      let cmap;
      try { cmap = JSON.parse($('#cfgMap').value); } catch (e) { alert('列配置 JSON 不合法'); return; }
      post('/api/hub/column-config', { source_key: $('#cfgKey').value, column_map: cmap })
        .then(reload).then(renderSources);
    });
    $('#alAdd').addEventListener('click', () => {
      if (!isLocal) { $('#alTable').textContent = '请在本地中台新增预警规则。'; return; }
      post('/api/hub/alert-rule', {
        action: 'add', name: $('#alName').value, metric: $('#alMetric').value,
        operator: $('#alOp').value, threshold: Number($('#alThreshold').value),
        level: $('#alLevel').value, target_page: $('#alTarget').value
      }).then(reload).then(renderAlerts);
    });
  }

  async function init() {
    clock(); setInterval(clock, 30000);
    await reload();
    bindEvents();
    hideAllPages();
    $('#hub-page-overview').style.display = '';
    renderOverview();
    setActive('overview');
    const hash = (location.hash || '').replace(/^#/, '');
    if (hash) {
      const [nav, arg] = hash.split('=');
      go(nav, arg ? decodeURIComponent(arg) : undefined);
    }
  }
  window.addEventListener('hashchange', () => {
    const hash = (location.hash || '').replace(/^#/, '');
    if (hash) {
      const [nav, arg] = hash.split('=');
      go(nav, arg ? decodeURIComponent(arg) : undefined);
    }
  });
  document.addEventListener('DOMContentLoaded', init);
})();
