# 拾日内测统计（shiri-telemetry）部署指南

> 全程在你的电脑浏览器 + PowerShell 完成，约 30 分钟。控制台地址：**https://tcb.cloud.tencent.com**（腾讯云 CloudBase 控制台），登录后选择 **shiri-dev** 环境。以下每一步都是你部署 `shiri-ai` 时走过的同类操作，只是对象换成 telemetry。

## 第 1 步：数据库建表（5 分钟，位置和当初跑 003_ai_quota.sql 一样）

1. 控制台左侧菜单 → **数据库** → **PostgreSQL** → **SQL 编辑器**
2. 打开项目里的 `cloudbase/migrations/006_metrics.sql`，全选复制，粘贴进编辑器 → **执行**
3. 预期结果：`public` 里出现三样东西——表 `shiri_metrics_counts`、函数 `shiri_metric_upsert`、视图 `shiri_metrics_weekly`
4. 此脚本可重复执行，只新增统计对象，不碰好友/AI/照片任何已有数据

## 第 2 步：准备两个环境变量的值（2 分钟）

| 变量 | 值 | 从哪拿 |
|---|---|---|
| `SHIRI_METRIC_SERVICE_KEY` | 本环境 service_role 凭证 | **和 `shiri-ai` 的 `SHIRI_AI_SERVICE_KEY` 是同一个值**。控制台 → 云函数 → shiri-ai → 函数配置 → 环境变量，复制现值 |
| `SHIRI_METRIC_SALT` | 随机 32 位字符串 | PowerShell 里执行下面的命令生成一次，**存好，以后永不更换**（换了历史数据无法按人合并） |

```powershell
-join ((48..57)+(97..122) | Get-Random -Count 32 | %{[char]$_})
```

## 第 3 步：部署 shiri-telemetry 云函数（10 分钟）

1. **打包**：在电脑上打开文件夹 `cloudbase/functions/shiri-telemetry`，选中 `index.js`、`package.json`、`scf_bootstrap` 三个文件 → 右键 → 压缩为 ZIP。注意：ZIP 的根目录就是这三个文件，**不要**把外层文件夹一起压进去
2. 控制台 → **云函数**：
   - 之前没部署过：**新建 → HTTP 云函数** → 名称 `shiri-telemetry`，运行时 **Node.js 20.19**，上传 ZIP；启动命令 `node index.js`，监听 **9000**，超时建议 10 秒
   - 已部署过旧版：进入函数 → 用 ZIP 更新代码
3. 函数配置 → **环境变量**，逐条添加：

```
SHIRI_ENV_ID          = <你的环境 ID，与 shiri-ai 里填的相同>
SHIRI_METRIC_SERVICE_KEY = <第 2 步复制的 service_key>
SHIRI_METRIC_SALT     = <第 2 步生成的 32 位串>
SHIRI_ALLOWED_ORIGINS = https://localhost,https://shiri.pages.dev,https://shiri.eu.cc
SHIRI_CORS_OWNER      = gateway
```

4. 保存配置并部署，函数状态应为「可用」

## 第 4 步：网关路由（2 分钟，和 /shiri-ai 的路由同页操作）

控制台 → **HTTP 访问服务/网关** → **新建路由**：

- 路径：`/shiri-telemetry`，绑定上面这个函数
- 方法：`POST` 和 `OPTIONS`
- CORS：与 `/shiri-ai` 保持一致（由网关负责 CORS）；Origin 列表加 `https://localhost`，如需网页端上报再追加官网 HTTPS 域名；**不要填 `*`**

## 第 5 步：验证（不用真机，3 分钟）

记下你的网关域名（形如 `https://<环境ID>-<账号>.ap-shanghai.app.tcloudbase.com`），在 PowerShell：

```powershell
# 1. 无 token —— 预期 401（PowerShell 会把 4xx 当异常抛出，看错误里的状态码即可）
Invoke-WebRequest -Uri "https://<你的网关域名>/shiri-telemetry" -Method POST -ContentType "application/json" -Body '{"version":"0.8.4","events":[{"name":"app_open","day":"2026-11-10","count":1}]}'

# 2. 假 token —— 预期 401
Invoke-WebRequest -Uri "https://<你的网关域名>/shiri-telemetry" -Method POST -ContentType "application/json" -Headers @{Authorization="Bearer invalid"} -Body '{"version":"0.8.4","events":[{"name":"app_open","day":"2026-11-10","count":1}]}'
```

回 SQL 编辑器执行 `SELECT * FROM public.shiri_metrics_counts;` → 应为 0 行（客户端还没接通，正常）。

## 第 6 步：接通客户端、发 v0.8.4（配合你本周的发版计划）

1. 改 `src/beta-analytics.mjs` 第 4 行：
   `export const BETA_CONFIG=Object.freeze({endpoint:'https://<你的网关域名>/shiri-telemetry'});`
   ⚠️ 该域名必须与 `/shiri-media` 的域名相同（客户端校验同源）——同一个网关下天然满足，你不用额外做任何事
2. 本地验证：`npm run check:source`，再 `node --test tests/beta-analytics.test.mjs`
3. 正常打 v0.8.4 → 发蒲公英 → GitHub Release
4. **更新公告必须包含这句**：`设置 → 帮助改善内测体验 → 勾选「自愿参与内测统计」。统计只记操作次数和日期，不含任何照片、文字内容，可随时关闭。`
5. 你自己先装新版并打开开关 → 在 App 里保存一条片刻 → SQL 编辑器查 `shiri_metrics_counts` 应出现一行（h 是 32 位哈希，n=first_save 或 app_open）→ 链路全通

## 第 7 步：每周日 20:00 看数（30 秒）

SQL 编辑器执行：

```sql
SELECT * FROM public.shiri_metrics_weekly;
```

| 列 | 含义 | 对应判定表 |
|---|---|---|
| `wau` | 近 7 日打开过的账号数 | 北极星的分母 |
| `wau3` | 近 7 日打开 ≥3 天的账号数 | H1 分子 |
| `h1_rate` | wau3 ÷ wau（百分比） | **H1 的验证指标，抄进看板** |
| `savers` | 保存过片刻的账号数 | 记录行为 |
| `reporters` | 看过复盘的账号数 | H3 分子 |
| `friend_viewers` | 看过好友近况的账号数 | 社交层活跃 |
| `auth_setters` | 配置过授权的账号数 | H2（需客户端补一行打点后生效） |
| `sync_error_users` | 遇到同步错误的账号数 | 突然变高优先查同步链路 |

## 三个提醒

1. **统计开关默认关闭**。部署完不等于有数据——用户不打开开关就没有任何上报。公告引导是这条链路能否产出数据的决定性一步。
2. **隐私边界**：`shiri_metrics_counts` 里只有「32 位哈希 + 日期 + 事件名 + 次数 + 版本号」，没有邮箱、没有内容、哈希不可逆。视图也只输出聚合数字。符合你设置页对用户的承诺。
3. `shiri-stats` 那个独立统计函数已不需要——聚合直接用 SQL 视图，少维护一个函数（按你「最小修改」的规矩砍掉的）。
