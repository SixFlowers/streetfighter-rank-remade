"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Config = exports.inject = exports.name = void 0;
exports.apply = apply;
const koishi_1 = require("koishi");
exports.name = 'streetfighter6-rank';
exports.inject = ['puppeteer', 'database'];
exports.Config = koishi_1.Schema.intersect([
    koishi_1.Schema.object({
        // 网站连接配置
        baseUrl: koishi_1.Schema.string().default('https://www.streetfighter.com/6/buckler').description('Buckler 网站基础地址'),
        locale: koishi_1.Schema.union([
            koishi_1.Schema.const('zh-hans').description('简体中文'),
            koishi_1.Schema.const('zh-hant').description('繁體中文'),
            koishi_1.Schema.const('en-us').description('English'),
            koishi_1.Schema.const('ja-jp').description('日本語'),
            koishi_1.Schema.const('ko-kr').description('한국어'),
        ]).default('zh-hans').description('页面语言'),
        userAgent: koishi_1.Schema.string().default('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36').description('浏览器标识'),
        cookie: koishi_1.Schema.string().role('secret').description('手动设置的登录 Cookie（如配置了自动登录则优先使用自动登录）'),
    }).description('网站连接配置'),
    koishi_1.Schema.object({
        // 自动登录配置
        capcomEmail: koishi_1.Schema.string().role('secret').description('CAPCOM ID 邮箱（配置后将自动登录获取Cookie）'),
        capcomPassword: koishi_1.Schema.string().role('secret').description('CAPCOM ID 密码'),
        cookieRefreshInterval: koishi_1.Schema.number().default(0).description('自动刷新 Cookie 的时间间隔（小时），设置为 0 则禁用自动刷新。'),
    }).description('自动登录配置'),
    koishi_1.Schema.object({
        // 功能开关
        enableTextOutput: koishi_1.Schema.boolean().default(true).description('启用文本信息输出'),
        enableScreenshotOutput: koishi_1.Schema.boolean().default(true).description('启用截图输出'),
        enableForwardMessage: koishi_1.Schema.boolean().default(false).description('启用合并转发消息（玩家搜索结果）'),
    }).description('功能开关'),
    koishi_1.Schema.object({
        // 调试选项
        debug: koishi_1.Schema.boolean().default(false).description('输出详细调试日志'),
    }).description('调试选项'),
]).description('Street Fighter 6 玩家信息查询插件');
const logger = new koishi_1.Logger('streetfighter6-rank');
// 简单内存缓存
class SimpleCache {
    ttlSec;
    store = new Map();
    constructor(ttlSec) {
        this.ttlSec = ttlSec;
    }
    get(key) {
        const item = this.store.get(key);
        if (!item)
            return;
        if (Date.now() > item.expires) {
            this.store.delete(key);
            return;
        }
        return item.value;
    }
    set(key, value) {
        this.store.set(key, { value, expires: Date.now() + this.ttlSec * 1000 });
    }
    clear() {
        this.store.clear();
    }
}
// 在日志中脱敏 Cookie
function redactCookie(c) {
    if (!c)
        return '';
    const n = Math.min(8, Math.floor(c.length / 4));
    return c.slice(0, n) + '…' + c.slice(-n);
}
function apply(ctx, config) {
    const log = logger;
    // 创建专门的数据表来存储 SF6 玩家ID绑定
    ctx.model.extend('streetfighter6_binding', {
        id: 'unsigned',
        userId: 'string',
        playerId: 'string',
    }, {
        primary: 'id',
        autoInc: true,
    });
    // 内部常量
    const CACHE_TTL = 600; // 缓存时间 600 秒
    const HTTP_TIMEOUT = 15000; // HTTP 超时 15 秒
    const COOLDOWN_SEC = 5; // 冷却时间 5 秒
    const SHOW_WAITING_MESSAGE = true; // 显示等待消息
    let runtimeCookie = (config.cookie?.trim() || process.env.SF6_COOKIE || '').trim();
    let loginInProgress = false;
    let lastLoginAttempt = 0;
    const LOGIN_RETRY_INTERVAL = 300000; // 5分钟重试间隔
    const rankCache = new SimpleCache(CACHE_TTL);
    const screenshotCache = new SimpleCache(CACHE_TTL);
    const winRateCache = new SimpleCache(CACHE_TTL);
    const winRateScreenshotCache = new SimpleCache(CACHE_TTL);
    const leaguePointScreenshotCache = new SimpleCache(CACHE_TTL);
    const battlelogScreenshotCache = new SimpleCache(CACHE_TTL);
    const playerSearchCache = new SimpleCache(CACHE_TTL);
    const playerSearchScreenshotCache = new SimpleCache(CACHE_TTL);
    const cooldownMap = new Map();
    // 增强日志输出
    function debugLog(message, ...args) {
        if (config.debug) {
            log.info(`[DEBUG] ${message}`, ...args);
        }
    }
    function infoLog(message, ...args) {
        log.info(`[INFO] ${message}`, ...args);
    }
    function warnLog(message, ...args) {
        log.warn(`[WARN] ${message}`, ...args);
    }
    // 自动登录到CAPCOM ID获取Cookie
    async function performAutoLogin(force = false) {
        if (!config.capcomEmail || !config.capcomPassword) {
            debugLog('未配置CAPCOM登录信息，跳过自动登录');
            return null;
        }
        if (loginInProgress) {
            debugLog('登录正在进行中，跳过重复登录');
            return null;
        }
        const now = Date.now();
        // 仅在非强制模式下检查时间间隔
        if (!force && lastLoginAttempt && (now - lastLoginAttempt) < LOGIN_RETRY_INTERVAL) {
            debugLog(`距离上次登录尝试不足${LOGIN_RETRY_INTERVAL / 60000}分钟，跳过登录`);
            return null;
        }
        if (!ctx.puppeteer) {
            warnLog('自动登录需要 puppeteer 服务，请安装 koishi-plugin-puppeteer');
            return null;
        }
        loginInProgress = true;
        lastLoginAttempt = now;
        infoLog('开始自动登录 CAPCOM ID...');
        const page = await ctx.puppeteer.page();
        try {
            // 设置浏览器环境
            await page.setUserAgent(config.userAgent);
            await page.setViewport({ width: 1920, height: 1080 });
            // 新增：先访问主页检查登录状态
            debugLog('访问Buckler主页检查登录状态...');
            await preSetConsentCookies(page);
            await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: 'networkidle2', timeout: 120000 });
            const mainPageHtml = await page.evaluate(() => document.documentElement.outerHTML);
            // 通过检查页面是否包含特定的个人资料链接来判断是否已登录
            const isLoggedIn = !looksLikeLoginPage(mainPageHtml) && /profile\/\d+/.test(mainPageHtml);
            if (isLoggedIn) {
                debugLog('检测到已登录状态，直接获取Cookie');
                const cookies = await page.cookies();
                const cookieString = cookies
                    .map(cookie => `${cookie.name}=${cookie.value}`)
                    .join('; ');
                if (cookieString) {
                    infoLog('已处于登录状态，成功获取Cookie');
                    return cookieString;
                }
                else {
                    debugLog('虽检测到登录状态，但未能获取到有效Cookie，继续执行标准登录流程...');
                }
            }
            else {
                debugLog('未检测到登录状态，执行标准登录流程...');
            }
            // 第一步：直接访问登录页面
            const loginUrl = `${config.baseUrl}/${config.locale}/auth/loginep?redirect_url=/`;
            debugLog(`直接访问登录页面: ${loginUrl}`);
            await page.goto(loginUrl, { waitUntil: 'networkidle2', timeout: 120000 });
            // 等待页面加载完成，然后检查当前页面内容
            debugLog('分析登录页面结构...');
            const currentUrl = page.url();
            debugLog(`当前页面URL: ${currentUrl}`);
            const pageContent = await page.evaluate(() => document.body.innerText.toLowerCase());
            debugLog(`页面内容关键词: ${pageContent.substring(0, 200)}`);
            // 第二步：处理Cookie接受界面
            if (pageContent.includes('cookies') || pageContent.includes('cookie')) {
                debugLog('检测到Cookie接受界面，尝试点击接受按钮...');
                try {
                    await page.waitForSelector('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', { timeout: 5000 });
                    const cookieBtn = await page.$('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll');
                    if (cookieBtn) {
                        debugLog('找到Cookie同意按钮，点击...');
                        await cookieBtn.click();
                        await new Promise(resolve => setTimeout(resolve, 3000)); // 等待Cookie处理完成
                        debugLog('Cookie同意完成');
                    }
                }
                catch (e) {
                    debugLog('Cookie按钮处理失败，尝试继续:', e);
                }
            }
            // 第三步：等待并填写登录表单
            debugLog('等待登录表单加载...');
            let emailInput = null;
            try {
                debugLog('寻找邮箱输入框: input[type="email"]');
                await page.waitForSelector('input[type="email"]', { timeout: 10000 });
                emailInput = await page.$('input[type="email"]');
                if (emailInput) {
                    debugLog('成功找到邮箱输入框');
                }
            }
            catch (e) {
                debugLog(`邮箱输入框加载失败: ${e}`);
                throw new Error('无法找到邮箱输入框，登录页面可能未正确加载');
            }
            if (!emailInput) {
                throw new Error('无法找到邮箱输入框');
            }
            // 寻找密码输入框
            let passwordInput = null;
            try {
                debugLog('寻找密码输入框: .auth0-lock-input-block.auth0-lock-input-password input');
                passwordInput = await page.$('.auth0-lock-input-block.auth0-lock-input-password input');
                if (!passwordInput) {
                    debugLog('尝试其他密码输入框选择器...');
                    passwordInput = await page.$('input[type="password"]');
                }
                if (passwordInput) {
                    debugLog('成功找到密码输入框');
                }
            }
            catch (e) {
                debugLog(`密码输入框查找失败: ${e}`);
            }
            if (!passwordInput) {
                throw new Error('无法找到密码输入框');
            }
            // 填写登录信息
            debugLog('填写登录信息...');
            // 填写邮箱，增加等待时间和验证
            debugLog('开始填写邮箱...');
            await emailInput.click();
            await new Promise(resolve => setTimeout(resolve, 500)); // 点击后等待
            await emailInput.evaluate(el => el.value = ''); // 清空邮箱输入框
            await new Promise(resolve => setTimeout(resolve, 300)); // 清空后等待
            // 慢速输入邮箱
            await emailInput.type(config.capcomEmail, { delay: 200 });
            await new Promise(resolve => setTimeout(resolve, 500)); // 输入后等待
            // 验证邮箱输入是否正确
            const emailValue = await emailInput.evaluate(el => el.value);
            debugLog(`邮箱输入验证: 期望=${config.capcomEmail}, 实际=${emailValue}`);
            if (emailValue !== config.capcomEmail) {
                debugLog('邮箱输入不完整，重新输入...');
                await emailInput.evaluate(el => el.value = '');
                await new Promise(resolve => setTimeout(resolve, 300));
                await emailInput.type(config.capcomEmail, { delay: 300 });
                await new Promise(resolve => setTimeout(resolve, 500));
                // 再次验证
                const emailValue2 = await emailInput.evaluate(el => el.value);
                debugLog(`邮箱二次输入验证: 期望=${config.capcomEmail}, 实际=${emailValue2}`);
            }
            // 填写密码，同样增加等待时间
            debugLog('开始填写密码...');
            await passwordInput.click();
            await new Promise(resolve => setTimeout(resolve, 500)); // 点击后等待
            await passwordInput.evaluate(el => el.value = ''); // 清空密码输入框
            await new Promise(resolve => setTimeout(resolve, 300)); // 清空后等待
            // 慢速输入密码
            await passwordInput.type(config.capcomPassword, { delay: 200 });
            await new Promise(resolve => setTimeout(resolve, 500)); // 输入后等待
            // 验证密码输入长度（不打印密码内容）
            const passwordValue = await passwordInput.evaluate(el => el.value);
            debugLog(`密码输入验证: 期望长度=${config.capcomPassword.length}, 实际长度=${passwordValue.length}`);
            if (passwordValue.length !== config.capcomPassword.length) {
                debugLog('密码输入不完整，重新输入...');
                await passwordInput.evaluate(el => el.value = '');
                await new Promise(resolve => setTimeout(resolve, 300));
                await passwordInput.type(config.capcomPassword, { delay: 300 });
                await new Promise(resolve => setTimeout(resolve, 500));
                // 再次验证
                const passwordValue2 = await passwordInput.evaluate(el => el.value);
                debugLog(`密码二次输入验证: 期望长度=${config.capcomPassword.length}, 实际长度=${passwordValue2.length}`);
            }
            debugLog('登录信息填写完成，准备提交表单');
            // 额外等待确保所有输入都已完成
            await new Promise(resolve => setTimeout(resolve, 1000));
            // 提交表单
            debugLog('提交登录表单...');
            const submitSelectors = [
                'button[type="submit"]',
                'input[type="submit"]',
                'button[class*="submit"]',
                'button[class*="login"]',
                'button[data-testid*="submit"]',
                'button[data-testid*="login"]',
                '.submit-btn',
                '[role="button"][class*="submit"]'
            ];
            let formSubmitted = false;
            for (const selector of submitSelectors) {
                try {
                    const submitBtn = await page.$(selector);
                    if (submitBtn) {
                        debugLog(`找到提交按钮: ${selector}`);
                        await submitBtn.click();
                        formSubmitted = true;
                        break;
                    }
                }
                catch (e) {
                    debugLog(`提交按钮选择器 ${selector} 失败: ${e}`);
                }
            }
            if (!formSubmitted) {
                // 尝试按回车提交
                debugLog('尝试按回车提交表单...');
                await passwordInput.press('Enter');
            }
            // 等待登录完成并跳转
            debugLog('等待登录完成...');
            try {
                await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 120000 });
            }
            catch (e) {
                debugLog('等待导航超时，开始诊断失败原因...');
                // 截图保存当前状态
                try {
                    const screenshot = await page.screenshot({ type: 'png' });
                    const fs = require('fs');
                    const path = require('path');
                    const screenshotPath = path.join(process.cwd(), 'auto_login_failure.png');
                    fs.writeFileSync(screenshotPath, screenshot);
                    warnLog(`已保存失败截图到: ${screenshotPath}`);
                }
                catch (screenshotErr) {
                    debugLog('截图保存失败:', screenshotErr);
                }
                // 输出当前状态
                const currentUrl = page.url();
                debugLog(`当前URL: ${currentUrl}`);
                const pageText = await page.evaluate(() => document.body.innerText);
                debugLog(`页面内容前500字符: ${pageText.substring(0, 500)}`);
                // 检查页面是否有错误信息
                const errorElements = await page.$$('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]');
                if (errorElements.length > 0) {
                    const errorText = await page.evaluate(() => {
                        const errors = document.querySelectorAll('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]');
                        return Array.from(errors).map(el => el.textContent).join('; ');
                    });
                    throw new Error(`登录失败: ${errorText}`);
                }
                // 检查是否有验证码或其他阻挡
                if (pageText.toLowerCase().includes('captcha') || pageText.toLowerCase().includes('验证码') || pageText.toLowerCase().includes('verify')) {
                    throw new Error('登录失败: 检测到验证码或其他验证机制，需要手动处理');
                }
                // 检查是否还在登录页
                if (currentUrl.includes('auth') || currentUrl.includes('login')) {
                    throw new Error('登录失败: 超时后仍在登录页面，可能账号密码错误或网络问题');
                }
                throw new Error('登录失败: 导航超时，原因未知');
            }
            // 等待额外时间确保所有cookie都已设置
            await new Promise(resolve => setTimeout(resolve, 3000));
            // 访问Buckler页面确保获得完整的Cookie
            debugLog('访问Buckler确保获得完整Cookie...');
            try {
                await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: 'networkidle2', timeout: 120000 });
            }
            catch (e) {
                debugLog('访问Buckler页面失败，但继续尝试获取Cookie...');
            }
            // 获取所有Cookie
            const cookies = await page.cookies();
            const cookieString = cookies
                .map(cookie => `${cookie.name}=${cookie.value}`)
                .join('; ');
            if (cookieString) {
                infoLog('自动登录成功，已获取Cookie');
                debugLog(`获得Cookie长度: ${cookieString.length}`);
                return cookieString;
            }
            else {
                throw new Error('登录完成但未获取到有效Cookie');
            }
        }
        catch (e) {
            warnLog('自动登录失败:', e?.message);
            return null;
        }
        finally {
            loginInProgress = false;
            await page.close();
        }
    }
    // 检查并更新Cookie
    async function ensureValidCookie() {
        // 优先使用自动登录获取的Cookie
        if (config.capcomEmail && config.capcomPassword && !runtimeCookie) {
            debugLog('检测到配置了自动登录但无Cookie，尝试自动登录');
            const newCookie = await performAutoLogin();
            if (newCookie) {
                runtimeCookie = newCookie;
                infoLog('已通过自动登录更新Cookie');
                return true;
            }
        }
        // 如果有配置的Cookie但自动登录账号密码也配置了，定期刷新
        if (config.capcomEmail && config.capcomPassword && runtimeCookie && config.cookieRefreshInterval > 0) {
            const now = Date.now();
            const refreshIntervalMs = config.cookieRefreshInterval * 3600000;
            if (lastLoginAttempt && (now - lastLoginAttempt) > refreshIntervalMs) { // 达到刷新间隔后重新登录
                debugLog(`Cookie刷新间隔已到（${config.cookieRefreshInterval}小时），尝试重新登录刷新`);
                const newCookie = await performAutoLogin();
                if (newCookie) {
                    runtimeCookie = newCookie;
                    infoLog('已刷新Cookie');
                    return true;
                }
            }
        }
        return !!runtimeCookie;
    }
    function profileUrl(id) {
        return `${config.baseUrl}/${config.locale}/profile/${id}`;
    }
    function playUrl(id) {
        return `${config.baseUrl}/${config.locale}/profile/${id}/play`;
    }
    function battlelogUrl(id) {
        return `${config.baseUrl}/${config.locale}/profile/${id}/battlelog`;
    }
    function buildHeaders() {
        const headers = {
            'User-Agent': config.userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
            'Referer': `${config.baseUrl}/${config.locale}/`,
        };
        if (runtimeCookie)
            headers['Cookie'] = runtimeCookie;
        return headers;
    }
    async function fetchHtml(url) {
        debugLog('开始请求页面', url);
        // 确保有有效的Cookie
        await ensureValidCookie();
        try {
            const startTime = Date.now();
            const html = await ctx.http.get(url, { headers: buildHeaders(), timeout: HTTP_TIMEOUT });
            const endTime = Date.now();
            debugLog(`页面请求完成，耗时 ${endTime - startTime}ms，页面大小 ${html.length} 字符`);
            return html;
        }
        catch (e) {
            const body = e?.response?.data;
            if (e?.response?.status) {
                warnLog(`HTTP请求失败 ${e.response.status} for ${url}`);
            }
            if (typeof body === 'string')
                return body;
            throw e;
        }
    }
    // 检测是否被重定向到登录页
    function looksLikeLoginPage(html) {
        const text = html.toLowerCase();
        // 更精确的登录页检测 - 只有同时包含登录相关词汇和登录表单/按钮时才认为是登录页
        const hasLoginKeywords = /login|signin|登录|請登入|サインイン|sign in/.test(text);
        const hasLoginForm = /type=["']password["']|login.?form|signin.?form|oauth|auth.?button/.test(text);
        const hasProfileContent = /character_character_status|段位积分|league.?point|rank|profile/.test(text);
        // 如果有排位内容，就不是登录页
        if (hasProfileContent)
            return false;
        // 只有既有登录关键词又有登录表单时才认为是登录页
        return hasLoginKeywords && hasLoginForm;
    }
    // 诊断截图失败原因
    async function diagnoseScreenshotFailure(page) {
        const pageHtml = await page.evaluate(() => document.documentElement.outerHTML);
        const pageText = await page.evaluate(() => document.body.innerText.toLowerCase());
        if (looksLikeLoginPage(pageHtml)) {
            return new Error('您可能尚未登录或Cookie已失效。');
        }
        if (pageText.includes('error') || pageText.includes('エラー') || pageText.includes('エラーが発生しました')) {
            return new Error('目标页面报告了一个错误。');
        }
        return new Error('找不到预期的页面内容，网站布局可能已变更。');
    }
    async function debugLogPlayPageStructure(page, label) {
        try {
            const snapshot = await page.evaluate(() => {
                const normalize = (text) => text.replace(/\s+/g, ' ').trim();
                const short = (text) => normalize(text).slice(0, 80);
                const topTabs = Array.from(document.querySelectorAll('li, button, a, [role="tab"]'))
                    .map(node => node)
                    .filter(el => {
                    const text = normalize(el.innerText || '');
                    if (!text || text.length > 24)
                        return false;
                    const style = window.getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden')
                        return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 30 && rect.height > 18;
                })
                    .map(el => ({
                    text: short(el.innerText || ''),
                    className: String(el.className || '').slice(0, 80),
                    active: /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true',
                }))
                    .slice(0, 30);
                const playNavTabs = Array.from(document.querySelectorAll('li'))
                    .map(node => node)
                    .filter(el => /play_nav/i.test(String(el.className || '')))
                    .map(el => ({
                    text: short(el.innerText || ''),
                    className: String(el.className || '').slice(0, 120),
                    active: /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true',
                }))
                    .slice(0, 20);
                const playContainers = Array.from(document.querySelectorAll('div, section, article, main'))
                    .map(node => node)
                    .filter(el => {
                    const cls = String(el.className || '');
                    return /play_|winning_rate|overview_/i.test(cls);
                })
                    .map(el => ({
                    className: String(el.className || '').slice(0, 120),
                    text: short(el.innerText || ''),
                }))
                    .slice(0, 12);
                return {
                    title: document.title,
                    url: location.href,
                    topTabs,
                    playNavTabs,
                    playContainers,
                };
            });
            infoLog(`[${label}] 页面标题: ${snapshot.title}`);
            infoLog(`[${label}] 当前URL: ${snapshot.url}`);
            infoLog(`[${label}] 顶层tab: ${snapshot.topTabs.map((item) => `${item.active ? '*' : ''}${item.text}`).join(' | ') || '无'}`);
            infoLog(`[${label}] play_nav: ${snapshot.playNavTabs.map((item) => `${item.active ? '*' : ''}${item.text}`).join(' | ') || '无'}`);
            infoLog(`[${label}] 内容容器: ${snapshot.playContainers.map((item) => `${item.className} => ${item.text}`).join(' | ') || '无'}`);
        }
        catch (e) {
            infoLog(`[${label}] 页面结构诊断失败`, e);
        }
    }
    // 解析玩家搜索结果页面
    // 预设Cookie同意标记，避免弹出横幅
    async function preSetConsentCookies(page) {
        try {
            debugLog('预设Cookie同意标记...');
            // 设置常见的Cookie同意标记，让网站认为用户已经同意
            const consentCookies = [
                // Cookiebot
                { name: 'CookieConsent', value: '{stamp:%27' + encodeURIComponent(new Date().toISOString()) + '%27%2Cnecessary:true%2Cpreferences:true%2Cstatistics:true%2Cmarketing:true%2Cmethod:%27explicit%27%2Cver:1%2Cutc:0%2Cregion:%27cn%27}', domain: '.streetfighter.com' },
                // 通用同意标记
                { name: 'cookie_consent', value: 'accepted', domain: '.streetfighter.com' },
                { name: 'cookies_accepted', value: '1', domain: '.streetfighter.com' },
                { name: 'cookie_notice_accepted', value: '1', domain: '.streetfighter.com' },
                // OneTrust
                { name: 'OptanonConsent', value: 'isGpcEnabled=0&datestamp=' + new Date().toISOString().split('T')[0] + '&version=1&isIABGlobal=false&hosts=&consentId=00000000-0000-0000-0000-000000000000&interactionCount=1&landingPath=NotLandingPage&groups=1:1,2:1,3:1,4:1', domain: '.streetfighter.com' },
                { name: 'OptanonAlertBoxClosed', value: new Date().toISOString(), domain: '.streetfighter.com' },
            ];
            for (const cookie of consentCookies) {
                try {
                    await page.setCookie(cookie);
                } catch (_) { /* 忽略单个cookie设置失败 */ }
            }
            debugLog('预设Cookie同意标记完成');
        } catch (e) {
            debugLog('预设Cookie同意标记失败（非致命）:', e?.message);
        }
    }
    // 检查并点击Cookie同意按钮（增强版 - 处理多种Cookie横幅）
    async function acceptCookiesIfPresent(page) {
        try {
            debugLog('检查并处理Cookie同意横幅...');
            // 方法1: 多种常见的"接受全部Cookie"按钮选择器
            const cookieSelectors = [
                '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',  // Cookiebot
                '#CybotCookiebotDialogBodyButtonAccept',                     // Cookiebot 备用
                '#onetrust-accept-btn-handler',                              // OneTrust
                '#onetrust-reject-all-handler',                              // OneTrust 拒绝（有些需要点拒绝才能关）
                '#acceptAllCookies',                                         // 通用
                '#accept-cookies',                                           // 通用
                '#cookie-accept',                                            // 通用
                '#cookie-consent-accept',                                    // 通用
                '[data-testid="cookie-accept"]',                             // 通用
                '[aria-label="Accept cookies"]',                             // 通用
                '.cookie-consent .accept',                                   // 通用
                '.cookie-banner .accept',                                    // 通用
                '.cookie-notice .accept',                                    // 通用
                'button[class*="cookie"][class*="accept"]',                  // 模糊匹配
                'button[class*="cookie"][class*="allow"]',                   // 模糊匹配
            ];
            let clicked = false;
            for (const selector of cookieSelectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 2000, visible: true });
                    const btn = await page.$(selector);
                    if (btn) {
                        debugLog(`找到Cookie按钮 (${selector})，正在点击...`);
                        await btn.click();
                        clicked = true;
                        await new Promise(resolve => setTimeout(resolve, 1500));
                        debugLog('Cookie同意按钮已点击');
                        break;
                    }
                } catch (_) {
                    // 选择器未匹配，继续尝试下一个
                }
            }
            // 方法2: 如果选择器都没匹配，尝试通过文本内容查找"接受全部"按钮
            if (!clicked) {
                try {
                    const textPatterns = [
                        '接受全部', '允许全部', 'Accept All', 'Allow All', 'Accept All Cookies',
                        '同意', 'I Agree', '同意并继续', 'Got it', 'OK', '我知道了',
                        '同意所有', '允许所有', '全部接受', '全部允许',
                        'Accept Cookies', 'Allow Cookies',
                    ];
                    const foundByText = await page.evaluate((patterns) => {
                        const allElements = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));
                        for (const el of allElements) {
                            const text = (el.innerText || el.value || '').trim();
                            const style = window.getComputedStyle(el);
                            if (style.display === 'none' || style.visibility === 'hidden') continue;
                            for (const pattern of patterns) {
                                if (text.toLowerCase().includes(pattern.toLowerCase())) {
                                    (el).style.outline = '3px solid red';
                                    (el).setAttribute('data-koishi-cookie-btn', '1');
                                    return true;
                                }
                            }
                        }
                        return false;
                    }, textPatterns);
                    if (foundByText) {
                        const textBtn = await page.$('[data-koishi-cookie-btn="1"]');
                        if (textBtn) {
                            debugLog('通过文本匹配找到Cookie按钮，正在点击...');
                            await textBtn.click();
                            clicked = true;
                            await new Promise(resolve => setTimeout(resolve, 1500));
                            debugLog('Cookie同意按钮（文本匹配）已点击');
                        }
                    }
                } catch (_) {
                    // 文本匹配失败，忽略
                }
            }
            // 方法3: 尝试直接移除Cookie横幅DOM元素（兜底方案）
            if (!clicked) {
                try {
                    await page.evaluate(() => {
                        const bannerSelectors = [
                            '#CybotCookiebotDialog',
                            '#onetrust-consent-sdk',
                            '#cookie-banner',
                            '#cookie-consent',
                            '#cookie-notice',
                            '[class*="cookie-banner"]',
                            '[class*="cookie-consent"]',
                            '[class*="cookie-notice"]',
                            '[id*="cookie-banner"]',
                            '[id*="cookie-consent"]',
                            '[id*="cookie-notice"]',
                        ];
                        let removed = 0;
                        for (const sel of bannerSelectors) {
                            const els = document.querySelectorAll(sel);
                            els.forEach(el => {
                                // 只移除看起来像横幅的元素（相对定位/固定定位的覆盖层）
                                const style = window.getComputedStyle(el);
                                if (style.position === 'fixed' || style.position === 'sticky' || style.zIndex > '100') {
                                    el.remove();
                                    removed++;
                                }
                            });
                        }
                        return removed;
                    });
                    debugLog(`已通过DOM移除处理Cookie横幅`);
                } catch (_) {
                    // DOM移除失败，忽略
                }
            }
            if (!clicked) {
                debugLog('未找到任何Cookie同意横幅');
            }
        }
        catch (e) {
            debugLog('Cookie横幅处理异常（非致命）:', e?.message);
        }
    }
    function parsePlayerSearchResults(html) {
        const results = [];
        debugLog('开始解析搜索结果页面...');
        debugLog(`HTML长度: ${html.length}`);
        // 方法1: 匹配 list_fighter_list 容器内的每个 li 元素
        const fighterListRegex = /<ul class="list_fighter_list__[^"]*"[^>]*>([\s\S]*?)<\/ul>/;
        const listMatch = fighterListRegex.exec(html);
        if (listMatch) {
            debugLog('找到 list_fighter_list 容器');
            const listContent = listMatch[1];
            debugLog(`list内容长度: ${listContent.length}`);
            // 匹配每个 li 项目 - 使用全局匹配
            const liRegex = /<li[^>]*>[\s\S]*?<\/li>/g;
            const liMatches = listContent.match(liRegex) || [];
            debugLog(`找到 ${liMatches.length} 个 li 元素`);
            for (let i = 0; i < liMatches.length; i++) {
                const liContent = liMatches[i];
                debugLog(`处理第 ${i + 1} 个 li 元素`);
                // 跳过非玩家项目的li（比如表头、分隔符等）
                if (liContent.includes('list_lp__') || liContent.includes('---积分') || liContent.includes('class="list_lp')) {
                    debugLog(`第 ${i + 1} 个li是非玩家项目，跳过`);
                    continue;
                }
                // 提取相对路径的profile URL和玩家ID
                const hrefMatch = liContent.match(/href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/);
                if (!hrefMatch) {
                    debugLog(`第 ${i + 1} 个li未找到 profile 链接`);
                    debugLog(`li内容片段: ${liContent.substring(0, 300)}`);
                    continue;
                }
                const relativePath = hrefMatch[1];
                const playerId = hrefMatch[2];
                // 修正URL拼接 - config.baseUrl已经包含了主域名，所以直接拼接相对路径
                const fullUrl = `https://www.streetfighter.com${relativePath}`;
                debugLog(`第 ${i + 1} 个li找到玩家ID: ${playerId}`);
                debugLog(`第 ${i + 1} 个li相对路径: ${relativePath}`);
                debugLog(`第 ${i + 1} 个li完整URL: ${fullUrl}`);
                // 提取玩家名称
                const nameMatch = liContent.match(/<span class="list_name__[^"]*">([^<]+)<\/span>/);
                if (!nameMatch) {
                    debugLog(`第 ${i + 1} 个li未找到玩家名称`);
                    continue;
                }
                const playerName = nameMatch[1].trim();
                debugLog(`第 ${i + 1} 个li找到玩家名称: ${playerName}`);
                if (playerId && playerName && !results.find(r => r.playerId === playerId)) {
                    results.push({
                        playerId,
                        playerName,
                        url: fullUrl // 直接使用完整URL
                    });
                    debugLog(`第 ${i + 1} 个li成功解析: ${playerName} (ID: ${playerId})`);
                }
            }
        }
        else {
            debugLog('未找到 list_fighter_list 容器');
        }
        // 方法2: 直接匹配整个HTML中的 profile 链接和玩家名称（更可靠）
        debugLog('使用方法2：直接匹配整个HTML...');
        // 先找到所有的相对路径 profile 链接 - 扩展正则以捕获更多可能的链接格式
        const profileRegexes = [
            /href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/g, // 标准格式
            /href="([^"]*\/profile\/(\d+)[^"]*)"/g, // 更宽松的格式
        ];
        const profileMatches = [];
        for (const profileRegex of profileRegexes) {
            profileRegex.lastIndex = 0; // 重置正则状态
            let profileMatch;
            while ((profileMatch = profileRegex.exec(html)) !== null) {
                const fullPath = profileMatch[1];
                const playerId = profileMatch[2];
                // 避免重复添加相同的玩家ID
                if (!profileMatches.find(p => p.playerId === playerId)) {
                    const fullUrl = fullPath.startsWith('http') ? fullPath : `https://www.streetfighter.com${fullPath}`;
                    profileMatches.push({
                        relativePath: fullPath,
                        playerId: playerId,
                        fullUrl: fullUrl
                    });
                }
            }
        }
        debugLog(`找到 ${profileMatches.length} 个 profile 链接`);
        // 然后找到所有的玩家名称
        const nameRegex = /<span class="list_name__[^"]*">([^<]+)<\/span>/g;
        const nameMatches = [];
        let nameMatch;
        while ((nameMatch = nameRegex.exec(html)) !== null) {
            nameMatches.push(nameMatch[1].trim());
        }
        debugLog(`找到 ${nameMatches.length} 个玩家名称: ${nameMatches.join(', ')}`);
        // 假设链接和名称的顺序是对应的
        const minLength = Math.min(profileMatches.length, nameMatches.length);
        for (let i = 0; i < minLength; i++) {
            const profile = profileMatches[i];
            const playerName = nameMatches[i];
            if (!results.find(r => r.playerId === profile.playerId)) {
                results.push({
                    playerId: profile.playerId,
                    playerName: playerName,
                    url: profile.fullUrl // 使用拼接后的完整URL
                });
                debugLog(`配对成功: ${playerName} (ID: ${profile.playerId})`);
            }
        }
        debugLog(`搜索结果解析完成，共找到 ${results.length} 个玩家`);
        return results;
    } // 获取玩家搜索数据
    async function getPlayerSearchData(playerName) {
        const cacheKey = `search:${playerName}`;
        const cached = playerSearchCache.get(cacheKey);
        if (cached) {
            debugLog(`使用缓存的搜索结果: ${playerName}，缓存结果数量: ${cached.length}`);
            // 如果缓存的结果只有1个且实际应该有更多，清理缓存重新获取
            if (cached.length === 1) {
                debugLog('缓存结果可能不完整，清理缓存重新获取');
                playerSearchCache.clear();
            }
            else {
                return cached;
            }
        }
        debugLog(`开始搜索玩家: ${playerName}`);
        // URL编码玩家名称
        const encodedName = encodeURIComponent(playerName);
        const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`;
        try {
            const html = await ctx.http.get(searchUrl, { headers: buildHeaders(), timeout: HTTP_TIMEOUT });
            debugLog(`获取到HTML，长度: ${html.length}`);
            if (looksLikeLoginPage(html)) {
                throw new Error('需要登录 Cookie 才能搜索玩家');
            }
            const results = parsePlayerSearchResults(html);
            playerSearchCache.set(cacheKey, results);
            debugLog(`搜索完成，找到 ${results.length} 个结果，已缓存`);
            return results;
        }
        catch (e) {
            warnLog('搜索请求失败:', e);
            throw new Error(`搜索失败: ${e?.message || '未知错误'}`);
        }
    }
    // 截取玩家搜索结果页面
    async function takePlayerSearchScreenshot(playerName) {
        const cacheKey = `search_screenshot:${playerName}`;
        const cached = playerSearchScreenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`使用缓存的搜索截图: ${playerName}`);
            return cached;
        }
        debugLog(`开始截取搜索结果截图: ${playerName}`);
        const encodedName = encodeURIComponent(playerName);
        const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`;
        const page = await ctx.puppeteer.page();
        try {
            await page.setUserAgent(config.userAgent);
            if (runtimeCookie) {
                // 解析Cookie字符串
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    const value = valueParts.join('=');
                    return {
                        name: name.trim(),
                        value: value?.trim() || '',
                        domain: '.streetfighter.com'
                    };
                }).filter(cookie => cookie.name && cookie.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            await preSetConsentCookies(page);
            await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: HTTP_TIMEOUT });
            await acceptCookiesIfPresent(page);
            debugLog('页面加载完成，等待搜索结果元素...');
            // 尝试多种选择器等待搜索结果加载
            let element = null;
            const selectors = [
                '.list_inner__hpkhV',
                '[class*="list_inner"]',
                '.fighterslist',
                'main',
                'body'
            ];
            for (const selector of selectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 5000 });
                    element = await page.$(selector);
                    if (element) {
                        debugLog(`找到元素使用选择器: ${selector}`);
                        break;
                    }
                }
                catch (e) {
                    debugLog(`选择器 ${selector} 未找到元素`);
                }
            }
            if (!element) {
                // 如果没有找到特定元素，进行诊断
                debugLog('未找到特定元素，开始诊断失败原因...');
                throw await diagnoseScreenshotFailure(page);
            }
            await element.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            // 截取找到的元素
            const screenshot = await element.screenshot({ type: 'png' });
            playerSearchScreenshotCache.set(cacheKey, screenshot);
            debugLog(`搜索结果截图已缓存: ${playerName}`);
            return screenshot;
        }
        finally {
            await page.close();
        }
    }
    // 解析排位积分页面
    function parseRankData(html, playerId) {
        const url = profileUrl(playerId);
        // 提取玩家名称 - 从特定的HTML元素中提取
        let playerName;
        // 方法1: 从status_name元素中提取（最准确的方法）
        const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/);
        if (statusNameMatch && statusNameMatch[1]) {
            playerName = statusNameMatch[1].trim();
            debugLog(`方法1(status_name)提取到玩家名称: ${playerName}`);
        }
        // 方法2: 如果方法1失败，尝试更宽松的class匹配
        if (!playerName) {
            const nameClassMatch = html.match(/<span class="[^"]*name[^"]*">([^<]+)<\/span>/);
            if (nameClassMatch && nameClassMatch[1]) {
                const candidate = nameClassMatch[1].trim();
                // 确保不是系统词汇
                if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
                    playerName = candidate;
                    debugLog(`方法2(name_class)提取到玩家名称: ${playerName}`);
                }
            }
        }
        // 方法3: 备用方案 - 从纯文本中提取（如果HTML解析失败）
        if (!playerName) {
            const textContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
            const textParts = textContent.split(/\s+/).filter(part => part.length > 0);
            for (let i = 0; i < textParts.length - 2; i++) {
                if (textParts[i] === '简介' && textParts[i + 2] === '设置') {
                    const candidate = textParts[i + 1];
                    if (candidate && candidate.length >= 2 && candidate.length <= 20) {
                        if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
                            playerName = candidate;
                            debugLog(`方法3(文本解析)提取到玩家名称: ${playerName}`);
                            break;
                        }
                    }
                }
            }
        }
        debugLog(`最终提取的玩家名称: ${playerName || '未找到'}`);
        // 提取角色名
        const characterMatch = html.match(/<p class="character_name__\w+"[^>]*>所用角色<span>([^<]+)<\/span><\/p>/);
        const character = characterMatch?.[1] || '未知';
        // 提取段位积分
        const rankPointsMatch = html.match(/<span class="character_point__\w+"[^>]*>([0-9,]+)积分<\/span>/);
        const rankPoints = rankPointsMatch ? parseInt(rankPointsMatch[1].replace(/,/g, '')) : 0;
        // 提取段位名称 (从图片alt属性)
        const rankNameMatch = html.match(/<img alt="([^"]+)"[^>]*src="[^"]*\/rank\/rank\d+_s\.png"/);
        const rankName = rankNameMatch?.[1] || '未知段位';
        // 提取格斗点
        const fightingPointsMatch = html.match(/<dt><span>格斗点<\/span><\/dt><dd class="character_point__\w+"[^>]*>([0-9,]+)<\/dd>/);
        const fightingPoints = fightingPointsMatch ? parseInt(fightingPointsMatch[1].replace(/,/g, '')) : 0;
        // 提取称号
        const titleMatch2 = html.match(/<span class="character_text__\w+"[^>]*>([^<]+)<\/span>/);
        const title = titleMatch2?.[1] || '无称号';
        return {
            playerId,
            playerName, // 新增玩家名称
            character,
            rankName,
            rankPoints,
            fightingPoints,
            title,
            url
        };
    }
    // 解析胜率页面
    function parseWinRateData(html, playerId) {
        const url = playUrl(playerId);
        // 提取玩家名称（复用之前的逻辑）
        let playerName;
        const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/);
        if (statusNameMatch && statusNameMatch[1]) {
            playerName = statusNameMatch[1].trim();
            debugLog(`提取到玩家名称: ${playerName}`);
        }
        // 提取总胜率数据 - 查找"全部"的胜率信息
        let totalWins = 0;
        let totalBattles = 0;
        let winRate = 0;
        // 方法1: 从winning_rate_inner块中提取第一个li（应该是"全部"）
        const allStatsMatch = html.match(/<div class="winning_rate_inner__[^"]*">[\s\S]*?<li>[\s\S]*?<p class="winning_rate_name__[^"]*">全部<\/p>[\s\S]*?<p class="winning_rate_rate__[^"]*">(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)<\/p>[\s\S]*?<span>([0-9.]+)<\/span>%/);
        if (allStatsMatch) {
            totalWins = parseInt(allStatsMatch[1]);
            totalBattles = parseInt(allStatsMatch[2]);
            winRate = parseFloat(allStatsMatch[3]);
            debugLog(`方法1提取胜率数据: ${totalWins}胜/${totalBattles}战 = ${winRate}%`);
        }
        else {
            // 方法2: 更宽松的匹配 - 包含HTML注释
            const winsMatch = html.match(/(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)/);
            const rateMatch = html.match(/<span>([0-9.]+)<\/span>%/);
            if (winsMatch && rateMatch) {
                totalWins = parseInt(winsMatch[1]);
                totalBattles = parseInt(winsMatch[2]);
                winRate = parseFloat(rateMatch[1]);
                debugLog(`方法2提取胜率数据: ${totalWins}胜/${totalBattles}战 = ${winRate}%`);
            }
            else {
                warnLog('无法提取胜率数据');
            }
        }
        return {
            playerId,
            playerName,
            totalWins,
            totalBattles,
            winRate,
            url
        };
    }
    async function getRankDataById(id) {
        const cacheKey = `rank:${id}`;
        const cached = rankCache.get(cacheKey);
        if (cached) {
            debugLog(`从缓存获取排位数据: ${id}`);
            return cached;
        }
        debugLog(`开始获取排位数据: ${id}`);
        const url = profileUrl(id);
        const html = await fetchHtml(url);
        debugLog(`页面内容长度: ${html.length}`);
        debugLog(`页面前200字符: ${html.substring(0, 200)}`);
        if (looksLikeLoginPage(html)) {
            warnLog('检测到登录页面，Cookie可能无效');
            throw new Error('需要有效登录 Cookie 才能访问排位信息。');
        }
        const rankData = parseRankData(html, id);
        debugLog(`解析结果:`, rankData);
        // 如果解析出的数据都是默认值，可能是页面结构问题
        if (rankData.character === '未知' && rankData.rankPoints === 0) {
            warnLog('解析结果异常，页面可能需要登录或结构已变更');
            throw new Error('无法解析排位信息，可能需要重新设置Cookie或页面结构已变更。');
        }
        rankCache.set(cacheKey, rankData);
        infoLog(`成功获取并缓存排位数据: ${id}`);
        return rankData;
    }
    async function getWinRateDataById(id) {
        const cacheKey = `winrate:${id}`;
        const cached = winRateCache.get(cacheKey);
        if (cached) {
            debugLog(`从缓存获取胜率数据: ${id}`);
            return cached;
        }
        debugLog(`开始获取胜率数据: ${id}`);
        const url = playUrl(id);
        const html = await fetchHtml(url);
        if (looksLikeLoginPage(html)) {
            throw new Error('需要登录才能查看此页面，请检查Cookie设置');
        }
        const winRateData = parseWinRateData(html, id);
        debugLog(`胜率解析结果:`, winRateData);
        // 如果解析出的数据都是默认值，可能是页面结构问题
        if (winRateData.totalBattles === 0 && winRateData.winRate === 0) {
            warnLog('胜率解析结果异常，页面可能需要登录或结构已变更');
            throw new Error('无法解析胜率信息，可能需要重新设置Cookie或页面结构已变更。');
        }
        winRateCache.set(cacheKey, winRateData);
        infoLog(`成功获取并缓存胜率数据: ${id}`);
        return winRateData;
    }
    async function takeScreenshot(id) {
        const cacheKey = `screenshot:${id}`;
        const cached = screenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`从缓存获取截图: ${id}`);
            return cached;
        }
        // 检查是否有 puppeteer 服务
        if (!ctx.puppeteer) {
            throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。');
        }
        debugLog(`开始截图流程: ${id}`);
        const url = profileUrl(id);
        const page = await ctx.puppeteer.page();
        try {
            // 设置更真实的浏览器环境
            debugLog('设置浏览器环境');
            await page.setUserAgent(config.userAgent);
            await page.setExtraHTTPHeaders({
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'DNT': '1',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
            });
            // 设置Cookie
            if (runtimeCookie) {
                debugLog('开始设置Cookie');
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    const value = valueParts.join('='); // 处理值中包含=的情况
                    return {
                        name: name.trim(),
                        value: value?.trim() || '',
                        domain: '.streetfighter.com'
                    };
                }).filter(cookie => cookie.name && cookie.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            await page.setViewport({
                width: 1920,
                height: 1080
            });
            // 预设Cookie同意标记，避免弹出横幅
            await preSetConsentCookies(page);
            debugLog('开始导航到页面:', url);
            // 导航到页面并等待加载
            await page.goto(url, {
                waitUntil: 'domcontentloaded',
                timeout: HTTP_TIMEOUT
            });
            await acceptCookiesIfPresent(page);
            debugLog('页面导航完成，等待内容加载');
            // 额外等待，确保动态内容加载
            await new Promise(resolve => setTimeout(resolve, 3000));
            // 检查是否是错误页面
            const pageTitle = await page.evaluate(() => document.title);
            const pageText = await page.evaluate(() => document.body.innerText);
            debugLog(`页面标题: ${pageTitle}`);
            debugLog(`页面文本前200字符: ${pageText.substring(0, 200)}`);
            if (pageText.includes('403') || pageText.includes('ERROR') || pageText.includes('blocked')) {
                warnLog('检测到访问被拒绝页面');
                throw new Error('访问被拒绝：可能是Cookie无效或网站检测到自动化访问。请重新获取Cookie。');
            }
            // 尝试找到overview区域（包含角色信息和数据）
            const selectors = [
                '.overview_inner__cN9HT', // 完整的overview区域
                '.overview_bg__13XYX', // overview背景区域  
                '.character_character_status__5EtcB', // 只是角色状态
                'article[class*="character_status"]', // 模糊匹配
                'article[class*="character"]', // 更宽泛的匹配
                'main', // 兜底选择器
                'body' // 最后的兜底
            ];
            let element = null;
            let usedSelector = '';
            for (const selector of selectors) {
                try {
                    debugLog(`尝试选择器: ${selector}`);
                    await page.waitForSelector(selector, { timeout: 3000 });
                    element = await page.$(selector);
                    if (element) {
                        usedSelector = selector;
                        debugLog(`成功找到元素，使用选择器: ${selector}`);
                        break;
                    }
                }
                catch (e) {
                    debugLog(`选择器 ${selector} 失败，尝试下一个`);
                    continue;
                }
            }
            if (element) {
                debugLog(`开始截取元素 (${usedSelector})`);
                await element.evaluate((el) => el.scrollIntoView({ block: 'center' }));
                const screenshot = await element.screenshot({ type: 'png' });
                screenshotCache.set(cacheKey, screenshot);
                infoLog(`成功完成截图并缓存: ${id}`);
                return screenshot;
            }
            // 所有选择器失败，进行诊断
            warnLog('所有选择器失败，开始诊断失败原因...');
            throw await diagnoseScreenshotFailure(page);
        }
        finally {
            await page.close();
            debugLog('浏览器页面已关闭');
        }
    }
    async function takeWinRateScreenshot(id) {
        const cacheKey = `winrate_screenshot:${id}`;
        const cached = winRateScreenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`从缓存获取胜率截图: ${id}`);
            return cached;
        }
        debugLog(`开始胜率截图流程: ${id}`);
        const url = playUrl(id);
        const page = await ctx.puppeteer.page();
        try {
            // 设置浏览器环境
            debugLog('设置浏览器环境');
            await page.setUserAgent(config.userAgent);
            await page.setExtraHTTPHeaders({
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Cache-Control': 'no-cache',
                'Referer': profileUrl(id)
            });
            // 设置视窗尺寸
            await page.setViewport({ width: 1920, height: 1080 });
            // 设置Cookie
            if (runtimeCookie) {
                debugLog('开始设置Cookie');
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    const value = valueParts.join('='); // 处理值中包含=的情况
                    return {
                        name: name.trim(),
                        value: value?.trim() || '',
                        domain: '.streetfighter.com'
                    };
                }).filter(cookie => cookie.name && cookie.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            // 预设Cookie同意标记
            await preSetConsentCookies(page);
            // 导航到胜率页面
            debugLog(`开始导航到页面: ${url}`);
            await page.goto(url, {
                waitUntil: 'domcontentloaded', // 改为更快的等待条件
                timeout: 60000
            });
            await acceptCookiesIfPresent(page);
            debugLog('页面导航完成，等待内容加载');
            await debugLogPlayPageStructure(page, '胜率查询-导航后');
            // 等待胜率内容加载 - 使用新的winning_rate_winning_rate类
            try {
                await page.waitForSelector('[class*="winning_rate_winning_rate"]', { timeout: 15000 });
                debugLog('胜率内容加载完成');
            }
            catch (e) {
                debugLog('等待胜率内容超时，尝试直接截图');
                // 如果等待超时，仍然尝试截图，可能内容已经加载但选择器不匹配
            }
            // 截图指定区域或整个页面
            // 尝试截取指定的winning_rate_winning_rate区域
            const element = await page.$('[class*="winning_rate_winning_rate"]');
            if (element) {
                debugLog('找到winning_rate_winning_rate元素，截取指定区域');
                await element.evaluate((el) => el.scrollIntoView({ block: 'center' }));
                const screenshot = await element.screenshot({ type: 'png' });
                winRateScreenshotCache.set(cacheKey, screenshot);
                infoLog(`成功完成胜率截图并缓存: ${id}`);
                return screenshot;
            }
            else {
                debugLog('未找到winning_rate_winning_rate元素，开始诊断失败原因...');
                await debugLogPlayPageStructure(page, '胜率查询-失败前');
                throw await diagnoseScreenshotFailure(page);
            }
        }
        finally {
            await page.close();
            debugLog('浏览器页面已关闭');
        }
    }
    // 截取段位LP区域截图（从profile页点击进入，再截取 play_inner 区域）
    async function takeLeaguePointScreenshot(id) {
        const cacheKey = `rank_lp_screenshot:${id}`;
        const cached = leaguePointScreenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`使用缓存LP截图: ${id}`);
            return cached;
        }
        if (!ctx.puppeteer) {
            throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。');
        }
        const page = await ctx.puppeteer.page();
        // 导航关键字与目标容器选择器
        const NAV_KEYWORDS = [
            '段位积分（各角色）',
            '段位积分',
            '排名赛积分（按角色）',
            '排名赛积分',
            '排名賽積分（按角色）',
            '排名賽積分',
            '排位积分（按角色）',
            '排位积分',
            'League Points',
            'League Point',
            'LP'
        ];
        const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]'];
        const NAV_KEY_PATTERNS = NAV_KEYWORDS.map(k => k.replace(/\s+/g, '').toLowerCase());
        try {
            debugLog(`开始LP截图流程: ${id}`);
            // 设置浏览器环境
            await page.setUserAgent(config.userAgent);
            await page.setExtraHTTPHeaders({
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Cache-Control': 'no-cache',
                'Referer': profileUrl(id),
            });
            await page.setViewport({ width: 1920, height: 1080 });
            // 设置Cookie
            if (runtimeCookie) {
                debugLog('开始设置Cookie');
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    const value = valueParts.join('=');
                    return {
                        name: name.trim(),
                        value: value?.trim() || '',
                        domain: '.streetfighter.com'
                    };
                }).filter(cookie => cookie.name && cookie.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            // 预设Cookie同意标记
            await preSetConsentCookies(page);
            // 1) 进入 profile 页面
            const profile = profileUrl(id);
            debugLog(`导航到个人资料页: ${profile}`);
            await page.goto(profile, { waitUntil: 'domcontentloaded', timeout: 120000 });
            await acceptCookiesIfPresent(page);
            await new Promise(r => setTimeout(r, 1000));
            await debugLogPlayPageStructure(page, '排位查询-profile后');
            // 2) 精确点击“排名賽積分（按角色）/排位积分（按角色）/League Points”导航 li
            let clickedNav = false;
            const navLiSelector = await page.evaluate((KEYS) => {
                // 在潜在的导航容器中查找 li
                const containers = Array.from(document.querySelectorAll('nav, ul, div'));
                const lis = containers.flatMap(c => Array.from(c.querySelectorAll('li')));
                const found = lis.find(li => {
                    const text = li.innerText?.trim() || '';
                    const cls = li.className || '';
                    const looksNav = /\bplay_nav\b/i.test(cls) || /\bplay_nav_active\b/i.test(cls);
                    const hasKeyword = KEYS.some(k => text.toLowerCase().includes(k.toLowerCase()));
                    return looksNav && hasKeyword;
                });
                if (found) {
                    found.setAttribute('data-koishi-nav-lp', '1');
                    return '[data-koishi-nav-lp="1"]';
                }
                // 备用：直接选择 active tab
                const active = document.querySelector('li[class*="play_nav_active"]');
                if (active) {
                    active.setAttribute('data-koishi-nav-lp', '1');
                    return '[data-koishi-nav-lp="1"]';
                }
                return null;
            }, NAV_KEYWORDS);
            if (navLiSelector) {
                try {
                    await page.waitForSelector(navLiSelector, { timeout: 5000 });
                    const el = await page.$(navLiSelector);
                    if (el) {
                        const liClass = await el.evaluate((n) => n.className);
                        debugLog(`点击LP导航 li（class: ${liClass}）`);
                        await el.click();
                        clickedNav = true;
                        // 等待导航或内容容器出现
                        try {
                            await Promise.race([
                                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 12000 }),
                                (async () => {
                                    for (const s of PLAY_INNER_SELECTORS) {
                                        try {
                                            await page.waitForSelector(s, { timeout: 2500 });
                                            return;
                                        }
                                        catch { }
                                    }
                                })(),
                            ]);
                        }
                        catch {
                            debugLog('导航点击后等待结束，继续处理');
                        }
                        await debugLogPlayPageStructure(page, '排位查询-profile点击后');
                    }
                }
                catch {
                    // 忽略，继续后续兜底逻辑
                }
            }
            // 无论是否点击成功，后续将兜底到 /play 并直接定位 play_inner 容器
            // 3) 兜底：如果当前不在 /play 则直接跳转
            try {
                const currentUrl = page.url();
                if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
                    const play = playUrl(id);
                    debugLog(`跳转到play页: ${play}`);
                    await page.goto(play, { waitUntil: 'domcontentloaded', timeout: 120000 });
                    await acceptCookiesIfPresent(page);
                }
            }
            catch (e) {
                debugLog('跳转到play页失败（忽略并继续）', e);
            }
            // 3b) 在 /play 页面点击 LP 导航 li（仅按文本匹配，不依赖 class），优先命中“段位积分（各角色）”等关键词
            try {
                const playNavLiSelector = await page.evaluate((PATTERNS) => {
                    var lis = Array.from(document.querySelectorAll('li'));
                    var found = null;
                    for (var i = 0; i < lis.length; i++) {
                        var li = lis[i];
                        var text = (li.innerText || '').replace(/\s+/g, '').toLowerCase();
                        var matched = false;
                        for (var k = 0; k < PATTERNS.length; k++) {
                            if (text.indexOf(PATTERNS[k]) !== -1) {
                                matched = true;
                                break;
                            }
                        }
                        if (matched) {
                            found = li;
                            break;
                        }
                    }
                    if (found) {
                        found.setAttribute('data-koishi-nav-lp-play', '1');
                        return '[data-koishi-nav-lp-play="1"]';
                    }
                    return null;
                }, NAV_KEY_PATTERNS);
                if (playNavLiSelector) {
                    await page.waitForSelector(playNavLiSelector, { timeout: 5000 });
                    const playNavLi = await page.$(playNavLiSelector);
                    if (playNavLi) {
                        const clickedText = await playNavLi.evaluate((el) => el.innerText?.trim() || '');
                        debugLog(`在 /play 页面点击 LP 导航 li（text: ${clickedText}）`);
                        await playNavLi.click();
                        // 点击后短暂等待容器出现（不强依赖导航完成）
                        try {
                            await Promise.race([
                                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 6000 }),
                                (async () => {
                                    for (const s of PLAY_INNER_SELECTORS) {
                                        try {
                                            await page.waitForSelector(s, { timeout: 2000 });
                                            return;
                                        }
                                        catch { }
                                    }
                                })(),
                            ]);
                        }
                        catch { }
                        await debugLogPlayPageStructure(page, '排位查询-play点击后');
                    }
                }
                else {
                    debugLog('在 /play 页面未找到 LP 导航 li（纯文本关键词未命中），继续定位 play_inner 容器');
                    await debugLogPlayPageStructure(page, '排位查询-play未命中导航');
                }
            }
            catch (e) {
                debugLog('在 /play 页面点击 LP 导航 li 失败（忽略并继续）', e);
            }
            // 4) 寻找并截图 play_inner 容器
            let targetEl = null;
            let usedSelector = '';
            // 先按选择器精确匹配
            for (const sel of PLAY_INNER_SELECTORS) {
                try {
                    await page.waitForSelector(sel, { timeout: 5000 });
                    targetEl = await page.$(sel);
                    if (targetEl) {
                        usedSelector = sel;
                        debugLog(`找到 play_inner 容器: ${sel}`);
                        break;
                    }
                }
                catch { }
            }
            // 如果仍未找到，使用智能定位：标记包含数值与关键词的 play_* 容器
            if (!targetEl) {
                debugLog('未命中 play_inner 选择器，尝试智能定位 play 区域...');
                const marker = await page.evaluate(() => {
                    const nodes = Array.from(document.querySelectorAll('div,section,article'));
                    const likely = nodes.find(el => {
                        const cls = (el.className || '').toString();
                        const isPlay = /\bplay_/i.test(cls);
                        const text = el.innerText || '';
                        const hasNumber = /(?:\d{1,3}(?:,\d{3})+|\d{3,})/.test(text);
                        const hasLPKeyword = /LP|League\s*Point|段位积分|排名賽積分/i.test(text);
                        // 宽松条件：play_* 且有数值 或 有 LP 关键词
                        return isPlay && (hasNumber || hasLPKeyword);
                    });
                    if (likely) {
                        likely.setAttribute('data-koishi-play-inner', '1');
                        return '[data-koishi-play-inner="1"]';
                    }
                    return null;
                });
                if (marker) {
                    try {
                        await page.waitForSelector(marker, { timeout: 4000 });
                        targetEl = await page.$(marker);
                        usedSelector = marker;
                        if (targetEl) {
                            debugLog(`智能定位 play 区域成功，使用标记选择器: ${marker}`);
                        }
                    }
                    catch { }
                }
            }
            if (!targetEl) {
                debugLog('play_inner 容器仍未找到，开始诊断失败原因...');
                await debugLogPlayPageStructure(page, '排位查询-失败前');
                throw await diagnoseScreenshotFailure(page);
            }
            await targetEl.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            const screenshot = await targetEl.screenshot({ type: 'png' });
            leaguePointScreenshotCache.set(cacheKey, screenshot);
            infoLog(`成功完成LP截图并缓存: ${id}${usedSelector ? `（selector: ${usedSelector}）` : ''}`);
            return screenshot;
        }
        finally {
            await page.close();
            debugLog('浏览器页面已关闭');
        }
    }
    // 新功能专用：直接进入 /play，点击 play_nav 子标签，截取主内容区域
    // 采用与 takeLeaguePointScreenshot 相同的 play_nav class 精确匹配法
    async function takeSiblingElementScreenshot(id, tabKeywords, cachePrefix) {
        const cacheKey = `${cachePrefix}:${id}`;
        const cached = leaguePointScreenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`使用缓存截图 (${cachePrefix}): ${id}`);
            return cached;
        }
        if (!ctx.puppeteer) {
            throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。');
        }
        const page = await ctx.puppeteer.page();
        const TAB_KEY_PATTERNS = tabKeywords.map(k => k.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase());
        const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]'];
        const waitForTargetTabActive = async (stage) => {
            let activeMatched = false;
            let matchedActiveText = '';
            for (let i = 0; i < 18; i++) {
                try {
                    matchedActiveText = await page.evaluate((PATTERNS) => {
                        const normalize = (t) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase();
                        const isVisible = (el) => {
                            const style = window.getComputedStyle(el);
                            if (style.display === 'none' || style.visibility === 'hidden')
                                return false;
                            const rect = el.getBoundingClientRect();
                            return rect.width > 20 && rect.height > 12 && rect.top >= 0 && rect.top <= 520;
                        };
                        const isActive = (el) => /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true';
                        const tabLike = Array.from(document.querySelectorAll('li, button, a, [role="tab"], div, span'))
                            .map(node => node)
                            .filter(node => isActive(node) && isVisible(node));
                        for (const node of tabLike) {
                            const text = (node.innerText || '').trim();
                            if (!text || text.length > 30)
                                continue;
                            const norm = normalize(text);
                            if (PATTERNS.some(p => norm === p || norm.includes(p))) {
                                return text;
                            }
                        }
                        return '';
                    }, TAB_KEY_PATTERNS);
                    activeMatched = Boolean(matchedActiveText);
                }
                catch {
                    activeMatched = false;
                    matchedActiveText = '';
                }
                if (activeMatched)
                    break;
                await new Promise(r => setTimeout(r, 500));
            }
            if (!activeMatched) {
                const activeTabs = await page.evaluate(() => {
                    const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''));
                    return lis
                        .map(li => {
                        const text = (li.innerText || '').trim();
                        const active = /active|current|selected/i.test(li.className || '') || li.getAttribute('aria-selected') === 'true';
                        return `${active ? '*' : ''}${text}`;
                    })
                        .join(' | ');
                });
                infoLog(`[新查询-${cachePrefix}] ${stage} 点击后未进入目标active，当前play_nav: ${activeTabs || '无'}`);
                return false;
            }
            infoLog(`[新查询-${cachePrefix}] ${stage} 激活tab: ${matchedActiveText || '无'}`);
            return true;
        };
        try {
            debugLog(`开始play_nav截图流程 (${cachePrefix}): ${id}`);
            await page.setUserAgent(config.userAgent);
            await page.setExtraHTTPHeaders({
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Cache-Control': 'no-cache',
                'Referer': profileUrl(id),
            });
            await page.setViewport({ width: 1920, height: 1080 });
            if (runtimeCookie) {
                debugLog('开始设置Cookie');
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    return { name: name.trim(), value: valueParts.join('=')?.trim() || '', domain: '.streetfighter.com' };
                }).filter(c => c.name && c.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            // 预设Cookie同意标记
            await preSetConsentCookies(page);
            // 1) 先进入 profile 页面（与 LP 函数一致）
            const profile = profileUrl(id);
            debugLog(`导航到个人资料页: ${profile}`);
            await page.goto(profile, { waitUntil: 'domcontentloaded', timeout: 120000 });
            await acceptCookiesIfPresent(page);
            await new Promise(r => setTimeout(r, 1000));
            // 2) 在 profile 页尝试点击 play_nav 匹配项
            let clickedNav = false;
            const profileNavSelector = await page.evaluate((PATTERNS) => {
                const normalize = (t) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase();
                const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''));
                let best = null;
                let bestScore = -1;
                for (const li of lis) {
                    const norm = normalize(li.innerText || '');
                    let score = -1;
                    for (const p of PATTERNS) {
                        if (norm === p)
                            score = Math.max(score, 2000 + p.length);
                        else if (norm.includes(p))
                            score = Math.max(score, 1000 + p.length);
                    }
                    if (score > bestScore) {
                        best = li;
                        bestScore = score;
                    }
                }
                if (best && bestScore > 0) {
                    best.setAttribute('data-koishi-nav-sub', '1');
                    return '[data-koishi-nav-sub="1"]';
                }
                return null;
            }, TAB_KEY_PATTERNS);
            if (profileNavSelector) {
                try {
                    await page.waitForSelector(profileNavSelector, { timeout: 5000 });
                    const el = await page.$(profileNavSelector);
                    if (el) {
                        const clickedText = await el.evaluate((n) => n.innerText?.trim() || '');
                        const clickedClass = await el.evaluate((n) => n.className || '');
                        infoLog(`[新查询-${cachePrefix}] 在profile页点击 play_nav: "${clickedText}" (class: ${clickedClass})`);
                        await el.evaluate((node) => {
                            node.scrollIntoView({ block: 'center' });
                            node.click();
                        });
                        try {
                            await Promise.race([
                                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 12000 }),
                                (async () => {
                                    for (const s of PLAY_INNER_SELECTORS) {
                                        try {
                                            await page.waitForSelector(s, { timeout: 3000 });
                                            return;
                                        }
                                        catch { }
                                    }
                                })(),
                            ]);
                        }
                        catch { }
                        clickedNav = await waitForTargetTabActive('profile页');
                    }
                }
                catch { }
            }
            // 3) 如果 profile 页未命中，跳转到 /play 页面再试
            if (!clickedNav) {
                try {
                    const currentUrl = page.url();
                    if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
                        const play = playUrl(id);
                        debugLog(`跳转到play页: ${play}`);
                        await page.goto(play, { waitUntil: 'domcontentloaded', timeout: 120000 });
                        await acceptCookiesIfPresent(page);
                        await new Promise(r => setTimeout(r, 1000));
                    }
                }
                catch (e) {
                    debugLog('跳转到play页失败', e);
                }
                // 诊断：输出当前所有 play_nav 项
                const playNavItems = await page.evaluate(() => {
                    return Array.from(document.querySelectorAll('li'))
                        .filter(li => /play_nav/i.test(li.className || ''))
                        .map(li => {
                        const text = (li.innerText || '').trim();
                        const active = /active|current|selected/i.test(li.className || '');
                        return `${active ? '*' : ''}${text}`;
                    });
                });
                infoLog(`[新查询-${cachePrefix}] play_nav全部项: ${playNavItems.join(' | ') || '无'}`);
                // 在 /play 页面按 play_nav class + 关键词匹配点击
                const playNavSelector = await page.evaluate((PATTERNS) => {
                    const normalize = (t) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase();
                    const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''));
                    let best = null;
                    let bestScore = -1;
                    for (const li of lis) {
                        const norm = normalize(li.innerText || '');
                        let score = -1;
                        for (const p of PATTERNS) {
                            if (norm === p)
                                score = Math.max(score, 2000 + p.length);
                            else if (norm.includes(p))
                                score = Math.max(score, 1000 + p.length);
                        }
                        if (score > bestScore) {
                            best = li;
                            bestScore = score;
                        }
                    }
                    if (best && bestScore > 0) {
                        best.setAttribute('data-koishi-nav-sub-play', '1');
                        return '[data-koishi-nav-sub-play="1"]';
                    }
                    return null;
                }, TAB_KEY_PATTERNS);
                if (playNavSelector) {
                    try {
                        await page.waitForSelector(playNavSelector, { timeout: 5000 });
                        const el = await page.$(playNavSelector);
                        if (el) {
                            const clickedText = await el.evaluate((n) => n.innerText?.trim() || '');
                            const clickedClass = await el.evaluate((n) => n.className || '');
                            infoLog(`[新查询-${cachePrefix}] 在play页点击 play_nav: "${clickedText}" (class: ${clickedClass})`);
                            await el.evaluate((node) => {
                                node.scrollIntoView({ block: 'center' });
                                node.click();
                            });
                            try {
                                await Promise.race([
                                    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                                    (async () => {
                                        for (const s of PLAY_INNER_SELECTORS) {
                                            try {
                                                await page.waitForSelector(s, { timeout: 3000 });
                                                return;
                                            }
                                            catch { }
                                        }
                                    })(),
                                ]);
                            }
                            catch { }
                            clickedNav = await waitForTargetTabActive('play页');
                        }
                    }
                    catch { }
                }
            }
            // 4) play_play 容器子项匹配：目标在 play_play_* 内部（如 Master评分、对战、格斗成就）
            if (!clickedNav) {
                debugLog('尝试在 play_play 容器内匹配目标子项...');
                const playPlayItems = await page.evaluate(() => {
                    const containers = Array.from(document.querySelectorAll('[class*="play_play"]'));
                    const allItems = [];
                    for (let ci = 0; ci < containers.length; ci++) {
                        const container = containers[ci];
                        const children = Array.from(container.children)
                            .map(el => el)
                            .filter(el => {
                            const style = window.getComputedStyle(el);
                            return style.display !== 'none' && style.visibility !== 'hidden';
                        });
                        for (let i = 0; i < children.length; i++) {
                            const text = (children[i].innerText || '').trim();
                            if (text && text.length <= 24) {
                                allItems.push({ text, index: i, container: ci });
                            }
                        }
                    }
                    return allItems;
                });
                infoLog(`[新查询-${cachePrefix}] play_play子项: ${playPlayItems.map(item => `${item.index + 1}:${item.text}`).join(' | ') || '无'}`);
                const playPlaySelector = await page.evaluate((PATTERNS) => {
                    const normalize = (t) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase();
                    const containers = Array.from(document.querySelectorAll('[class*="play_play"]'));
                    for (const container of containers) {
                        const children = Array.from(container.children)
                            .map(el => el)
                            .filter(el => {
                            const style = window.getComputedStyle(el);
                            return style.display !== 'none' && style.visibility !== 'hidden';
                        });
                        let best = null;
                        let bestScore = -1;
                        for (const child of children) {
                            const text = (child.innerText || '').trim();
                            if (!text || text.length > 24)
                                continue;
                            const norm = normalize(text);
                            let score = -1;
                            for (const p of PATTERNS) {
                                if (norm === p)
                                    score = Math.max(score, 2000 + p.length);
                                else if (norm.includes(p))
                                    score = Math.max(score, 1000 + p.length);
                            }
                            if (score > bestScore) {
                                best = child;
                                bestScore = score;
                            }
                        }
                        if (best && bestScore > 0) {
                            best.setAttribute('data-koishi-play-play-item', '1');
                            return '[data-koishi-play-play-item="1"]';
                        }
                    }
                    return null;
                }, TAB_KEY_PATTERNS);
                if (playPlaySelector) {
                    try {
                        await page.waitForSelector(playPlaySelector, { timeout: 5000 });
                        const el = await page.$(playPlaySelector);
                        if (el) {
                            const clickedText = await el.evaluate((n) => n.innerText?.trim() || '');
                            const clickedClass = await el.evaluate((n) => n.className || '');
                            infoLog(`[新查询-${cachePrefix}] 在play_play容器点击: "${clickedText}" (class: ${clickedClass})`);
                            await el.evaluate((node) => {
                                node.scrollIntoView({ block: 'center' });
                                node.click();
                            });
                            try {
                                await Promise.race([
                                    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                                    (async () => {
                                        for (const s of PLAY_INNER_SELECTORS) {
                                            try {
                                                await page.waitForSelector(s, { timeout: 3000 });
                                                return;
                                            }
                                            catch { }
                                        }
                                    })(),
                                ]);
                            }
                            catch { }
                            clickedNav = await waitForTargetTabActive('play_play容器');
                        }
                    }
                    catch { }
                }
            }
            // 5) 兜底：如果 play_nav / play_play 都没命中，尝试按纯文本匹配任意可见元素
            if (!clickedNav) {
                debugLog('play_nav/play_play未命中，尝试纯文本兜底匹配...');
                const fallbackSelector = await page.evaluate((PATTERNS) => {
                    const normalize = (t) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase();
                    const candidates = Array.from(document.querySelectorAll('li, a, button'))
                        .map(el => el)
                        .filter(el => {
                        const text = (el.innerText || '').trim();
                        if (!text || text.length > 30)
                            return false;
                        if (text.length < 4)
                            return false;
                        const style = window.getComputedStyle(el);
                        return style.display !== 'none' && style.visibility !== 'hidden';
                    });
                    let best = null;
                    let bestScore = -1;
                    for (const el of candidates) {
                        const norm = normalize(el.innerText || '');
                        let score = -1;
                        for (const p of PATTERNS) {
                            if (norm === p)
                                score = Math.max(score, 2000 + p.length);
                            else if (norm.includes(p))
                                score = Math.max(score, 1000 + p.length);
                        }
                        if (score > bestScore) {
                            best = el;
                            bestScore = score;
                        }
                    }
                    if (best && bestScore > 0) {
                        best.setAttribute('data-koishi-nav-fallback', '1');
                        return '[data-koishi-nav-fallback="1"]';
                    }
                    return null;
                }, TAB_KEY_PATTERNS);
                if (fallbackSelector) {
                    try {
                        const el = await page.$(fallbackSelector);
                        if (el) {
                            const clickedText = await el.evaluate((n) => n.innerText?.trim() || '');
                            infoLog(`[新查询-${cachePrefix}] 兜底匹配点击: "${clickedText}"`);
                            await el.evaluate((node) => {
                                node.scrollIntoView({ block: 'center' });
                                node.click();
                            });
                            try {
                                await Promise.race([
                                    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                                    (async () => {
                                        for (const s of PLAY_INNER_SELECTORS) {
                                            try {
                                                await page.waitForSelector(s, { timeout: 3000 });
                                                return;
                                            }
                                            catch { }
                                        }
                                    })(),
                                ]);
                            }
                            catch { }
                            clickedNav = await waitForTargetTabActive('兜底');
                        }
                    }
                    catch { }
                }
            }
            if (!clickedNav) {
                await debugLogPlayPageStructure(page, `新查询-${cachePrefix}-全部匹配失败`);
                throw new Error(`未找到目标Tab：${tabKeywords.join('/')}（请检查日志中 play_nav 列表）`);
            }
            // 5) 截图 play_inner 容器（与 LP 函数一致）
            let targetEl = null;
            let usedSelector = '';
            for (const sel of PLAY_INNER_SELECTORS) {
                try {
                    await page.waitForSelector(sel, { timeout: 8000 });
                    targetEl = await page.$(sel);
                    if (targetEl) {
                        usedSelector = sel;
                        debugLog(`找到 play_inner 容器: ${sel}`);
                        break;
                    }
                }
                catch { }
            }
            if (!targetEl) {
                debugLog('play_inner 容器未找到，开始诊断...');
                throw await diagnoseScreenshotFailure(page);
            }
            await targetEl.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            const screenshot = await targetEl.screenshot({ type: 'png' });
            leaguePointScreenshotCache.set(cacheKey, screenshot);
            infoLog(`成功完成play_nav截图并缓存 (${cachePrefix}): ${id}${usedSelector ? `（selector: ${usedSelector}）` : ''}`);
            return screenshot;
        }
        finally {
            await page.close();
            debugLog('浏览器页面已关闭');
        }
    }
    async function takeBattlelogScreenshot(id) {
        const cacheKey = `battlelog_screenshot:${id}`;
        const cached = battlelogScreenshotCache.get(cacheKey);
        if (cached) {
            debugLog(`从缓存获取战斗记录截图: ${id}`);
            return cached;
        }
        debugLog(`开始战斗记录截图流程: ${id}`);
        const url = battlelogUrl(id);
        const page = await ctx.puppeteer.page();
        try {
            // 设置浏览器环境
            debugLog('设置浏览器环境');
            await page.setUserAgent(config.userAgent);
            await page.setExtraHTTPHeaders({
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Cache-Control': 'no-cache',
                'Referer': profileUrl(id)
            });
            // 设置视窗尺寸
            await page.setViewport({ width: 1920, height: 1080 });
            // 设置Cookie
            if (runtimeCookie) {
                debugLog('开始设置Cookie');
                const cookies = runtimeCookie.split(';').map(cookie => {
                    const [name, ...valueParts] = cookie.trim().split('=');
                    const value = valueParts.join('='); // 处理值中包含=的情况
                    return {
                        name: name.trim(),
                        value: value?.trim() || '',
                        domain: '.streetfighter.com'
                    };
                }).filter(cookie => cookie.name && cookie.value);
                if (cookies.length > 0) {
                    await page.setCookie(...cookies);
                    debugLog(`成功设置 ${cookies.length} 个Cookie`);
                }
            }
            // 预设Cookie同意标记
            await preSetConsentCookies(page);
            // 导航到战斗记录页面
            debugLog(`开始导航到页面: ${url}`);
            await page.goto(url, {
                waitUntil: 'domcontentloaded',
                timeout: 120000
            });
            await acceptCookiesIfPresent(page);
            debugLog('页面导航完成，等待内容加载');
            // 等待战斗记录内容加载
            try {
                await page.waitForSelector('[class*="battlelog_inner"]', { timeout: 120000 });
                debugLog('战斗记录内容容器已出现，开始等待所有元素加载...');
            }
            catch (e) {
                debugLog('等待战斗记录内容超时，尝试直接截图');
                // 如果等待超时，仍然尝试截图，可能内容已经加载但选择器不匹配
            }
            // 触发懒加载：滚动到底再回顶，促使头像资源请求
            try {
                await page.evaluate(() => {
                    window.scrollTo(0, document.body.scrollHeight);
                });
                await new Promise(r => setTimeout(r, 1200));
                await page.evaluate(() => {
                    window.scrollTo(0, 0);
                });
                await new Promise(r => setTimeout(r, 600));
            }
            catch { }
            // 分段滚动整页，尽量触发所有战斗卡片中的懒加载头像
            try {
                const sweep = await page.evaluate(async () => {
                    const container = document.querySelector('[class*="battlelog_inner"]');
                    if (!container)
                        return { steps: 0, imagesTotal: 0, imagesPending: 0 };
                    const viewport = Math.max(window.innerHeight || 0, 800);
                    const pageHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
                    const step = Math.max(Math.floor(viewport * 0.8), 320);
                    let y = 0;
                    let steps = 0;
                    while (y < pageHeight) {
                        window.scrollTo(0, y);
                        await new Promise(r => setTimeout(r, 260));
                        y += step;
                        steps++;
                    }
                    window.scrollTo(0, pageHeight);
                    await new Promise(r => setTimeout(r, 500));
                    window.scrollTo(0, 0);
                    await new Promise(r => setTimeout(r, 500));
                    const images = Array.from(container.querySelectorAll('img'));
                    const imagesPending = images.filter(img => !img.complete || img.naturalHeight === 0).length;
                    return { steps, imagesTotal: images.length, imagesPending };
                });
                debugLog(`战斗记录懒加载扫描完成: 步数:${sweep.steps}, 图片:${sweep.imagesTotal}张, 未加载:${sweep.imagesPending}张`);
            }
            catch (e) {
                debugLog('战斗记录懒加载扫描异常', e);
            }
            // 轮询等待容器内有实际内容、头像媒体就绪、且无加载指示器（最多 2 分钟）
            try {
                const startTime = Date.now();
                const MAX_WAIT = 120000;
                let allReady = false;
                let lastPendingCount = -1;
                let stallCount = 0;
                let loggedProgress = false;
                while (Date.now() - startTime < MAX_WAIT) {
                    const status = await page.evaluate(() => {
                        const container = document.querySelector('[class*="battlelog_inner"]');
                        if (!container) {
                            return {
                                hasContainer: false,
                                hasContent: false,
                                imagesTotal: 0,
                                imagesPending: 0,
                                avatarLikeNodes: 0,
                                avatarMediaReady: 0,
                                hasLoadingIndicator: false,
                            };
                        }
                        const hasContent = container.children.length > 0;
                        const images = Array.from(container.querySelectorAll('img'));
                        const imagesTotal = images.length;
                        const imagesPending = images.filter(img => !img.complete || img.naturalHeight === 0).length;
                        const avatarCandidates = Array.from(container.querySelectorAll('[class*="avatar"], [class*="chara"], [class*="character"], [class*="fighter"], [class*="icon"], [class*="face"], [class*="thumb"], [class*="portrait"]'));
                        const avatarMediaReady = avatarCandidates.filter((node) => {
                            const bg = window.getComputedStyle(node).backgroundImage || '';
                            const hasBgUrl = bg.includes('url(') && !/none/i.test(bg);
                            const img = node.tagName === 'IMG' ? node : null;
                            const imgReady = !!img && img.complete && img.naturalHeight > 0;
                            return hasBgUrl || imgReady;
                        }).length;
                        const anyBgMediaReady = Array.from(container.querySelectorAll('*'))
                            .some((el) => {
                            const bg = window.getComputedStyle(el).backgroundImage || '';
                            return bg.includes('url(') && !/none/i.test(bg);
                        });
                        const hasLoadingIndicator = !!container.querySelector('[class*="loading"], [class*="spinner"], [class*="progress"], [class*="skeleton"]')
                            || /loading|加载中|読み込み中/i.test(container.innerText || '');
                        const hasMediaReady = (imagesTotal > 0 && imagesPending === 0)
                            || avatarMediaReady > 0
                            || anyBgMediaReady;
                        return {
                            hasContainer: true,
                            hasContent,
                            imagesTotal,
                            imagesPending,
                            avatarLikeNodes: avatarCandidates.length,
                            avatarMediaReady: hasMediaReady ? Math.max(avatarMediaReady, anyBgMediaReady ? 1 : 0) : 0,
                            hasLoadingIndicator,
                        };
                    });
                    if (!status.hasContainer) {
                        await new Promise(r => setTimeout(r, 500));
                        continue;
                    }
                    if (status.imagesPending === lastPendingCount) {
                        stallCount++;
                        if (stallCount > 20 && status.hasContent) {
                            debugLog(`图片加载停滞（${status.imagesPending} 张未加载），继续等待直到超时`);
                            stallCount = 0;
                        }
                    }
                    else {
                        stallCount = 0;
                        lastPendingCount = status.imagesPending;
                    }
                    if (status.hasContent && status.imagesPending === 0 && status.avatarMediaReady > 0 && !status.hasLoadingIndicator) {
                        allReady = true;
                        break;
                    }
                    if (!loggedProgress && Date.now() - startTime > 3000) {
                        debugLog(`战斗记录加载中... 内容:${status.hasContent ? '有' : '无'}, 图片:${status.imagesTotal}张, 未加载:${status.imagesPending}张, 头像候选:${status.avatarLikeNodes}, 头像就绪:${status.avatarMediaReady}, 加载指示器:${status.hasLoadingIndicator ? '有' : '无'}`);
                        loggedProgress = true;
                    }
                    await new Promise(r => setTimeout(r, 500));
                }
                if (allReady) {
                    debugLog('战斗记录所有元素加载完成，准备截图');
                }
                else {
                    debugLog('战斗记录加载等待结束（超时或停滞），继续截图');
                }
            }
            catch (e) {
                debugLog('等待战斗记录元素加载异常', e);
            }
            // 截图指定区域或整个页面
            // 尝试截取指定的battlelog_inner区域
            const element = await page.$('[class*="battlelog_inner"]');
            if (element) {
                debugLog('找到battlelog_inner元素，截取指定区域');
                await element.evaluate((el) => el.scrollIntoView({ block: 'center' }));
                const screenshot = await element.screenshot({ type: 'png' });
                battlelogScreenshotCache.set(cacheKey, screenshot);
                infoLog(`成功完成战斗记录截图并缓存: ${id}`);
                return screenshot;
            }
            else {
                debugLog('未找到battlelog_inner元素，开始诊断失败原因...');
                throw await diagnoseScreenshotFailure(page);
            }
        }
        finally {
            await page.close();
            debugLog('浏览器页面已关闭');
        }
    }
    function formatRankData(data) {
        const parts = [];
        const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId;
        parts.push(`玩家：${playerInfo}`);
        parts.push(`使用角色：${data.character}`);
        parts.push(`段位：${data.rankName}`);
        parts.push(`排位积分：${data.rankPoints.toLocaleString()}`);
        parts.push(`格斗点：${data.fightingPoints.toLocaleString()}`);
        if (data.title !== '无称号')
            parts.push(`称号：${data.title}`);
        parts.push(`详情：${data.url}`);
        return parts.join('\n');
    }
    function formatWinRateData(data) {
        const parts = [];
        const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId;
        parts.push(`玩家：${playerInfo}`);
        parts.push(`总战绩：${data.totalWins}胜/${data.totalBattles}战`);
        parts.push(`总胜率：${data.winRate.toFixed(2)}%`);
        parts.push(`详情：${data.url}`);
        return parts.join('\n');
    }
    function inCooldown(key) {
        const last = cooldownMap.get(key) || 0;
        const now = Date.now();
        if (now - last < COOLDOWN_SEC * 1000)
            return true;
        cooldownMap.set(key, now);
        return false;
    }
    // 获取用户绑定的玩家ID
    async function getUserPlayerId(userId) {
        try {
            const bindings = await ctx.database.get('streetfighter6_binding', { userId });
            return bindings.length > 0 ? bindings[0].playerId : null;
        }
        catch (e) {
            warnLog('获取用户绑定ID失败:', e);
            return null;
        }
    }
    // 解析查询参数（支持@用户或直接输入玩家ID）
    async function parseQueryParam(session, param) {
        debugLog(`解析查询参数: ${param}`);
        if (!param || param.trim() === '') {
            // 没有参数，使用当前用户的绑定ID
            const playerId = await getUserPlayerId(session.userId);
            return {
                playerId,
                targetInfo: playerId ? '（使用已绑定ID）' : ''
            };
        }
        const trimmedParam = param.trim();
        // 检查是否是纯数字ID格式
        if (/^\d{5,}$/.test(trimmedParam)) {
            return {
                playerId: trimmedParam,
                targetInfo: ''
            };
        }
        // 检查是否是@用户格式
        if (session.elements && session.elements.length > 0) {
            // 查找@元素
            const atElement = session.elements.find((el) => el.type === 'at');
            if (atElement && atElement.attrs?.id) {
                const targetUserId = atElement.attrs.id;
                debugLog(`找到@用户: ${targetUserId}`);
                const playerId = await getUserPlayerId(targetUserId);
                return {
                    playerId,
                    targetInfo: playerId ? `（查询用户 <@${targetUserId}> 的数据）` : ''
                };
            }
        }
        // 其他情况认为是无效参数
        return {
            playerId: null,
            targetInfo: ''
        };
    }
    // 设置用户绑定的玩家ID
    async function setUserPlayerId(userId, playerId) {
        try {
            const existing = await ctx.database.get('streetfighter6_binding', { userId });
            if (existing.length > 0) {
                await ctx.database.set('streetfighter6_binding', { userId }, { playerId });
            }
            else {
                await ctx.database.create('streetfighter6_binding', { userId, playerId });
            }
            infoLog(`成功设置用户 ${userId} 的玩家ID: ${playerId}`);
            return true;
        }
        catch (e) {
            warnLog('设置用户绑定ID失败:', e);
            return false;
        }
    }
    // 删除用户绑定的玩家ID
    async function removeUserPlayerId(userId) {
        try {
            await ctx.database.remove('streetfighter6_binding', { userId });
            infoLog(`成功移除用户 ${userId} 的玩家ID绑定`);
            return true;
        }
        catch (e) {
            warnLog('移除用户绑定ID失败:', e);
            return false;
        }
    }
    // 绑定ID
    ctx.command('绑定ID <playerId:string>', '绑定你的 SF6 玩家ID')
        .example('绑定ID 1234567890')
        .action(async ({ session }, playerId) => {
        if (!session?.userId) {
            return '无法识别当前用户，请在私聊或已登录状态下重试。';
        }
        if (!playerId) {
            return '用法：绑定ID <玩家ID>\n例如：绑定ID 1234567890';
        }
        const id = playerId.trim();
        if (!/^\d{5,}$/.test(id)) {
            return '玩家ID格式错误，应该是5位以上的数字。';
        }
        try {
            infoLog(`开始绑定ID操作，用户: ${session.userId}, 参数: ${playerId}`);
            const success = await setUserPlayerId(session.userId, id);
            if (success) {
                return `已绑定玩家ID：${id}\n之后可直接使用：玩家查询 / 胜率查询 / 战斗记录`;
            }
            else {
                return '绑定失败，请稍后重试。';
            }
        }
        catch (e) {
            warnLog('绑定ID操作失败:', e);
            return `绑定失败：${e?.message || '未知错误'}`;
        }
    });
    // 解绑ID
    ctx.command('解绑ID', '清除已绑定的 SF6 玩家ID')
        .action(async ({ session }) => {
        if (!session?.userId) {
            return '无法识别当前用户，请在私聊或已登录状态下重试。';
        }
        try {
            infoLog(`开始解绑ID操作，用户: ${session.userId}`);
            const success = await removeUserPlayerId(session.userId);
            if (success) {
                return '已清除绑定的玩家ID。';
            }
            else {
                return '解绑失败，请稍后重试。';
            }
        }
        catch (e) {
            warnLog('解绑ID操作失败:', e);
            return `解绑失败：${e?.message || '未知错误'}`;
        }
    });
    // 主命令：排位查询 [玩家ID或@用户]
    ctx.command('玩家查询 [param:text]', '查询 SF6 排位积分信息')
        .example('玩家查询 1234567890')
        .example('玩家查询 @用户')
        .action(async ({ session }, param) => {
        try {
            infoLog(`开始排位查询，用户: ${session?.userId}, 参数: ${param}`);
            // 使用新的参数解析函数
            const { playerId: id, targetInfo } = await parseQueryParam(session, param);
            infoLog(`最终使用的玩家ID: ${id}`);
            if (!id) {
                if (param && param.trim()) {
                    // 有参数但解析失败
                    if (session?.elements?.some((el) => el.type === 'at')) {
                        return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                    }
                    else {
                        return '参数格式错误。请使用：玩家查询 <玩家ID> 或 玩家查询 @用户';
                    }
                }
                else {
                    // 没有参数且当前用户也没绑定
                    return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
                }
            }
            if (!/^\d{5,}$/.test(id)) {
                warnLog(`排位查询失败：ID格式错误 - ${id}`);
                return '玩家ID格式错误，应该是5位以上的数字。';
            }
            const cdKey = session?.channelId ? `c:${session.channelId}` : `u:${session?.userId ?? 'anon'}`;
            if (inCooldown(cdKey))
                return `请稍候再试（冷却 ${COOLDOWN_SEC}s）`;
            // 自动登录检查
            if (!await ensureValidCookie()) {
                if (config.capcomEmail && config.capcomPassword) {
                    return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
                }
                else {
                    return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
                }
            }
            // 检查是否启用了任何输出
            if (!config.enableTextOutput && !config.enableScreenshotOutput) {
                return '错误：文本输出和截图输出都已禁用，请在配置中启用至少一项。';
            }
            infoLog(`开始查询玩家: ${id}`);
            // 显示等待消息
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE && session) {
                try {
                    const waitingMessage = await session.send(`🔍 正在查询玩家 ${id} 的排位信息，请稍候...${targetInfo}`);
                    if (Array.isArray(waitingMessage) && waitingMessage[0]) {
                        waitingMessageId = waitingMessage[0];
                    }
                    debugLog(`显示等待消息: ${waitingMessageId}`);
                }
                catch (e) {
                    debugLog('发送等待消息失败:', e);
                }
            }
            try {
                // 分别处理文本和截图，避免一个失败影响另一个
                const results = { errors: [] };
                // 处理文本输出
                if (config.enableTextOutput) {
                    debugLog('启用文本输出，开始获取排位数据');
                    try {
                        const data = await getRankDataById(id);
                        results.text = data;
                        debugLog(`排位文本信息已准备`);
                    }
                    catch (e) {
                        warnLog('排位文本获取失败:', e);
                        results.errors.push(`文本获取失败: ${e?.message || '未知错误'}`);
                    }
                }
                // 处理截图输出
                if (config.enableScreenshotOutput) {
                    debugLog('启用截图输出，开始截图');
                    try {
                        const screenshot = await takeScreenshot(id);
                        results.screenshot = screenshot;
                        debugLog(`排位截图已准备`);
                    }
                    catch (e) {
                        warnLog('排位截图获取失败:', e);
                        results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`);
                    }
                }
                infoLog(`排位查询完成`);
                // 撤回等待消息
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                        debugLog(`撤回等待消息: ${waitingMessageId}`);
                    }
                    catch (e) {
                        debugLog(`撤回等待消息失败: ${e}`);
                    }
                }
                // 发送结果 - 分别发送，避免一个失败影响另一个
                const responses = [];
                if (results.text) {
                    try {
                        const textOutput = formatRankData(results.text);
                        await session?.send(textOutput);
                        responses.push('文本信息发送成功');
                    }
                    catch (e) {
                        warnLog('文本信息发送失败:', e);
                        responses.push('文本信息发送失败');
                    }
                }
                if (results.screenshot) {
                    try {
                        await session?.send(`📸 详细信息截图：`);
                        await session?.send(koishi_1.h.image(results.screenshot, 'image/png'));
                        responses.push('截图发送成功');
                    }
                    catch (e) {
                        warnLog('截图发送失败:', e);
                        responses.push('截图发送失败');
                    }
                }
                if (responses.length === 0) {
                    if (results.errors.length > 0) {
                        return `查询失败，原因如下：\n- ${results.errors.join('\n- ')}`;
                    }
                    else {
                        return '查询完成但没有可显示的内容';
                    }
                }
                // 如果只有部分失败，在日志中记录
                if (results.errors.length > 0) {
                    warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
                }
                return; // 已经分别发送了，不需要return
            }
            catch (e) {
                warnLog('查询失败:', e?.message);
                // 撤回等待消息
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                        debugLog(`撤回等待消息: ${waitingMessageId}`);
                    }
                    catch (e) {
                        debugLog('撤回等待消息失败:', e);
                    }
                }
                if (String(e?.message).includes('Cookie')) {
                    return '排位查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
                }
                if (String(e?.message).includes('puppeteer')) {
                    return '截图功能不可用：需要安装 puppeteer 插件。';
                }
                return `查询失败：${e?.message || '未知错误'}`;
            }
        }
        catch (e) {
            warnLog('玩家查询整体失败:', e);
            return `玩家查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 新增：排位查询命令（仅截图LP区域）
    ctx.command('排位查询 [param:text]', '查询 SF6 排位LP信息（仅截图）')
        .example('排位查询 1234567890')
        .example('排位查询 @用户')
        .action(async ({ session }, param) => {
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：排位查询 <玩家ID> 或 排位查询 @用户';
                }
            }
            else {
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `ranklp:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        if (!config.enableScreenshotOutput) {
            return '错误：截图输出已禁用，请在配置中启用。';
        }
        // 自动登录检查
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            // 显示等待消息
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                try {
                    const waiting = await session?.send(`🔍 正在查询排位积分，请稍候...${targetInfo}`);
                    if (waiting && Array.isArray(waiting) && waiting[0]) {
                        waitingMessageId = waiting[0];
                    }
                }
                catch { }
            }
            try {
                const screenshot = await takeLeaguePointScreenshot(id);
                // 撤回等待
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                await session?.send('排位信息：');
                await session?.send(koishi_1.h.image(screenshot, 'image/png'));
                return;
            }
            catch (e) {
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                warnLog('排位LP截图失败:', e);
                if (String(e?.message).includes('登录')) {
                    return '查询失败：需要登录权限。请检查Cookie设置。';
                }
                if (String(e?.message).includes('Cookie')) {
                    return '排位查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
                }
                if (String(e?.message).includes('puppeteer')) {
                    return '截图功能不可用：需要安装 puppeteer 插件。';
                }
                return `排位查询失败：${e?.message || '未知错误'}`;
            }
        }
        catch (e) {
            warnLog('排位查询整体失败:', e);
            return `排位查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 大师分查询命令（选择 play_inner 的右边第一个子元素）
    ctx.command('大师分查询 [param:text]', '查询 SF6 大师分信息（仅截图）')
        .example('大师分查询 1234567890')
        .example('大师分查询 @用户')
        .action(async ({ session }, param) => {
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：大师分查询 <玩家ID> 或 大师分查询 @用户';
                }
            }
            else {
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `master_point:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        if (!config.enableScreenshotOutput) {
            return '错误：截图输出已禁用，请在配置中启用。';
        }
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                try {
                    const waiting = await session?.send(`🔍 正在查询大师分，请稍候...${targetInfo}`);
                    if (waiting && Array.isArray(waiting) && waiting[0]) {
                        waitingMessageId = waiting[0];
                    }
                }
                catch { }
            }
            try {
                const screenshot = await takeSiblingElementScreenshot(id, ['Master评分（各角色）', 'Master评分(各角色)', 'Master評分（各角色）', 'Master評分(各角色)', 'Master评分（按角色）', 'Master评分(按角色)', 'Master評分（按角色）', 'Master評分(按角色)'], 'master_point');
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                await session?.send('大师分信息：');
                await session?.send(koishi_1.h.image(screenshot, 'image/png'));
                return;
            }
            catch (e) {
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                warnLog('大师分截图失败:', e);
                if (String(e?.message).includes('登录')) {
                    return '查询失败：需要登录权限。请检查Cookie设置。';
                }
                if (String(e?.message).includes('Cookie')) {
                    return '大师分查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
                }
                if (String(e?.message).includes('puppeteer')) {
                    return '截图功能不可用：需要安装 puppeteer 插件。';
                }
                return `大师分查询失败：${e?.message || '未知错误'}`;
            }
        }
        catch (e) {
            warnLog('大师分查询整体失败:', e);
            return `大师分查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 各角色对战数查询命令（选择 play_inner 的第三个子元素）
    ctx.command('各角色对战数查询 [param:text]', '查询 SF6 各角色对战数信息（仅截图）')
        .example('各角色对战数查询 1234567890')
        .example('各角色对战数查询 @用户')
        .action(async ({ session }, param) => {
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：各角色对战数查询 <玩家ID> 或 各角色对战数查询 @用户';
                }
            }
            else {
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `battle_count:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        if (!config.enableScreenshotOutput) {
            return '错误：截图输出已禁用，请在配置中启用。';
        }
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                try {
                    const waiting = await session?.send(`🔍 正在查询各角色对战数，请稍候...${targetInfo}`);
                    if (waiting && Array.isArray(waiting) && waiting[0]) {
                        waitingMessageId = waiting[0];
                    }
                }
                catch { }
            }
            try {
                const screenshot = await takeSiblingElementScreenshot(id, ['对战（各角色）', '对战(各角色)', '對戰（各角色）', '對戰(各角色)', '对战（按角色）', '对战(按角色)', '對戰（按角色）', '對戰(按角色)'], 'battle_count');
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                await session?.send('各角色对战数信息：');
                await session?.send(koishi_1.h.image(screenshot, 'image/png'));
                return;
            }
            catch (e) {
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                warnLog('各角色对战数截图失败:', e);
                if (String(e?.message).includes('登录')) {
                    return '查询失败：需要登录权限。请检查Cookie设置。';
                }
                if (String(e?.message).includes('Cookie')) {
                    return '各角色对战数查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
                }
                if (String(e?.message).includes('puppeteer')) {
                    return '截图功能不可用：需要安装 puppeteer 插件。';
                }
                return `各角色对战数查询失败：${e?.message || '未知错误'}`;
            }
        }
        catch (e) {
            warnLog('各角色对战数查询整体失败:', e);
            return `各角色对战数查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 成绩查询命令（选择 play_inner 的第5个子元素）
    ctx.command('成绩查询 [param:text]', '查询 SF6 成绩信息（仅截图）')
        .example('成绩查询 1234567890')
        .example('成绩查询 @用户')
        .action(async ({ session }, param) => {
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：成绩查询 <玩家ID> 或 成绩查询 @用户';
                }
            }
            else {
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `achievement:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        if (!config.enableScreenshotOutput) {
            return '错误：截图输出已禁用，请在配置中启用。';
        }
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                try {
                    const waiting = await session?.send(`🔍 正在查询成绩，请稍候...${targetInfo}`);
                    if (waiting && Array.isArray(waiting) && waiting[0]) {
                        waitingMessageId = waiting[0];
                    }
                }
                catch { }
            }
            try {
                const screenshot = await takeSiblingElementScreenshot(id, ['格斗成就', '格鬥成就', '奖章日程', '獎章日程', '成绩', '成績'], 'achievement');
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                await session?.send('成绩信息：');
                await session?.send(koishi_1.h.image(screenshot, 'image/png'));
                return;
            }
            catch (e) {
                if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                    try {
                        await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    }
                    catch { }
                }
                warnLog('成绩截图失败:', e);
                if (String(e?.message).includes('登录')) {
                    return '查询失败：需要登录权限。请检查Cookie设置。';
                }
                if (String(e?.message).includes('Cookie')) {
                    return '成绩查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
                }
                if (String(e?.message).includes('puppeteer')) {
                    return '截图功能不可用：需要安装 puppeteer 插件。';
                }
                return `成绩查询失败：${e?.message || '未知错误'}`;
            }
        }
        catch (e) {
            warnLog('成绩查询整体失败:', e);
            return `成绩查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 胜率查询命令
    ctx.command('胜率查询 [param:text]', '查询 SF6 胜率信息')
        .example('胜率查询 1234567890')
        .example('胜率查询 @用户')
        .action(async ({ session }, param) => {
        // 使用新的参数解析函数
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                // 有参数但解析失败
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：胜率查询 <玩家ID> 或 胜率查询 @用户';
                }
            }
            else {
                // 没有参数且当前用户也没绑定
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `winrate:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        // 自动登录检查
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            infoLog(`开始查询胜率: ${id}`);
            // 显示等待消息
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                const waitingMessage = await session?.send(`🔍 正在查询胜率信息，请稍候...${targetInfo}`);
                if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
                    waitingMessageId = waitingMessage[0];
                    debugLog(`显示等待消息: ${waitingMessageId}`);
                }
            }
            const promises = [];
            let textOutput = '';
            let screenshotBuffer;
            // 分别处理文本和截图，避免一个失败影响另一个
            const results = { errors: [] };
            // 处理文本输出
            if (config.enableTextOutput) {
                debugLog('启用文本输出，开始获取胜率数据');
                try {
                    const data = await getWinRateDataById(id);
                    results.text = data;
                    textOutput = formatWinRateData(data);
                    debugLog(`胜率文本信息已准备`);
                }
                catch (e) {
                    warnLog('胜率文本获取失败:', e);
                    results.errors.push(`文本获取失败: ${e?.message || '未知错误'}`);
                }
            }
            // 处理截图输出
            if (config.enableScreenshotOutput) {
                debugLog('启用截图输出，开始截图');
                try {
                    screenshotBuffer = await takeWinRateScreenshot(id);
                    results.screenshot = screenshotBuffer;
                    debugLog(`胜率截图已准备`);
                }
                catch (e) {
                    warnLog('胜率截图获取失败:', e);
                    results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`);
                }
            }
            infoLog(`胜率查询完成`);
            // 撤回等待消息
            if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                try {
                    await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    debugLog(`撤回等待消息: ${waitingMessageId}`);
                }
                catch (e) {
                    debugLog(`撤回等待消息失败: ${e}`);
                }
            }
            // 发送结果 - 分别发送，避免一个失败影响另一个
            const responses = [];
            if (textOutput) {
                try {
                    await session?.send(textOutput);
                    responses.push('文本信息发送成功');
                }
                catch (e) {
                    warnLog('文本信息发送失败:', e);
                    responses.push('文本信息发送失败');
                }
            }
            if (screenshotBuffer) {
                try {
                    await session?.send(`📸 胜率详情截图：`);
                    await session?.send(koishi_1.h.image(screenshotBuffer, 'image/png'));
                    responses.push('截图发送成功');
                }
                catch (e) {
                    warnLog('截图发送失败:', e);
                    responses.push('截图发送失败');
                }
            }
            if (responses.length === 0) {
                if (results.errors.length > 0) {
                    return `查询失败，原因如下：\n- ${results.errors.join('\n- ')}`;
                }
                else {
                    return '查询完成但没有可显示的内容';
                }
            }
            // 如果只有部分失败，在日志中记录
            if (results.errors.length > 0) {
                warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
            }
            return; // 已经分别发送了，不需要return
        }
        catch (e) {
            warnLog('胜率查询失败:', e);
            if (String(e?.message).includes('登录')) {
                return '查询失败：需要登录权限。请检查Cookie设置。';
            }
            if (String(e?.message).includes('Cookie')) {
                return '胜率查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
            }
            if (String(e?.message).includes('puppeteer')) {
                return '截图功能不可用：需要安装 puppeteer 插件。';
            }
            return `胜率查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 战斗记录查询命令
    ctx.command('战斗记录 [param:text]', '查询 SF6 战斗记录')
        .example('战斗记录 1234567890')
        .example('战斗记录 @用户')
        .action(async ({ session }, param) => {
        // 使用新的参数解析函数
        const { playerId: id, targetInfo } = await parseQueryParam(session, param);
        if (!id) {
            if (param && param.trim()) {
                // 有参数但解析失败
                if (session?.elements?.some((el) => el.type === 'at')) {
                    return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>';
                }
                else {
                    return '参数格式错误。请使用：战斗记录 <玩家ID> 或 战斗记录 @用户';
                }
            }
            else {
                // 没有参数且当前用户也没绑定
                return '未绑定玩家ID。请先使用：绑定ID <玩家ID>';
            }
        }
        if (!/^\d{5,}$/.test(id))
            return '玩家ID格式错误，应该是5位以上的数字。';
        const userId = session?.userId || 'unknown';
        const cooldownKey = `battlelog:${userId}:${id}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        // 自动登录检查
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            infoLog(`开始查询战斗记录: ${id}`);
            // 显示等待消息
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                const waitingMessage = await session?.send(`🔍 正在查询战斗记录，请稍候...${targetInfo}`);
                if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
                    waitingMessageId = waitingMessage[0];
                    debugLog(`显示等待消息: ${waitingMessageId}`);
                }
            }
            let screenshotBuffer;
            let errorMessage = '';
            // 处理截图
            try {
                debugLog('开始获取战斗记录截图');
                screenshotBuffer = await takeBattlelogScreenshot(id);
                debugLog('战斗记录截图已准备');
            }
            catch (e) {
                warnLog('战斗记录截图获取失败:', e);
                errorMessage = `截图获取失败: ${e?.message || '未知错误'}`;
            }
            infoLog(`战斗记录查询完成`);
            // 撤回等待消息
            if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                try {
                    await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    debugLog(`撤回等待消息: ${waitingMessageId}`);
                }
                catch (e) {
                    debugLog(`撤回等待消息失败: ${e}`);
                }
            }
            // 发送结果
            if (screenshotBuffer) {
                try {
                    await session?.send(`📸 战斗记录截图：`);
                    await session?.send(koishi_1.h.image(screenshotBuffer, 'image/png'));
                    return; // 成功发送截图
                }
                catch (e) {
                    warnLog('截图发送失败:', e);
                    return '截图发送失败';
                }
            }
            else {
                return errorMessage || '查询失败，无法获取战斗记录截图';
            }
        }
        catch (e) {
            warnLog('战斗记录查询失败:', e);
            if (String(e?.message).includes('登录')) {
                return '查询失败：需要登录权限。请检查Cookie设置。';
            }
            if (String(e?.message).includes('Cookie')) {
                return '战斗记录查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
            }
            if (String(e?.message).includes('puppeteer')) {
                return '截图功能不可用：需要安装 puppeteer 插件。';
            }
            return `战斗记录查询失败：${e?.message || '未知错误'}`;
        }
    });
    // 玩家搜索命令
    ctx.command('玩家搜索 <playerName:text>', '搜索 SF6 玩家')
        .example('玩家搜索 幻想童話')
        .action(async ({ session }, playerName) => {
        if (!playerName)
            return '用法：玩家搜索 <玩家名称>\n例如：玩家搜索 幻想童話';
        // 去除所有空格字符
        let name = playerName.trim().replace(/\s+/g, '');
        if (name.length === 0) {
            return '玩家名称不能为空，且不允许仅使用空格。';
        }
        // 限制特殊符号：只允许常见语言字符、数字、短横线、下划线、点号、星号
        if (/[^\w一-鿿぀-ゟ゠-ヿ\-.*+!@#$%&()[\]=~`'|/:;?,^]/.test(name)) {
            return '玩家名称包含不支持的字符，请检查后重试。';
        }
        const userId = session?.userId || 'unknown';
        const cooldownKey = `search:${userId}:${name}`;
        if (inCooldown(cooldownKey)) {
            return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`;
        }
        // 自动登录检查
        if (!await ensureValidCookie()) {
            if (config.capcomEmail && config.capcomPassword) {
                return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
            }
            else {
                return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
            }
        }
        try {
            infoLog(`开始搜索玩家: ${name}`);
            // 显示等待消息
            let waitingMessageId;
            if (SHOW_WAITING_MESSAGE) {
                const waitingMessage = await session?.send(`🔍 正在搜索玩家 "${name}"，请稍候...`);
                if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
                    waitingMessageId = waitingMessage[0];
                    debugLog(`显示等待消息: ${waitingMessageId}`);
                }
            }
            // 分别处理文本和截图，避免一个失败影响另一个
            const results = { errors: [] };
            // 处理文本输出
            if (config.enableTextOutput) {
                try {
                    debugLog('开始获取搜索结果数据');
                    results.text = await getPlayerSearchData(name);
                    debugLog(`搜索结果数据已准备，共 ${results.text.length} 个结果`);
                }
                catch (e) {
                    warnLog('搜索结果获取失败:', e);
                    results.errors.push(`文本查询失败: ${e?.message || '未知错误'}`);
                }
            }
            // 处理截图输出
            if (config.enableScreenshotOutput) {
                try {
                    debugLog('开始获取搜索结果截图');
                    results.screenshot = await takePlayerSearchScreenshot(name);
                    debugLog('搜索结果截图已准备');
                }
                catch (e) {
                    warnLog('搜索截图获取失败:', e);
                    results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`);
                }
            }
            infoLog(`玩家搜索完成`);
            // 撤回等待消息
            if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
                try {
                    await session.bot.deleteMessage(session.channelId, waitingMessageId);
                    debugLog(`撤回等待消息: ${waitingMessageId}`);
                }
                catch (e) {
                    debugLog(`撤回等待消息失败: ${e}`);
                }
            }
            // 发送结果 - 分别发送，避免一个失败影响另一个
            const responses = [];
            if (results.text && results.text.length > 0) {
                try {
                    if (config.enableForwardMessage && results.text.length > 1 && ['qq', 'onebot'].includes(session?.platform ?? '')) {
                        // 使用合并转发发送多个玩家结果
                        const contentNodes = [
                            koishi_1.h.text(`🔍 搜索到 ${results.text.length} 个玩家：`),
                            ...results.text.map((player, index) => koishi_1.h.text(`${index + 1}. ${player.playerName}\nID: ${player.playerId}\n链接: ${player.url}`))
                        ];
                        await session?.send((0, koishi_1.h)('figure', {}, contentNodes));
                        responses.push('合并转发消息');
                    }
                    else {
                        // 普通消息发送
                        const header = `🔍 搜索到 ${results.text.length} 个玩家：`;
                        const lines = results.text.map((player, index) => {
                            return `${index + 1}. ${player.playerName}\n   ID: ${player.playerId}\n   链接: ${player.url}`;
                        });
                        const fullText = [header, '', ...lines].join('\n');
                        // 分段发送，避免过长被平台截断
                        const chunks = [];
                        const maxLen = 3500;
                        let start = 0;
                        while (start < fullText.length) {
                            chunks.push(fullText.slice(start, start + maxLen));
                            start += maxLen;
                        }
                        for (const chunk of chunks) {
                            await session?.send(chunk);
                        }
                        responses.push('文本信息');
                    }
                }
                catch (e) {
                    warnLog('文本发送失败:', e);
                    responses.push('文本发送失败');
                }
            }
            else if (config.enableTextOutput && (!results.text || results.text.length === 0)) {
                try {
                    await session?.send(`未找到名称包含 "${name}" 的玩家`);
                    responses.push('搜索结果为空');
                }
                catch (e) {
                    warnLog('搜索结果发送失败:', e);
                }
            }
            if (results.screenshot) {
                try {
                    await session?.send(`📸 搜索结果截图：`);
                    await session?.send(koishi_1.h.image(results.screenshot, 'image/png'));
                    responses.push('截图');
                }
                catch (e) {
                    warnLog('截图发送失败:', e);
                    responses.push('截图发送失败');
                }
            }
            if (responses.length === 0) {
                if (results.errors.length > 0) {
                    return `搜索失败，原因如下：\n- ${results.errors.join('\n- ')}`;
                }
                else {
                    return '搜索完成但没有可显示的内容';
                }
            }
            // 如果只有部分失败，在日志中记录
            if (results.errors.length > 0) {
                warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
            }
            return; // 已经分别发送了，不需要return
        }
        catch (e) {
            warnLog('搜索失败:', e?.message);
            if (String(e?.message).includes('Cookie')) {
                return '搜索失败：需要有效登录 Cookie。请检查配置中的Cookie设置。';
            }
            if (String(e?.message).includes('puppeteer')) {
                return '截图功能不可用：需要安装 puppeteer 插件。';
            }
            return `搜索失败：${e?.message || '未知错误'}`;
        }
    });
    // 手动登录命令
    ctx.command('SF6登录', '手动登录CAPCOM ID获取Cookie')
        .action(async ({ session }) => {
        if (!config.capcomEmail || !config.capcomPassword) {
            return '请先在插件配置中设置CAPCOM ID邮箱和密码';
        }
        if (loginInProgress) {
            return '登录正在进行中，请稍后再试';
        }
        try {
            infoLog(`用户 ${session?.userId} 手动触发登录`);
            const waiting = await session?.send('🔄 正在尝试登录CAPCOM ID，请稍候...');
            const newCookie = await performAutoLogin(true);
            // 撤回等待消息
            if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
                try {
                    await session.bot.deleteMessage(session.channelId, waiting[0]);
                }
                catch (e) {
                    debugLog('撤回等待消息失败:', e);
                }
            }
            if (newCookie) {
                runtimeCookie = newCookie;
                return '✅ 登录成功，已获取新的Cookie';
            }
            else {
                return '❌ 登录失败，请检查配置的邮箱密码是否正确';
            }
        }
        catch (e) {
            warnLog('手动登录失败:', e);
            return `登录失败：${e?.message || '未知错误'}`;
        }
    });
    // 检查登录状态
    ctx.command('SF6状态', '检查当前登录状态')
        .action(async ({ session }) => {
        const status = [];
        // Cookie状态
        if (runtimeCookie) {
            status.push(`✅ Cookie状态：已设置 (${redactCookie(runtimeCookie)})`);
        }
        else {
            status.push('❌ Cookie状态：未设置');
        }
        // 自动登录配置状态
        if (config.capcomEmail && config.capcomPassword) {
            status.push(`✅ 自动登录：已配置 (${config.capcomEmail.replace(/^(.{3}).*(@.*)$/, '$1***$2')})`);
        }
        else {
            status.push('❌ 自动登录：未配置');
        }
        // 登录状态
        if (loginInProgress) {
            status.push('🔄 登录状态：登录中');
        }
        else if (lastLoginAttempt) {
            const timeSinceLogin = Math.floor((Date.now() - lastLoginAttempt) / 60000);
            status.push(`⏰ 上次登录：${timeSinceLogin}分钟前`);
        }
        else {
            status.push('⭕ 登录状态：未登录');
        }
        // Puppeteer服务状态
        if (ctx.puppeteer) {
            status.push('✅ Puppeteer：可用');
        }
        else {
            status.push('❌ Puppeteer：不可用 (需要安装 koishi-plugin-puppeteer)');
        }
        return `🔍 Street Fighter 6 插件状态：\n\n${status.join('\n')}`;
    });
    // 清除Cookie
    ctx.command('SF6清除', '清除当前Cookie')
        .action(async ({ session }) => {
        runtimeCookie = '';
        lastLoginAttempt = 0;
        infoLog(`用户 ${session?.userId} 手动清除Cookie`);
        return '✅ 已清除当前Cookie，下次查询时将重新获取';
    });
    // 帮助命令
    ctx.command('街霸6帮助', '查看街霸六查询命令指南')
        .action(async ({ session }) => {
        return `街霸六查询命令指南
玩家查询 [uid]  --查询玩家的基本资料页面
胜率查询 [uid]  --查询玩家的胜率页面
排位查询 [uid]  --查询玩家的排位页面
大师分查询 [uid]  --查询玩家的大师分页面
各角色对战数查询 [uid]  --查询玩家各角色的对战数页面
战斗记录 [uid]  --查询玩家的战斗记录页面(此功能返回会比较久,因为需要等图片加载完成)
成绩查询 [uid]  --查询玩家的成绩(格斗成就)页面
玩家搜索 [playerName]  --搜索玩家
绑定id [uid]  --绑定玩家ID,将发出命令用户与玩家ID绑定，以后查看不需要专门带ID即可查看自己的数据
解绑id [uid]  --解绑玩家ID,解除绑定
sf6登录  --登录
sf6清除  --清除
sf6状态  --查看登录状态
如果出现登录失败，请使用sf6登录重新登录
以上[uid]均为选填参数，不填则使用绑定的uid
如果遇到bug可以反馈给我,虽然我也不一定会修qwq`;
    });
    // 资源回收
    ctx.on('dispose', () => {
        rankCache.clear();
        screenshotCache.clear();
        winRateCache.clear();
        winRateScreenshotCache.clear();
        battlelogScreenshotCache.clear();
        playerSearchCache.clear();
        playerSearchScreenshotCache.clear();
        cooldownMap.clear();
    });
}
