# 修复文档 (FIXES.md)

本文档记录每次修复的根因、方案、验证方法和回滚步骤。

---

## v0.5.0 (2026-08-07) — 重构：登录 session 保持 + 正向确认

### 症状
自动登录成功，但查询时 puppeteer 截图和 HTTP 请求都显示登录页面（"登录 / 注册"）。旧 Cookie 在同一个浏览器 tab 里验证通过，但一到新 tab/HTTP 请求就失效。

### 根因
**二重问题**：
1. `performAutoLogin` 登录后立即 `page.close()` 关闭浏览器页面。puppeteer 的 session cookies 随页面销毁而失效。后续新开的 puppeteer 页面和 `ctx.http.get()` HTTP 请求拿到的是已经死掉的 Cookie 字符串。
2. 验证逻辑只检查"不是登录页"（负向确认），但没检查"真的有排位数据"（正向确认）。session cookies 有时能让页面看起来"已登录"但实际数据请求会返回 403。

### 修复
1. **`performAutoLogin` 不再关闭页面**：返回 `{cookies, page}` 对象，调用方通过 `loginPage` 变量持有这个页面
2. **`fetchHtml` 优先用存活页面**：如果 `loginPage` 存在，用它导航获取 HTML 代替 `ctx.http.get()`
3. **`takeScreenshot` 复用 `loginPage`**：同一个 browser session 内截图，避免 Cookie 跨 session 失效
4. **正向确认登录**：验证时用 `waitForSelector('[class*="status_name"], [class*="character_name"]')` 等待真正的排位数据元素出现，再额外检查页面文本不含"登录 / 注册"
5. **新增 `closeLoginPage()`**：命令结束时清理浏览器资源

### 验证
```bash
npm test  # 11 tests
```
日志中应看到 `登录验证通过（已确认页面包含排位数据），保持浏览器 session 存活`

### 回滚
```bash
git revert <commit-hash>
npm run build && npm version patch && npm publish
```

---

## v0.4.9 (2026-08-07) — 修复 `looksLikeLoginPage` 对 profile 页面的误判

### 症状
v0.4.8 的 Cookie 验证步骤总是通过（显示"Cookie 验证有效"），但实际查询时仍返回 403，截图显示登录页面（"登录 / 注册"）。验证步骤形同虚设。

### 根因
`looksLikeLoginPage()` 函数的 `hasProfileContent` 正则中包含 `profile` 关键词：
```
/character_character_status|段位积分|league.?point|rank|profile/
```
验证步骤导航到 `/profile/3673694992` 时，页面 HTML 的 URL 和 meta 标签中包含 `profile`，导致 `hasProfileContent` 匹配成功 → `looksLikeLoginPage` 返回 `false`（认为不是登录页）→ 验证通过 → 拿着过期 Cookie 继续查询 → 403。

### 修复
1. 将 `hasProfileContent` 重命名为 `hasRealProfileContent`，移除模糊的 `profile` 和 `rank` 关键词
2. 改用真正表示"已登录状态"的页面特征：`character_character_status`、`段位积分`、`league.?point`、`所用角色`、`character_name`
3. 只有在**没有**真实排位内容 AND **有**登录关键词+登录表单时，才判定为登录页

### 验证
```bash
npm run build
node -e "const c=require('fs').readFileSync('./lib/index.js','utf8'); \
  console.log('hasRealProfileContent:', c.includes('hasRealProfileContent')); \
  console.log('profile keyword removed:', !c.match(/character_character_status.*rank.*profile/))"
```

### 回滚
```bash
git revert <commit-hash>
npm run build && npm version patch && npm publish
```

---

## v0.4.8 (2026-08-07) — 自动登录 Cookie 有效性验证

### 症状
自动登录成功获取 Cookie 后，查询玩家数据时服务器返回 `403 Forbidden`，截图显示登录页面而非玩家数据。

### 根因
`performAutoLogin()` 在检测到"已登录状态"时直接复用 puppeteer 浏览器中缓存的旧 Cookie，**没有验证 Cookie 是否仍然有效**。puppeteer 浏览器的主页可能因为有残留 session 而显示"已登录"，但这些旧 Cookie 实际已过期，无法通过 Capcom 服务器的数据 API 鉴权。

### 修复
在 `src/index.ts` 的 `performAutoLogin()` 中，获取"已登录"Cookie 后增加验证步骤：
1. 用获取到的 Cookie 导航到一个需要登录的 profile 页面
2. 检查页面内容是否跳转到了登录页
3. 如果 Cookie 有效 → 返回
4. 如果 Cookie 失效 → 继续执行完整登录流程（输入邮箱密码重新登录）

### 验证
```bash
npm test  # 检查 "profile/3673694992" 和 "Cookie.*已失效" 在编译产物中存在
```

日志中应看到 `Cookie 验证有效` 或 `Cookie 已失效...需要重新登录` 而不是直接返回旧 Cookie。

### 回滚
```bash
git revert d4c6dea
npm run build
npm version patch
npm publish
```
或者手动在 `performAutoLogin()` 的 `if (cookieString)` 分支中删除验证逻辑，恢复为直接 `return cookieString;`。

---

## v0.4.7 (2026-08-07) — Marketplace 元数据解析崩溃

### 症状
Koishi 控制台安装插件后报 `Cannot convert undefined or null to object` 错误，插件显示为禁用状态（`~streetfighter6-search`），从未被加载。

### 根因
`package.json` 中 `koishi.description` 只定义了 `zh`（中文）但没有 `en`（英文）。Koishi marketplace 在处理插件元数据时尝试读取 `koishi.description.en`，结果为 `undefined`，后续代码尝试对 `undefined` 执行对象操作（如 `Object.keys()`），导致崩溃。

### 修复
在 `package.json` 的 `koishi.description` 中补充 `en` 字段。

### 验证
```bash
node -e "const p=require('./package.json'); console.log(p.koishi.description.en)"
```
应输出非空英文描述。

### 回滚
```bash
git revert 4135ed4
npm run build
npm version patch
npm publish
```
或手动删除 `package.json` 中 `koishi.description.en` 字段。

---

## v0.4.6 (2026-08-07) — 构建脚本文件名不匹配

### 症状
`npm run build` 报错 `Cannot find module '...build.mjs'`，插件无法构建。

### 根因
构建脚本实际文件名为 `build.cjs`（使用 CommonJS `require('esbuild')` 语法），但 `package.json` 的 `scripts.build` 和 `scripts.prepublishOnly` 引用了不存在的 `build.mjs`。v0.4.5 提交时文件已被命名为 `.cjs`，但 `package.json` 未同步更新。

### 修复
在 `package.json` 中将 `build.mjs` 改为 `build.cjs`（第 10、11 行）。

### 验证
```bash
npm run build  # 应正常完成，无报错
node -e "const p=require('./lib/index.js'); console.log(p.name)"  # 应输出 streetfighter6-search
```

### 回滚
```bash
git revert 986a3ad
npm run build
npm version patch
npm publish
```
