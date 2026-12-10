# 智能投放中台

> 数据更新：本站点数据文件由数据团队在本地聚合后自动推送更新，无需手动上传。

左侧导航中：

- **日报周报（默认页）**：去哪儿旅行**真实数据**的「商店日报 / 非商店日报」
- **周报分析**：真实数据的「商店版块（6项）/ 非商店版块（10项）」，两周对比，可按周切换（最近12周）+ 客户返数四维度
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
