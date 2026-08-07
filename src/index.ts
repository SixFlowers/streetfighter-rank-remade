import { Context, Schema, Logger, h } from 'koishi'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs'
import { resolve, join } from 'path'

export const name = 'streetfighter6-search'
export const inject = ['puppeteer', 'database']

declare module 'koishi' {
  interface Context {
    puppeteer: {
      page(): Promise<{
        setViewport(options: { width: number; height: number }): Promise<void>
        setUserAgent(userAgent: string): Promise<void>
        setExtraHTTPHeaders(headers: Record<string, string>): Promise<void>
        goto(url: string, options?: { waitUntil?: string; timeout?: number }): Promise<void>
        waitForSelector(selector: string, options?: { timeout?: number; visible?: boolean }): Promise<void>
        $(selector: string): Promise<{
          screenshot(options: { type: 'png' }): Promise<Buffer>
          click(options?: any): Promise<void>
          evaluate<T>(fn: (el: any, ...args: any[]) => T, ...args: any[]): Promise<T>
          type(text: string, options?: { delay: number }): Promise<void>
          press(key: string): Promise<void>
          boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null>
        } | null>
        $$(selector: string): Promise<any[]>
        setCookie(...cookies: Array<{ name: string; value: string; domain: string }>): Promise<void>
        cookies(...urls: string[]): Promise<Array<{ name: string; value: string; domain: string }>>
        evaluate<T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T>
        screenshot(options: { type: 'png'; fullPage?: boolean }): Promise<Buffer>
        close(): Promise<void>
        url(): string
        waitForNavigation(options?: any): Promise<any>
        on(event: string, handler: (...args: any[]) => void): void
        off(event: string, handler: (...args: any[]) => void): void
      }>
    }
  }

  interface Tables {
    streetfighter6_binding: StreetFighter6Binding
  }
}

export interface StreetFighter6Binding {
  id: number
  userId: string
  playerId: string
}

export interface Config {
  // 网站连接配置
  baseUrl: string
  locale: 'zh-hans' | 'en-us' | 'ja-jp' | 'ko-kr' | 'zh-hant'
  userAgent: string
  cookie?: string

  // 自动登录配置
  capcomEmail?: string
  capcomPassword?: string
  cookieRefreshInterval: number

  // 功能开关
  enableTextOutput: boolean
  enableScreenshotOutput: boolean
  enableForwardMessage: boolean

  // 帧数查询配置（goodgamewiki.com）
  frameDataUrls: Record<string, string>
  enableFrameDataScreenshot: boolean
  enableWebpageScreenshot: boolean

  // 调试选项
  debug: boolean
}

export const Config: Schema<Config> = Schema.intersect([
  Schema.object({
    // 网站连接配置
    baseUrl: Schema.string().default('https://www.streetfighter.com/6/buckler').description('Buckler 网站基础地址'),
    locale: Schema.union([
      Schema.const('zh-hans').description('简体中文'),
      Schema.const('zh-hant').description('繁體中文'),
      Schema.const('en-us').description('English'),
      Schema.const('ja-jp').description('日本語'),
      Schema.const('ko-kr').description('한국어'),
    ]).default('zh-hans').description('页面语言'),
    userAgent: Schema.string().default('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36').description('浏览器标识'),
    cookie: Schema.string().role('secret').description('手动设置的登录 Cookie（如配置了自动登录则优先使用自动登录）'),
  }).description('网站连接配置'),

  Schema.object({
    // 自动登录配置
    capcomEmail: Schema.string().role('secret').description('CAPCOM ID 邮箱（配置后将自动登录获取Cookie）'),
    capcomPassword: Schema.string().role('secret').description('CAPCOM ID 密码'),
    cookieRefreshInterval: Schema.number().default(0).description('自动刷新 Cookie 的时间间隔（小时），设置为 0 则禁用自动刷新。'),
  }).description('自动登录配置'),

  Schema.object({
    // 功能开关
    enableTextOutput: Schema.boolean().default(true).description('启用文本信息输出'),
    enableScreenshotOutput: Schema.boolean().default(true).description('启用截图输出'),
    enableForwardMessage: Schema.boolean().default(false).description('启用合并转发消息（玩家搜索结果）'),
  }).description('功能开关'),

  Schema.object({
    // 帧数查询配置
    frameDataUrls: Schema.dict(Schema.string()).default({}).description('角色名→goodgamewiki URL 的映射表，由「刷新帧数映射」命令自动填充，也可手动编辑'),
    enableFrameDataScreenshot: Schema.boolean().default(true).description('启用帧数查询截图输出'),
    enableWebpageScreenshot: Schema.boolean().default(true).description('启用网页截图命令'),
  }).description('帧数查询配置'),

  Schema.object({
    // 调试选项
    debug: Schema.boolean().default(false).description('输出详细调试日志'),
  }).description('调试选项'),
]).description('Street Fighter 6 玩家信息查询插件')

  interface RankData {
    playerId: string
    playerName?: string  // 玩家名称
    character: string
    rankName: string
    rankPoints: number
    fightingPoints: number
    title: string
    url: string
  }

  interface PlayerSearchResult {
    playerId: string
    playerName: string
    url: string
  }

  interface WinRateData {
    playerId: string
    playerName?: string
    totalWins: number
    totalBattles: number
    winRate: number
    url: string
  }
const logger = new Logger('streetfighter6-rank')

// 简单内存缓存
class SimpleCache<V> {
  private store = new Map<string, { value: V; expires: number }>()
  constructor(private ttlSec: number) {}
  get(key: string): V | undefined {
    const item = this.store.get(key)
    if (!item) return
    if (Date.now() > item.expires) {
      this.store.delete(key)
      return
    }
    return item.value
  }
  set(key: string, value: V) {
    this.store.set(key, { value, expires: Date.now() + this.ttlSec * 1000 })
  }
  clear() {
    this.store.clear()
  }
  delete(key: string) {
    this.store.delete(key)
  }
}

// 磁盘持久化缓存 - 不受 TTL 限制，重启不丢，网站挂了也能回退
class DiskCache {
  private dir: string
  constructor(dir: string) {
    this.dir = dir
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  }
  private safeKey(key: string): string {
    // 文件名不能包含特殊字符，用 base64url 编码
    return Buffer.from(key).toString('base64url')
  }
  get(key: string): Buffer | null {
    try {
      const file = join(this.dir, this.safeKey(key))
      if (existsSync(file)) return readFileSync(file)
      return null
    } catch { return null }
  }
  set(key: string, data: Buffer) {
    try {
      writeFileSync(join(this.dir, this.safeKey(key)), data)
    } catch {}
  }
  clear() {
    // 不主动清理磁盘缓存，由用户手动清理
  }
}

// 在日志中脱敏 Cookie
function redactCookie(c?: string) {
  if (!c) return ''
  const n = Math.min(8, Math.floor(c.length / 4))
  return c.slice(0, n) + '…' + c.slice(-n)
}

export function apply(ctx: Context, config: Config) {
  const log = logger

  // 创建专门的数据表来存储 SF6 玩家ID绑定
  try {
    ctx.model.extend('streetfighter6_binding', {
      id: 'unsigned',
      userId: 'string',
      playerId: 'string',
    }, {
      primary: 'id',
      autoInc: true,
    })
  } catch (e) {
    log.warn('数据库服务不可用，玩家ID绑定功能将无法使用。请安装数据库插件（如 database-sqlite）。')
  }

  // 内部常量
  const CACHE_TTL = 600 // 缓存时间 600 秒
  const HTTP_TIMEOUT = 15000 // HTTP 超时 15 秒
  const COOLDOWN_SEC = 5 // 冷却时间 5 秒
  const SHOW_WAITING_MESSAGE = true // 显示等待消息

  // Cookie 三重来源：配置 > 磁盘持久化 > 空
  const DATA_DIR = resolve(ctx.baseDir || process.cwd(), 'data', 'streetfighter6-rank')
  const COOKIE_FILE = join(DATA_DIR, 'cookie.txt')
  let runtimeCookie = (config.cookie?.trim() || '').trim()
  if (!runtimeCookie) {
    // 配置为空时，尝试从磁盘加载上次保存的 Cookie
    try {
      if (existsSync(COOKIE_FILE)) {
        runtimeCookie = readFileSync(COOKIE_FILE, 'utf8').trim()
        if (runtimeCookie) infoLog('从磁盘加载上次保存的 Cookie')
      }
    } catch { runtimeCookie = '' }
  }
  // 持久化 Cookie 到磁盘（重启不丢）
  function saveCookieToDisk(cookie: string) {
    try {
      if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
      writeFileSync(COOKIE_FILE, cookie, 'utf8')
      debugLog('Cookie 已持久化到磁盘')
    } catch (e: any) {
      warnLog('持久化 Cookie 失败:', e?.message)
    }
  }
  let loginInProgress = false
  let loginPage: any = null  // 保持登录 puppeteer 页面存活，避免 Cookie 跨 session 失效
  let captchaState: {  // 文字验证码状态
    page: any
    retries: number
    maxRetries: number
    loginCredentials: { email: string; password: string }
  } | null = null
  let lastLoginAttempt = 0
  const LOGIN_RETRY_INTERVAL = 300000 // 5分钟重试间隔

  // 默认帧数表映射（goodgamewiki.com）- 出厂预设，用户可通过配置覆盖
  const DEFAULT_FRAME_DATA_MAP: Record<string, string> = {
    '隆': 'https://goodgamewiki.com/content/63c4f2ba253fc792a2a22ce2',
    '肯': 'https://goodgamewiki.com/content/636c7b20f952c9162ac81ce2',
    '春麗': 'https://goodgamewiki.com/content/63a95f21da46acffecc69910',
    '春丽': 'https://goodgamewiki.com/content/63a95f21da46acffecc69910',
    '金柏莉': 'https://goodgamewiki.com/content/636768db456bdc91349ac379',
    '卢克': 'https://goodgamewiki.com/content/642299cb59e24aa7dd70292b',
    '傑米': 'https://goodgamewiki.com/content/6423bb4559e24aa7dd7029b2',
    '杰米': 'https://goodgamewiki.com/content/6423bb4559e24aa7dd7029b2',
    '古烈': 'https://goodgamewiki.com/content/6423ea8d59e24aa7dd702a06',
    '蓋爾': 'https://goodgamewiki.com/content/6423ea8d59e24aa7dd702a06',
    '朱莉': 'https://goodgamewiki.com/content/642513a559e24aa7dd702ab9',
    '蛛俐': 'https://goodgamewiki.com/content/642513a559e24aa7dd702ab9',
    '嘉米': 'https://goodgamewiki.com/content/647e8096945eb73ffeba4a10',
    '倩咪': 'https://goodgamewiki.com/content/647e8096945eb73ffeba4a10',
    '瑪麗莎': 'https://goodgamewiki.com/content/648077a2e4d71e98751273b1',
    '玛丽莎': 'https://goodgamewiki.com/content/648077a2e4d71e98751273b1',
    '瑪儂': 'https://goodgamewiki.com/content/64848c846d3f6857ba10d960',
    '曼侬': 'https://goodgamewiki.com/content/64848c846d3f6857ba10d960',
    'JP': 'https://goodgamewiki.com/content/64830c406d3f6857ba10d57a',
    '桑吉爾夫': 'https://goodgamewiki.com/content/6483e2ea6d3f6857ba10d7b1',
    '桑吉尔夫': 'https://goodgamewiki.com/content/6483e2ea6d3f6857ba10d7b1',
    '迪傑': 'https://goodgamewiki.com/content/6484245c6d3f6857ba10d86e',
    '迪杰': 'https://goodgamewiki.com/content/6484245c6d3f6857ba10d86e',
    '麗莉': 'https://goodgamewiki.com/content/6486add56d3f6857ba114240',
    '丽莉': 'https://goodgamewiki.com/content/6486add56d3f6857ba114240',
    '達爾西姆': 'https://goodgamewiki.com/content/6486b9656d3f6857ba1148df',
    '达尔西姆': 'https://goodgamewiki.com/content/6486b9656d3f6857ba1148df',
    '本田': 'https://goodgamewiki.com/content/6487dc9e6d3f6857ba1194f4',
    '布蘭卡': 'https://goodgamewiki.com/content/6487dcec6d3f6857ba11955a',
    '布兰卡': 'https://goodgamewiki.com/content/6487dcec6d3f6857ba11955a',
    '拉希德': 'https://goodgamewiki.com/content/64be0fc2aa945e0ba978ba92',
    '阿鬼': 'https://goodgamewiki.com/content/6514d22eb52572b586ea09ab',
    '艾德': 'https://goodgamewiki.com/content/65debfa14779ad4c7ac3e37b',
    '愛德': 'https://goodgamewiki.com/content/65debfa14779ad4c7ac3e37b',
    '豪鬼': 'https://goodgamewiki.com/content/66506057ae31d8ed9ea9ccd6',
    '維加': 'https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e',
    '维加': 'https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e',
    '貝卡': 'https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e',
    '特瑞': 'https://goodgamewiki.com/content/66f26346d0a554e35706aa6b',
    '不知火舞': 'https://goodgamewiki.com/content/67a35e677f20dd36ede0bfa0',
    '艾琳娜': 'https://goodgamewiki.com/content/6843fa2402c01fc4199dbc11',
    '沙加特': 'https://goodgamewiki.com/content/6892e4dad2f68822ad7c43e7',
    '毒蛇': 'https://goodgamewiki.com/content/68ef842a1756454c5124a88d',
    '阿歷克斯': 'https://goodgamewiki.com/content/69be28c6f708300fc5619ae3',
    '阿历克斯': 'https://goodgamewiki.com/content/69be28c6f708300fc5619ae3',
  }

  // 招式查看器 p1 参数映射（角色名→招式页URL参数，格式为{中文名}{3字母缩写}）
  const DEFAULT_MOVES_PARAMS: Record<string, string> = {
    '隆': '隆RYU',
    '肯': '肯KEN',
    '春麗': '春丽CHU',
    '春丽': '春丽CHU',
    '金柏莉': '金柏莉KIM',
    '卢克': '卢克LUK',
    '傑米': '杰米JAM',
    '杰米': '杰米JAM',
    '古烈': '骨裂GUI',
    '蓋爾': '骨裂GUI',
    '朱莉': '朱莉JUR',
    '蛛俐': '朱莉JUR',
    '嘉米': '嘉米CMY',
    '倩咪': '嘉米CMY',
    '瑪麗莎': '玛丽莎MRS',
    '玛丽莎': '玛丽莎MRS',
    '瑪儂': '曼侬MAN',
    '曼侬': '曼侬MAN',
    'JP': '约翰JP',
    '桑吉爾夫': '桑吉尔夫ZGF',
    '桑吉尔夫': '桑吉尔夫ZGF',
    '迪傑': '迪杰DJY',
    '迪杰': '迪杰DJY',
    '麗莉': '丽莉LIL',
    '丽莉': '丽莉LIL',
    '達爾西姆': '达尔西姆DSM',
    '达尔西姆': '达尔西姆DSM',
    '本田': '本田HND',
    '布蘭卡': '布兰卡BLK',
    '布兰卡': '布兰卡BLK',
    '拉希德': '拉希德RSD',
    '阿鬼': '阿鬼AKI',
    '艾德': '艾德ED',
    '愛德': '艾德ED',
    '豪鬼': '豪鬼AKU',
    '維加': '维加VEG',
    '维加': '维加VEG',
    '貝卡': '维加VEG',
    '特瑞': '特瑞TER',
    '不知火舞': '不知火舞MAI',
    '艾琳娜': '艾琳娜ELN',
    '沙加特': '沙加特SGT',
    '毒蛇': '毒蛇VIP',
    '阿歷克斯': '阿历克斯ALX',
    '阿历克斯': '阿历克斯ALX',
  }

  const rankCache = new SimpleCache<RankData>(CACHE_TTL)
  const screenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const winRateCache = new SimpleCache<WinRateData>(CACHE_TTL)
  const winRateScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const leaguePointScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const battlelogScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const playerSearchCache = new SimpleCache<PlayerSearchResult[]>(CACHE_TTL)
  const playerSearchScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const webpageScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const framedataScreenshotCache = new SimpleCache<Buffer>(CACHE_TTL)
  const framedataMetaCache = new SimpleCache<{ title: string; contentId: string; version?: string }>(CACHE_TTL)
  const moveListCache = new SimpleCache<string[]>(CACHE_TTL)
  const moveGifCache = new SimpleCache<Buffer>(CACHE_TTL)
  const cooldownMap = new Map<string, number>()

  // 磁盘缓存实例（不受 TTL 限制，重启保留）
  const CACHE_DIR = resolve(ctx.baseDir || process.cwd(), 'data', 'streetfighter6-rank', 'cache')
  const diskFrameScreenshot = new DiskCache(join(CACHE_DIR, 'framedata_screenshots'))
  const diskWebpageScreenshot = new DiskCache(join(CACHE_DIR, 'webpage_screenshots'))
  const diskMoveGif = new DiskCache(join(CACHE_DIR, 'move_gifs'))
  const diskMoveList = new DiskCache(join(CACHE_DIR, 'move_lists'))

  // 两段式获取：内存 → 磁盘 → 网络，拿到后同时写内存和磁盘
  async function fetchWithDiskFallback<T>(
    memCache: SimpleCache<T>,
    diskCache: DiskCache,
    key: string,
    fetcher: () => Promise<T>,
    serialize: (v: T) => Buffer,
    deserialize: (b: Buffer) => T,
  ): Promise<T> {
    // 1) 内存缓存
    const memHit = memCache.get(key)
    if (memHit !== undefined) return memHit

    // 2) 磁盘缓存
    try {
      const diskHit = diskCache.get(key)
      if (diskHit) {
        const value = deserialize(diskHit)
        memCache.set(key, value) // 恢复到内存
        debugLog(`磁盘缓存命中: ${key}`)
        return value
      }
    } catch {}

    // 3) 网络获取
    const value = await fetcher()
    memCache.set(key, value)

    // 异步写磁盘，不阻塞返回
    try { diskCache.set(key, serialize(value)) } catch {}

    return value
  }

  // 特化版本：Buffer 类型（截图、GIF），无需序列化
  async function fetchBufferWithDiskFallback(
    memCache: SimpleCache<Buffer>,
    diskCache: DiskCache,
    key: string,
    fetcher: () => Promise<Buffer>,
  ): Promise<Buffer> {
    return fetchWithDiskFallback(memCache, diskCache, key, fetcher,
      v => v, b => b)
  }

  // 增强日志输出
  function debugLog(message: string, ...args: any[]) {
    if (config.debug) {
      log.info(`[DEBUG] ${message}`, ...args)
    }
  }

  function infoLog(message: string, ...args: any[]) {
    log.info(`[INFO] ${message}`, ...args)
  }

  function warnLog(message: string, ...args: any[]) {
    log.warn(`[WARN] ${message}`, ...args)
  }

  // 自动登录到CAPCOM ID获取Cookie — 返回 {cookies, page} 或 {needsTextCaptcha, screenshot, retries} 或 null
  async function performAutoLogin(force: boolean = false): Promise<{ cookies: string; page: any } | { needsTextCaptcha: true; screenshot: Buffer; retries: number } | null> {
    if (!config.capcomEmail || !config.capcomPassword) {
      debugLog('未配置CAPCOM登录信息，跳过自动登录')
      return null
    }

    if (loginInProgress) {
      debugLog('登录正在进行中，跳过重复登录')
      return null
    }

    const now = Date.now()
    // 仅在非强制模式下检查时间间隔
    if (!force && lastLoginAttempt && (now - lastLoginAttempt) < LOGIN_RETRY_INTERVAL) {
      debugLog(`距离上次登录尝试不足${LOGIN_RETRY_INTERVAL / 60000}分钟，跳过登录`)
      return null
    }

    if (!ctx.puppeteer) {
      warnLog('自动登录需要 puppeteer 服务，请安装 koishi-plugin-puppeteer')
      return null
    }

    loginInProgress = true
    lastLoginAttempt = now

    infoLog('开始自动登录 CAPCOM ID...')

    // ★ 创建全新页面，清除浏览器残留数据（防止 puppeteer 复用 profile 积累 bot 指纹）
    let page = await ctx.puppeteer.page()
    await page.setUserAgent(config.userAgent)
    await page.setViewport({ width: 1920, height: 1080 })

    // 清除页面任何残留的 cookie / storage（防止旧 session 数据干扰）
    try {
      const cdpSession = await page.createCDPSession()
      await cdpSession.send('Network.clearBrowserCookies')
      await cdpSession.send('Network.clearBrowserCache')
    } catch { /* CDP 不可用时忽略 */ }

    try {
      // 快速检查主页是否已登录（用 domcontentloaded 而不是 networkidle2，更快）
      debugLog('快速检查主页登录状态...')
      await preSetConsentCookies(page)
      await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await new Promise(resolve => setTimeout(resolve, 2000))
      const mainPageHtml = await page.evaluate(() => document.documentElement.outerHTML);

      // 只有非常明确有 profile 链接 + 无登录 UI 才认为已登录
      const isLoggedIn = !looksLikeLoginPage(mainPageHtml) && /profile\/\d+/.test(mainPageHtml);

      if (isLoggedIn) {
          debugLog('检测到已登录状态，尝试验证Cookie有效性...');
          const cookies = await page.cookies();
          const cookieString = cookies
            .map(cookie => `${cookie.name}=${cookie.value}`)
            .join('; ');

          if (cookieString) {
            // ★ 正向确认登录：导航到 profile 页，等待真正的排位数据加载
            debugLog('导航到 profile 页面，等待排位数据加载以确认登录有效...');
            try {
              await page.goto(`${config.baseUrl}/${config.locale}/profile/3673694992`, { waitUntil: 'domcontentloaded', timeout: 30000 });
              let confirmedLoggedIn = false;

              // 第一步：等待排位数据元素出现
              try {
                await page.waitForSelector('[class*="character_character_status"], [class*="status_name"], [class*="character_name"]', { timeout: 15000 });
              } catch {
                debugLog('等待排位数据元素超时，Cookie 可能无效');
              }

              // 第二步：验证元素里真的有内容，而不只是骨架屏的空壳
              if (!confirmedLoggedIn) {
                const hasRealContent = await page.evaluate(() => {
                  const el = document.querySelector('[class*="status_name"], [class*="character_name"]');
                  if (!el) return false;
                  const text = (el as HTMLElement).innerText?.trim() || '';
                  // 必须有至少 1 个非空字符（排除骨架屏的空 span）
                  return text.length >= 1 && !/^\s*$/.test(text);
                });
                if (!hasRealContent) {
                  debugLog('排位数据元素存在但内容为空（疑似骨架屏），Cookie 无效');
                }
              }

              // 第三步：检查是否有登录/注册入口 或 Cloudflare 验证
              if (!confirmedLoggedIn) {
                const pageText = await page.evaluate(() => document.body.innerText);
                const isLoginPage = /登录\s*\/\s*注册|Sign\s*In|サインイン/.test(pageText);
                const isBotChallenge = /cloudflare|challenge|verify you are human|请完成以下验证|確認碼|验证码/.test(pageText.toLowerCase());
                if (isLoginPage) {
                  debugLog('页面包含登录/注册入口，Cookie 已失效');
                } else if (isBotChallenge) {
                  debugLog('检测到机器人验证，启动文字验证码流程...');
                  const captchaScreenshot = await page.screenshot({ type: 'png' })
                  captchaState = { page, retries: 3, maxRetries: 3, loginCredentials: { email: config.capcomEmail, password: config.capcomPassword } }
                  loginInProgress = false
                  return { needsTextCaptcha: true, screenshot: captchaScreenshot, retries: 3 }
                } else {
                  // 没有登录UI，且元素有内容 → 确认登录成功
                  confirmedLoggedIn = true;
                }
              }

              if (confirmedLoggedIn) {
                infoLog('登录验证通过（已确认页面包含真实排位数据），保持浏览器 session 存活');
                await dismissPopups(page)
                loginInProgress = false;
                return { cookies: cookieString, page };
              }
              // ★ 验证未通过 → 关闭当前页面，开新页面做完整登录（避免旧 session 的 bot 标记影响）
              debugLog('Cookie 验证未通过，关闭当前页面，开新页面执行标准登录流程...');
              try { await page.close() } catch {}
            } catch (e: any) {
              if (String(e?.message).includes('机器人验证')) {
                loginInProgress = false;
                return null;
              }
              debugLog(`Cookie 验证导航失败 (${e?.message})，关闭当前页面，开新页面执行标准登录流程...`);
              try { await page.close() } catch {}
            }
          } else {
            debugLog('虽检测到登录状态，但未能获取到有效Cookie，继续执行标准登录流程...');
          }
      } else {
        debugLog('未检测到登录状态，执行标准登录流程...');
      }


      // ★ 确保用全新页面做完整登录（清除旧 session 的 bot 指纹）
      let needNewPage = false
      try { await page.url() } catch { needNewPage = true }
      if (needNewPage) {
        debugLog('旧页面已关闭，创建全新浏览器页面进行登录');
      } else {
        // 页面还活着也关掉，开新的 —— 已被标记的可能性太高
        debugLog('关闭当前页面，创建全新无痕页面进行登录（防止 bot 指纹累积）');
        try { await page.close() } catch {}
        needNewPage = true
      }
      if (needNewPage) {
        page = await ctx.puppeteer.page();
        await page.setUserAgent(config.userAgent);
        await page.setViewport({ width: 1920, height: 1080 });
        // 清除新页面的残留数据
        try {
          const cdpSession = await page.createCDPSession()
          await cdpSession.send('Network.clearBrowserCookies')
          await cdpSession.send('Network.clearBrowserCache')
        } catch {}
      }

      // 第一步：直接访问登录页面
      const loginUrl = `${config.baseUrl}/${config.locale}/auth/loginep?redirect_url=/`
      debugLog(`直接访问登录页面: ${loginUrl}`)
      await page.goto(loginUrl, { waitUntil: 'networkidle2', timeout: 120000 })

      // ★ 检查是否已登录（登录页可能直接跳转回 Buckler 主页）
      {
        const afterLoginRedirect = page.url()
        if (afterLoginRedirect.includes('status=login') || (afterLoginRedirect.includes('streetfighter.com') && !afterLoginRedirect.includes('auth.cid.capcom.com') && !afterLoginRedirect.includes('/auth/'))) {
          infoLog('登录页面已自动跳转到 Buckler 主页（说明此前已登录），直接获取 Cookie')
          const cookies = await page.cookies()
          const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ')
          if (cookieString) {
            infoLog('成功获取已有登录 Cookie')
            loginInProgress = false
            return { cookies: cookieString, page }
          }
        }
      }

      // 等待页面加载完成，然后检查当前页面内容
      debugLog('分析登录页面结构...')
      const currentUrl = page.url()
      debugLog(`当前页面URL: ${currentUrl}`)

      const pageContent = await page.evaluate(() => document.body.innerText.toLowerCase())
      debugLog(`页面内容关键词: ${pageContent.substring(0, 200)}`)

      // 第二步：处理Cookie接受界面
      if (pageContent.includes('cookies') || pageContent.includes('cookie')) {
        debugLog('检测到Cookie接受界面，尝试点击接受按钮...')
        try {
          await page.waitForSelector('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', { timeout: 5000 })
          const cookieBtn = await page.$('#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll')
          if (cookieBtn) {
            debugLog('找到Cookie同意按钮，点击...')
            await cookieBtn.click()
            await new Promise(resolve => setTimeout(resolve, 3000)) // 等待Cookie处理完成
            debugLog('Cookie同意完成')
          }
        } catch (e) {
          debugLog('Cookie按钮处理失败，尝试继续:', e)
        }
      }

      // 第三步：等待并填写登录表单
      debugLog('等待登录表单加载...')

      let emailInput = null
      try {
        debugLog('寻找邮箱输入框: input[type="email"]')
        await page.waitForSelector('input[type="email"]', { timeout: 10000 })
        emailInput = await page.$('input[type="email"]')
        if (emailInput) {
          debugLog('成功找到邮箱输入框')
        }
      } catch (e) {
        debugLog(`邮箱输入框加载失败: ${e}`)
        throw new Error('无法找到邮箱输入框，登录页面可能未正确加载')
      }

      if (!emailInput) {
        throw new Error('无法找到邮箱输入框')
      }

      // 寻找密码输入框
      let passwordInput = null
      try {
        debugLog('寻找密码输入框: .auth0-lock-input-block.auth0-lock-input-password input')
        passwordInput = await page.$('.auth0-lock-input-block.auth0-lock-input-password input')
        if (!passwordInput) {
          debugLog('尝试其他密码输入框选择器...')
          passwordInput = await page.$('input[type="password"]')
        }
        if (passwordInput) {
          debugLog('成功找到密码输入框')
        }
      } catch (e) {
        debugLog(`密码输入框查找失败: ${e}`)
      }

      if (!passwordInput) {
        throw new Error('无法找到密码输入框')
      }

      // 填写登录信息
      debugLog('填写登录信息...')

      // 填写邮箱，增加等待时间和验证
      debugLog('开始填写邮箱...')
      await emailInput.click()
      await new Promise(resolve => setTimeout(resolve, 500)) // 点击后等待
      await emailInput.evaluate(el => el.value = '') // 清空邮箱输入框
      await new Promise(resolve => setTimeout(resolve, 300)) // 清空后等待

      // 慢速输入邮箱
      await emailInput.type(config.capcomEmail, { delay: 200 })
      await new Promise(resolve => setTimeout(resolve, 500)) // 输入后等待

      // 验证邮箱输入是否正确
      const emailValue = await emailInput.evaluate(el => el.value)
      debugLog(`邮箱输入验证: 期望=${config.capcomEmail}, 实际=${emailValue}`)
      if (emailValue !== config.capcomEmail) {
        debugLog('邮箱输入不完整，重新输入...')
        await emailInput.evaluate(el => el.value = '')
        await new Promise(resolve => setTimeout(resolve, 300))
        await emailInput.type(config.capcomEmail, { delay: 300 })
        await new Promise(resolve => setTimeout(resolve, 500))

        // 再次验证
        const emailValue2 = await emailInput.evaluate(el => el.value)
        debugLog(`邮箱二次输入验证: 期望=${config.capcomEmail}, 实际=${emailValue2}`)
      }

      // 填写密码，同样增加等待时间
      debugLog('开始填写密码...')
      await passwordInput.click()
      await new Promise(resolve => setTimeout(resolve, 500)) // 点击后等待
      await passwordInput.evaluate(el => el.value = '') // 清空密码输入框
      await new Promise(resolve => setTimeout(resolve, 300)) // 清空后等待

      // 慢速输入密码
      await passwordInput.type(config.capcomPassword, { delay: 200 })
      await new Promise(resolve => setTimeout(resolve, 500)) // 输入后等待

      // 验证密码输入长度（不打印密码内容）
      const passwordValue = await passwordInput.evaluate(el => el.value)
      debugLog(`密码输入验证: 期望长度=${config.capcomPassword.length}, 实际长度=${passwordValue.length}`)
      if (passwordValue.length !== config.capcomPassword.length) {
        debugLog('密码输入不完整，重新输入...')
        await passwordInput.evaluate(el => el.value = '')
        await new Promise(resolve => setTimeout(resolve, 300))
        await passwordInput.type(config.capcomPassword, { delay: 300 })
        await new Promise(resolve => setTimeout(resolve, 500))

        // 再次验证
        const passwordValue2 = await passwordInput.evaluate(el => el.value)
        debugLog(`密码二次输入验证: 期望长度=${config.capcomPassword.length}, 实际长度=${passwordValue2.length}`)
      }

      debugLog('登录信息填写完成，准备提交表单')
      // 额外等待确保所有输入都已完成
      await new Promise(resolve => setTimeout(resolve, 1000))

      // 提交表单
      debugLog('提交登录表单...')
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button[class*="submit"]',
        'button[class*="login"]',
        'button[data-testid*="submit"]',
        'button[data-testid*="login"]',
        '.submit-btn',
        '[role="button"][class*="submit"]'
      ]

      let formSubmitted = false
      for (const selector of submitSelectors) {
        try {
          const submitBtn = await page.$(selector)
          if (submitBtn) {
            debugLog(`找到提交按钮: ${selector}`)
            await submitBtn.click()
            formSubmitted = true
            break
          }
        } catch (e) {
          debugLog(`提交按钮选择器 ${selector} 失败: ${e}`)
        }
      }

      if (!formSubmitted) {
        // 尝试按回车提交
        debugLog('尝试按回车提交表单...')
        await passwordInput.press('Enter')
      }

      // 等待登录完成并跳转（先检查是否有验证码，不要傻等 2 分钟）
      debugLog('等待登录完成...')
      // 快速检查：提交后 5 秒内看页面有没有验证码/挑战
      await new Promise(resolve => setTimeout(resolve, 5000))
      const postSubmitText = await page.evaluate(() => document.body.innerText.toLowerCase())
      if (/解决挑战|验证您不是机器人|verify you are human|确认码|验证码|cloudflare|challenge/.test(postSubmitText)) {
        warnLog('检测到文字验证码，截图发送给用户...')
        const captchaScreenshot = await page.screenshot({ type: 'png' })
        captchaState = { page, retries: 3, maxRetries: 3, loginCredentials: { email: config.capcomEmail, password: config.capcomPassword } }
        loginInProgress = false
        return { needsTextCaptcha: true, screenshot: captchaScreenshot, retries: 3 }
      }
      try {
        await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 120000 })
      } catch (e) {
        debugLog('等待导航超时，开始诊断失败原因...')

        // 截图保存当前状态
        try {
          const screenshot = await page.screenshot({ type: 'png' })
          const fs = require('fs')
          const path = require('path')
          const screenshotPath = path.join(process.cwd(), 'auto_login_failure.png')
          fs.writeFileSync(screenshotPath, screenshot)
          warnLog(`已保存失败截图到: ${screenshotPath}`)
        } catch (screenshotErr) {
          debugLog('截图保存失败:', screenshotErr)
        }

        // 输出当前状态
        const currentUrl = page.url()
        debugLog(`当前URL: ${currentUrl}`)

        const pageText = await page.evaluate(() => document.body.innerText)
        debugLog(`页面内容前500字符: ${pageText.substring(0, 500)}`)

        // 检查页面是否有错误信息
        const errorElements = await page.$$('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]')
        if (errorElements.length > 0) {
          const errorText = await page.evaluate(() => {
            const errors = document.querySelectorAll('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]')
            return Array.from(errors).map(el => el.textContent).join('; ')
          })
          throw new Error(`登录失败: ${errorText}`)
        }

        // 检查是否有验证码或其他阻挡
        if (pageText.toLowerCase().includes('captcha') || pageText.toLowerCase().includes('验证码') || pageText.toLowerCase().includes('verify')) {
          throw new Error('登录失败: 检测到验证码或其他验证机制，需要手动处理')
        }

        // 检查是否还在登录页
        if (currentUrl.includes('auth') || currentUrl.includes('login')) {
          throw new Error('登录失败: 超时后仍在登录页面，可能账号密码错误或网络问题')
        }

        throw new Error('登录失败: 导航超时，原因未知')
      }

      // 等待额外时间确保所有cookie都已设置
      await new Promise(resolve => setTimeout(resolve, 3000))

      // 访问Buckler页面确保获得完整的Cookie
      debugLog('访问Buckler确保获得完整Cookie...')
      try {
        await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: 'networkidle2', timeout: 120000 })
      } catch (e) {
        debugLog('访问Buckler页面失败，但继续尝试获取Cookie...')
      }

      // 获取所有Cookie
      const cookies = await page.cookies()
      const cookieString = cookies
        .map(cookie => `${cookie.name}=${cookie.value}`)
        .join('; ')

      if (cookieString) {
        infoLog('自动登录成功，已获取Cookie，保持浏览器 session 存活')
        debugLog(`获得Cookie长度: ${cookieString.length}`)
        await dismissPopups(page)
        loginInProgress = false
        return { cookies: cookieString, page }
      } else {
        throw new Error('登录完成但未获取到有效Cookie')
      }

    } catch (e: any) {
      warnLog('自动登录失败:', e?.message)
      loginInProgress = false
      // 登录失败关闭页面 + 清理浏览器数据（防止下次残留 bot 指纹）
      try { await page.close() } catch {}
      // 同时清掉 loginPage 引用（如果之前已经赋值了的话）
      if (loginPage === page) loginPage = null
      runtimeCookie = ''
      return null
    }
  }

  // 检查并更新Cookie
  async function ensureValidCookie(): Promise<boolean> {
    // 如果 loginPage 还活着先关掉（避免重复登录时页面泄漏）
    if (loginPage) {
      try { await loginPage.close() } catch {}
      loginPage = null
    }

    // ★ 如果已经有 Cookie（手动设置或磁盘加载），直接返回，不触发自动登录
    if (runtimeCookie) {
      debugLog(`已有 Cookie (长度: ${runtimeCookie.length})，跳过自动登录`)
      return true
    }

    // 没有 Cookie 且有自动登录配置 → 尝试自动登录
    if (config.capcomEmail && config.capcomPassword) {
      debugLog('检测到配置了自动登录但无Cookie，尝试自动登录')
      const result = await performAutoLogin()
      if (result) {
        runtimeCookie = result.cookies
        loginPage = result.page
        saveCookieToDisk(runtimeCookie)
        infoLog('已通过自动登录更新Cookie，浏览器 session 保持存活')
        return true
      }
    }

    return false // 没有 Cookie 可用
  }

  function profileUrl(id: string) {
    return `${config.baseUrl}/${config.locale}/profile/${id}`
  }

  function playUrl(id: string) {
    return `${config.baseUrl}/${config.locale}/profile/${id}/play`
  }

  function battlelogUrl(id: string) {
    return `${config.baseUrl}/${config.locale}/profile/${id}/battlelog`
  }

  function buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'User-Agent': config.userAgent,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': `${config.baseUrl}/${config.locale}/`,
    }
    if (runtimeCookie) headers['Cookie'] = runtimeCookie
    return headers
  }

  // 使用存活的 puppeteer 页面获取 HTML（避免 Cookie 跨 session 失效）
  async function fetchPageHtml(url: string): Promise<string> {
    if (!loginPage) throw new Error('loginPage is null')
    debugLog('使用 Puppeteer 页面获取 HTML:', url)
    await loginPage.goto(url, { waitUntil: 'domcontentloaded', timeout: HTTP_TIMEOUT })
    const html = await loginPage.evaluate(() => document.documentElement.outerHTML)
    debugLog(`Puppeteer HTML 获取完成，${html.length} 字符`)

    // ★ 会话自愈：如果返回的是登录页或机器人验证页，关闭当前 session
    if (looksLikeLoginPage(html) || /cloudflare|challenge|verify you are human/i.test(html)) {
      warnLog('数据请求返回登录页/验证页，当前 session 已失效，关闭并重新登录')
      await closeLoginPage()
      runtimeCookie = ''
      throw new Error('登录 session 已失效，请重新查询（已自动重置，再试一次即可）')
    }

    return html
  }

  // 清理登录页面（命令结束时调用）
  async function closeLoginPage() {
    if (loginPage) {
      try { await loginPage.close() } catch {}
      loginPage = null
    }
  }

  // 输入验证码并提交，返回结果
  async function submitCaptchaCode(code: string): Promise<{ cookies: string; page: any } | { retry: boolean; screenshot: Buffer; retries: number } | null> {
    if (!captchaState) return null
    const { page } = captchaState

    try {
      // 尝试找到验证码输入框（常见选择器）
      const inputSelectors = [
        'input[type="text"][name*="captcha"]',
        'input[type="text"][name*="code"]',
        'input[type="text"][id*="captcha"]',
        'input[type="text"][id*="code"]',
        'input[type="text"][class*="captcha"]',
        'input[type="text"]:not([type="email"]):not([type="password"]):not([type="hidden"])',
        'input[name*="answer"]',
        'input[placeholder*="验证"]',
        'input[placeholder*="code"]',
      ]
      let codeInput: any = null
      for (const sel of inputSelectors) {
        try {
          codeInput = await page.$(sel)
          if (codeInput) { debugLog(`找到验证码输入框: ${sel}`); break }
        } catch {}
      }
      if (!codeInput) {
        warnLog('找不到验证码输入框，可能验证码类型已变更')
        captchaState = null
        return null
      }

      // 清空并输入验证码
      await codeInput.click()
      await new Promise(r => setTimeout(r, 300))
      await codeInput.evaluate((el: any) => el.value = '')
      await codeInput.type(code, { delay: 100 })
      infoLog(`已输入验证码: ${'*'.repeat(code.length)}`)

      // 找提交按钮
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button[class*="submit"]',
        'button[class*="continue"]',
      ]
      let submitBtn: any = null
      for (const sel of submitSelectors) {
        try {
          submitBtn = await page.$(sel)
          if (submitBtn) { debugLog(`找到提交按钮: ${sel}`); break }
        } catch {}
      }
      if (!submitBtn) {
        // 尝试按回车
        await codeInput.press('Enter')
      } else {
        await submitBtn.click()
      }

      // 等 4 秒看结果（页面可能已跳转，用 try 包裹）
      await new Promise(r => setTimeout(r, 4000))
      let afterText = ''
      let currentUrl = ''
      try {
        afterText = await page.evaluate(() => document.body.innerText.toLowerCase())
        currentUrl = page.url()
      } catch (e: any) {
        // 页面跳转导致 execution context 销毁 → 登录成功！
        if (e?.message?.includes('Execution context was destroyed') || e?.message?.includes('detached')) {
          currentUrl = page.url()
          debugLog(`页面已跳转 → ${currentUrl}`)
          // status=login 是 Capcom 登录成功的标志；跳回 buckler 域名也是成功的
          const isSuccess = currentUrl.includes('status=login') || (currentUrl.includes('streetfighter.com') && !currentUrl.includes('auth.cid.capcom.com'))
          if (isSuccess) {
            infoLog('验证码通过，登录成功！（页面跳转确认）')
            const cookies = await page.cookies()
            const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ')
            if (cookieString) {
              loginPage = page
              captchaState = null
              runtimeCookie = cookieString
              saveCookieToDisk(runtimeCookie)
              return { cookies: cookieString, page }
            }
          }
        }
        // 无法确定，继续走重试逻辑
        debugLog(`页面状态异常: ${e?.message}`)
      }
      const hasCaptcha = /解决挑战|验证您不是机器人|verify you are human|验证码|challenge/.test(afterText)
      const hasLogin = /登录|sign\s*in/i.test(afterText) && /password|密码/.test(afterText)
      const hasError = /错误|incorrect|invalid|不正确|无效|请重试|try again/.test(afterText)

      // 如果页面跳转了（status=login 或回到 buckler 域名），登录成功
      const isAlreadyLoggedIn = currentUrl && (currentUrl.includes('status=login') || (currentUrl.includes('streetfighter.com') && !currentUrl.includes('auth.cid.capcom.com')))
      if (isAlreadyLoggedIn) {
        debugLog('页面已跳转，检查登录状态...')
        const cookies = await page.cookies()
        const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ')
        if (cookieString) {
          loginPage = page
          captchaState = null
          runtimeCookie = cookieString
          saveCookieToDisk(runtimeCookie)
          infoLog('验证码通过，登录成功！')
          return { cookies: cookieString, page }
        }
      }

      // 验证码错误，检查重试次数
      captchaState.retries--
      debugLog(`验证码可能错误，剩余重试: ${captchaState.retries}`)

      if (captchaState.retries <= 0) {
        warnLog('验证码重试次数已用完')
        try { await page.close() } catch {}
        captchaState = null
        return null
      }

      // 重试：重新截图
      const newScreenshot = await page.screenshot({ type: 'png' })
      infoLog(`验证码错误（${hasError ? '页面提示错误' : '未成功跳转'}），发送新截图`)
      return { retry: true, screenshot: newScreenshot, retries: captchaState.retries }

    } catch (e: any) {
      warnLog('验证码输入失败:', e?.message)
      try { await page.close() } catch {}
      captchaState = null
      return null
    }
  }

  async function fetchHtml(url: string): Promise<string> {
    debugLog('开始请求页面', url)

    // 确保有有效的Cookie
    await ensureValidCookie()

    // ★ 如果有存活的登录页面，直接用 puppeteer 获取（不经过 ctx.http）
    if (loginPage) {
      debugLog('使用存活的 Puppeteer 页面代替 ctx.http 获取数据')
      return await fetchPageHtml(url)
    }

    try {
      const startTime = Date.now()
      const html = await ctx.http.get(url, { headers: buildHeaders(), timeout: HTTP_TIMEOUT })
      const endTime = Date.now()
      debugLog(`HTTP 请求完成，耗时 ${endTime - startTime}ms，页面大小 ${html.length} 字符`)
      return html
    } catch (e: any) {
      const body = e?.response?.data
      if (e?.response?.status) {
        warnLog(`HTTP请求失败 ${e.response.status} for ${url}`)
      }
      if (typeof body === 'string') return body
      throw e
    }
  }

  // 检测是否被重定向到登录页
  function looksLikeLoginPage(html: string): boolean {
    const text = html.toLowerCase()
    // 登录关键词
    const hasLoginKeywords = /login|signin|登录|請登入|サインイン|sign in/.test(text)
    // 登录表单特征（密码框 / 登录表单 / oauth按钮）
    const hasLoginForm = /type=["']password["']|login.?form|signin.?form|oauth|auth.?button/.test(text)
    // 真正的排位/资料页面内容 — 注意：不包含 "profile"！URL 中的 profile 会导致误判
    const hasRealProfileContent = /character_character_status|段位积分|league.?point|所用角色|character_name/.test(text)

    // 只有既有登录关键词又有登录表单时才认为是登录页
    // 但如果已经能确认有真实的排位内容，则不是登录页
    if (hasLoginKeywords && hasLoginForm && !hasRealProfileContent) return true

    return false
  }

  // 诊断截图失败原因
  async function diagnoseScreenshotFailure(page: any): Promise<Error> {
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

  async function debugLogPlayPageStructure(page: any, label: string) {
    try {
      const snapshot = await page.evaluate(() => {
        const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()
        const short = (text: string) => normalize(text).slice(0, 80)
        const topTabs = Array.from(document.querySelectorAll('li, button, a, [role="tab"]'))
          .map(node => node as HTMLElement)
          .filter(el => {
            const text = normalize(el.innerText || '')
            if (!text || text.length > 24) return false
            const style = window.getComputedStyle(el)
            if (style.display === 'none' || style.visibility === 'hidden') return false
            const rect = el.getBoundingClientRect()
            return rect.width > 30 && rect.height > 18
          })
          .map(el => ({
            text: short(el.innerText || ''),
            className: String(el.className || '').slice(0, 80),
            active: /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true',
          }))
          .slice(0, 30)

        const playNavTabs = Array.from(document.querySelectorAll('li'))
          .map(node => node as HTMLElement)
          .filter(el => /play_nav/i.test(String(el.className || '')))
          .map(el => ({
            text: short(el.innerText || ''),
            className: String(el.className || '').slice(0, 120),
            active: /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true',
          }))
          .slice(0, 20)

        const playContainers = Array.from(document.querySelectorAll('div, section, article, main'))
          .map(node => node as HTMLElement)
          .filter(el => {
            const cls = String(el.className || '')
            return /play_|winning_rate|overview_/i.test(cls)
          })
          .map(el => ({
            className: String(el.className || '').slice(0, 120),
            text: short(el.innerText || ''),
          }))
          .slice(0, 12)

        return {
          title: document.title,
          url: location.href,
          topTabs,
          playNavTabs,
          playContainers,
        }
      })

      infoLog(`[${label}] 页面标题: ${snapshot.title}`)
      infoLog(`[${label}] 当前URL: ${snapshot.url}`)
      infoLog(`[${label}] 顶层tab: ${snapshot.topTabs.map((item: any) => `${item.active ? '*' : ''}${item.text}`).join(' | ') || '无'}`)
      infoLog(`[${label}] play_nav: ${snapshot.playNavTabs.map((item: any) => `${item.active ? '*' : ''}${item.text}`).join(' | ') || '无'}`)
      infoLog(`[${label}] 内容容器: ${snapshot.playContainers.map((item: any) => `${item.className} => ${item.text}`).join(' | ') || '无'}`)
    } catch (e) {
      infoLog(`[${label}] 页面结构诊断失败`, e)
    }
  }

// 解析玩家搜索结果页面
  // 预设Cookie同意标记，避免弹出横幅
  async function preSetConsentCookies(page: any) {
    try {
      debugLog('预设Cookie同意标记...')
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
      ]
      for (const cookie of consentCookies) {
        try { await page.setCookie(cookie) } catch (_) { /* 忽略单个cookie设置失败 */ }
      }
      debugLog('预设Cookie同意标记完成')
    } catch (e) {
      debugLog('预设Cookie同意标记失败（非致命）:', e?.message)
    }
  }
  // 关闭页面上的各种弹窗（促销、通知、协议更新等），避免截图被遮挡
  async function dismissPopups(page: any) {
    try {
      // 方法1: 按 Escape 关闭键盘可关闭的弹窗
      await page.keyboard.press('Escape')
      await new Promise(r => setTimeout(r, 300))
      // 方法2: 点击常见的关闭按钮
      const closeSelectors = [
        '[class*="close"]', '[class*="Close"]',
        '[aria-label="Close"]', '[aria-label="close"]',
        '[class*="dismiss"]', '[class*="Dismiss"]',
        'button:has(svg)', // 很多关闭按钮是 SVG 图标
        '.modal-close', '.dialog-close', '.popup-close',
        '[data-dismiss="modal"]',
      ]
      for (const sel of closeSelectors) {
        try {
          const btn = await page.$(sel)
          if (btn) {
            await btn.click()
            await new Promise(r => setTimeout(r, 200))
          }
        } catch {}
      }
      // 方法3: 点击遮罩层（modal backdrop / overlay）
      try {
        await page.evaluate(() => {
          const overlays = document.querySelectorAll('[class*="overlay"], [class*="backdrop"], [class*="modal-backdrop"]')
          overlays.forEach((el: any) => { try { el.click() } catch {} })
        })
      } catch {}
      // 方法4: 直接移除固定定位的遮罩元素（兜底）
      try {
        await page.evaluate(() => {
          const modals = document.querySelectorAll('div[class*="modal"], div[class*="dialog"], div[class*="popup"], div[class*="overlay"], div[class*="backdrop"]')
          modals.forEach((el: any) => {
            const style = window.getComputedStyle(el)
            if ((style.position === 'fixed' || style.position === 'absolute') && (style as any).zIndex > '100') {
              el.remove()
            }
          })
        })
      } catch {}
      debugLog('弹窗关闭处理完成')
    } catch (e: any) {
      debugLog('弹窗关闭处理失败（非致命）:', e?.message)
    }
  }
  // 检查并点击Cookie同意按钮（增强版 - 处理多种Cookie横幅）
  async function acceptCookiesIfPresent(page: any) {
    try {
      debugLog('检查并处理Cookie同意横幅...')
      // 方法1: 多种常见的"接受全部Cookie"按钮选择器
      const cookieSelectors = [
        '#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',  // Cookiebot
        '#CybotCookiebotDialogBodyButtonAccept',                     // Cookiebot 备用
        '#onetrust-accept-btn-handler',                              // OneTrust
        '#onetrust-reject-all-handler',                              // OneTrust 拒绝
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
      ]
      let clicked = false
      for (const selector of cookieSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 2000, visible: true })
          const btn = await page.$(selector)
          if (btn) {
            debugLog(`找到Cookie按钮 (${selector})，正在点击...`)
            await btn.click()
            clicked = true
            await new Promise((resolve: any) => setTimeout(resolve, 1500))
            debugLog('Cookie同意按钮已点击')
            break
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
          ]
          const foundByText = await page.evaluate((patterns: string[]) => {
            const allElements = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'))
            for (const el of allElements) {
              const text = ((el as HTMLElement).innerText || (el as HTMLInputElement).value || '').trim()
              const style = window.getComputedStyle(el)
              if (style.display === 'none' || style.visibility === 'hidden') continue
              for (const pattern of patterns) {
                if (text.toLowerCase().includes(pattern.toLowerCase())) {
                  (el as HTMLElement).style.outline = '3px solid red'
                  el.setAttribute('data-koishi-cookie-btn', '1')
                  return true
                }
              }
            }
            return false
          }, textPatterns)
          if (foundByText) {
            const textBtn = await page.$('[data-koishi-cookie-btn="1"]')
            if (textBtn) {
              debugLog('通过文本匹配找到Cookie按钮，正在点击...')
              await textBtn.click()
              clicked = true
              await new Promise((resolve: any) => setTimeout(resolve, 1500))
              debugLog('Cookie同意按钮（文本匹配）已点击')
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
              '#CybotCookiebotDialog', '#onetrust-consent-sdk',
              '#cookie-banner', '#cookie-consent', '#cookie-notice',
              '[class*="cookie-banner"]', '[class*="cookie-consent"]', '[class*="cookie-notice"]',
              '[id*="cookie-banner"]', '[id*="cookie-consent"]', '[id*="cookie-notice"]',
            ]
            let removed = 0
            for (const sel of bannerSelectors) {
              const els = document.querySelectorAll(sel)
              els.forEach(el => {
                const style = window.getComputedStyle(el)
                if (style.position === 'fixed' || style.position === 'sticky' || (style as any).zIndex > '100') {
                  el.remove()
                  removed++
                }
              })
            }
            return removed
          })
          debugLog(`已通过DOM移除处理Cookie横幅`)
        } catch (_) {
          // DOM移除失败，忽略
        }
      }
      if (!clicked) {
        debugLog('未找到任何Cookie同意横幅')
      }
    } catch (e: any) {
      debugLog('Cookie横幅处理异常（非致命）:', e?.message)
    }
  }

function parsePlayerSearchResults(html: string): PlayerSearchResult[] {
  const results: PlayerSearchResult[] = []
  
  debugLog('开始解析搜索结果页面...')
  debugLog(`HTML长度: ${html.length}`)
  
  // 方法1: 匹配 list_fighter_list 容器内的每个 li 元素
  const fighterListRegex = /<ul class="list_fighter_list__[^"]*"[^>]*>([\s\S]*?)<\/ul>/
  const listMatch = fighterListRegex.exec(html)
  
  if (listMatch) {
    debugLog('找到 list_fighter_list 容器')
    const listContent = listMatch[1]
    debugLog(`list内容长度: ${listContent.length}`)
    
    // 匹配每个 li 项目 - 使用全局匹配
    const liRegex = /<li[^>]*>[\s\S]*?<\/li>/g
    const liMatches = listContent.match(liRegex) || []
    debugLog(`找到 ${liMatches.length} 个 li 元素`)
    
    for (let i = 0; i < liMatches.length; i++) {
      const liContent = liMatches[i]
      debugLog(`处理第 ${i + 1} 个 li 元素`)
      
      // 跳过非玩家项目的li（比如表头、分隔符等）
      if (liContent.includes('list_lp__') || liContent.includes('---积分') || liContent.includes('class="list_lp')) {
        debugLog(`第 ${i + 1} 个li是非玩家项目，跳过`)
        continue
      }
      
      // 提取相对路径的profile URL和玩家ID
      const hrefMatch = liContent.match(/href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/)
      if (!hrefMatch) {
        debugLog(`第 ${i + 1} 个li未找到 profile 链接`)
        debugLog(`li内容片段: ${liContent.substring(0, 300)}`)
        continue
      }
      
      const relativePath = hrefMatch[1]
      const playerId = hrefMatch[2]
      // 修正URL拼接 - config.baseUrl已经包含了主域名，所以直接拼接相对路径
      const fullUrl = `https://www.streetfighter.com${relativePath}`
      debugLog(`第 ${i + 1} 个li找到玩家ID: ${playerId}`)
      debugLog(`第 ${i + 1} 个li相对路径: ${relativePath}`)
      debugLog(`第 ${i + 1} 个li完整URL: ${fullUrl}`)
      
      // 提取玩家名称
      const nameMatch = liContent.match(/<span class="list_name__[^"]*">([^<]+)<\/span>/)
      if (!nameMatch) {
        debugLog(`第 ${i + 1} 个li未找到玩家名称`)
        continue
      }
      
      const playerName = nameMatch[1].trim()
      debugLog(`第 ${i + 1} 个li找到玩家名称: ${playerName}`)
      
      if (playerId && playerName && !results.find(r => r.playerId === playerId)) {
        results.push({
          playerId,
          playerName,
          url: fullUrl  // 直接使用完整URL
        })
        debugLog(`第 ${i + 1} 个li成功解析: ${playerName} (ID: ${playerId})`)
      }
    }
  } else {
    debugLog('未找到 list_fighter_list 容器')
  }
  
  // 方法2: 直接匹配整个HTML中的 profile 链接和玩家名称（更可靠）
  debugLog('使用方法2：直接匹配整个HTML...')
  
  // 先找到所有的相对路径 profile 链接 - 扩展正则以捕获更多可能的链接格式
  const profileRegexes = [
    /href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/g,  // 标准格式
    /href="([^"]*\/profile\/(\d+)[^"]*)"/g,           // 更宽松的格式
  ]
  
  const profileMatches: Array<{ relativePath: string; playerId: string; fullUrl: string }> = []
  
  for (const profileRegex of profileRegexes) {
    profileRegex.lastIndex = 0 // 重置正则状态
    let profileMatch
    while ((profileMatch = profileRegex.exec(html)) !== null) {
      const fullPath = profileMatch[1]
      const playerId = profileMatch[2]
      
      // 避免重复添加相同的玩家ID
      if (!profileMatches.find(p => p.playerId === playerId)) {
        const fullUrl = fullPath.startsWith('http') ? fullPath : `https://www.streetfighter.com${fullPath}`
        profileMatches.push({
          relativePath: fullPath,
          playerId: playerId,
          fullUrl: fullUrl
        })
      }
    }
  }
  
  debugLog(`找到 ${profileMatches.length} 个 profile 链接`)
  
  // 然后找到所有的玩家名称
  const nameRegex = /<span class="list_name__[^"]*">([^<]+)<\/span>/g
  const nameMatches = []
  let nameMatch
  
  while ((nameMatch = nameRegex.exec(html)) !== null) {
    nameMatches.push(nameMatch[1].trim())
  }
  
  debugLog(`找到 ${nameMatches.length} 个玩家名称: ${nameMatches.join(', ')}`)
  
  // 假设链接和名称的顺序是对应的
  const minLength = Math.min(profileMatches.length, nameMatches.length)
  for (let i = 0; i < minLength; i++) {
    const profile = profileMatches[i]
    const playerName = nameMatches[i]
    
    if (!results.find(r => r.playerId === profile.playerId)) {
      results.push({
        playerId: profile.playerId,
        playerName: playerName,
        url: profile.fullUrl  // 使用拼接后的完整URL
      })
      debugLog(`配对成功: ${playerName} (ID: ${profile.playerId})`)
    }
  }
  
  debugLog(`搜索结果解析完成，共找到 ${results.length} 个玩家`)
  return results
}  // 获取玩家搜索数据
  async function getPlayerSearchData(playerName: string): Promise<PlayerSearchResult[]> {
    const cacheKey = `search:${playerName}`
    const cached = playerSearchCache.get(cacheKey)
    if (cached) {
      debugLog(`使用缓存的搜索结果: ${playerName}，缓存结果数量: ${cached.length}`)
      // 如果缓存的结果只有1个且实际应该有更多，清理缓存重新获取
      if (cached.length === 1) {
        debugLog('缓存结果可能不完整，清理缓存重新获取')
        playerSearchCache.clear()
      } else {
        return cached
      }
    }

    debugLog(`开始搜索玩家: ${playerName}`)
    
    // URL编码玩家名称
    const encodedName = encodeURIComponent(playerName)
    const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`
    
    try {
      const html = await ctx.http.get(searchUrl, { headers: buildHeaders(), timeout: HTTP_TIMEOUT })
      debugLog(`获取到HTML，长度: ${html.length}`)
      
      if (looksLikeLoginPage(html)) {
        throw new Error('需要登录 Cookie 才能搜索玩家')
      }
      
      const results = parsePlayerSearchResults(html)
      playerSearchCache.set(cacheKey, results)
      debugLog(`搜索完成，找到 ${results.length} 个结果，已缓存`)
      
      return results
    } catch (e: any) {
      warnLog('搜索请求失败:', e)
      throw new Error(`搜索失败: ${e?.message || '未知错误'}`)
    }
  }

  // 截取玩家搜索结果页面
  async function takePlayerSearchScreenshot(playerName: string): Promise<Buffer> {
    const cacheKey = `search_screenshot:${playerName}`
    const cached = playerSearchScreenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`使用缓存的搜索截图: ${playerName}`)
      return cached
    }

    debugLog(`开始截取搜索结果截图: ${playerName}`)
    
    const encodedName = encodeURIComponent(playerName)
    const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`
    
    const page = await ctx.puppeteer.page()
    
    try {
      await page.setUserAgent(config.userAgent)
      
      if (runtimeCookie) {
        // 解析Cookie字符串
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          const value = valueParts.join('=')
          return {
            name: name.trim(),
            value: value?.trim() || '',
            domain: '.streetfighter.com'
          }
        }).filter(cookie => cookie.name && cookie.value)
        
        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }
      
      await preSetConsentCookies(page)
      await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: HTTP_TIMEOUT })
      await acceptCookiesIfPresent(page)
      
      debugLog('页面加载完成，等待搜索结果元素...')
      
      // 尝试多种选择器等待搜索结果加载
      let element = null
      const selectors = [
        '.list_inner__hpkhV',
        '[class*="list_inner"]',
        '.fighterslist',
        'main',
        'body'
      ]
      
      for (const selector of selectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5000 })
          element = await page.$(selector)
          if (element) {
            debugLog(`找到元素使用选择器: ${selector}`)
            break
          }
        } catch (e) {
          debugLog(`选择器 ${selector} 未找到元素`)
        }
      }
      
      if (!element) {
        // 如果没有找到特定元素，进行诊断
        debugLog('未找到特定元素，开始诊断失败原因...')
        throw await diagnoseScreenshotFailure(page)
      }
      
      await element.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))

      // 截取找到的元素
      const screenshot = await element.screenshot({ type: 'png' })
      playerSearchScreenshotCache.set(cacheKey, screenshot)
      debugLog(`搜索结果截图已缓存: ${playerName}`)
      
      return screenshot
    } finally {
      await page.close()
    }
  }

  // 解析排位积分页面
  function parseRankData(html: string, playerId: string): RankData {
    const url = profileUrl(playerId)
    
    // 提取玩家名称 - 从特定的HTML元素中提取
    let playerName: string | undefined
    
    // 方法1: 从status_name元素中提取（最准确的方法）
    const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/)
    if (statusNameMatch && statusNameMatch[1]) {
      playerName = statusNameMatch[1].trim()
      debugLog(`方法1(status_name)提取到玩家名称: ${playerName}`)
    }
    
    // 方法2: 如果方法1失败，尝试更宽松的class匹配
    if (!playerName) {
      const nameClassMatch = html.match(/<span class="[^"]*name[^"]*">([^<]+)<\/span>/)
      if (nameClassMatch && nameClassMatch[1]) {
        const candidate = nameClassMatch[1].trim()
        // 确保不是系统词汇
        if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
          playerName = candidate
          debugLog(`方法2(name_class)提取到玩家名称: ${playerName}`)
        }
      }
    }
    
    // 方法3: 备用方案 - 从纯文本中提取（如果HTML解析失败）
    if (!playerName) {
      const textContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
      const textParts = textContent.split(/\s+/).filter(part => part.length > 0)
      
      for (let i = 0; i < textParts.length - 2; i++) {
        if (textParts[i] === '简介' && textParts[i + 2] === '设置') {
          const candidate = textParts[i + 1]
          if (candidate && candidate.length >= 2 && candidate.length <= 20) {
            if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
              playerName = candidate
              debugLog(`方法3(文本解析)提取到玩家名称: ${playerName}`)
              break
            }
          }
        }
      }
    }
    
    debugLog(`最终提取的玩家名称: ${playerName || '未找到'}`)
    
    // 提取角色名
    const characterMatch = html.match(/<p class="character_name__\w+"[^>]*>所用角色<span>([^<]+)<\/span><\/p>/)
    const character = characterMatch?.[1] || '未知'

    // 提取段位积分
    const rankPointsMatch = html.match(/<span class="character_point__\w+"[^>]*>([0-9,]+)积分<\/span>/)
    const rankPoints = rankPointsMatch ? parseInt(rankPointsMatch[1].replace(/,/g, '')) : 0

    // 提取段位名称 (从图片alt属性)
    const rankNameMatch = html.match(/<img alt="([^"]+)"[^>]*src="[^"]*\/rank\/rank\d+_s\.png"/)
    const rankName = rankNameMatch?.[1] || '未知段位'

    // 提取格斗点
    const fightingPointsMatch = html.match(/<dt><span>格斗点<\/span><\/dt><dd class="character_point__\w+"[^>]*>([0-9,]+)<\/dd>/)
    const fightingPoints = fightingPointsMatch ? parseInt(fightingPointsMatch[1].replace(/,/g, '')) : 0

    // 提取称号
    const titleMatch2 = html.match(/<span class="character_text__\w+"[^>]*>([^<]+)<\/span>/)
    const title = titleMatch2?.[1] || '无称号'

    return {
      playerId,
      playerName, // 新增玩家名称
      character,
      rankName,
      rankPoints,
      fightingPoints,
      title,
      url
    }
  }

  // 解析胜率页面
  function parseWinRateData(html: string, playerId: string): WinRateData {
    const url = playUrl(playerId)
    
    // 提取玩家名称（复用之前的逻辑）
    let playerName: string | undefined
    const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/)
    if (statusNameMatch && statusNameMatch[1]) {
      playerName = statusNameMatch[1].trim()
      debugLog(`提取到玩家名称: ${playerName}`)
    }
    
    // 提取总胜率数据 - 查找"全部"的胜率信息
    let totalWins = 0
    let totalBattles = 0
    let winRate = 0
    
    // 方法1: 从winning_rate_inner块中提取第一个li（应该是"全部"）
    const allStatsMatch = html.match(/<div class="winning_rate_inner__[^"]*">[\s\S]*?<li>[\s\S]*?<p class="winning_rate_name__[^"]*">全部<\/p>[\s\S]*?<p class="winning_rate_rate__[^"]*">(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)<\/p>[\s\S]*?<span>([0-9.]+)<\/span>%/)
    
    if (allStatsMatch) {
      totalWins = parseInt(allStatsMatch[1])
      totalBattles = parseInt(allStatsMatch[2])
      winRate = parseFloat(allStatsMatch[3])
      debugLog(`方法1提取胜率数据: ${totalWins}胜/${totalBattles}战 = ${winRate}%`)
    } else {
      // 方法2: 更宽松的匹配 - 包含HTML注释
      const winsMatch = html.match(/(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)/)
      const rateMatch = html.match(/<span>([0-9.]+)<\/span>%/)
      
      if (winsMatch && rateMatch) {
        totalWins = parseInt(winsMatch[1])
        totalBattles = parseInt(winsMatch[2])
        winRate = parseFloat(rateMatch[1])
        debugLog(`方法2提取胜率数据: ${totalWins}胜/${totalBattles}战 = ${winRate}%`)
      } else {
        warnLog('无法提取胜率数据')
      }
    }
    
    return {
      playerId,
      playerName,
      totalWins,
      totalBattles,
      winRate,
      url
    }
  }

  async function getRankDataById(id: string): Promise<RankData> {
    const cacheKey = `rank:${id}`
    const cached = rankCache.get(cacheKey)
    if (cached) {
      debugLog(`从缓存获取排位数据: ${id}`)
      return cached
    }

    debugLog(`开始获取排位数据: ${id}`)
    const url = profileUrl(id)
    const html = await fetchHtml(url)
    
    debugLog(`页面内容长度: ${html.length}`)
    debugLog(`页面前200字符: ${html.substring(0, 200)}`)
    
    if (looksLikeLoginPage(html)) {
      warnLog('检测到登录页面，Cookie可能无效')
      throw new Error('需要有效登录 Cookie 才能访问排位信息。')
    }

    const rankData = parseRankData(html, id)
    debugLog(`解析结果:`, rankData)
    
    // 如果解析出的数据都是默认值，可能是页面结构问题
    if (rankData.character === '未知' && rankData.rankPoints === 0) {
      warnLog('解析结果异常，页面可能需要登录或结构已变更')
      throw new Error('无法解析排位信息，可能需要重新设置Cookie或页面结构已变更。')
    }
    
    rankCache.set(cacheKey, rankData)
    infoLog(`成功获取并缓存排位数据: ${id}`)
    return rankData
  }

  async function getWinRateDataById(id: string): Promise<WinRateData> {
    const cacheKey = `winrate:${id}`
    const cached = winRateCache.get(cacheKey)
    if (cached) {
      debugLog(`从缓存获取胜率数据: ${id}`)
      return cached
    }

    debugLog(`开始获取胜率数据: ${id}`)
    const url = playUrl(id)
    const html = await fetchHtml(url)
    
    if (looksLikeLoginPage(html)) {
      throw new Error('需要登录才能查看此页面，请检查Cookie设置')
    }

    const winRateData = parseWinRateData(html, id)
    debugLog(`胜率解析结果:`, winRateData)
    
    // 如果解析出的数据都是默认值，可能是页面结构问题
    if (winRateData.totalBattles === 0 && winRateData.winRate === 0) {
      warnLog('胜率解析结果异常，页面可能需要登录或结构已变更')
      throw new Error('无法解析胜率信息，可能需要重新设置Cookie或页面结构已变更。')
    }
    
    winRateCache.set(cacheKey, winRateData)
    infoLog(`成功获取并缓存胜率数据: ${id}`)
    return winRateData
  }

  async function takeScreenshot(id: string): Promise<Buffer> {
    const cacheKey = `screenshot:${id}`
    const cached = screenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`从缓存获取截图: ${id}`)
      return cached
    }

    if (!ctx.puppeteer) {
      throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。')
    }

    debugLog(`开始截图流程: ${id}`)
    const url = profileUrl(id)

    // ★ 如果有存活的 loginPage，直接复用它（保持 browser session）
    if (loginPage) {
      debugLog('复用登录页面进行截图，避免 Cookie 丢失')
      try {
        await loginPage.goto(url, { waitUntil: 'domcontentloaded', timeout: HTTP_TIMEOUT })
        await acceptCookiesIfPresent(loginPage)
        await new Promise(resolve => setTimeout(resolve, 3000))
        const el = await loginPage.$('body')
        if (el) {
          const screenshot = await el.screenshot({ type: 'png' })
          screenshotCache.set(cacheKey, screenshot)
          infoLog(`成功完成截图并缓存: ${id}`)
          return screenshot
        }
      } catch (e: any) {
        debugLog(`使用 loginPage 截图失败: ${e?.message}，回退到新页面`)
      }
    }

    const page = await ctx.puppeteer.page()
    
    try {
      // 设置更真实的浏览器环境
      debugLog('设置浏览器环境')
      await page.setUserAgent(config.userAgent)
      await page.setExtraHTTPHeaders({
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      })

      // 设置Cookie
      if (runtimeCookie) {
        debugLog('开始设置Cookie')
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          const value = valueParts.join('=') // 处理值中包含=的情况
          return {
            name: name.trim(),
            value: value?.trim() || '',
            domain: '.streetfighter.com'
          }
        }).filter(cookie => cookie.name && cookie.value)
        
        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }

      await page.setViewport({ 
        width: 1920, 
        height: 1080 
      })
      
      debugLog('开始导航到页面:', url)

      await preSetConsentCookies(page)
      // 导航到页面并等待加载
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: HTTP_TIMEOUT
      })
      await acceptCookiesIfPresent(page)
      
      debugLog('页面导航完成，等待内容加载')
      // 额外等待，确保动态内容加载
      await new Promise(resolve => setTimeout(resolve, 3000))
      
      // 检查是否是错误页面
      const pageTitle = await page.evaluate(() => document.title)
      const pageText = await page.evaluate(() => document.body.innerText)
      
      debugLog(`页面标题: ${pageTitle}`)
      debugLog(`页面文本前200字符: ${pageText.substring(0, 200)}`)
      
      if (pageText.includes('403') || pageText.includes('ERROR') || pageText.includes('blocked')) {
        warnLog('检测到访问被拒绝页面')
        throw new Error('访问被拒绝：可能是Cookie无效或网站检测到自动化访问。请重新获取Cookie。')
      }
      
      // 尝试找到overview区域（包含角色信息和数据）
      const selectors = [
        '.overview_inner__cN9HT',              // 完整的overview区域
        '.overview_bg__13XYX',                 // overview背景区域  
        '.character_character_status__5EtcB',  // 只是角色状态
        'article[class*="character_status"]',   // 模糊匹配
        'article[class*="character"]',          // 更宽泛的匹配
        'main',                                 // 兜底选择器
        'body'                                  // 最后的兜底
      ]
      
      let element = null
      let usedSelector = ''
      
      for (const selector of selectors) {
        try {
          debugLog(`尝试选择器: ${selector}`)
          await page.waitForSelector(selector, { timeout: 3000 })
          element = await page.$(selector)
          if (element) {
            usedSelector = selector
            debugLog(`成功找到元素，使用选择器: ${selector}`)
            break
          }
        } catch (e) {
          debugLog(`选择器 ${selector} 失败，尝试下一个`)
          continue
        }
      }
      
      if (element) {
        debugLog(`开始截取元素 (${usedSelector})`)
        await element.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))
        const screenshot = await element.screenshot({ type: 'png' })
        screenshotCache.set(cacheKey, screenshot)
        infoLog(`成功完成截图并缓存: ${id}`)
        return screenshot
      }
      
      // 所有选择器失败，进行诊断
      warnLog('所有选择器失败，开始诊断失败原因...')
      throw await diagnoseScreenshotFailure(page)
      
    } finally {
      await page.close()
      debugLog('浏览器页面已关闭')
    }
  }

  async function takeWinRateScreenshot(id: string): Promise<Buffer> {
    const cacheKey = `winrate_screenshot:${id}`
    const cached = winRateScreenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`从缓存获取胜率截图: ${id}`)
      return cached
    }

    debugLog(`开始胜率截图流程: ${id}`)
    const url = playUrl(id)
    const page = await ctx.puppeteer.page()
    
    try {
      // 设置浏览器环境
      debugLog('设置浏览器环境')
      await page.setUserAgent(config.userAgent)
      await page.setExtraHTTPHeaders({
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Referer': profileUrl(id)
      })
      
      // 设置视窗尺寸
      await page.setViewport({ width: 1920, height: 1080 })
      
      // 设置Cookie
      if (runtimeCookie) {
        debugLog('开始设置Cookie')
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          const value = valueParts.join('=') // 处理值中包含=的情况
          return {
            name: name.trim(),
            value: value?.trim() || '',
            domain: '.streetfighter.com'
          }
        }).filter(cookie => cookie.name && cookie.value)
        
        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }

      // 导航到胜率页面
      debugLog(`开始导航到页面: ${url}`)
      await preSetConsentCookies(page)
      await page.goto(url, {
        waitUntil: 'domcontentloaded', // 改为更快的等待条件
        timeout: 60000
      })
      await acceptCookiesIfPresent(page)
      debugLog('页面导航完成，等待内容加载')
      await debugLogPlayPageStructure(page, '胜率查询-导航后')
      
      // 等待胜率内容加载 - 使用新的winning_rate_winning_rate类
      try {
        await page.waitForSelector('[class*="winning_rate_winning_rate"]', { timeout: 15000 })
        debugLog('胜率内容加载完成')
      } catch (e) {
        debugLog('等待胜率内容超时，尝试直接截图')
        // 如果等待超时，仍然尝试截图，可能内容已经加载但选择器不匹配
      }
      
      // 截图指定区域或整个页面
      // 尝试截取指定的winning_rate_winning_rate区域
      const element = await page.$('[class*="winning_rate_winning_rate"]')
      if (element) {
        debugLog('找到winning_rate_winning_rate元素，截取指定区域')
        await element.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))
        const screenshot = await element.screenshot({ type: 'png' })
        winRateScreenshotCache.set(cacheKey, screenshot)
        infoLog(`成功完成胜率截图并缓存: ${id}`)
        return screenshot
      } else {
        debugLog('未找到winning_rate_winning_rate元素，开始诊断失败原因...')
        await debugLogPlayPageStructure(page, '胜率查询-失败前')
        throw await diagnoseScreenshotFailure(page)
      }
      
    } finally {
      await page.close()
      debugLog('浏览器页面已关闭')
    }
  }
  // 截取段位LP区域截图（从profile页点击进入，再截取 play_inner 区域）
  async function takeLeaguePointScreenshot(id: string): Promise<Buffer> {
    const cacheKey = `rank_lp_screenshot:${id}`
    const cached = leaguePointScreenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`使用缓存LP截图: ${id}`)
      return cached
    }

    if (!ctx.puppeteer) {
      throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。')
    }

    const page = await ctx.puppeteer.page()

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
    ]
    const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]']
    const NAV_KEY_PATTERNS = NAV_KEYWORDS.map(k => k.replace(/\s+/g, '').toLowerCase())

    try {
      debugLog(`开始LP截图流程: ${id}`)

      // 设置浏览器环境
      await page.setUserAgent(config.userAgent)
      await page.setExtraHTTPHeaders({
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Referer': profileUrl(id),
      })
      await page.setViewport({ width: 1920, height: 1080 })

      // 设置Cookie
      if (runtimeCookie) {
        debugLog('开始设置Cookie')
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          const value = valueParts.join('=')
          return {
            name: name.trim(),
            value: value?.trim() || '',
            domain: '.streetfighter.com'
          }
        }).filter(cookie => cookie.name && cookie.value)

        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }

      // 1) 进入 profile 页面
      const profile = profileUrl(id)
      debugLog(`导航到个人资料页: ${profile}`)
      await preSetConsentCookies(page)
      await page.goto(profile, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await acceptCookiesIfPresent(page)
      await new Promise(r => setTimeout(r, 1000))
      await debugLogPlayPageStructure(page, '排位查询-profile后')

      // 2) 精确点击“排名賽積分（按角色）/排位积分（按角色）/League Points”导航 li
      let clickedNav = false
      const navLiSelector = await page.evaluate((KEYS: string[]) => {
        // 在潜在的导航容器中查找 li
        const containers = Array.from(document.querySelectorAll('nav, ul, div'))
        const lis = containers.flatMap(c => Array.from(c.querySelectorAll('li')))
        const found = lis.find(li => {
          const text = (li as HTMLElement).innerText?.trim() || ''
          const cls = li.className || ''
          const looksNav = /\bplay_nav\b/i.test(cls) || /\bplay_nav_active\b/i.test(cls)
          const hasKeyword = KEYS.some(k => text.toLowerCase().includes(k.toLowerCase()))
          return looksNav && hasKeyword
        })
        if (found) {
          (found as HTMLElement).setAttribute('data-koishi-nav-lp', '1')
          return '[data-koishi-nav-lp="1"]'
        }
        // 备用：直接选择 active tab
        const active = document.querySelector('li[class*="play_nav_active"]')
        if (active) {
          (active as HTMLElement).setAttribute('data-koishi-nav-lp', '1')
          return '[data-koishi-nav-lp="1"]'
        }
        return null
      }, NAV_KEYWORDS)

      if (navLiSelector) {
        try {
          await page.waitForSelector(navLiSelector, { timeout: 5000 })
          const el = await page.$(navLiSelector)
          if (el) {
            const liClass = await el.evaluate((n: HTMLElement) => n.className)
            debugLog(`点击LP导航 li（class: ${liClass}）`)
            await el.click()
            clickedNav = true
            // 等待导航或内容容器出现
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 12000 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try { await page.waitForSelector(s, { timeout: 2500 }) ; return } catch {}
                  }
                })(),
              ])
            } catch {
              debugLog('导航点击后等待结束，继续处理')
            }
            await debugLogPlayPageStructure(page, '排位查询-profile点击后')
          }
        } catch {
          // 忽略，继续后续兜底逻辑
        }
      }
      // 无论是否点击成功，后续将兜底到 /play 并直接定位 play_inner 容器

      // 3) 兜底：如果当前不在 /play 则直接跳转
      try {
        const currentUrl = page.url()
        if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
          const play = playUrl(id)
          debugLog(`跳转到play页: ${play}`)
          await preSetConsentCookies(page)
          await page.goto(play, { waitUntil: 'domcontentloaded', timeout: 120000 })
          await acceptCookiesIfPresent(page)
        }
      } catch (e) {
        debugLog('跳转到play页失败（忽略并继续）', e)
      }

      // 3b) 在 /play 页面点击 LP 导航 li（仅按文本匹配，不依赖 class），优先命中“段位积分（各角色）”等关键词
      try {
        const playNavLiSelector = await page.evaluate((PATTERNS: string[]) => {
          var lis = Array.from(document.querySelectorAll('li'));
          var found = null;
          for (var i = 0; i < lis.length; i++) {
            var li = lis[i];
            var text = ((li as HTMLElement).innerText || '').replace(/\s+/g, '').toLowerCase();
            var matched = false;
            for (var k = 0; k < PATTERNS.length; k++) {
              if (text.indexOf(PATTERNS[k]) !== -1) { matched = true; break; }
            }
            if (matched) { found = li; break; }
          }
          if (found) {
            (found as HTMLElement).setAttribute('data-koishi-nav-lp-play', '1');
            return '[data-koishi-nav-lp-play="1"]';
          }
          return null;
        }, NAV_KEY_PATTERNS)

        if (playNavLiSelector) {
          await page.waitForSelector(playNavLiSelector, { timeout: 5000 })
          const playNavLi = await page.$(playNavLiSelector)
          if (playNavLi) {
            const clickedText = await playNavLi.evaluate((el: HTMLElement) => el.innerText?.trim() || '')
            debugLog(`在 /play 页面点击 LP 导航 li（text: ${clickedText}）`)
            await playNavLi.click()
            // 点击后短暂等待容器出现（不强依赖导航完成）
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 6000 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try { await page.waitForSelector(s, { timeout: 2000 }); return } catch {}
                  }
                })(),
              ])
            } catch {}
            await debugLogPlayPageStructure(page, '排位查询-play点击后')
          }
        } else {
          debugLog('在 /play 页面未找到 LP 导航 li（纯文本关键词未命中），继续定位 play_inner 容器')
          await debugLogPlayPageStructure(page, '排位查询-play未命中导航')
        }
      } catch (e) {
        debugLog('在 /play 页面点击 LP 导航 li 失败（忽略并继续）', e)
      }
      // 4) 寻找并截图 play_inner 容器
      let targetEl: any = null
      let usedSelector = ''
      // 先按选择器精确匹配
      for (const sel of PLAY_INNER_SELECTORS) {
        try {
          await page.waitForSelector(sel, { timeout: 5000 })
          targetEl = await page.$(sel)
          if (targetEl) {
            usedSelector = sel
            debugLog(`找到 play_inner 容器: ${sel}`)
            break
          }
        } catch {}
      }

      // 如果仍未找到，使用智能定位：标记包含数值与关键词的 play_* 容器
      if (!targetEl) {
        debugLog('未命中 play_inner 选择器，尝试智能定位 play 区域...')
        const marker = await page.evaluate(() => {
          const nodes = Array.from(document.querySelectorAll('div,section,article'))
          const likely = nodes.find(el => {
            const cls = (el.className || '').toString()
            const isPlay = /\bplay_/i.test(cls)
            const text = (el as HTMLElement).innerText || ''
            const hasNumber = /(?:\d{1,3}(?:,\d{3})+|\d{3,})/.test(text)
            const hasLPKeyword = /LP|League\s*Point|段位积分|排名賽積分/i.test(text)
            // 宽松条件：play_* 且有数值 或 有 LP 关键词
            return isPlay && (hasNumber || hasLPKeyword)
          })
          if (likely) {
            (likely as HTMLElement).setAttribute('data-koishi-play-inner', '1')
            return '[data-koishi-play-inner="1"]'
          }
          return null
        })
        if (marker) {
          try {
            await page.waitForSelector(marker, { timeout: 4000 })
            targetEl = await page.$(marker)
            usedSelector = marker
            if (targetEl) {
              debugLog(`智能定位 play 区域成功，使用标记选择器: ${marker}`)
            }
          } catch {}
        }
      }

      if (!targetEl) {
        debugLog('play_inner 容器仍未找到，开始诊断失败原因...')
        await debugLogPlayPageStructure(page, '排位查询-失败前')
        throw await diagnoseScreenshotFailure(page)
      }

      await targetEl.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))
      const screenshot = await targetEl.screenshot({ type: 'png' })
      leaguePointScreenshotCache.set(cacheKey, screenshot)
      infoLog(`成功完成LP截图并缓存: ${id}${usedSelector ? `（selector: ${usedSelector}）` : ''}`)
      return screenshot
    } finally {
      await page.close()
      debugLog('浏览器页面已关闭')
    }
  }

  // 新功能专用：直接进入 /play，点击 play_nav 子标签，截取主内容区域
  // 采用与 takeLeaguePointScreenshot 相同的 play_nav class 精确匹配法
  async function takeSiblingElementScreenshot(id: string, tabKeywords: string[], cachePrefix: string): Promise<Buffer> {
    const cacheKey = `${cachePrefix}:${id}`
    const cached = leaguePointScreenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`使用缓存截图 (${cachePrefix}): ${id}`)
      return cached
    }

    if (!ctx.puppeteer) {
      throw new Error('需要安装 puppeteer 服务才能使用截图功能。请安装 koishi-plugin-puppeteer。')
    }

    const page = await ctx.puppeteer.page()
    const TAB_KEY_PATTERNS = tabKeywords.map(k => k.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase())
    const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]']

    const waitForTargetTabActive = async (stage: string): Promise<boolean> => {
      let activeMatched = false
      let matchedActiveText = ''
      for (let i = 0; i < 18; i++) {
        try {
          matchedActiveText = await page.evaluate((PATTERNS: string[]) => {
            const normalize = (t: string) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase()
            const isVisible = (el: HTMLElement) => {
              const style = window.getComputedStyle(el)
              if (style.display === 'none' || style.visibility === 'hidden') return false
              const rect = el.getBoundingClientRect()
              return rect.width > 20 && rect.height > 12 && rect.top >= 0 && rect.top <= 520
            }
            const isActive = (el: HTMLElement) => /active|current|selected/i.test(String(el.className || '')) || el.getAttribute('aria-selected') === 'true'
            const tabLike = Array.from(document.querySelectorAll('li, button, a, [role="tab"], div, span'))
              .map(node => node as HTMLElement)
              .filter(node => isActive(node) && isVisible(node))
            for (const node of tabLike) {
              const text = (node.innerText || '').trim()
              if (!text || text.length > 30) continue
              const norm = normalize(text)
              if (PATTERNS.some(p => norm === p || norm.includes(p))) {
                return text
              }
            }
            return ''
          }, TAB_KEY_PATTERNS)
          activeMatched = Boolean(matchedActiveText)
        } catch {
          activeMatched = false
          matchedActiveText = ''
        }
        if (activeMatched) break
        await new Promise(r => setTimeout(r, 500))
      }

      if (!activeMatched) {
        const activeTabs = await page.evaluate(() => {
          const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''))
          return lis
            .map(li => {
              const text = ((li as HTMLElement).innerText || '').trim()
              const active = /active|current|selected/i.test(li.className || '') || (li as HTMLElement).getAttribute('aria-selected') === 'true'
              return `${active ? '*' : ''}${text}`
            })
            .join(' | ')
        })
        infoLog(`[新查询-${cachePrefix}] ${stage} 点击后未进入目标active，当前play_nav: ${activeTabs || '无'}`)
        return false
      }

      infoLog(`[新查询-${cachePrefix}] ${stage} 激活tab: ${matchedActiveText || '无'}`)
      return true
    }

    try {
      debugLog(`开始play_nav截图流程 (${cachePrefix}): ${id}`)

      await page.setUserAgent(config.userAgent)
      await page.setExtraHTTPHeaders({
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Referer': profileUrl(id),
      })
      await page.setViewport({ width: 1920, height: 1080 })

      if (runtimeCookie) {
        debugLog('开始设置Cookie')
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          return { name: name.trim(), value: valueParts.join('=')?.trim() || '', domain: '.streetfighter.com' }
        }).filter(c => c.name && c.value)
        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }

      // 1) 先进入 profile 页面（与 LP 函数一致）
      const profile = profileUrl(id)
      debugLog(`导航到个人资料页: ${profile}`)
      await preSetConsentCookies(page)
      await page.goto(profile, { waitUntil: 'domcontentloaded', timeout: 120000 })
      await acceptCookiesIfPresent(page)
      await new Promise(r => setTimeout(r, 1000))

      // 2) 在 profile 页尝试点击 play_nav 匹配项
      let clickedNav = false
      const profileNavSelector = await page.evaluate((PATTERNS: string[]) => {
        const normalize = (t: string) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase()
        const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''))
        let best: HTMLElement | null = null
        let bestScore = -1
        for (const li of lis) {
          const norm = normalize((li as HTMLElement).innerText || '')
          let score = -1
          for (const p of PATTERNS) {
            if (norm === p) score = Math.max(score, 2000 + p.length)
            else if (norm.includes(p)) score = Math.max(score, 1000 + p.length)
          }
          if (score > bestScore) {
            best = li as HTMLElement
            bestScore = score
          }
        }
        if (best && bestScore > 0) {
          best.setAttribute('data-koishi-nav-sub', '1')
          return '[data-koishi-nav-sub="1"]'
        }
        return null
      }, TAB_KEY_PATTERNS)

      if (profileNavSelector) {
        try {
          await page.waitForSelector(profileNavSelector, { timeout: 5000 })
          const el = await page.$(profileNavSelector)
          if (el) {
            const clickedText = await el.evaluate((n: HTMLElement) => n.innerText?.trim() || '')
            const clickedClass = await el.evaluate((n: HTMLElement) => n.className || '')
            infoLog(`[新查询-${cachePrefix}] 在profile页点击 play_nav: "${clickedText}" (class: ${clickedClass})`)
            await el.evaluate((node: HTMLElement) => {
              node.scrollIntoView({ block: 'center' })
              node.click()
            })
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 12000 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try { await page.waitForSelector(s, { timeout: 3000 }); return } catch {}
                  }
                })(),
              ])
            } catch {}
            clickedNav = await waitForTargetTabActive('profile页')
          }
        } catch {}
      }

      // 3) 如果 profile 页未命中，跳转到 /play 页面再试
      if (!clickedNav) {
        try {
          const currentUrl = page.url()
          if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
            const play = playUrl(id)
            debugLog(`跳转到play页: ${play}`)
            await preSetConsentCookies(page)
            await page.goto(play, { waitUntil: 'domcontentloaded', timeout: 120000 })
            await acceptCookiesIfPresent(page)
            await new Promise(r => setTimeout(r, 1000))
          }
        } catch (e) {
          debugLog('跳转到play页失败', e)
        }

        // 诊断：输出当前所有 play_nav 项
        const playNavItems = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('li'))
            .filter(li => /play_nav/i.test(li.className || ''))
            .map(li => {
              const text = ((li as HTMLElement).innerText || '').trim()
              const active = /active|current|selected/i.test(li.className || '')
              return `${active ? '*' : ''}${text}`
            })
        })
        infoLog(`[新查询-${cachePrefix}] play_nav全部项: ${playNavItems.join(' | ') || '无'}`)

        // 在 /play 页面按 play_nav class + 关键词匹配点击
        const playNavSelector = await page.evaluate((PATTERNS: string[]) => {
          const normalize = (t: string) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase()
          const lis = Array.from(document.querySelectorAll('li')).filter(li => /play_nav/i.test(li.className || ''))
          let best: HTMLElement | null = null
          let bestScore = -1
          for (const li of lis) {
            const norm = normalize((li as HTMLElement).innerText || '')
            let score = -1
            for (const p of PATTERNS) {
              if (norm === p) score = Math.max(score, 2000 + p.length)
              else if (norm.includes(p)) score = Math.max(score, 1000 + p.length)
            }
            if (score > bestScore) {
              best = li as HTMLElement
              bestScore = score
            }
          }
          if (best && bestScore > 0) {
            best.setAttribute('data-koishi-nav-sub-play', '1')
            return '[data-koishi-nav-sub-play="1"]'
          }
          return null
        }, TAB_KEY_PATTERNS)

        if (playNavSelector) {
          try {
            await page.waitForSelector(playNavSelector, { timeout: 5000 })
            const el = await page.$(playNavSelector)
            if (el) {
              const clickedText = await el.evaluate((n: HTMLElement) => n.innerText?.trim() || '')
              const clickedClass = await el.evaluate((n: HTMLElement) => n.className || '')
              infoLog(`[新查询-${cachePrefix}] 在play页点击 play_nav: "${clickedText}" (class: ${clickedClass})`)
              await el.evaluate((node: HTMLElement) => {
                node.scrollIntoView({ block: 'center' })
                node.click()
              })
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try { await page.waitForSelector(s, { timeout: 3000 }); return } catch {}
                    }
                  })(),
                ])
              } catch {}
              clickedNav = await waitForTargetTabActive('play页')
            }
          } catch {}
        }
      }

      // 4) play_play 容器子项匹配：目标在 play_play_* 内部（如 Master评分、对战、格斗成就）
      if (!clickedNav) {
        debugLog('尝试在 play_play 容器内匹配目标子项...')
        const playPlayItems = await page.evaluate(() => {
          const containers = Array.from(document.querySelectorAll('[class*="play_play"]'))
          const allItems: { text: string, index: number, container: number }[] = []
          for (let ci = 0; ci < containers.length; ci++) {
            const container = containers[ci] as HTMLElement
            const children = Array.from(container.children)
              .map(el => el as HTMLElement)
              .filter(el => {
                const style = window.getComputedStyle(el)
                return style.display !== 'none' && style.visibility !== 'hidden'
              })
            for (let i = 0; i < children.length; i++) {
              const text = (children[i].innerText || '').trim()
              if (text && text.length <= 24) {
                allItems.push({ text, index: i, container: ci })
              }
            }
          }
          return allItems
        })
        infoLog(`[新查询-${cachePrefix}] play_play子项: ${playPlayItems.map(item => `${item.index + 1}:${item.text}`).join(' | ') || '无'}`)

        const playPlaySelector = await page.evaluate((PATTERNS: string[]) => {
          const normalize = (t: string) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase()
          const containers = Array.from(document.querySelectorAll('[class*="play_play"]'))
          for (const container of containers) {
            const children = Array.from(container.children)
              .map(el => el as HTMLElement)
              .filter(el => {
                const style = window.getComputedStyle(el)
                return style.display !== 'none' && style.visibility !== 'hidden'
              })
            let best: HTMLElement | null = null
            let bestScore = -1
            for (const child of children) {
              const text = (child.innerText || '').trim()
              if (!text || text.length > 24) continue
              const norm = normalize(text)
              let score = -1
              for (const p of PATTERNS) {
                if (norm === p) score = Math.max(score, 2000 + p.length)
                else if (norm.includes(p)) score = Math.max(score, 1000 + p.length)
              }
              if (score > bestScore) {
                best = child
                bestScore = score
              }
            }
            if (best && bestScore > 0) {
              best.setAttribute('data-koishi-play-play-item', '1')
              return '[data-koishi-play-play-item="1"]'
            }
          }
          return null
        }, TAB_KEY_PATTERNS)

        if (playPlaySelector) {
          try {
            await page.waitForSelector(playPlaySelector, { timeout: 5000 })
            const el = await page.$(playPlaySelector)
            if (el) {
              const clickedText = await el.evaluate((n: HTMLElement) => n.innerText?.trim() || '')
              const clickedClass = await el.evaluate((n: HTMLElement) => n.className || '')
              infoLog(`[新查询-${cachePrefix}] 在play_play容器点击: "${clickedText}" (class: ${clickedClass})`)
              await el.evaluate((node: HTMLElement) => {
                node.scrollIntoView({ block: 'center' })
                node.click()
              })
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try { await page.waitForSelector(s, { timeout: 3000 }); return } catch {}
                    }
                  })(),
                ])
              } catch {}
              clickedNav = await waitForTargetTabActive('play_play容器')
            }
          } catch {}
        }
      }

      // 5) 兜底：如果 play_nav / play_play 都没命中，尝试按纯文本匹配任意可见元素
      if (!clickedNav) {
        debugLog('play_nav/play_play未命中，尝试纯文本兜底匹配...')
        const fallbackSelector = await page.evaluate((PATTERNS: string[]) => {
          const normalize = (t: string) => t.replace(/\s+/g, '').replace(/[（）()]/g, '').toLowerCase()
          const candidates = Array.from(document.querySelectorAll('li, a, button'))
            .map(el => el as HTMLElement)
            .filter(el => {
              const text = (el.innerText || '').trim()
              if (!text || text.length > 30) return false
              if (text.length < 4) return false
              const style = window.getComputedStyle(el)
              return style.display !== 'none' && style.visibility !== 'hidden'
            })
          let best: HTMLElement | null = null
          let bestScore = -1
          for (const el of candidates) {
            const norm = normalize(el.innerText || '')
            let score = -1
            for (const p of PATTERNS) {
              if (norm === p) score = Math.max(score, 2000 + p.length)
              else if (norm.includes(p)) score = Math.max(score, 1000 + p.length)
            }
            if (score > bestScore) {
              best = el
              bestScore = score
            }
          }
          if (best && bestScore > 0) {
            best.setAttribute('data-koishi-nav-fallback', '1')
            return '[data-koishi-nav-fallback="1"]'
          }
          return null
        }, TAB_KEY_PATTERNS)

        if (fallbackSelector) {
          try {
            const el = await page.$(fallbackSelector)
            if (el) {
              const clickedText = await el.evaluate((n: HTMLElement) => n.innerText?.trim() || '')
              infoLog(`[新查询-${cachePrefix}] 兜底匹配点击: "${clickedText}"`)
              await el.evaluate((node: HTMLElement) => {
                node.scrollIntoView({ block: 'center' })
                node.click()
              })
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 8000 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try { await page.waitForSelector(s, { timeout: 3000 }); return } catch {}
                    }
                  })(),
                ])
              } catch {}
              clickedNav = await waitForTargetTabActive('兜底')
            }
          } catch {}
        }
      }

      if (!clickedNav) {
        await debugLogPlayPageStructure(page, `新查询-${cachePrefix}-全部匹配失败`)
        throw new Error(`未找到目标Tab：${tabKeywords.join('/')}（请检查日志中 play_nav 列表）`)
      }

      // 5) 截图 play_inner 容器（与 LP 函数一致）
      let targetEl: any = null
      let usedSelector = ''
      for (const sel of PLAY_INNER_SELECTORS) {
        try {
          await page.waitForSelector(sel, { timeout: 8000 })
          targetEl = await page.$(sel)
          if (targetEl) {
            usedSelector = sel
            debugLog(`找到 play_inner 容器: ${sel}`)
            break
          }
        } catch {}
      }

      if (!targetEl) {
        debugLog('play_inner 容器未找到，开始诊断...')
        throw await diagnoseScreenshotFailure(page)
      }

      await targetEl.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))
      const screenshot = await targetEl.screenshot({ type: 'png' })
      leaguePointScreenshotCache.set(cacheKey, screenshot)
      infoLog(`成功完成play_nav截图并缓存 (${cachePrefix}): ${id}${usedSelector ? `（selector: ${usedSelector}）` : ''}`)
      return screenshot
    } finally {
      await page.close()
      debugLog('浏览器页面已关闭')
    }
  }

  async function takeBattlelogScreenshot(id: string): Promise<Buffer> {
    const cacheKey = `battlelog_screenshot:${id}`
    const cached = battlelogScreenshotCache.get(cacheKey)
    if (cached) {
      debugLog(`从缓存获取战斗记录截图: ${id}`)
      return cached
    }

    debugLog(`开始战斗记录截图流程: ${id}`)
    const url = battlelogUrl(id)
    const page = await ctx.puppeteer.page()

    // 战斗记录容器选择器（按优先级排列，适配网站可能的布局变更）
    const BATTLELOG_INNER_SELECTORS = [
      '[class*="battlelog_inner"]',
      '[class*="battlelog_inner__"]',
      '[class*="battle_log_inner"]',
      '[class*="battle_log"]',
      '[class*="battle_history"]',
      '[class*="match_history"]',
      '[class*="fight_log"]',
      '[class*="battle_record"]',
      '[class*="battlelist"]',
      '[class*="battle_list"]',
    ]

    try {
      // 设置浏览器环境
      debugLog('设置浏览器环境')
      await page.setUserAgent(config.userAgent)
      await page.setExtraHTTPHeaders({
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        'Referer': profileUrl(id)
      })

      // 设置视窗尺寸
      await page.setViewport({ width: 1920, height: 1080 })

      // 设置Cookie
      if (runtimeCookie) {
        debugLog('开始设置Cookie')
        const cookies = runtimeCookie.split(';').map(cookie => {
          const [name, ...valueParts] = cookie.trim().split('=')
          const value = valueParts.join('=') // 处理值中包含=的情况
          return {
            name: name.trim(),
            value: value?.trim() || '',
            domain: '.streetfighter.com'
          }
        }).filter(cookie => cookie.name && cookie.value)

        if (cookies.length > 0) {
          await page.setCookie(...cookies)
          debugLog(`成功设置 ${cookies.length} 个Cookie`)
        }
      }

      // 导航到战斗记录页面
      debugLog(`开始导航到页面: ${url}`)
      await preSetConsentCookies(page)
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 120000
      })
      await acceptCookiesIfPresent(page)
      debugLog('页面导航完成，等待内容加载')

      // 等待战斗记录内容加载（尝试多个选择器）
      let matchedBattlelogSelector = ''
      try {
        for (const sel of BATTLELOG_INNER_SELECTORS) {
          try {
            await page.waitForSelector(sel, { timeout: 8000 })
            matchedBattlelogSelector = sel
            debugLog(`战斗记录内容容器已出现 (${sel})，开始等待所有元素加载...`)
            break
          } catch {}
        }
        if (!matchedBattlelogSelector) {
          debugLog('所有战斗记录选择器均未匹配，尝试直接截图')
        }
      } catch (e) {
        debugLog('等待战斗记录内容超时，尝试直接截图')
        // 如果等待超时，仍然尝试截图，可能内容已经加载但选择器不匹配
      }

      // 触发懒加载：滚动到底再回顶，促使头像资源请求
      try {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight)
        })
        await new Promise(r => setTimeout(r, 1200))
        await page.evaluate(() => {
          window.scrollTo(0, 0)
        })
        await new Promise(r => setTimeout(r, 600))
      } catch {}

      // 分段滚动整页，尽量触发所有战斗卡片中的懒加载头像
      try {
        const sweep = await page.evaluate(async (selectors: string[]) => {
          let container: HTMLElement | null = null
          for (const sel of selectors) {
            container = document.querySelector(sel) as HTMLElement | null
            if (container) break
          }
          if (!container) return { steps: 0, imagesTotal: 0, imagesPending: 0 }

          const viewport = Math.max(window.innerHeight || 0, 800)
          const pageHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)
          const step = Math.max(Math.floor(viewport * 0.8), 320)
          let y = 0
          let steps = 0

          while (y < pageHeight) {
            window.scrollTo(0, y)
            await new Promise(r => setTimeout(r, 260))
            y += step
            steps++
          }

          window.scrollTo(0, pageHeight)
          await new Promise(r => setTimeout(r, 500))
          window.scrollTo(0, 0)
          await new Promise(r => setTimeout(r, 500))

          const images = Array.from(container.querySelectorAll('img')) as HTMLImageElement[]
          const imagesPending = images.filter(img => !img.complete || img.naturalHeight === 0).length
          return { steps, imagesTotal: images.length, imagesPending }
        }, BATTLELOG_INNER_SELECTORS)
        debugLog(`战斗记录懒加载扫描完成: 步数:${sweep.steps}, 图片:${sweep.imagesTotal}张, 未加载:${sweep.imagesPending}张`)
      } catch (e) {
        debugLog('战斗记录懒加载扫描异常', e)
      }

      // 轮询等待容器内有实际内容、头像媒体就绪、且无加载指示器（最多 2 分钟）
      try {
        const startTime = Date.now()
        const MAX_WAIT = 120000
        let allReady = false
        let lastPendingCount = -1
        let stallCount = 0
        let loggedProgress = false

        while (Date.now() - startTime < MAX_WAIT) {
          const status = await page.evaluate((selectors: string[]) => {
            let container: HTMLElement | null = null
            for (const sel of selectors) {
              container = document.querySelector(sel) as HTMLElement | null
              if (container) break
            }
            if (!container) {
              return {
                hasContainer: false,
                hasContent: false,
                imagesTotal: 0,
                imagesPending: 0,
                avatarLikeNodes: 0,
                avatarMediaReady: 0,
                hasLoadingIndicator: false,
              }
            }

            const hasContent = container.children.length > 0
            const images = Array.from(container.querySelectorAll('img')) as HTMLImageElement[]
            const imagesTotal = images.length
            const imagesPending = images.filter(img => !img.complete || img.naturalHeight === 0).length

            const avatarCandidates = Array.from(container.querySelectorAll('[class*="avatar"], [class*="chara"], [class*="character"], [class*="fighter"], [class*="icon"], [class*="face"], [class*="thumb"], [class*="portrait"]')) as HTMLElement[]
            const avatarMediaReady = avatarCandidates.filter((node) => {
              const bg = window.getComputedStyle(node).backgroundImage || ''
              const hasBgUrl = bg.includes('url(') && !/none/i.test(bg)
              const img = node.tagName === 'IMG' ? (node as HTMLImageElement) : null
              const imgReady = !!img && img.complete && img.naturalHeight > 0
              return hasBgUrl || imgReady
            }).length

            const anyBgMediaReady = (Array.from(container.querySelectorAll('*')) as HTMLElement[])
              .some((el) => {
                const bg = window.getComputedStyle(el).backgroundImage || ''
                return bg.includes('url(') && !/none/i.test(bg)
              })

            const hasLoadingIndicator = !!container.querySelector('[class*="loading"], [class*="spinner"], [class*="progress"], [class*="skeleton"]')
              || /loading|加载中|読み込み中/i.test(container.innerText || '')

            const hasMediaReady = (imagesTotal > 0 && imagesPending === 0)
              || avatarMediaReady > 0
              || anyBgMediaReady

            return {
              hasContainer: true,
              hasContent,
              imagesTotal,
              imagesPending,
              avatarLikeNodes: avatarCandidates.length,
              avatarMediaReady: hasMediaReady ? Math.max(avatarMediaReady, anyBgMediaReady ? 1 : 0) : 0,
              hasLoadingIndicator,
            }
          }, BATTLELOG_INNER_SELECTORS)

          if (!status.hasContainer) {
            await new Promise(r => setTimeout(r, 500))
            continue
          }

          if (status.imagesPending === lastPendingCount) {
            stallCount++
            if (stallCount > 20 && status.hasContent) {
              debugLog(`图片加载停滞（${status.imagesPending} 张未加载），继续等待直到超时`)
              stallCount = 0
            }
          } else {
            stallCount = 0
            lastPendingCount = status.imagesPending
          }

          if (status.hasContent && status.imagesPending === 0 && status.avatarMediaReady > 0 && !status.hasLoadingIndicator) {
            allReady = true
            break
          }

          if (!loggedProgress && Date.now() - startTime > 3000) {
            debugLog(`战斗记录加载中... 内容:${status.hasContent ? '有' : '无'}, 图片:${status.imagesTotal}张, 未加载:${status.imagesPending}张, 头像候选:${status.avatarLikeNodes}, 头像就绪:${status.avatarMediaReady}, 加载指示器:${status.hasLoadingIndicator ? '有' : '无'}`)
            loggedProgress = true
          }

          await new Promise(r => setTimeout(r, 500))
        }

        if (allReady) {
          debugLog('战斗记录所有元素加载完成，准备截图')
        } else {
          debugLog('战斗记录加载等待结束（超时或停滞），继续截图')
        }
      } catch (e) {
        debugLog('等待战斗记录元素加载异常', e)
      }

      // 截图指定区域或整个页面
      // 尝试多个选择器匹配战斗记录内容区域
      let element: any = null
      let usedSelector = ''
      for (const sel of BATTLELOG_INNER_SELECTORS) {
        element = await page.$(sel)
        if (element) {
          usedSelector = sel
          break
        }
      }
      if (element) {
        debugLog(`找到战斗记录容器 (${usedSelector})，截取指定区域`)
        await element.evaluate((el: any) => el.scrollIntoView({ block: 'center' }))
        const screenshot = await element.screenshot({ type: 'png' })
        battlelogScreenshotCache.set(cacheKey, screenshot)
        infoLog(`成功完成战斗记录截图并缓存: ${id}`)
        return screenshot
      } else {
        debugLog('所有战斗记录选择器均未匹配，输出页面结构诊断...')
        await debugLogPlayPageStructure(page, '战斗记录截图-失败前')
        throw await diagnoseScreenshotFailure(page)
      }
      
    } finally {
      await page.close()
      debugLog('浏览器页面已关闭')
    }
  }

  // ─── goodgamewiki 帧数查询 / 网页截图 模块 ───

  // 从 goodgamewiki Nuxt SSR 页面提取元数据（title, contentId, version）
  async function parseNuxtMeta(html: string): Promise<{ title: string; contentId: string; version?: string } | null> {
    try {
      // 策略1: 从 __NUXT__ 状态提取 contentData.title 和 _id
      const nuxtIdx = html.indexOf('__NUXT__')
      if (nuxtIdx >= 0) {
        const nuxtSlice = html.substring(nuxtIdx, nuxtIdx + 200000)
        const titleMatch = nuxtSlice.match(/contentData:\{[^}]*title:"([^"]+)"/)
        const idMatch = nuxtSlice.match(/contentData:\{[^}]*_id:"([a-f0-9]{24})"/)
        if (titleMatch) {
          const title = titleMatch[1]
          const contentId = idMatch ? idMatch[1] : ''
          const versionMatch = title.match(/Ver\.?([\d.]+)/i)
          return { title, contentId, version: versionMatch ? versionMatch[1] : undefined }
        }
      }
      // 策略2: 降级到 <title> 标签
      const tMatch = html.match(/<title>([^<]+)<\/title>/)
      if (tMatch) {
        const title = tMatch[1].replace(/\s*-\s*sogamer\s*$/i, '').trim()
        return { title, contentId: '' }
      }
      return null
    } catch {
      return null
    }
  }

  // 获取帧数页面元数据（HTTP GET，无需 Puppeteer）
  async function fetchFrameDataMeta(url: string): Promise<{ title: string; contentId: string; version?: string } | null> {
    const contentId = extractContentId(url)
    if (!contentId) return null
    const cacheKey = `meta:${contentId}`
    const cached = framedataMetaCache.get(cacheKey)
    if (cached) return cached

    try {
      const html = await ctx.http.get(url, {
        headers: { 'User-Agent': config.userAgent, 'Accept': 'text/html' },
        timeout: HTTP_TIMEOUT,
      })
      const meta = await parseNuxtMeta(html)
      if (meta) {
        framedataMetaCache.set(cacheKey, meta)
      }
      return meta
    } catch (e) {
      debugLog('获取帧数页面元数据失败:', e)
      return null
    }
  }

  // 从 URL 提取 content ID（24位 hex）
  function extractContentId(url: string): string | null {
    const match = url.match(/\/content\/([a-f0-9]{24})/i)
    return match ? match[1] : null
  }

  // 判断是否是 goodgamewiki.com 的 URL
  function isGoodGameWikiUrl(url: string): boolean {
    try {
      const u = new URL(url)
      return u.hostname === 'goodgamewiki.com'
    } catch {
      return false
    }
  }

  // 截取网页全页截图
  async function takeWebpageScreenshot(url: string): Promise<Buffer> {
    const cacheKey = `webpage:${url}`
    return fetchBufferWithDiskFallback(webpageScreenshotCache, diskWebpageScreenshot, cacheKey, async () => {
      debugLog(`开始网页截图: ${url}`)
      const page = await ctx.puppeteer.page()
      try {
        await page.setUserAgent(config.userAgent)
        await page.setViewport({ width: 1920, height: 1080 })
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })
        await new Promise(r => setTimeout(r, 3000))
        return await page.screenshot({ type: 'png', fullPage: true })
      } finally {
        await page.close()
      }
    })
  }

  // 帧数表区域选择器
  const FRAME_TABLE_SELECTORS = [
    '[class*="frame-data-table"]',
    '[class*="overflow-x-table"]',
    '[class*="soTable"]',
    'table.v-table',
    'table',
  ]

  // 截取帧数表区域截图
  async function takeFrameDataScreenshot(url: string): Promise<Buffer> {
    const contentId = extractContentId(url) || url
    const cacheKey = `framedata:${contentId}`

    return fetchBufferWithDiskFallback(framedataScreenshotCache, diskFrameScreenshot, cacheKey, async () => {
      debugLog(`开始帧数截图: ${url}`)
      const page = await ctx.puppeteer.page()

      try {
        await page.setUserAgent(config.userAgent)
        await page.setViewport({ width: 1920, height: 1080 })

        debugLog(`导航到: ${url}`)
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 })

        let tableFound = false
        for (const sel of FRAME_TABLE_SELECTORS) {
          try {
            await page.waitForSelector(sel, { timeout: 10000 })
            tableFound = true
            break
          } catch {}
        }

        if (!tableFound) {
          await debugLogPlayPageStructure(page, '帧数查询-失败前')
          throw await diagnoseScreenshotFailure(page)
        }

        let element: any = null
        for (const sel of FRAME_TABLE_SELECTORS) {
          element = await page.$(sel)
          if (element) break
        }

        if (element) {
          // 获取元素实际高度，临时扩大 viewport 再截图，避免内容被裁切
          const box = await element.boundingBox()
          if (box) {
            const neededHeight = Math.ceil(box.y + box.height + 100)
            await page.setViewport({ width: 1920, height: Math.max(1080, neededHeight) })
          }
          await element.evaluate((el: any) => el.scrollIntoView({ block: 'start' }))
          await new Promise(r => setTimeout(r, 300))
          return await element.screenshot({ type: 'png' })
        }

        return await page.screenshot({ type: 'png', fullPage: true })
      } finally {
        await page.close()
      }
    })
  }

  // 爬取 goodgamewiki 街霸6 帧数表 URL 映射
  async function crawlFrameDataUrls(): Promise<Record<string, string>> {
    infoLog('开始爬取 goodgamewiki 帧数表映射...')
    const page = await ctx.puppeteer.page()
    const result: Record<string, string> = {}

    try {
      await page.setUserAgent(config.userAgent)
      await page.setViewport({ width: 1920, height: 1080 })

      // 访问街霸6游戏主页面
      const GAME_ID = '62c53070c6e59e88f66c6054' // 街霸6 的 gameId
      debugLog(`导航到街霸6游戏主页: gameMain/${GAME_ID}`)
      await page.goto(`https://goodgamewiki.com/gameMain/${GAME_ID}`, {
        waitUntil: 'networkidle2',
        timeout: 30000
      })
      await new Promise(r => setTimeout(r, 3000))

      // 展开侧边栏所有角色分组（需要多轮，因为有嵌套结构）
      debugLog('展开所有角色分组...')
      for (let round = 0; round < 5; round++) {
        const expanded = await page.evaluate(() => {
          let count = 0
          const headers = Array.from(document.querySelectorAll('.v-list-group__header'))
          for (const h of headers) {
            if (h.getAttribute('aria-expanded') === 'false') {
              (h as HTMLElement).click()
              count++
            }
          }
          return count
        })
        if (expanded === 0) break
        await new Promise(r => setTimeout(r, 800))
      }

      // 从侧边栏提取角色→帧数表链接映射
      const links = await page.evaluate(() => {
        const items: Array<{ charName: string; text: string; url: string }> = []
        const allAnchors = Array.from(document.querySelectorAll('nav a'))
        for (const a of allAnchors) {
          const href = (a as HTMLAnchorElement).href
          const text = (a.textContent || '').trim()
          // 只收集 /content/ 链接
          if (!href.includes('/content/')) continue

          // 查找父级角色分组名称
          let charName = ''
          const parent = a.closest('.v-list-group--sub-group')
          if (parent) {
            const header = parent.querySelector('.v-list-group__header .v-list-item__title')
            if (header) charName = (header.textContent || '').trim()
          }
          items.push({ charName, text, url: href })
        }
        return items
      })

      debugLog(`侧边栏共找到 ${links.length} 个 content 链接`)

      // 只保留"帧数表"类型的链接
      for (const link of links) {
        if (link.text === '帧数表' && link.charName) {
          result[link.charName] = link.url
          debugLog(`  ${link.charName}: ${link.url}`)
        }
      }

      infoLog(`爬取完成，共发现 ${Object.keys(result).length} 个角色的帧数表`)
      return result
    } catch (e) {
      warnLog('爬取帧数表映射失败:', e)
      return result
    } finally {
      await page.close()
    }
  }

  // 街霸6 Game ID
  const SF6_GAME_ID = '62c53070c6e59e88f66c6054'

  // 从招式查看器页面提取招式列表
  async function extractMoveList(page: any): Promise<string[]> {
    return await page.evaluate(() => {
      const list = document.querySelector('.hitbox-list')
      if (!list) return []
      const items = Array.from(list.querySelectorAll('li'))
      return items
        .map(el => (el.textContent || '').trim())
        .filter(t => t.length > 0 && t.length < 30 && !t.includes('招式列表'))
    })
  }

  // 获取招式列表（带缓存）
  // 通过浏览器内 fetch 调用 API 获取角色招式数据
  // API 有 origin/referer 校验，必须从 goodgamewiki.com 页面内调用
  interface MoveApiItem { numCmd: string; gifs: string[]; i: number; [key: string]: any }
  async function fetchCharacterApiData(p1Param: string): Promise<MoveApiItem[] | null> {
    const cacheKey = `charapi:${p1Param}`
    const cached = moveListCache.get(cacheKey as any) as any
    if (cached) return cached

    const page = await ctx.puppeteer.page()
    try {
      await page.setUserAgent(config.userAgent)
      await page.setViewport({ width: 1920, height: 1080 })

      // 先导航到 gameMain 页面建立 origin
      await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/`, {
        waitUntil: 'domcontentloaded', timeout: 15000
      })
      await new Promise(r => setTimeout(r, 1000))

      // 在浏览器内调用 API（拥有正确的 origin/referer）
      const result = await page.evaluate(async (name: string) => {
        try {
          const resp = await fetch('https://goodgamewiki.com/api/get-character', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ conditions: { name }, fields: ['moves', 'name'] }),
          })
          return await resp.json()
        } catch (e: any) {
          return { error: e.message }
        }
      }, p1Param)

      if (result?.character?.moves) {
        const moves: MoveApiItem[] = result.character.moves
        moveListCache.set(cacheKey as any, moves as any)
        return moves
      }
      debugLog('API 返回异常:', JSON.stringify(result).substring(0, 200))
      return null
    } catch (e) {
      debugLog('API 获取角色数据失败:', e)
      return null
    } finally {
      await page.close()
    }
  }

  async function fetchMoveList(p1Param: string): Promise<string[]> {
    const cacheKey = `movelist:${p1Param}`
    try {
      return await fetchWithDiskFallback(
        moveListCache, diskMoveList, cacheKey,
        async () => {
          const moves = await fetchCharacterApiData(p1Param)
          if (!moves || moves.length === 0) {
            // 降级：用 Puppeteer 从页面提取
            debugLog('API 获取招式列表失败，降级到 Puppeteer...')
            const page = await ctx.puppeteer.page()
            try {
              await page.setUserAgent(config.userAgent)
              await page.setViewport({ width: 1920, height: 1080 })
              await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/moves?p1=${encodeURIComponent(p1Param)}&i1=0`, {
                waitUntil: 'networkidle2', timeout: 30000
              })
              await new Promise(r => setTimeout(r, 3000))
              return await extractMoveList(page)
            } finally {
              await page.close()
            }
          }
          return moves.map(m => m.numCmd)
        },
        v => Buffer.from(JSON.stringify(v)),
        b => JSON.parse(b.toString()),
      )
    } catch (e) {
      debugLog('获取招式列表失败:', e)
      return []
    }
  }

  // 获取招式媒体（优先从 API 拿 URL，直接下载，不再依赖 Puppeteer 拦截网络请求）
  async function fetchMoveMedia(p1Param: string, moveIndex: number): Promise<{ buffer: Buffer; type: 'gif' | 'png' } | null> {
    // 先查缓存
    for (const ext of ['gif', 'png'] as const) {
      const tryCacheKey = `movemedia:${p1Param}:${moveIndex}:${ext}`
      const memHit = moveGifCache.get(tryCacheKey)
      if (memHit !== undefined) return { buffer: memHit, type: ext }
      const diskHit = diskMoveGif.get(tryCacheKey)
      if (diskHit) {
        moveGifCache.set(tryCacheKey, diskHit)
        return { buffer: diskHit, type: ext }
      }
    }

    try {
      // 从 API 获取招式数据（含 GIF URL）
      const moves = await fetchCharacterApiData(p1Param)
      if (!moves || moveIndex >= moves.length) {
        debugLog('API 数据不可用，降级到 Puppeteer 拦截...')
        return await fetchMoveMediaFallback(p1Param, moveIndex)
      }

      const move = moves[moveIndex]
      const gifUrls = move.gifs || []
      if (gifUrls.length === 0) {
        debugLog(`招式 ${move.numCmd} 无媒体 (API gifs 为空)`)
        return null
      }

      const gifUrl = gifUrls[0]
      const isGif = gifUrl.includes('.gif')
      const mediaType = isGif ? 'gif' : 'png'
      debugLog(`下载招式媒体 (${mediaType}): ${gifUrl}`)

      const resp = await ctx.http.get(gifUrl, {
        responseType: 'arraybuffer',
        timeout: 15000,
      })
      const buffer = Buffer.from(resp)

      // 写入缓存
      const saveKey = `movemedia:${p1Param}:${moveIndex}:${mediaType}`
      moveGifCache.set(saveKey, buffer)
      try { diskMoveGif.set(saveKey, buffer) } catch {}

      return { buffer, type: mediaType }
    } catch (e) {
      debugLog('API 获取招式媒体失败，降级到 Puppeteer:', e)
      return await fetchMoveMediaFallback(p1Param, moveIndex)
    }
  }

  // Puppeteer 降级方案（保留原来的拦截逻辑作为备选）
  async function fetchMoveMediaFallback(p1Param: string, moveIndex: number): Promise<{ buffer: Buffer; type: 'gif' | 'png' } | null> {
    const page = await ctx.puppeteer.page()
    const mediaUrls: string[] = []

    const handler = (response: any) => {
      const url = response.url()
      if (url.includes('/games/') && (url.includes('.gif') || url.includes('.png'))) {
        if (!url.includes('/_nuxt/') && !url.includes('hm.baidu.com')) {
          mediaUrls.push(url)
        }
      }
    }
    page.on('response', handler)

    try {
      await page.setUserAgent(config.userAgent)
      await page.setViewport({ width: 1920, height: 1080 })
      await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/moves?p1=${encodeURIComponent(p1Param)}&i1=${moveIndex}`, {
        waitUntil: 'networkidle2', timeout: 30000
      })
      await new Promise(r => setTimeout(r, 4000))

      if (mediaUrls.length === 0) return null

      const gifUrl = mediaUrls.find(u => u.includes('.gif')) || mediaUrls[0]
      const isGif = gifUrl.includes('.gif')
      const mediaType = isGif ? 'gif' : 'png'

      const resp = await ctx.http.get(gifUrl, { responseType: 'arraybuffer', timeout: 15000 })
      const buffer = Buffer.from(resp)

      const saveKey = `movemedia:${p1Param}:${moveIndex}:${mediaType}`
      moveGifCache.set(saveKey, buffer)
      try { diskMoveGif.set(saveKey, buffer) } catch {}

      return { buffer, type: mediaType }
    } catch (e) {
      debugLog('Puppeteer 降级获取媒体失败:', e)
      return null
    } finally {
      page.off('response', handler)
      await page.close()
    }
  }

  function formatRankData(data: RankData): string {
    const parts: string[] = []
    const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId
    parts.push(`玩家：${playerInfo}`)
    parts.push(`使用角色：${data.character}`)
    parts.push(`段位：${data.rankName}`)
    parts.push(`排位积分：${data.rankPoints.toLocaleString()}`)
    parts.push(`格斗点：${data.fightingPoints.toLocaleString()}`)
    if (data.title !== '无称号') parts.push(`称号：${data.title}`)
    parts.push(`详情：${data.url}`)
    return parts.join('\n')
  }

  function formatWinRateData(data: WinRateData): string {
    const parts: string[] = []
    const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId
    parts.push(`玩家：${playerInfo}`)
    parts.push(`总战绩：${data.totalWins}胜/${data.totalBattles}战`)
    parts.push(`总胜率：${data.winRate.toFixed(2)}%`)
    parts.push(`详情：${data.url}`)
    return parts.join('\n')
  }

  function inCooldown(key: string): boolean {
    const last = cooldownMap.get(key) || 0
    const now = Date.now()
    if (now - last < COOLDOWN_SEC * 1000) return true
    cooldownMap.set(key, now)
    return false
  }

  // 获取用户绑定的玩家ID
  async function getUserPlayerId(userId: string): Promise<string | null> {
    try {
      const bindings = await ctx.database.get('streetfighter6_binding', { userId })
      return bindings.length > 0 ? bindings[0].playerId : null
    } catch (e) {
      warnLog('获取用户绑定ID失败:', e)
      return null
    }
  }

  // 解析查询参数（支持@用户或直接输入玩家ID）
  async function parseQueryParam(session: any, param?: string): Promise<{ playerId: string | null; targetInfo: string }> {
    debugLog(`解析查询参数: ${param}`)

    if (!param || param.trim() === '') {
      // 没有参数，使用当前用户的绑定ID
      const playerId = await getUserPlayerId(session.userId)
      return {
        playerId,
        targetInfo: playerId ? '（使用已绑定ID）' : ''
      }
    }

    const trimmedParam = param.trim()

        // 检查是否是纯数字ID格式
    if (/^\d{5,}$/.test(trimmedParam)) {
      return {
        playerId: trimmedParam,
        targetInfo: ''
      }
    }

    // 检查是否是@用户格式
    if (session.elements && session.elements.length > 0) {
      // 查找@元素
      const atElement = session.elements.find((el: any) => el.type === 'at')
      if (atElement && atElement.attrs?.id) {
        const targetUserId = atElement.attrs.id
        debugLog(`找到@用户: ${targetUserId}`)

        const playerId = await getUserPlayerId(targetUserId)
        return {
          playerId,
          targetInfo: playerId ? `（查询用户 <@${targetUserId}> 的数据）` : ''
        }
      }
    }
    // 其他情况认为是无效参数
    return {
      playerId: null,
      targetInfo: ''
    }
  }

  // 设置用户绑定的玩家ID
  async function setUserPlayerId(userId: string, playerId: string): Promise<boolean> {
    try {
      const existing = await ctx.database.get('streetfighter6_binding', { userId })
      if (existing.length > 0) {
        await ctx.database.set('streetfighter6_binding', { userId }, { playerId })
      } else {
        await ctx.database.create('streetfighter6_binding', { userId, playerId })
      }
      infoLog(`成功设置用户 ${userId} 的玩家ID: ${playerId}`)
      return true
    } catch (e) {
      warnLog('设置用户绑定ID失败:', e)
      return false
    }
  }

  // 删除用户绑定的玩家ID
  async function removeUserPlayerId(userId: string): Promise<boolean> {
    try {
      await ctx.database.remove('streetfighter6_binding', { userId })
      infoLog(`成功移除用户 ${userId} 的玩家ID绑定`)
      return true
    } catch (e) {
      warnLog('移除用户绑定ID失败:', e)
      return false
    }
  }

  // 绑定ID
  ctx.command('绑定ID <playerId:string>', '绑定你的 SF6 玩家ID')
    .example('绑定ID 1234567890')
    .action(async ({ session }, playerId) => {
      if (!session?.userId) {
        return '无法识别当前用户，请在私聊或已登录状态下重试。'
      }

      if (!playerId) {
        return '用法：绑定ID <玩家ID>\n例如：绑定ID 1234567890'
      }
      
      const id = playerId.trim()
      if (!/^\d{5,}$/.test(id)) {
        return '玩家ID格式错误，应该是5位以上的数字。'
      }
      
      try {
        infoLog(`开始绑定ID操作，用户: ${session.userId}, 参数: ${playerId}`)
        
        const success = await setUserPlayerId(session.userId, id)
        if (success) {
          return `已绑定玩家ID：${id}\n之后可直接使用：玩家查询 / 胜率查询 / 战斗记录`
        } else {
          return '绑定失败，请稍后重试。'
        }
      } catch (e: any) {
        warnLog('绑定ID操作失败:', e)
        return `绑定失败：${e?.message || '未知错误'}`
      }
    })

  // 解绑ID
  ctx.command('解绑ID', '清除已绑定的 SF6 玩家ID')
    .action(async ({ session }) => {
      if (!session?.userId) {
        return '无法识别当前用户，请在私聊或已登录状态下重试。'
      }

      try {
        infoLog(`开始解绑ID操作，用户: ${session.userId}`)
        
        const success = await removeUserPlayerId(session.userId)
        if (success) {
          return '已清除绑定的玩家ID。'
        } else {
          return '解绑失败，请稍后重试。'
        }
      } catch (e: any) {
        warnLog('解绑ID操作失败:', e)
        return `解绑失败：${e?.message || '未知错误'}`
      }
    })

  // 主命令：排位查询 [玩家ID或@用户]
  ctx.command('玩家查询 [param:text]', '查询 SF6 排位积分信息')
    .example('玩家查询 1234567890')
    .example('玩家查询 @用户')
    .action(async ({ session }, param) => {
      try {
        infoLog(`开始排位查询，用户: ${session?.userId}, 参数: ${param}`)

        // 使用新的参数解析函数
        const { playerId: id, targetInfo } = await parseQueryParam(session, param)
        infoLog(`最终使用的玩家ID: ${id}`)

        if (!id) {
          if (param && param.trim()) {
            // 有参数但解析失败
            if (session?.elements?.some((el: any) => el.type === 'at')) {
              return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
            } else {
              return '参数格式错误。请使用：玩家查询 <玩家ID> 或 玩家查询 @用户'
            }
          } else {
            // 没有参数且当前用户也没绑定
            return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
          }
        }
        if (!/^\d{5,}$/.test(id)) {
          warnLog(`排位查询失败：ID格式错误 - ${id}`)
          return '玩家ID格式错误，应该是5位以上的数字。'
        }

        const cdKey = session?.channelId ? `c:${session.channelId}` : `u:${session?.userId ?? 'anon'}`
        if (inCooldown(cdKey)) return `请稍候再试（冷却 ${COOLDOWN_SEC}s）`

        // 自动登录检查
        if (!await ensureValidCookie()) {
          if (config.capcomEmail && config.capcomPassword) {
            return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
          } else {
            return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
          }
        }
        
        // 检查是否启用了任何输出
        if (!config.enableTextOutput && !config.enableScreenshotOutput) {
          return '错误：文本输出和截图输出都已禁用，请在配置中启用至少一项。'
        }

        infoLog(`开始查询玩家: ${id}`)

        // 显示等待消息
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE && session) {
          try {
            const waitingMessage = await session.send(`🔍 正在查询玩家 ${id} 的排位信息，请稍候...${targetInfo}`)
            if (Array.isArray(waitingMessage) && waitingMessage[0]) {
              waitingMessageId = waitingMessage[0]
            }
            debugLog(`显示等待消息: ${waitingMessageId}`)
          } catch (e) {
            debugLog('发送等待消息失败:', e)
          }
        }

        try {
          // 分别处理文本和截图，避免一个失败影响另一个
          const results: { text?: RankData; screenshot?: Buffer; errors: string[] } = { errors: [] }
          
          // 处理文本输出
          if (config.enableTextOutput) {
            debugLog('启用文本输出，开始获取排位数据')
            try {
              const data = await getRankDataById(id)
              results.text = data
              debugLog(`排位文本信息已准备`)
            } catch (e: any) {
              warnLog('排位文本获取失败:', e)
              results.errors.push(`文本获取失败: ${e?.message || '未知错误'}`)
            }
          }

          // 处理截图输出
          if (config.enableScreenshotOutput) {
            debugLog('启用截图输出，开始截图')
            try {
              const screenshot = await takeScreenshot(id)
              results.screenshot = screenshot
              debugLog(`排位截图已准备`)
            } catch (e: any) {
              warnLog('排位截图获取失败:', e)
              results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`)
            }
          }

          infoLog(`排位查询完成`)

          // ★ 清理登录页面（避免浏览器 session 泄漏）
          await closeLoginPage()

          // 撤回等待消息
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try {
              await session.bot.deleteMessage(session.channelId, waitingMessageId)
              debugLog(`撤回等待消息: ${waitingMessageId}`)
            } catch (e) {
              debugLog(`撤回等待消息失败: ${e}`)
            }
          }

          // 发送结果 - 分别发送，避免一个失败影响另一个
          const responses: string[] = []
          
          if (results.text) {
            try {
              const textOutput = formatRankData(results.text)
              await session?.send(textOutput)
              responses.push('文本信息发送成功')
            } catch (e) {
              warnLog('文本信息发送失败:', e)
              responses.push('文本信息发送失败')
            }
          }
          
          if (results.screenshot) {
            try {
              await session?.send(`📸 详细信息截图：`)
              await session?.send(h.image(results.screenshot, 'image/png'))
              responses.push('截图发送成功')
            } catch (e) {
              warnLog('截图发送失败:', e)
              responses.push('截图发送失败')
            }
          }
          
          if (responses.length === 0) {
            if (results.errors.length > 0) {
              return `查询失败，原因如下：\n- ${results.errors.join('\n- ')}`;
            } else {
              return '查询完成但没有可显示的内容';
            }
          }
          
          // 如果只有部分失败，在日志中记录
          if (results.errors.length > 0) {
            warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
          }

          return // 已经分别发送了，不需要return
          
        } catch (e: any) {
          warnLog('查询失败:', e?.message)
          // 清理登录页面
          await closeLoginPage()

          // 撤回等待消息
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try {
              await session.bot.deleteMessage(session.channelId, waitingMessageId)
              debugLog(`撤回等待消息: ${waitingMessageId}`)
            } catch (e) {
              debugLog('撤回等待消息失败:', e)
            }
          }
          
          if (String(e?.message).includes('Cookie')) {
            return '排位查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
          }
          if (String(e?.message).includes('puppeteer')) {
            return '截图功能不可用：需要安装 puppeteer 插件。'
          }
          return `查询失败：${e?.message || '未知错误'}`
        }
      } catch (e: any) {
        warnLog('玩家查询整体失败:', e)
        return `玩家查询失败：${e?.message || '未知错误'}`
      }
    })

  // 新增：排位查询命令（仅截图LP区域）
  ctx.command('排位查询 [param:text]', '查询 SF6 排位LP信息（仅截图）')
    .example('排位查询 1234567890')
    .example('排位查询 @用户')
    .action(async ({ session }, param) => {
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：排位查询 <玩家ID> 或 排位查询 @用户'
          }
        } else {
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `ranklp:${userId}:${id}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      if (!config.enableScreenshotOutput) {
        return '错误：截图输出已禁用，请在配置中启用。'
      }

      // 自动登录检查
      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        // 显示等待消息
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          try {
            const waiting = await session?.send(`🔍 正在查询排位积分，请稍候...${targetInfo}`)
            if (waiting && Array.isArray(waiting) && waiting[0]) {
              waitingMessageId = waiting[0]
            }
          } catch {}

        }

        try {
          const screenshot = await takeLeaguePointScreenshot(id)
          // 撤回等待
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          await session?.send('排位信息：')
          await session?.send(h.image(screenshot, 'image/png'))
          return
        } catch (e: any) {
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          warnLog('排位LP截图失败:', e)
          if (String(e?.message).includes('登录')) {
            return '查询失败：需要登录权限。请检查Cookie设置。'
          }
          if (String(e?.message).includes('Cookie')) {
            return '排位查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
          }
          if (String(e?.message).includes('puppeteer')) {
            return '截图功能不可用：需要安装 puppeteer 插件。'
          }
          return `排位查询失败：${e?.message || '未知错误'}`
        }
      } catch (e: any) {
        warnLog('排位查询整体失败:', e)
        return `排位查询失败：${e?.message || '未知错误'}`
      }
    })

  // 大师分查询命令（选择 play_inner 的右边第一个子元素）
  ctx.command('大师分查询 [param:text]', '查询 SF6 大师分信息（仅截图）')
    .example('大师分查询 1234567890')
    .example('大师分查询 @用户')
    .action(async ({ session }, param) => {
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：大师分查询 <玩家ID> 或 大师分查询 @用户'
          }
        } else {
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `master_point:${userId}:${id}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      if (!config.enableScreenshotOutput) {
        return '错误：截图输出已禁用，请在配置中启用。'
      }

      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          try {
            const waiting = await session?.send(`🔍 正在查询大师分，请稍候...${targetInfo}`)
            if (waiting && Array.isArray(waiting) && waiting[0]) {
              waitingMessageId = waiting[0]
            }
          } catch {}
        }

        try {
          const screenshot = await takeSiblingElementScreenshot(id, ['Master评分（各角色）', 'Master评分(各角色)', 'Master評分（各角色）', 'Master評分(各角色)', 'Master评分（按角色）', 'Master评分(按角色)', 'Master評分（按角色）', 'Master評分(按角色)'], 'master_point')
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          await session?.send('大师分信息：')
          await session?.send(h.image(screenshot, 'image/png'))
          return
        } catch (e: any) {
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          warnLog('大师分截图失败:', e)
          if (String(e?.message).includes('登录')) {
            return '查询失败：需要登录权限。请检查Cookie设置。'
          }
          if (String(e?.message).includes('Cookie')) {
            return '大师分查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
          }
          if (String(e?.message).includes('puppeteer')) {
            return '截图功能不可用：需要安装 puppeteer 插件。'
          }
          return `大师分查询失败：${e?.message || '未知错误'}`
        }
      } catch (e: any) {
        warnLog('大师分查询整体失败:', e)
        return `大师分查询失败：${e?.message || '未知错误'}`
      }
    })

  // 各角色对战数查询命令（选择 play_inner 的第三个子元素）
  ctx.command('各角色对战数查询 [param:text]', '查询 SF6 各角色对战数信息（仅截图）')
    .example('各角色对战数查询 1234567890')
    .example('各角色对战数查询 @用户')
    .action(async ({ session }, param) => {
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：各角色对战数查询 <玩家ID> 或 各角色对战数查询 @用户'
          }
        } else {
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `battle_count:${userId}:${id}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      if (!config.enableScreenshotOutput) {
        return '错误：截图输出已禁用，请在配置中启用。'
      }

      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          try {
            const waiting = await session?.send(`🔍 正在查询各角色对战数，请稍候...${targetInfo}`)
            if (waiting && Array.isArray(waiting) && waiting[0]) {
              waitingMessageId = waiting[0]
            }
          } catch {}
        }

        try {
          const screenshot = await takeSiblingElementScreenshot(id, ['对战（各角色）', '对战(各角色)', '對戰（各角色）', '對戰(各角色)', '对战（按角色）', '对战(按角色)', '對戰（按角色）', '對戰(按角色)'], 'battle_count')
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          await session?.send('各角色对战数信息：')
          await session?.send(h.image(screenshot, 'image/png'))
          return
        } catch (e: any) {
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          warnLog('各角色对战数截图失败:', e)
          if (String(e?.message).includes('登录')) {
            return '查询失败：需要登录权限。请检查Cookie设置。'
          }
          if (String(e?.message).includes('Cookie')) {
            return '各角色对战数查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
          }
          if (String(e?.message).includes('puppeteer')) {
            return '截图功能不可用：需要安装 puppeteer 插件。'
          }
          return `各角色对战数查询失败：${e?.message || '未知错误'}`
        }
      } catch (e: any) {
        warnLog('各角色对战数查询整体失败:', e)
        return `各角色对战数查询失败：${e?.message || '未知错误'}`
      }
    })

  // 成绩查询命令（选择 play_inner 的第5个子元素）
  ctx.command('成绩查询 [param:text]', '查询 SF6 成绩信息（仅截图）')
    .example('成绩查询 1234567890')
    .example('成绩查询 @用户')
    .action(async ({ session }, param) => {
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：成绩查询 <玩家ID> 或 成绩查询 @用户'
          }
        } else {
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `achievement:${userId}:${id}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      if (!config.enableScreenshotOutput) {
        return '错误：截图输出已禁用，请在配置中启用。'
      }

      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          try {
            const waiting = await session?.send(`🔍 正在查询成绩，请稍候...${targetInfo}`)
            if (waiting && Array.isArray(waiting) && waiting[0]) {
              waitingMessageId = waiting[0]
            }
          } catch {}
        }

        try {
          const screenshot = await takeSiblingElementScreenshot(id, ['格斗成就', '格鬥成就', '奖章日程', '獎章日程', '成绩', '成績'], 'achievement')
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          await session?.send('成绩信息：')
          await session?.send(h.image(screenshot, 'image/png'))
          return
        } catch (e: any) {
          if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
            try { await session.bot.deleteMessage(session.channelId, waitingMessageId) } catch {}
          }
          warnLog('成绩截图失败:', e)
          if (String(e?.message).includes('登录')) {
            return '查询失败：需要登录权限。请检查Cookie设置。'
          }
          if (String(e?.message).includes('Cookie')) {
            return '成绩查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
          }
          if (String(e?.message).includes('puppeteer')) {
            return '截图功能不可用：需要安装 puppeteer 插件。'
          }
          return `成绩查询失败：${e?.message || '未知错误'}`
        }
      } catch (e: any) {
        warnLog('成绩查询整体失败:', e)
        return `成绩查询失败：${e?.message || '未知错误'}`
      }
    })

  // 胜率查询命令
  ctx.command('胜率查询 [param:text]', '查询 SF6 胜率信息')
    .example('胜率查询 1234567890')
    .example('胜率查询 @用户')
    .action(async ({ session }, param) => {
      // 使用新的参数解析函数
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          // 有参数但解析失败
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：胜率查询 <玩家ID> 或 胜率查询 @用户'
          }
        } else {
          // 没有参数且当前用户也没绑定
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `winrate:${userId}:${id}`

      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      // 自动登录检查
      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        infoLog(`开始查询胜率: ${id}`)

        // 显示等待消息
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          const waitingMessage = await session?.send(`🔍 正在查询胜率信息，请稍候...${targetInfo}`)
          if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
            waitingMessageId = waitingMessage[0]
            debugLog(`显示等待消息: ${waitingMessageId}`)
          }
        }

        const promises: Promise<any>[] = []
        let textOutput = ''
        let screenshotBuffer: Buffer | undefined

        // 分别处理文本和截图，避免一个失败影响另一个
        const results: { text?: WinRateData; screenshot?: Buffer; errors: string[] } = { errors: [] }

        // 处理文本输出
        if (config.enableTextOutput) {
          debugLog('启用文本输出，开始获取胜率数据')
          try {
            const data = await getWinRateDataById(id)
            results.text = data
            textOutput = formatWinRateData(data)
            debugLog(`胜率文本信息已准备`)
          } catch (e: any) {
            warnLog('胜率文本获取失败:', e)
            results.errors.push(`文本获取失败: ${e?.message || '未知错误'}`)
          }
        }

        // 处理截图输出
        if (config.enableScreenshotOutput) {
          debugLog('启用截图输出，开始截图')
          try {
            screenshotBuffer = await takeWinRateScreenshot(id)
            results.screenshot = screenshotBuffer
            debugLog(`胜率截图已准备`)
          } catch (e: any) {
            warnLog('胜率截图获取失败:', e)
            results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`)
          }
        }

        infoLog(`胜率查询完成`)
        
        // 撤回等待消息
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId)
            debugLog(`撤回等待消息: ${waitingMessageId}`)
          } catch (e) {
            debugLog(`撤回等待消息失败: ${e}`)
          }
        }

        // 发送结果 - 分别发送，避免一个失败影响另一个
        const responses: string[] = []
        
        if (textOutput) {
          try {
            await session?.send(textOutput)
            responses.push('文本信息发送成功')
          } catch (e) {
            warnLog('文本信息发送失败:', e)
            responses.push('文本信息发送失败')
          }
        }
        
        if (screenshotBuffer) {
          try {
            await session?.send(`📸 胜率详情截图：`)
            await session?.send(h.image(screenshotBuffer, 'image/png'))
            responses.push('截图发送成功')
          } catch (e) {
            warnLog('截图发送失败:', e)
            responses.push('截图发送失败')
          }
        }
        
        if (responses.length === 0) {
          if (results.errors.length > 0) {
            return `查询失败，原因如下：\n- ${results.errors.join('\n- ')}`;
          } else {
            return '查询完成但没有可显示的内容';
          }
        }
        
        // 如果只有部分失败，在日志中记录
        if (results.errors.length > 0) {
          warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
        }

        return // 已经分别发送了，不需要return
        
      } catch (e: any) {
        warnLog('胜率查询失败:', e)
        
        if (String(e?.message).includes('登录')) {
          return '查询失败：需要登录权限。请检查Cookie设置。'
        }
        
        if (String(e?.message).includes('Cookie')) {
          return '胜率查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
        }
        if (String(e?.message).includes('puppeteer')) {
          return '截图功能不可用：需要安装 puppeteer 插件。'
        }
        return `胜率查询失败：${e?.message || '未知错误'}`
      }
    })

  // 战斗记录查询命令
  ctx.command('战斗记录 [param:text]', '查询 SF6 战斗记录')
    .example('战斗记录 1234567890')
    .example('战斗记录 @用户')
    .action(async ({ session }, param) => {
      // 使用新的参数解析函数
      const { playerId: id, targetInfo } = await parseQueryParam(session, param)

      if (!id) {
        if (param && param.trim()) {
          // 有参数但解析失败
          if (session?.elements?.some((el: any) => el.type === 'at')) {
            return '该用户还未绑定街霸6玩家ID。请提醒其使用：绑定ID <玩家ID>'
          } else {
            return '参数格式错误。请使用：战斗记录 <玩家ID> 或 战斗记录 @用户'
          }
        } else {
          // 没有参数且当前用户也没绑定
          return '未绑定玩家ID。请先使用：绑定ID <玩家ID>'
        }
      }
      if (!/^\d{5,}$/.test(id)) return '玩家ID格式错误，应该是5位以上的数字。'

      const userId = session?.userId || 'unknown'
      const cooldownKey = `battlelog:${userId}:${id}`

      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      // 自动登录检查
      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        infoLog(`开始查询战斗记录: ${id}`)

        // 显示等待消息
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          const waitingMessage = await session?.send(`🔍 正在查询战斗记录，请稍候...${targetInfo}`)
          if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
            waitingMessageId = waitingMessage[0]
            debugLog(`显示等待消息: ${waitingMessageId}`)
          }
        }

        let screenshotBuffer: Buffer | undefined
        let errorMessage = ''

        // 处理截图
        try {
          debugLog('开始获取战斗记录截图')
          screenshotBuffer = await takeBattlelogScreenshot(id)
          debugLog('战斗记录截图已准备')
        } catch (e: any) {
          warnLog('战斗记录截图获取失败:', e)
          errorMessage = `截图获取失败: ${e?.message || '未知错误'}`
        }

        infoLog(`战斗记录查询完成`)
        
        // 撤回等待消息
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId)
            debugLog(`撤回等待消息: ${waitingMessageId}`)
          } catch (e) {
            debugLog(`撤回等待消息失败: ${e}`)
          }
        }

        // 发送结果
        if (screenshotBuffer) {
          try {
            await session?.send(`📸 战斗记录截图：`)
            await session?.send(h.image(screenshotBuffer, 'image/png'))
            return // 成功发送截图
          } catch (e) {
            warnLog('截图发送失败:', e)
            return '截图发送失败'
          }
        } else {
          return errorMessage || '查询失败，无法获取战斗记录截图'
        }
        
      } catch (e: any) {
        warnLog('战斗记录查询失败:', e)
        
        if (String(e?.message).includes('登录')) {
          return '查询失败：需要登录权限。请检查Cookie设置。'
        }
        
        if (String(e?.message).includes('Cookie')) {
          return '战斗记录查询失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
        }
        if (String(e?.message).includes('puppeteer')) {
          return '截图功能不可用：需要安装 puppeteer 插件。'
        }
        return `战斗记录查询失败：${e?.message || '未知错误'}`
      }
    })

  // 玩家搜索命令
  ctx.command('玩家搜索 <...args>', '搜索 SF6 玩家')
    .example('玩家搜索 幻想童話')
    .action(async ({ session }, ...args) => {
      const rawInput = args.join(' ')
      if (!rawInput) return '用法：玩家搜索 <玩家名称>\n例如：玩家搜索 幻想童話'

      // 去除所有空格字符
      let name = rawInput.trim().replace(/\s+/g, '')

      if (name.length === 0) {
        return '玩家名称不能为空，且不允许仅使用空格。'
      }

      // 只拦截控制字符（换行、空字节等），其他特殊符号原样传递给搜索
      if (/[\x00-\x1f\x7f]/.test(name)) {
        return '玩家名称包含无效控制字符，请检查后重试。'
      }
      const userId = session?.userId || 'unknown'
      const cooldownKey = `search:${userId}:${name}`
      
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      // 自动登录检查
      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return '自动登录失败，请检查配置或稍后重试。您也可以尝试手动运行 `SF6登录`。';
        } else {
          return '需要有效登录 Cookie。请先在配置中设置 Cookie 或 CAPCOM 账号信息。';
        }
      }

      try {
        infoLog(`开始搜索玩家: ${name}`)
        
        // 显示等待消息
        let waitingMessageId: string | undefined
        if (SHOW_WAITING_MESSAGE) {
          const waitingMessage = await session?.send(`🔍 正在搜索玩家 "${name}"，请稍候...`)
          if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
            waitingMessageId = waitingMessage[0]
            debugLog(`显示等待消息: ${waitingMessageId}`)
          }
        }

        // 分别处理文本和截图，避免一个失败影响另一个
        const results: { text?: PlayerSearchResult[]; screenshot?: Buffer; errors: string[] } = { errors: [] }

        // 处理文本输出
        if (config.enableTextOutput) {
          try {
            debugLog('开始获取搜索结果数据')
            results.text = await getPlayerSearchData(name)
            debugLog(`搜索结果数据已准备，共 ${results.text.length} 个结果`)
          } catch (e: any) {
            warnLog('搜索结果获取失败:', e)
            results.errors.push(`文本查询失败: ${e?.message || '未知错误'}`)
          }
        }

        // 处理截图输出
        if (config.enableScreenshotOutput) {
          try {
            debugLog('开始获取搜索结果截图')
            results.screenshot = await takePlayerSearchScreenshot(name)
            debugLog('搜索结果截图已准备')
          } catch (e: any) {
            warnLog('搜索截图获取失败:', e)
            results.errors.push(`截图获取失败: ${e?.message || '未知错误'}`)
          }
        }

        infoLog(`玩家搜索完成`)
        
        // 撤回等待消息
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId)
            debugLog(`撤回等待消息: ${waitingMessageId}`)
          } catch (e) {
            debugLog(`撤回等待消息失败: ${e}`)
          }
        }

        // 发送结果 - 分别发送，避免一个失败影响另一个
        const responses: string[] = []
        
        if (results.text && results.text.length > 0) {
          try {
            if (config.enableForwardMessage && results.text.length > 1 && ['qq', 'onebot'].includes(session?.platform ?? '')) {
              // 使用合并转发发送多个玩家结果
              const contentNodes = [
                h.text(`🔍 搜索到 ${results.text.length} 个玩家：`),
                ...results.text.map((player, index) => 
                  h.text(`${index + 1}. ${player.playerName}\nID: ${player.playerId}\n链接: ${player.url}`)
                )
              ]
              
              await session?.send(h('figure', {}, contentNodes))
              responses.push('合并转发消息')
            } else {
              // 普通消息发送
              const header = `🔍 搜索到 ${results.text.length} 个玩家：`
              const lines = results.text.map((player, index) => {
                return `${index + 1}. ${player.playerName}\n   ID: ${player.playerId}\n   链接: ${player.url}`
              })
              const fullText = [header, '', ...lines].join('\n')

              // 分段发送，避免过长被平台截断
              const chunks: string[] = []
              const maxLen = 3500
              let start = 0
              while (start < fullText.length) {
                chunks.push(fullText.slice(start, start + maxLen))
                start += maxLen
              }
              for (const chunk of chunks) {
                await session?.send(chunk)
              }
              responses.push('文本信息')
            }
          } catch (e) {
            warnLog('文本发送失败:', e)
            responses.push('文本发送失败')
          }
        } else if (config.enableTextOutput && (!results.text || results.text.length === 0)) {
          try {
            await session?.send(`未找到名称包含 "${name}" 的玩家`)
            responses.push('搜索结果为空')
          } catch (e) {
            warnLog('搜索结果发送失败:', e)
          }
        }
        
        if (results.screenshot) {
          try {
            await session?.send(`📸 搜索结果截图：`)
            await session?.send(h.image(results.screenshot, 'image/png'))
            responses.push('截图')
          } catch (e) {
            warnLog('截图发送失败:', e)
            responses.push('截图发送失败')
          }
        }
        
        if (responses.length === 0) {
          if (results.errors.length > 0) {
            return `搜索失败，原因如下：\n- ${results.errors.join('\n- ')}`;
          } else {
            return '搜索完成但没有可显示的内容';
          }
        }
        
        // 如果只有部分失败，在日志中记录
        if (results.errors.length > 0) {
          warnLog(`部分查询功能失败: ${results.errors.join(', ')}`);
        }

        return // 已经分别发送了，不需要return
        
      } catch (e: any) {
        warnLog('搜索失败:', e?.message)
        
        if (String(e?.message).includes('Cookie')) {
          return '搜索失败：需要有效登录 Cookie。请检查配置中的Cookie设置。'
        }
        if (String(e?.message).includes('puppeteer')) {
          return '截图功能不可用：需要安装 puppeteer 插件。'
        }
        return `搜索失败：${e?.message || '未知错误'}`
      }
    })

  // ─── goodgamewiki 命令 ───

  // 网页截图命令
  ctx.command('网页截图 <...args>', '截取任意网页的全页截图')
    .example('网页截图 https://example.com')
    .action(async ({ session }, ...args) => {
      const url = args.join(' ').trim()
      if (!url) return '用法：网页截图 <网址>\n例如：网页截图 https://example.com'

      // 校验 URL
      let normalizedUrl = url
      if (!/^https?:\/\//i.test(normalizedUrl)) {
        normalizedUrl = 'https://' + normalizedUrl
      }
      try {
        new URL(normalizedUrl)
      } catch {
        return '请提供有效的网址（需以 http:// 或 https:// 开头）'
      }

      if (!ctx.puppeteer) {
        return '截图功能不可用：需要安装 puppeteer 插件。'
      }

      const userId = session?.userId || 'unknown'
      const urlHash = normalizedUrl.slice(0, 60)
      const cooldownKey = `webpage:${userId}:${urlHash}`

      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      try {
        infoLog(`网页截图请求: ${normalizedUrl}`)
        const waiting = await session?.send('📸 正在截取网页，请稍候...')

        const screenshot = await takeWebpageScreenshot(normalizedUrl)

        // 清理等待消息
        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        await session?.send(`📸 网页截图：${normalizedUrl}`)
        await session?.send(h.image(screenshot, 'image/png'))
      } catch (e: any) {
        warnLog('网页截图失败:', e)
        if (String(e?.message).includes('puppeteer')) {
          return '截图功能不可用：需要安装 puppeteer 插件。'
        }
        return `网页截图失败：${e?.message || '未知错误'}`
      }
    })

  // 帧数查询命令
  ctx.command('帧数查询 [param:text]', '查询 SF6 角色帧数表')
    .example('帧数查询 隆')
    .example('帧数查询 https://goodgamewiki.com/content/63c4f2ba253fc792a2a22ce2')
    .action(async ({ session }, param) => {
      if (!param) return '用法：帧数查询 <角色名或URL>\n例如：帧数查询 隆\n      帧数查询 https://goodgamewiki.com/content/xxx'

      const userId = session?.userId || 'unknown'
      let url: string

      // 判断是角色名还是 URL
      if (/^https?:\/\//i.test(param.trim()) || /goodgamewiki\.com/i.test(param.trim())) {
        // URL 输入
        url = param.trim()
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url
        try { new URL(url) } catch { return 'URL 格式不正确，请检查后重试。' }
      } else {
        // 角色名输入 → 查映射表
        const name = param.trim()
        // 合并内置默认映射和用户配置
        const mergedMap = { ...DEFAULT_FRAME_DATA_MAP, ...(config.frameDataUrls || {}) }
        const found = mergedMap[name]
        if (!found) {
          // 模糊搜索
          const fuzzyKey = Object.keys(mergedMap).find(k => k.includes(name) || name.includes(k))
          if (fuzzyKey) {
            url = mergedMap[fuzzyKey]
            debugLog(`模糊匹配角色: "${name}" → "${fuzzyKey}"`)
          } else {
            return `未找到角色「${name}」的帧数数据。\n请直接提供 goodgamewiki 的 URL，或使用「刷新帧数映射」命令更新映射表。`
          }
        } else {
          url = found
        }
      }

      if (!ctx.puppeteer) {
        return '截图功能不可用：需要安装 puppeteer 插件。'
      }

      const cooldownKey = `framedata:${userId}:${extractContentId(url) || url.slice(0, 40)}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      try {
        infoLog(`帧数查询: ${url}`)

        // 先获取元数据
        let meta: { title: string; contentId: string; version?: string } | null = null
        try {
          meta = await fetchFrameDataMeta(url)
        } catch {}

        const waiting = await session?.send('🔍 正在查询帧数数据，请稍候...')

        // 截图
        let screenshotBuffer: Buffer | undefined
        let errorMessage = ''
        if (config.enableFrameDataScreenshot !== false) {
          try {
            screenshotBuffer = await takeFrameDataScreenshot(url)
          } catch (e: any) {
            warnLog('帧数截图获取失败:', e)
            errorMessage = `截图获取失败: ${e?.message || '未知错误'}`
          }
        }

        // 清理等待消息
        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        // 发送结果
        const textParts: string[] = []
        if (meta) {
          textParts.push(`📊 ${meta.title}`)
          textParts.push(`来源: ${url}`)
        } else {
          textParts.push(`📊 帧数数据`)
          textParts.push(`来源: ${url}`)
        }

        if (screenshotBuffer) {
          await session?.send(textParts.join('\n'))
          await session?.send(h.image(screenshotBuffer, 'image/png'))
        } else {
          textParts.push(errorMessage || '查询失败，无法获取帧数截图')
          return textParts.join('\n')
        }
      } catch (e: any) {
        warnLog('帧数查询失败:', e)
        if (String(e?.message).includes('puppeteer')) {
          return '截图功能不可用：需要安装 puppeteer 插件。'
        }
        return `帧数查询失败：${e?.message || '未知错误'}`
      }
    })

  // 刷新帧数映射命令
  ctx.command('刷新帧数映射', '自动爬取 goodgamewiki 的帧数表 URL 映射')
    .action(async ({ session }) => {
      if (!ctx.puppeteer) {
        return '爬取功能需要 puppeteer 插件，请先安装 koishi-plugin-puppeteer。'
      }

      try {
        const waiting = await session?.send('🕷️ 正在爬取 goodgamewiki 帧数表映射，这可能需要 30 秒...')

        const mapping = await crawlFrameDataUrls()

        // 清理等待消息
        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        if (Object.keys(mapping).length === 0) {
          return '⚠️ 爬取未发现任何帧数表映射。请确认网站可访问，或手动在配置中设置 frameDataUrls。'
        }

        // 更新运行时配置
        config.frameDataUrls = { ...config.frameDataUrls, ...mapping }

        const lines = Object.entries(mapping).map(([name, url]) => `  ${name}: ${url}`)
        infoLog(`帧数映射已更新，共 ${lines.length} 个条目`)
        return `✅ 帧数映射已更新，共发现 ${lines.length} 个条目：\n${lines.join('\n')}\n\n请在插件配置 → frameDataUrls 中查看和编辑。`
      } catch (e: any) {
        warnLog('爬取帧数映射失败:', e)
        return `爬取失败：${e?.message || '未知错误'}`
      }
    })

  // 招式列表命令
  ctx.command('招式列表 <...args>', '查看 SF6 角色的招式列表')
    .example('招式列表 隆')
    .action(async ({ session }, ...args) => {
      const rawInput = args.join(' ')
      const charName = rawInput.trim()
      if (!charName) return '用法：招式列表 <角色名>\n例如：招式列表 隆'

      const name = charName
      const movesParam = DEFAULT_MOVES_PARAMS[name]
      if (!movesParam) {
        return `未找到角色「${name}」的招式数据。\n支持的角色：${Object.keys(DEFAULT_MOVES_PARAMS).join('、')}`
      }

      if (!ctx.puppeteer) {
        return '此功能需要 puppeteer 插件。'
      }

      const userId = session?.userId || 'unknown'
      const cooldownKey = `movelist:${userId}:${name}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      try {
        const waiting = await session?.send('🔍 正在获取招式列表，请稍候...')

        // 获取招式列表（同时查询 API 知道哪些招有媒体）
        const [moves, apiData] = await Promise.all([
          fetchMoveList(movesParam),
          fetchCharacterApiData(movesParam),
        ])

        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        if (moves.length === 0) {
          return `未能获取「${name}」的招式列表，请稍后重试。`
        }

        // 标记无媒体的招式
        const noMediaSet = new Set<string>()
        if (apiData) {
          apiData.forEach(m => { if (!m.gifs || m.gifs.length === 0) noMediaSet.add(m.numCmd) })
        }

        const lines = moves.map((m, i) => {
          const tag = noMediaSet.has(m) ? ' (无演示)' : ''
          return `[${i}] ${m}${tag}`
        })
        const noMediaCount = noMediaSet.size
        const tip = noMediaCount > 0 ? `\n⚠️ ${noMediaCount} 招无演示动画` : ''
        return `🎮 ${name} 招式列表（共 ${moves.length} 招）：\n${lines.join('\n')}${tip}\n\n使用「招式演示 ${name} <招式名>」查看招式动画`
      } catch (e: any) {
        warnLog('招式列表获取失败:', e)
        return `获取失败：${e?.message || '未知错误'}`
      }
    })

  // 招式演示命令
  ctx.command('招式演示 <...args>', '查看 SF6 角色招式演示动画')
    .example('招式演示 隆 5MP')
    .example('招式演示 肯 236P')
    .action(async ({ session }, ...args) => {
      const rawInput = args.join(' ')
      const parts = rawInput.trim().split(/\s+/)
      if (parts.length < 2) return '用法：招式演示 <角色名> <招式名>\n例如：招式演示 隆 5MP\n      招式演示 肯 236P'

      const name = parts[0]
      const move = parts.slice(1).join('')
      const movesParam = DEFAULT_MOVES_PARAMS[name]
      if (!movesParam) {
        return `未找到角色「${name}」的招式数据。`
      }

      if (!ctx.puppeteer) {
        return '此功能需要 puppeteer 插件。'
      }

      const userId = session?.userId || 'unknown'
      const cooldownKey = `movegif:${userId}:${name}:${move}`
      if (inCooldown(cooldownKey)) {
        return `查询太频繁，请稍后再试。（冷却时间：${COOLDOWN_SEC}秒）`
      }

      try {
        // 先查 API 确认有没有媒体，同时获取招式列表
        const [apiData, moves] = await Promise.all([
          fetchCharacterApiData(movesParam),
          fetchMoveList(movesParam),
        ])
        let moveIndex = moves.indexOf(move)

        // 模糊匹配
        if (moveIndex < 0) {
          const fuzzy = moves.findIndex(m =>
            m.replace(/\s+/g, '') === move.replace(/\s+/g, '') ||
            m.toLowerCase() === move.toLowerCase()
          )
          if (fuzzy >= 0) moveIndex = fuzzy
        }

        if (moveIndex < 0) {
          return `未找到招式「${move}」。\n${name} 的招式列表：${moves.join('、')}\n\n提示：使用「招式列表 ${name}」查看完整列表并复制招式名`
        }

        // 检查是否有媒体
        if (apiData && moveIndex < apiData.length) {
          const moveData = apiData[moveIndex]
          if (!moveData.gifs || moveData.gifs.length === 0) {
            return `⚠️「${name} ${move}」暂无演示动画（网站未提供）`
          }
        }

        const waiting = await session?.send(`🎬 正在获取 ${name} ${move} 的演示动画，请稍候...`)

        const media = await fetchMoveMedia(movesParam, moveIndex)

        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        if (!media) {
          return `未能获取「${name} ${move}」的演示动画，请稍后重试。`
        }

        const mimeType = media.type === 'gif' ? 'image/gif' : 'image/png'
        const label = media.type === 'gif' ? '🎬' : '🖼️'
        await session?.send(`${label} ${name} ${move}`)
        await session?.send(h.image(media.buffer, mimeType))
      } catch (e: any) {
        warnLog('招式演示获取失败:', e)
        return `获取失败：${e?.message || '未知错误'}`
      }
    })

  // 下载角色所有资源到本地磁盘
  async function downloadAllAssets(charName: string, force: boolean = false): Promise<{ success: number; fail: number; total: number }> {
    let success = 0, fail = 0

    // 1) 帧数表截图
    const frameUrl = DEFAULT_FRAME_DATA_MAP[charName]
    if (frameUrl) {
      try {
        if (force) {
          const contentId = extractContentId(frameUrl) || frameUrl
          framedataScreenshotCache.delete(`framedata:${contentId}`)
        }
        await takeFrameDataScreenshot(frameUrl)
        success++
      } catch (e) {
        warnLog(`${charName} 帧数截图下载失败:`, e)
        fail++
      }
    }

    // 2) 招式 GIF
    const movesParam = DEFAULT_MOVES_PARAMS[charName]
    if (movesParam) {
      try {
        const moves = await fetchMoveList(movesParam)
        for (let i = 0; i < moves.length; i++) {
          try {
            if (force) {
              moveGifCache.delete(`movegif:${movesParam}:${i}`)
            }
            const media = await fetchMoveMedia(movesParam, i)
            if (media) success++
            else fail++
          } catch {
            fail++
          }
        }
      } catch (e) {
        warnLog(`${charName} 招式列表获取失败:`, e)
        fail += 10
      }
    }

    return { success, fail, total: success + fail }
  }

  // 获取基础角色名列表（去重去别名）
  function getBaseCharNames(): string[] {
    const seen = new Set<string>()
    const result: string[] = []
    for (const name of Object.keys(DEFAULT_MOVES_PARAMS)) {
      // 跳过繁体别名（通过检查是否包含繁简差异字符）
      if (name.includes('麗') || name.includes('爾') || name.includes('傑') ||
          name.includes('瑪') || name.includes('達') || name.includes('蘭') ||
          name.includes('維') || name.includes('歷')) continue
      if (!seen.has(name)) {
        seen.add(name)
        result.push(name)
      }
    }
    return result.length > 0 ? result : Object.keys(DEFAULT_MOVES_PARAMS)
  }

  // 招式本地下载：批量下载帧数截图和招式 GIF 到本地磁盘
  ctx.command('招式本地下载 [角色名:text]', '预下载角色帧数表和招式GIF到本地，之后无需网络也能查询')
    .example('招式本地下载 隆')
    .example('招式本地下载     （下载全部角色）')
    .action(async ({ session }, charName) => {
      if (!ctx.puppeteer) return '此功能需要 puppeteer 插件。'

      let chars: string[]
      if (charName) {
        const name = charName.trim()
        if (!DEFAULT_MOVES_PARAMS[name] && !DEFAULT_FRAME_DATA_MAP[name]) {
          return `未找到角色「${name}」。支持的角色：${Object.keys(DEFAULT_MOVES_PARAMS).join('、')}`
        }
        chars = [name]
      } else {
        chars = getBaseCharNames()
      }

      const waiting = await session?.send(`🕷️ 正在下载 ${chars.length} 个角色的数据到本地，这可能需要几分钟...`)

      let totalSuccess = 0, totalFail = 0
      for (let idx = 0; idx < chars.length; idx++) {
        const name = chars[idx]
        await session?.send(`[${idx + 1}/${chars.length}] 正在下载 ${name} 的数据...`)
        const r = await downloadAllAssets(name, false)
        totalSuccess += r.success
        totalFail += r.fail
      }

      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
      }

      return `✅ 招式本地下载完成！\n成功: ${totalSuccess} 个文件\n失败: ${totalFail} 个\n\n数据已保存到本地磁盘，之后即使网站不可用也能正常查询。`
    })

  // 本地招式更新：强制从网站重新同步数据
  ctx.command('本地招式更新 [角色名:text]', '强制从网站重新同步招式数据（当网站有更新时使用）')
    .example('本地招式更新 隆')
    .example('本地招式更新     （更新全部角色）')
    .action(async ({ session }, charName) => {
      if (!ctx.puppeteer) return '此功能需要 puppeteer 插件。'

      let chars: string[]
      if (charName) {
        const name = charName.trim()
        if (!DEFAULT_MOVES_PARAMS[name] && !DEFAULT_FRAME_DATA_MAP[name]) {
          return `未找到角色「${name}」。`
        }
        chars = [name]
      } else {
        chars = getBaseCharNames()
      }

      const waiting = await session?.send(`🔄 正在重新同步 ${chars.length} 个角色的数据，强制从网站拉取...`)

      let totalSuccess = 0, totalFail = 0
      for (let idx = 0; idx < chars.length; idx++) {
        const name = chars[idx]
        await session?.send(`[${idx + 1}/${chars.length}] 正在更新 ${name} 的数据...`)

        const r = await downloadAllAssets(name, true)
        totalSuccess += r.success
        totalFail += r.fail
      }

      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
      }

      return `✅ 本地招式更新完成！\n成功: ${totalSuccess} 个文件\n失败: ${totalFail} 个\n\n所有数据已从网站重新同步到本地磁盘。`
    })

  // 手动登录命令
  ctx.command('SF6登录', '手动登录CAPCOM ID获取Cookie')
    .action(async ({ session }) => {
      if (!config.capcomEmail || !config.capcomPassword) {
        return '请先在插件配置中设置CAPCOM ID邮箱和密码'
      }

      if (loginInProgress) {
        return '登录正在进行中，请稍后再试'
      }

      // 如果之前有验证码状态，先清掉
      if (captchaState) {
        try { await captchaState.page.close() } catch {}
        captchaState = null
      }

      try {
        infoLog(`用户 ${session?.userId} 手动触发登录`)
        const waiting = await session?.send('🔄 正在尝试登录CAPCOM ID，请稍候...')

        const result = await performAutoLogin(true)

        // 撤回等待消息
        if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
          try { await session.bot.deleteMessage(session.channelId, waiting[0]) } catch {}
        }

        if (!result) {
          return '❌ 登录失败，请检查配置的邮箱密码是否正确，或稍后重试'
        }

        if ('needsTextCaptcha' in result) {
          await session?.send(h.image(result.screenshot, 'image/png'))
          return `⚠️ 检测到验证码，请查看上方截图。\n\n输入「SF6验证码 <验证码>」来完成登录（剩余 ${result.retries} 次机会）`
        }

        // 登录成功
        runtimeCookie = result.cookies
        saveCookieToDisk(runtimeCookie)
        return '✅ 登录成功，已获取新的Cookie（已自动保存，重启不丢）'
      } catch (e: any) {
        warnLog('手动登录失败:', e)
        return `登录失败：${e?.message || '未知错误'}`
      }
    })

  ctx.command('SF6验证码 <code>', '输入验证码完成登录')
    .action(async ({ session }, code) => {
      if (!captchaState) {
        return '当前没有待输入的验证码。请先使用「SF6登录」触发登录流程。'
      }
      if (!code?.trim()) {
        return '请输入验证码，格式：SF6验证码 <验证码>'
      }

      infoLog(`用户 ${session?.userId} 输入验证码: ${'*'.repeat(code.trim().length)}`)

      const result = await submitCaptchaCode(code.trim())

      if (!result) {
        if (!captchaState) {
          return '❌ 验证失败，验证码可能错误次数过多。请重新使用「SF6登录」。'
        }
        return '❌ 验证失败，验证码输入框可能已变更。请重新使用「SF6登录」。'
      }

      if ('cookies' in result) {
        runtimeCookie = result.cookies
        saveCookieToDisk(runtimeCookie)
        return '✅ 验证码正确，登录成功！Cookie 已更新（已自动保存，重启不丢）。'
      }

      if (result.retry) {
        await session?.send(h.image(result.screenshot, 'image/png'))
        return `❌ 验证码错误，请查看新的截图。剩余 ${result.retries} 次机会。\n输入「SF6验证码 <验证码>」重试。`
      }

      return '❌ 未知错误，请重试。'
    })

  ctx.command('SF6设置Cookie <cookie:text>', '手动设置 Cookie（手机友好，重启不丢）')
    .action(async ({ session }, cookie) => {
      if (!cookie?.trim()) {
        return '用法：SF6设置Cookie <cookie字符串>\n\n获取 Cookie 的方法见：\nhttps://github.com/SixFlowers/koishi-plugin-streetfighter6-search/blob/main/tools/cookie-extractor.html'
      }
      // 清理之前的验证码状态和登录页面
      if (captchaState) { try { await captchaState.page.close() } catch {}; captchaState = null }
      if (loginPage) { try { await loginPage.close() } catch {}; loginPage = null }
      const trimmed = cookie.trim()
      runtimeCookie = trimmed
      saveCookieToDisk(trimmed)
      infoLog(`用户 ${session?.userId} 手动设置 Cookie，长度: ${trimmed.length}`)
      return `✅ Cookie 已设置并保存到磁盘（长度: ${trimmed.length} 字符），重启不丢。`
    })

  // 检查登录状态
  ctx.command('SF6状态', '检查当前登录状态')
    .action(async ({ session }) => {
      const status: string[] = []

      // Cookie状态
      if (runtimeCookie) {
        status.push(`✅ Cookie状态：已设置 (${redactCookie(runtimeCookie)})`)
      } else {
        status.push('❌ Cookie状态：未设置')
      }

      // 自动登录配置状态
      if (config.capcomEmail && config.capcomPassword) {
        status.push(`✅ 自动登录：已配置 (${config.capcomEmail.replace(/^(.{3}).*(@.*)$/, '$1***$2')})`)
      } else {
        status.push('❌ 自动登录：未配置')
      }

      // 登录状态
      if (loginInProgress) {
        status.push('🔄 登录状态：登录中')
      } else if (lastLoginAttempt) {
        const timeSinceLogin = Math.floor((Date.now() - lastLoginAttempt) / 60000)
        status.push(`⏰ 上次登录：${timeSinceLogin}分钟前`)
      } else {
        status.push('⭕ 登录状态：未登录')
      }

      // Puppeteer服务状态
      if (ctx.puppeteer) {
        status.push('✅ Puppeteer：可用')
      } else {
        status.push('❌ Puppeteer：不可用 (需要安装 koishi-plugin-puppeteer)')
      }

      return `🔍 Street Fighter 6 插件状态：\n\n${status.join('\n')}`
    })

  // 清除Cookie — 彻底清理页面、Cookie、缓存、验证码状态
  ctx.command('SF6清除', '清除当前Cookie及所有登录状态')
    .action(async ({ session }) => {
      // 关闭登录页面
      if (loginPage) {
        // 先尝试清除浏览器级别的缓存
        try {
          const cdp = await loginPage.createCDPSession()
          await cdp.send('Network.clearBrowserCookies')
          await cdp.send('Network.clearBrowserCache')
        } catch {}
        try { await loginPage.close() } catch {}
        loginPage = null
      }
      // 关闭验证码页面
      if (captchaState) {
        try { await captchaState.page.close() } catch {}
        captchaState = null
      }
      // 清内存
      runtimeCookie = ''
      lastLoginAttempt = 0
      // 清磁盘
      try { if (existsSync(COOKIE_FILE)) writeFileSync(COOKIE_FILE, '', 'utf8') } catch {}
      infoLog(`用户 ${session?.userId} 手动清除所有登录状态（页面+缓存+Cookie）`)
      return '✅ 已彻底清除：浏览器页面已关闭、缓存已清理、Cookie 已删除（内存+磁盘）。\n下次 SF6登录 将是全新会话。'
    })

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
帧数查询 [角色名|URL]  --查询街霸6角色帧数表
招式列表 [角色名]  --查看角色招式列表
招式演示 [角色名] [招式名]  --查看角色招式演示动画
招式本地下载 [角色名]  --预下载角色数据到本地磁盘(网崩了也能查)
本地招式更新 [角色名]  --强制从网站重新同步本地数据
刷新帧数映射  --自动爬取goodgamewiki帧数表URL映射
网页截图 [URL]  --截取任意网页的全页截图
如果出现登录失败，请使用sf6登录重新登录
以上[uid]均为选填参数，不填则使用绑定的uid
如果遇到bug可以反馈给我,虽然我也不一定会修qwq`
    })

  // 资源回收
  ctx.on('dispose', () => {
    rankCache.clear()
    screenshotCache.clear()
    winRateCache.clear()
    winRateScreenshotCache.clear()
    battlelogScreenshotCache.clear()
    playerSearchCache.clear()
    playerSearchScreenshotCache.clear()
    webpageScreenshotCache.clear()
    framedataScreenshotCache.clear()
    framedataMetaCache.clear()
    moveListCache.clear()
    moveGifCache.clear()
    cooldownMap.clear()
  })
}