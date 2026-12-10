# 智能投放中台

左侧导航中：

- **日报周报（默认页）**：去哪儿旅行**真实数据**的「商店日报 / 非商店日报」
- **月维度分析**：按同事截图复刻的界面演示（示意数据）

## 日报数据说明

数据源：`去哪儿-数据汇总.xlsx` 的「日报数据源」sheet（126,945 行，2026-01-01 ~ 2026-12-09）。

分类口径（与业务对齐）：

- **商店日报** = 分发 + 搜索（账户：拉新-商店、拉新-商店-付费助攻）
- **非商店日报** = 信息流 + 联盟（账户：拉新-非商店、非商店-vpush）

资源位来自广告计划名关键词；数据表按「日期 × 资源位」展示，每日先出合计行、再列各资源位子行。指标含消耗、展示、点击、下载、点击率/下载率/激活率、下载/激活/付费成本、激活、付费、注册。

支持：商店/非商店切换、月份筛选、资源位筛选、按日消耗(柱)+激活(线)趋势图、下载当前表格 CSV。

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
- `app.js` — 月维度演示数据 + 去哪儿日报渲染/交互
- `qunar-data.js` — 去哪儿日报数据（`window.QUNAR_DAILY`，由生成脚本产出）
- `qunar_daily.json` — 同上的 JSON 版本，便于其它程序读取

## 数据更新

在 `account-hub` 目录运行聚合脚本重新生成数据（只读原始 Excel，不修改源文件）：

```bash
cd ../account-hub
python tools/aggregate_qunar.py
# 生成 data/qunar_daily.json
```

然后把新数据同步到本目录（静态站用内联 JS）：

```bash
python -c "import json;d=json.load(open('../account-hub/data/qunar_daily.json',encoding='utf-8'));open('qunar-data.js','w',encoding='utf-8').write('window.QUNAR_DAILY='+json.dumps(d,ensure_ascii=False)+';')"
```

> 注意：数据文件不含任何账号凭证；VIVO/荣耀凭证始终只留在各自的授权脚本内。
