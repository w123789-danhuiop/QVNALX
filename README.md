# 智能投放中台

左侧导航中：

- **日报周报（默认页）**：去哪儿旅行**真实数据**的「商店日报 / 非商店日报」
- **周报分析**：真实数据的「商店版块（6项）/ 非商店版块（10项）」，两周对比，可按周切换（最近12周）+ 客户返数四维度
- **去哪儿时报**：去哪儿旅行 vivo 分时数据（10/12/15/18/21 节点），商店/非商店整体+出价维度，今日 vs 昨日环比
- **账户余额监控**（去哪儿数据下）：去哪儿 4 账户的余额、近7日日均消耗、预计可用天数与告警分级
- **月维度分析**：按同事截图复刻的界面演示（示意数据）

## 日报数据说明

数据源：`去哪儿-数据汇总.xlsx` 的「日报数据源」sheet（126,945 行，2026-01-01 ~ 2026-12-09）。

分类口径（与业务对齐）：

- **商店日报** = 分发 + 搜索（账户：拉新-商店、拉新-商店-付费助攻）
- **非商店日报** = 信息流 + 联盟（账户：拉新-非商店、非商店-vpush）

资源位来自广告计划名关键词；数据表按「日期 × 资源位」展示，每日先出合计行、再列各资源位子行。指标含消耗、展示、点击、下载、点击率/下载率/激活率、下载/激活/付费成本、激活、付费、注册。

支持：商店/非商店切换、月份筛选、资源位筛选、按日消耗(柱)+激活(线)趋势图、下载当前表格 CSV。

## 周报分析板块

商店版块：①整体两周对比 ②出价模型/版位(分发·搜索) ③定向人群 ④极速唤新 ⑤单付费常规vs高峰提价(含环比) ⑥新增权益资源(词包/文案/搜索三图/搜索提词/富媒体大三图)。

非商店版块：①整体概览 ②分账户 ③素材版位(视频/图片) ④业务线(活动/机票/酒店) ⑤素材类型(混剪/微动/图片/真人/AI/组合) ⑥出价模型(激活/付费) ⑦人群定向 ⑧高峰时段对比 ⑨素材测试 ⑩本周Top5素材。

每板块展示本周/上周消耗与各效率指标 + 消耗环比，可下载全部 CSV。维度由计划名关键词解析（客户返数来自转化 sheet，客户更新 Excel 后重跑脚本即可刷新）。

**周次切换**：页面右上角「统计周次」下拉可选最近 12 个完整周，每周自动对比上一周。

**客户返数四维度**：页面顶部「客户返数核心指标」展示返数激活数、返数激活成本、当日新客量、当日新客成本（本周/上周/环比）。客户返数由客户每周日更新，未更新的周会标记「待客户周日更新」。注意：非商店返数在源表中目前仅更新到 2026-07-31，之后日期返数列为空，属正常滞后。

默认展示最近完整周 2026-11-30~12-06 vs 11-23~11-29。

## 去哪儿时报与实时快照

四个板块：①商店/非商店整体与环比 ②商店(新老客)出价 ③商店(新客)出价 ④非商店出价；出价维度由计划名解析（nobid/付费/激活/注册）。节点 N 点 = 当日 00:00~(N-1):00 累计，环比对比前一日同一节点。激活用 `back_activate`（回传激活），付费用 `custom_pay_dedup`（自定义付费去重），与业务截图口径一致。

**实时快照（重要）**：VIVO 的激活/曝光存在 T+1 回传回溯——当天推送看到的实时值（如 12-09 非商店激活 464）与隔天重新拉取的值（620）不同。为保留"当时推送的数字"，`push_hourly_feishu.py` 在每次推送前会由 `capture_hourly_snapshot.py` 把当前实时数据按「日期+节点」存一份快照（永久保留、不覆盖）。时报页右上角「数据源」下拉可在"实时数据（会回溯）"与各"快照 日期 节点点（捕获时间）"之间切换，回看当时的原始值，与客户截图口径一致。

> 机制自 2026-12-10 起启用，此前日期（如 12-09）无快照、无法补回。定时推送由 `tools/scheduler_hourly.py` 常驻进程在 10/12/15/18/21 点触发并保持运行，图片推送到飞书群「去哪数据」。

## 账户余额监控与告警

监控去哪儿 4 个账户（qunaer 商店 / qunarn 商店新客 / qunaeer 非商店 / qunara vpush）的余额与消耗：

- **账户余额**：`fact_account_fund` 最新快照；
- **近7日日均消耗**：最近 7 个完整自然日（T-7~T-1，不含今日）的 DAY/conversion/spent 之和 ÷ 7；
- **预计可用天数** = 余额 ÷ 近7日日均消耗；
- **告警分级**：可用 < 7 天=🔴严重，7~15 天=🟡提示（阈值可在 config.json 的 `balance_warn_days` / `balance_critical_days` 调整）。

`tools/aggregate_balance.py`（`--pull` 先刷新资金+补拉日报）生成 `qunar_balance.json`；`tools/push_balance_alert.py` 按样例格式（⚠️全产品告警 / 🔴严重 / 🟡提示）推送到飞书群「去哪数据」，同一"日期+级别+账户"当天去重，`--dry-run` 预览、`--force` 强推。调度器在每个时报节点顺带检查余额告警。

> 当前 4 个去哪儿账户可用天数均 > 20 天，暂时无告警。页面数据与快照见 `qunar-balance.js`。

## 本地打开

双击 `index.html`，或在目录内启动静态服务：

```bash
python -m http.server 8766
# 浏览器打开 http://127.0.0.1:8766
```

## 部署

纯静态文件，可直接作为 GitHub Pages 站点使用（仓库 Settings → Pages → Deploy from a branch → main / root）。数据内联在 `qunar-data.js`，无需后端或网络请求。

## 文件

- `index.html` — 页面结构
- `styles.css` — 样式
- `app.js` — 月维度演示数据 + 去哪儿日报/周报渲染/交互
- `qunar-data.js` — 去哪儿日报数据（`window.QUNAR_DAILY`，由生成脚本产出）
- `qunar_daily.json` — 同上的 JSON 版本，便于其它程序读取
- `qunar-weekly.js` — 去哪儿周报数据，含最近12周（`window.QUNAR_WEEKLY`）
- `qunar_weekly.json` — 同上的 JSON 版本
- `qunar-hourly.js` — 去哪儿时报数据（`window.QUNAR_HOURLY`）
- `qunar-hourly-snapshots.js` — 时报实时快照（`window.QUNAR_HOURLY_SNAPSHOTS`，推送时刻捕获、不覆盖）

## 数据更新

在 `account-hub` 目录运行聚合脚本重新生成数据（只读原始 Excel，不修改源文件）：

```bash
cd ../account-hub
python tools/aggregate_qunar.py      # 日报 -> data/qunar_daily.json
python tools/aggregate_weekly.py     # 周报 -> data/qunar_weekly.json（12周）+ base
```

然后把新数据同步到本目录（静态站用内联 JS）：

```bash
python -c "import json;d=json.load(open('../account-hub/data/qunar_daily.json',encoding='utf-8'));open('qunar-data.js','w',encoding='utf-8').write('window.QUNAR_DAILY='+json.dumps(d,ensure_ascii=False)+';')"
python -c "import json;d=json.load(open('../account-hub/data/qunar_weekly.json',encoding='utf-8'));open('qunar-weekly.js','w',encoding='utf-8').write('window.QUNAR_WEEKLY='+json.dumps(d,ensure_ascii=False)+';')"
```

> 任意日期区间（本地账户中台 8765 支持）：`GET /api/qunar/weekly/custom?current=2026-11-30:2026-12-06&previous=2026-11-23:2026-11-29`，基于 `qunar_weekly_base.json` 实时聚合。静态站因无后端，只能按预生成的 12 周切换。

> 注意：数据文件不含任何账号凭证；VIVO/荣耀凭证始终只留在各自的授权脚本内。
