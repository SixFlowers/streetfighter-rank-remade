/* Built with esbuild — koishi and its modules are external peer dependencies */
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  Config: () => Config,
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_koishi = require("koishi");
var import_fs = require("fs");
var import_path = require("path");
var name = "streetfighter6-search";
var inject = ["puppeteer", "database"];
var Config = import_koishi.Schema.intersect([
  import_koishi.Schema.object({
    // 网站连接配置
    baseUrl: import_koishi.Schema.string().default("https://www.streetfighter.com/6/buckler").description("Buckler \u7F51\u7AD9\u57FA\u7840\u5730\u5740"),
    locale: import_koishi.Schema.union([
      import_koishi.Schema.const("zh-hans").description("\u7B80\u4F53\u4E2D\u6587"),
      import_koishi.Schema.const("zh-hant").description("\u7E41\u9AD4\u4E2D\u6587"),
      import_koishi.Schema.const("en-us").description("English"),
      import_koishi.Schema.const("ja-jp").description("\u65E5\u672C\u8A9E"),
      import_koishi.Schema.const("ko-kr").description("\uD55C\uAD6D\uC5B4")
    ]).default("zh-hans").description("\u9875\u9762\u8BED\u8A00"),
    userAgent: import_koishi.Schema.string().default("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36").description("\u6D4F\u89C8\u5668\u6807\u8BC6"),
    cookie: import_koishi.Schema.string().role("secret").description("\u624B\u52A8\u8BBE\u7F6E\u7684\u767B\u5F55 Cookie\uFF08\u5982\u914D\u7F6E\u4E86\u81EA\u52A8\u767B\u5F55\u5219\u4F18\u5148\u4F7F\u7528\u81EA\u52A8\u767B\u5F55\uFF09")
  }).description("\u7F51\u7AD9\u8FDE\u63A5\u914D\u7F6E"),
  import_koishi.Schema.object({
    // 自动登录配置
    capcomEmail: import_koishi.Schema.string().role("secret").description("CAPCOM ID \u90AE\u7BB1\uFF08\u914D\u7F6E\u540E\u5C06\u81EA\u52A8\u767B\u5F55\u83B7\u53D6Cookie\uFF09"),
    capcomPassword: import_koishi.Schema.string().role("secret").description("CAPCOM ID \u5BC6\u7801"),
    cookieRefreshInterval: import_koishi.Schema.number().default(0).description("\u81EA\u52A8\u5237\u65B0 Cookie \u7684\u65F6\u95F4\u95F4\u9694\uFF08\u5C0F\u65F6\uFF09\uFF0C\u8BBE\u7F6E\u4E3A 0 \u5219\u7981\u7528\u81EA\u52A8\u5237\u65B0\u3002")
  }).description("\u81EA\u52A8\u767B\u5F55\u914D\u7F6E"),
  import_koishi.Schema.object({
    // 功能开关
    enableTextOutput: import_koishi.Schema.boolean().default(true).description("\u542F\u7528\u6587\u672C\u4FE1\u606F\u8F93\u51FA"),
    enableScreenshotOutput: import_koishi.Schema.boolean().default(true).description("\u542F\u7528\u622A\u56FE\u8F93\u51FA"),
    enableForwardMessage: import_koishi.Schema.boolean().default(false).description("\u542F\u7528\u5408\u5E76\u8F6C\u53D1\u6D88\u606F\uFF08\u73A9\u5BB6\u641C\u7D22\u7ED3\u679C\uFF09")
  }).description("\u529F\u80FD\u5F00\u5173"),
  import_koishi.Schema.object({
    // 帧数查询配置
    frameDataUrls: import_koishi.Schema.dict(import_koishi.Schema.string()).default({}).description("\u89D2\u8272\u540D\u2192goodgamewiki URL \u7684\u6620\u5C04\u8868\uFF0C\u7531\u300C\u5237\u65B0\u5E27\u6570\u6620\u5C04\u300D\u547D\u4EE4\u81EA\u52A8\u586B\u5145\uFF0C\u4E5F\u53EF\u624B\u52A8\u7F16\u8F91"),
    enableFrameDataScreenshot: import_koishi.Schema.boolean().default(true).description("\u542F\u7528\u5E27\u6570\u67E5\u8BE2\u622A\u56FE\u8F93\u51FA"),
    enableWebpageScreenshot: import_koishi.Schema.boolean().default(true).description("\u542F\u7528\u7F51\u9875\u622A\u56FE\u547D\u4EE4")
  }).description("\u5E27\u6570\u67E5\u8BE2\u914D\u7F6E"),
  import_koishi.Schema.object({
    // 调试选项
    debug: import_koishi.Schema.boolean().default(false).description("\u8F93\u51FA\u8BE6\u7EC6\u8C03\u8BD5\u65E5\u5FD7")
  }).description("\u8C03\u8BD5\u9009\u9879")
]).description("Street Fighter 6 \u73A9\u5BB6\u4FE1\u606F\u67E5\u8BE2\u63D2\u4EF6");
var logger = new import_koishi.Logger("streetfighter6-rank");
var SimpleCache = class {
  constructor(ttlSec) {
    this.ttlSec = ttlSec;
  }
  static {
    __name(this, "SimpleCache");
  }
  store = /* @__PURE__ */ new Map();
  get(key) {
    const item = this.store.get(key);
    if (!item) return;
    if (Date.now() > item.expires) {
      this.store.delete(key);
      return;
    }
    return item.value;
  }
  set(key, value) {
    this.store.set(key, { value, expires: Date.now() + this.ttlSec * 1e3 });
  }
  clear() {
    this.store.clear();
  }
  delete(key) {
    this.store.delete(key);
  }
};
var DiskCache = class {
  static {
    __name(this, "DiskCache");
  }
  dir;
  constructor(dir) {
    this.dir = dir;
    if (!(0, import_fs.existsSync)(dir)) (0, import_fs.mkdirSync)(dir, { recursive: true });
  }
  safeKey(key) {
    return Buffer.from(key).toString("base64url");
  }
  get(key) {
    try {
      const file = (0, import_path.join)(this.dir, this.safeKey(key));
      if ((0, import_fs.existsSync)(file)) return (0, import_fs.readFileSync)(file);
      return null;
    } catch {
      return null;
    }
  }
  set(key, data) {
    try {
      (0, import_fs.writeFileSync)((0, import_path.join)(this.dir, this.safeKey(key)), data);
    } catch {
    }
  }
  clear() {
  }
};
function redactCookie(c) {
  if (!c) return "";
  const n = Math.min(8, Math.floor(c.length / 4));
  return c.slice(0, n) + "\u2026" + c.slice(-n);
}
__name(redactCookie, "redactCookie");
function apply(ctx, config) {
  const log = logger;
  try {
    ctx.model.extend("streetfighter6_binding", {
      id: "unsigned",
      userId: "string",
      playerId: "string"
    }, {
      primary: "id",
      autoInc: true
    });
  } catch (e) {
    log.warn("\u6570\u636E\u5E93\u670D\u52A1\u4E0D\u53EF\u7528\uFF0C\u73A9\u5BB6ID\u7ED1\u5B9A\u529F\u80FD\u5C06\u65E0\u6CD5\u4F7F\u7528\u3002\u8BF7\u5B89\u88C5\u6570\u636E\u5E93\u63D2\u4EF6\uFF08\u5982 database-sqlite\uFF09\u3002");
  }
  const CACHE_TTL = 600;
  const HTTP_TIMEOUT = 15e3;
  const COOLDOWN_SEC = 5;
  const SHOW_WAITING_MESSAGE = true;
  const DATA_DIR = (0, import_path.resolve)(ctx.baseDir || process.cwd(), "data", "streetfighter6-rank");
  const COOKIE_FILE = (0, import_path.join)(DATA_DIR, "cookie.txt");
  let runtimeCookie = (config.cookie?.trim() || "").trim();
  if (!runtimeCookie) {
    try {
      if ((0, import_fs.existsSync)(COOKIE_FILE)) {
        runtimeCookie = (0, import_fs.readFileSync)(COOKIE_FILE, "utf8").trim();
        if (runtimeCookie) infoLog("\u4ECE\u78C1\u76D8\u52A0\u8F7D\u4E0A\u6B21\u4FDD\u5B58\u7684 Cookie");
      }
    } catch {
      runtimeCookie = "";
    }
  }
  function saveCookieToDisk(cookie) {
    try {
      if (!(0, import_fs.existsSync)(DATA_DIR)) (0, import_fs.mkdirSync)(DATA_DIR, { recursive: true });
      (0, import_fs.writeFileSync)(COOKIE_FILE, cookie, "utf8");
      debugLog("Cookie \u5DF2\u6301\u4E45\u5316\u5230\u78C1\u76D8");
    } catch (e) {
      warnLog("\u6301\u4E45\u5316 Cookie \u5931\u8D25:", e?.message);
    }
  }
  __name(saveCookieToDisk, "saveCookieToDisk");
  let loginInProgress = false;
  let loginPage = null;
  let captchaState = null;
  let lastLoginAttempt = 0;
  const LOGIN_RETRY_INTERVAL = 3e5;
  const DEFAULT_FRAME_DATA_MAP = {
    "\u9686": "https://goodgamewiki.com/content/63c4f2ba253fc792a2a22ce2",
    "\u80AF": "https://goodgamewiki.com/content/636c7b20f952c9162ac81ce2",
    "\u6625\u9E97": "https://goodgamewiki.com/content/63a95f21da46acffecc69910",
    "\u6625\u4E3D": "https://goodgamewiki.com/content/63a95f21da46acffecc69910",
    "\u91D1\u67CF\u8389": "https://goodgamewiki.com/content/636768db456bdc91349ac379",
    "\u5362\u514B": "https://goodgamewiki.com/content/642299cb59e24aa7dd70292b",
    "\u5091\u7C73": "https://goodgamewiki.com/content/6423bb4559e24aa7dd7029b2",
    "\u6770\u7C73": "https://goodgamewiki.com/content/6423bb4559e24aa7dd7029b2",
    "\u53E4\u70C8": "https://goodgamewiki.com/content/6423ea8d59e24aa7dd702a06",
    "\u84CB\u723E": "https://goodgamewiki.com/content/6423ea8d59e24aa7dd702a06",
    "\u6731\u8389": "https://goodgamewiki.com/content/642513a559e24aa7dd702ab9",
    "\u86DB\u4FD0": "https://goodgamewiki.com/content/642513a559e24aa7dd702ab9",
    "\u5609\u7C73": "https://goodgamewiki.com/content/647e8096945eb73ffeba4a10",
    "\u5029\u54AA": "https://goodgamewiki.com/content/647e8096945eb73ffeba4a10",
    "\u746A\u9E97\u838E": "https://goodgamewiki.com/content/648077a2e4d71e98751273b1",
    "\u739B\u4E3D\u838E": "https://goodgamewiki.com/content/648077a2e4d71e98751273b1",
    "\u746A\u5102": "https://goodgamewiki.com/content/64848c846d3f6857ba10d960",
    "\u66FC\u4FAC": "https://goodgamewiki.com/content/64848c846d3f6857ba10d960",
    "JP": "https://goodgamewiki.com/content/64830c406d3f6857ba10d57a",
    "\u6851\u5409\u723E\u592B": "https://goodgamewiki.com/content/6483e2ea6d3f6857ba10d7b1",
    "\u6851\u5409\u5C14\u592B": "https://goodgamewiki.com/content/6483e2ea6d3f6857ba10d7b1",
    "\u8FEA\u5091": "https://goodgamewiki.com/content/6484245c6d3f6857ba10d86e",
    "\u8FEA\u6770": "https://goodgamewiki.com/content/6484245c6d3f6857ba10d86e",
    "\u9E97\u8389": "https://goodgamewiki.com/content/6486add56d3f6857ba114240",
    "\u4E3D\u8389": "https://goodgamewiki.com/content/6486add56d3f6857ba114240",
    "\u9054\u723E\u897F\u59C6": "https://goodgamewiki.com/content/6486b9656d3f6857ba1148df",
    "\u8FBE\u5C14\u897F\u59C6": "https://goodgamewiki.com/content/6486b9656d3f6857ba1148df",
    "\u672C\u7530": "https://goodgamewiki.com/content/6487dc9e6d3f6857ba1194f4",
    "\u5E03\u862D\u5361": "https://goodgamewiki.com/content/6487dcec6d3f6857ba11955a",
    "\u5E03\u5170\u5361": "https://goodgamewiki.com/content/6487dcec6d3f6857ba11955a",
    "\u62C9\u5E0C\u5FB7": "https://goodgamewiki.com/content/64be0fc2aa945e0ba978ba92",
    "\u963F\u9B3C": "https://goodgamewiki.com/content/6514d22eb52572b586ea09ab",
    "\u827E\u5FB7": "https://goodgamewiki.com/content/65debfa14779ad4c7ac3e37b",
    "\u611B\u5FB7": "https://goodgamewiki.com/content/65debfa14779ad4c7ac3e37b",
    "\u8C6A\u9B3C": "https://goodgamewiki.com/content/66506057ae31d8ed9ea9ccd6",
    "\u7DAD\u52A0": "https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e",
    "\u7EF4\u52A0": "https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e",
    "\u8C9D\u5361": "https://goodgamewiki.com/content/667bdb70f3d8b73807b54f9e",
    "\u7279\u745E": "https://goodgamewiki.com/content/66f26346d0a554e35706aa6b",
    "\u4E0D\u77E5\u706B\u821E": "https://goodgamewiki.com/content/67a35e677f20dd36ede0bfa0",
    "\u827E\u7433\u5A1C": "https://goodgamewiki.com/content/6843fa2402c01fc4199dbc11",
    "\u6C99\u52A0\u7279": "https://goodgamewiki.com/content/6892e4dad2f68822ad7c43e7",
    "\u6BD2\u86C7": "https://goodgamewiki.com/content/68ef842a1756454c5124a88d",
    "\u963F\u6B77\u514B\u65AF": "https://goodgamewiki.com/content/69be28c6f708300fc5619ae3",
    "\u963F\u5386\u514B\u65AF": "https://goodgamewiki.com/content/69be28c6f708300fc5619ae3"
  };
  const DEFAULT_MOVES_PARAMS = {
    "\u9686": "\u9686RYU",
    "\u80AF": "\u80AFKEN",
    "\u6625\u9E97": "\u6625\u4E3DCHU",
    "\u6625\u4E3D": "\u6625\u4E3DCHU",
    "\u91D1\u67CF\u8389": "\u91D1\u67CF\u8389KIM",
    "\u5362\u514B": "\u5362\u514BLUK",
    "\u5091\u7C73": "\u6770\u7C73JAM",
    "\u6770\u7C73": "\u6770\u7C73JAM",
    "\u53E4\u70C8": "\u9AA8\u88C2GUI",
    "\u84CB\u723E": "\u9AA8\u88C2GUI",
    "\u6731\u8389": "\u6731\u8389JUR",
    "\u86DB\u4FD0": "\u6731\u8389JUR",
    "\u5609\u7C73": "\u5609\u7C73CMY",
    "\u5029\u54AA": "\u5609\u7C73CMY",
    "\u746A\u9E97\u838E": "\u739B\u4E3D\u838EMRS",
    "\u739B\u4E3D\u838E": "\u739B\u4E3D\u838EMRS",
    "\u746A\u5102": "\u66FC\u4FACMAN",
    "\u66FC\u4FAC": "\u66FC\u4FACMAN",
    "JP": "\u7EA6\u7FF0JP",
    "\u6851\u5409\u723E\u592B": "\u6851\u5409\u5C14\u592BZGF",
    "\u6851\u5409\u5C14\u592B": "\u6851\u5409\u5C14\u592BZGF",
    "\u8FEA\u5091": "\u8FEA\u6770DJY",
    "\u8FEA\u6770": "\u8FEA\u6770DJY",
    "\u9E97\u8389": "\u4E3D\u8389LIL",
    "\u4E3D\u8389": "\u4E3D\u8389LIL",
    "\u9054\u723E\u897F\u59C6": "\u8FBE\u5C14\u897F\u59C6DSM",
    "\u8FBE\u5C14\u897F\u59C6": "\u8FBE\u5C14\u897F\u59C6DSM",
    "\u672C\u7530": "\u672C\u7530HND",
    "\u5E03\u862D\u5361": "\u5E03\u5170\u5361BLK",
    "\u5E03\u5170\u5361": "\u5E03\u5170\u5361BLK",
    "\u62C9\u5E0C\u5FB7": "\u62C9\u5E0C\u5FB7RSD",
    "\u963F\u9B3C": "\u963F\u9B3CAKI",
    "\u827E\u5FB7": "\u827E\u5FB7ED",
    "\u611B\u5FB7": "\u827E\u5FB7ED",
    "\u8C6A\u9B3C": "\u8C6A\u9B3CAKU",
    "\u7DAD\u52A0": "\u7EF4\u52A0VEG",
    "\u7EF4\u52A0": "\u7EF4\u52A0VEG",
    "\u8C9D\u5361": "\u7EF4\u52A0VEG",
    "\u7279\u745E": "\u7279\u745ETER",
    "\u4E0D\u77E5\u706B\u821E": "\u4E0D\u77E5\u706B\u821EMAI",
    "\u827E\u7433\u5A1C": "\u827E\u7433\u5A1CELN",
    "\u6C99\u52A0\u7279": "\u6C99\u52A0\u7279SGT",
    "\u6BD2\u86C7": "\u6BD2\u86C7VIP",
    "\u963F\u6B77\u514B\u65AF": "\u963F\u5386\u514B\u65AFALX",
    "\u963F\u5386\u514B\u65AF": "\u963F\u5386\u514B\u65AFALX"
  };
  const rankCache = new SimpleCache(CACHE_TTL);
  const screenshotCache = new SimpleCache(CACHE_TTL);
  const winRateCache = new SimpleCache(CACHE_TTL);
  const winRateScreenshotCache = new SimpleCache(CACHE_TTL);
  const leaguePointScreenshotCache = new SimpleCache(CACHE_TTL);
  const battlelogScreenshotCache = new SimpleCache(CACHE_TTL);
  const playerSearchCache = new SimpleCache(CACHE_TTL);
  const playerSearchScreenshotCache = new SimpleCache(CACHE_TTL);
  const webpageScreenshotCache = new SimpleCache(CACHE_TTL);
  const framedataScreenshotCache = new SimpleCache(CACHE_TTL);
  const framedataMetaCache = new SimpleCache(CACHE_TTL);
  const moveListCache = new SimpleCache(CACHE_TTL);
  const moveGifCache = new SimpleCache(CACHE_TTL);
  const cooldownMap = /* @__PURE__ */ new Map();
  const CACHE_DIR = (0, import_path.resolve)(ctx.baseDir || process.cwd(), "data", "streetfighter6-rank", "cache");
  const diskFrameScreenshot = new DiskCache((0, import_path.join)(CACHE_DIR, "framedata_screenshots"));
  const diskWebpageScreenshot = new DiskCache((0, import_path.join)(CACHE_DIR, "webpage_screenshots"));
  const diskMoveGif = new DiskCache((0, import_path.join)(CACHE_DIR, "move_gifs"));
  const diskMoveList = new DiskCache((0, import_path.join)(CACHE_DIR, "move_lists"));
  async function fetchWithDiskFallback(memCache, diskCache, key, fetcher, serialize, deserialize) {
    const memHit = memCache.get(key);
    if (memHit !== void 0) return memHit;
    try {
      const diskHit = diskCache.get(key);
      if (diskHit) {
        const value2 = deserialize(diskHit);
        memCache.set(key, value2);
        debugLog(`\u78C1\u76D8\u7F13\u5B58\u547D\u4E2D: ${key}`);
        return value2;
      }
    } catch {
    }
    const value = await fetcher();
    memCache.set(key, value);
    try {
      diskCache.set(key, serialize(value));
    } catch {
    }
    return value;
  }
  __name(fetchWithDiskFallback, "fetchWithDiskFallback");
  async function fetchBufferWithDiskFallback(memCache, diskCache, key, fetcher) {
    return fetchWithDiskFallback(
      memCache,
      diskCache,
      key,
      fetcher,
      (v) => v,
      (b) => b
    );
  }
  __name(fetchBufferWithDiskFallback, "fetchBufferWithDiskFallback");
  function debugLog(message, ...args) {
    if (config.debug) {
      log.info(`[DEBUG] ${message}`, ...args);
    }
  }
  __name(debugLog, "debugLog");
  function infoLog(message, ...args) {
    log.info(`[INFO] ${message}`, ...args);
  }
  __name(infoLog, "infoLog");
  function warnLog(message, ...args) {
    log.warn(`[WARN] ${message}`, ...args);
  }
  __name(warnLog, "warnLog");
  async function performAutoLogin(force = false) {
    if (!config.capcomEmail || !config.capcomPassword) {
      debugLog("\u672A\u914D\u7F6ECAPCOM\u767B\u5F55\u4FE1\u606F\uFF0C\u8DF3\u8FC7\u81EA\u52A8\u767B\u5F55");
      return null;
    }
    if (loginInProgress) {
      debugLog("\u767B\u5F55\u6B63\u5728\u8FDB\u884C\u4E2D\uFF0C\u8DF3\u8FC7\u91CD\u590D\u767B\u5F55");
      return null;
    }
    const now = Date.now();
    if (!force && lastLoginAttempt && now - lastLoginAttempt < LOGIN_RETRY_INTERVAL) {
      debugLog(`\u8DDD\u79BB\u4E0A\u6B21\u767B\u5F55\u5C1D\u8BD5\u4E0D\u8DB3${LOGIN_RETRY_INTERVAL / 6e4}\u5206\u949F\uFF0C\u8DF3\u8FC7\u767B\u5F55`);
      return null;
    }
    if (!ctx.puppeteer) {
      warnLog("\u81EA\u52A8\u767B\u5F55\u9700\u8981 puppeteer \u670D\u52A1\uFF0C\u8BF7\u5B89\u88C5 koishi-plugin-puppeteer");
      return null;
    }
    loginInProgress = true;
    lastLoginAttempt = now;
    infoLog("\u5F00\u59CB\u81EA\u52A8\u767B\u5F55 CAPCOM ID...");
    let page = await ctx.puppeteer.page();
    await page.setUserAgent(config.userAgent);
    await page.setViewport({ width: 1920, height: 1080 });
    try {
      const cdpSession = await page.createCDPSession();
      await cdpSession.send("Network.clearBrowserCookies");
      await cdpSession.send("Network.clearBrowserCache");
    } catch {
    }
    try {
      debugLog("\u5FEB\u901F\u68C0\u67E5\u4E3B\u9875\u767B\u5F55\u72B6\u6001...");
      await preSetConsentCookies(page);
      await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: "domcontentloaded", timeout: 3e4 });
      await new Promise((resolve2) => setTimeout(resolve2, 2e3));
      const mainPageHtml = await page.evaluate(() => document.documentElement.outerHTML);
      const isLoggedIn = !looksLikeLoginPage(mainPageHtml) && /profile\/\d+/.test(mainPageHtml);
      if (isLoggedIn) {
        debugLog("\u68C0\u6D4B\u5230\u5DF2\u767B\u5F55\u72B6\u6001\uFF0C\u5C1D\u8BD5\u9A8C\u8BC1Cookie\u6709\u6548\u6027...");
        const cookies2 = await page.cookies();
        const cookieString2 = cookies2.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
        if (cookieString2) {
          debugLog("\u5BFC\u822A\u5230 profile \u9875\u9762\uFF0C\u7B49\u5F85\u6392\u4F4D\u6570\u636E\u52A0\u8F7D\u4EE5\u786E\u8BA4\u767B\u5F55\u6709\u6548...");
          try {
            await page.goto(`${config.baseUrl}/${config.locale}/profile/3673694992`, { waitUntil: "domcontentloaded", timeout: 3e4 });
            let confirmedLoggedIn = false;
            try {
              await page.waitForSelector('[class*="character_character_status"], [class*="status_name"], [class*="character_name"]', { timeout: 15e3 });
            } catch {
              debugLog("\u7B49\u5F85\u6392\u4F4D\u6570\u636E\u5143\u7D20\u8D85\u65F6\uFF0CCookie \u53EF\u80FD\u65E0\u6548");
            }
            if (!confirmedLoggedIn) {
              const hasRealContent = await page.evaluate(() => {
                const el = document.querySelector('[class*="status_name"], [class*="character_name"]');
                if (!el) return false;
                const text = el.innerText?.trim() || "";
                return text.length >= 1 && !/^\s*$/.test(text);
              });
              if (!hasRealContent) {
                debugLog("\u6392\u4F4D\u6570\u636E\u5143\u7D20\u5B58\u5728\u4F46\u5185\u5BB9\u4E3A\u7A7A\uFF08\u7591\u4F3C\u9AA8\u67B6\u5C4F\uFF09\uFF0CCookie \u65E0\u6548");
              }
            }
            if (!confirmedLoggedIn) {
              const pageText = await page.evaluate(() => document.body.innerText);
              const isLoginPage = /登录\s*\/\s*注册|Sign\s*In|サインイン/.test(pageText);
              const isBotChallenge = /cloudflare|challenge|verify you are human|请完成以下验证|確認碼|验证码/.test(pageText.toLowerCase());
              if (isLoginPage) {
                debugLog("\u9875\u9762\u5305\u542B\u767B\u5F55/\u6CE8\u518C\u5165\u53E3\uFF0CCookie \u5DF2\u5931\u6548");
              } else if (isBotChallenge) {
                debugLog("\u68C0\u6D4B\u5230\u673A\u5668\u4EBA\u9A8C\u8BC1\uFF0C\u542F\u52A8\u6587\u5B57\u9A8C\u8BC1\u7801\u6D41\u7A0B...");
                const captchaScreenshot = await page.screenshot({ type: "png" });
                captchaState = { page, retries: 3, maxRetries: 3, loginCredentials: { email: config.capcomEmail, password: config.capcomPassword } };
                loginInProgress = false;
                return { needsTextCaptcha: true, screenshot: captchaScreenshot, retries: 3 };
              } else {
                confirmedLoggedIn = true;
              }
            }
            if (confirmedLoggedIn) {
              infoLog("\u767B\u5F55\u9A8C\u8BC1\u901A\u8FC7\uFF08\u5DF2\u786E\u8BA4\u9875\u9762\u5305\u542B\u771F\u5B9E\u6392\u4F4D\u6570\u636E\uFF09\uFF0C\u4FDD\u6301\u6D4F\u89C8\u5668 session \u5B58\u6D3B");
              await dismissPopups(page);
              loginInProgress = false;
              return { cookies: cookieString2, page };
            }
            debugLog("Cookie \u9A8C\u8BC1\u672A\u901A\u8FC7\uFF0C\u5173\u95ED\u5F53\u524D\u9875\u9762\uFF0C\u5F00\u65B0\u9875\u9762\u6267\u884C\u6807\u51C6\u767B\u5F55\u6D41\u7A0B...");
            try {
              await page.close();
            } catch {
            }
          } catch (e) {
            if (String(e?.message).includes("\u673A\u5668\u4EBA\u9A8C\u8BC1")) {
              loginInProgress = false;
              return null;
            }
            debugLog(`Cookie \u9A8C\u8BC1\u5BFC\u822A\u5931\u8D25 (${e?.message})\uFF0C\u5173\u95ED\u5F53\u524D\u9875\u9762\uFF0C\u5F00\u65B0\u9875\u9762\u6267\u884C\u6807\u51C6\u767B\u5F55\u6D41\u7A0B...`);
            try {
              await page.close();
            } catch {
            }
          }
        } else {
          debugLog("\u867D\u68C0\u6D4B\u5230\u767B\u5F55\u72B6\u6001\uFF0C\u4F46\u672A\u80FD\u83B7\u53D6\u5230\u6709\u6548Cookie\uFF0C\u7EE7\u7EED\u6267\u884C\u6807\u51C6\u767B\u5F55\u6D41\u7A0B...");
        }
      } else {
        debugLog("\u672A\u68C0\u6D4B\u5230\u767B\u5F55\u72B6\u6001\uFF0C\u6267\u884C\u6807\u51C6\u767B\u5F55\u6D41\u7A0B...");
      }
      let needNewPage = false;
      try {
        await page.url();
      } catch {
        needNewPage = true;
      }
      if (needNewPage) {
        debugLog("\u65E7\u9875\u9762\u5DF2\u5173\u95ED\uFF0C\u521B\u5EFA\u5168\u65B0\u6D4F\u89C8\u5668\u9875\u9762\u8FDB\u884C\u767B\u5F55");
      } else {
        debugLog("\u5173\u95ED\u5F53\u524D\u9875\u9762\uFF0C\u521B\u5EFA\u5168\u65B0\u65E0\u75D5\u9875\u9762\u8FDB\u884C\u767B\u5F55\uFF08\u9632\u6B62 bot \u6307\u7EB9\u7D2F\u79EF\uFF09");
        try {
          await page.close();
        } catch {
        }
        needNewPage = true;
      }
      if (needNewPage) {
        page = await ctx.puppeteer.page();
        await page.setUserAgent(config.userAgent);
        await page.setViewport({ width: 1920, height: 1080 });
        try {
          const cdpSession = await page.createCDPSession();
          await cdpSession.send("Network.clearBrowserCookies");
          await cdpSession.send("Network.clearBrowserCache");
        } catch {
        }
      }
      const loginUrl = `${config.baseUrl}/${config.locale}/auth/loginep?redirect_url=/`;
      debugLog(`\u76F4\u63A5\u8BBF\u95EE\u767B\u5F55\u9875\u9762: ${loginUrl}`);
      await page.goto(loginUrl, { waitUntil: "networkidle2", timeout: 12e4 });
      {
        const afterLoginRedirect = page.url();
        if (afterLoginRedirect.includes("status=login") || afterLoginRedirect.includes("streetfighter.com") && !afterLoginRedirect.includes("auth.cid.capcom.com") && !afterLoginRedirect.includes("/auth/")) {
          infoLog("\u767B\u5F55\u9875\u9762\u5DF2\u81EA\u52A8\u8DF3\u8F6C\u5230 Buckler \u4E3B\u9875\uFF08\u8BF4\u660E\u6B64\u524D\u5DF2\u767B\u5F55\uFF09\uFF0C\u76F4\u63A5\u83B7\u53D6 Cookie");
          const cookies2 = await page.cookies();
          const cookieString2 = cookies2.map((c) => `${c.name}=${c.value}`).join("; ");
          if (cookieString2) {
            infoLog("\u6210\u529F\u83B7\u53D6\u5DF2\u6709\u767B\u5F55 Cookie");
            loginInProgress = false;
            return { cookies: cookieString2, page };
          }
        }
      }
      debugLog("\u5206\u6790\u767B\u5F55\u9875\u9762\u7ED3\u6784...");
      const currentUrl = page.url();
      debugLog(`\u5F53\u524D\u9875\u9762URL: ${currentUrl}`);
      const pageContent = await page.evaluate(() => document.body.innerText.toLowerCase());
      debugLog(`\u9875\u9762\u5185\u5BB9\u5173\u952E\u8BCD: ${pageContent.substring(0, 200)}`);
      if (pageContent.includes("cookies") || pageContent.includes("cookie")) {
        debugLog("\u68C0\u6D4B\u5230Cookie\u63A5\u53D7\u754C\u9762\uFF0C\u5C1D\u8BD5\u70B9\u51FB\u63A5\u53D7\u6309\u94AE...");
        try {
          await page.waitForSelector("#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll", { timeout: 5e3 });
          const cookieBtn = await page.$("#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll");
          if (cookieBtn) {
            debugLog("\u627E\u5230Cookie\u540C\u610F\u6309\u94AE\uFF0C\u70B9\u51FB...");
            await cookieBtn.click();
            await new Promise((resolve2) => setTimeout(resolve2, 3e3));
            debugLog("Cookie\u540C\u610F\u5B8C\u6210");
          }
        } catch (e) {
          debugLog("Cookie\u6309\u94AE\u5904\u7406\u5931\u8D25\uFF0C\u5C1D\u8BD5\u7EE7\u7EED:", e);
        }
      }
      debugLog("\u7B49\u5F85\u767B\u5F55\u8868\u5355\u52A0\u8F7D...");
      let emailInput = null;
      try {
        debugLog('\u5BFB\u627E\u90AE\u7BB1\u8F93\u5165\u6846: input[type="email"]');
        await page.waitForSelector('input[type="email"]', { timeout: 1e4 });
        emailInput = await page.$('input[type="email"]');
        if (emailInput) {
          debugLog("\u6210\u529F\u627E\u5230\u90AE\u7BB1\u8F93\u5165\u6846");
        }
      } catch (e) {
        debugLog(`\u90AE\u7BB1\u8F93\u5165\u6846\u52A0\u8F7D\u5931\u8D25: ${e}`);
        throw new Error("\u65E0\u6CD5\u627E\u5230\u90AE\u7BB1\u8F93\u5165\u6846\uFF0C\u767B\u5F55\u9875\u9762\u53EF\u80FD\u672A\u6B63\u786E\u52A0\u8F7D");
      }
      if (!emailInput) {
        throw new Error("\u65E0\u6CD5\u627E\u5230\u90AE\u7BB1\u8F93\u5165\u6846");
      }
      let passwordInput = null;
      try {
        debugLog("\u5BFB\u627E\u5BC6\u7801\u8F93\u5165\u6846: .auth0-lock-input-block.auth0-lock-input-password input");
        passwordInput = await page.$(".auth0-lock-input-block.auth0-lock-input-password input");
        if (!passwordInput) {
          debugLog("\u5C1D\u8BD5\u5176\u4ED6\u5BC6\u7801\u8F93\u5165\u6846\u9009\u62E9\u5668...");
          passwordInput = await page.$('input[type="password"]');
        }
        if (passwordInput) {
          debugLog("\u6210\u529F\u627E\u5230\u5BC6\u7801\u8F93\u5165\u6846");
        }
      } catch (e) {
        debugLog(`\u5BC6\u7801\u8F93\u5165\u6846\u67E5\u627E\u5931\u8D25: ${e}`);
      }
      if (!passwordInput) {
        throw new Error("\u65E0\u6CD5\u627E\u5230\u5BC6\u7801\u8F93\u5165\u6846");
      }
      debugLog("\u586B\u5199\u767B\u5F55\u4FE1\u606F...");
      debugLog("\u5F00\u59CB\u586B\u5199\u90AE\u7BB1...");
      await emailInput.click();
      await new Promise((resolve2) => setTimeout(resolve2, 500));
      await emailInput.evaluate((el) => el.value = "");
      await new Promise((resolve2) => setTimeout(resolve2, 300));
      await emailInput.type(config.capcomEmail, { delay: 200 });
      await new Promise((resolve2) => setTimeout(resolve2, 500));
      const emailValue = await emailInput.evaluate((el) => el.value);
      debugLog(`\u90AE\u7BB1\u8F93\u5165\u9A8C\u8BC1: \u671F\u671B=${config.capcomEmail}, \u5B9E\u9645=${emailValue}`);
      if (emailValue !== config.capcomEmail) {
        debugLog("\u90AE\u7BB1\u8F93\u5165\u4E0D\u5B8C\u6574\uFF0C\u91CD\u65B0\u8F93\u5165...");
        await emailInput.evaluate((el) => el.value = "");
        await new Promise((resolve2) => setTimeout(resolve2, 300));
        await emailInput.type(config.capcomEmail, { delay: 300 });
        await new Promise((resolve2) => setTimeout(resolve2, 500));
        const emailValue2 = await emailInput.evaluate((el) => el.value);
        debugLog(`\u90AE\u7BB1\u4E8C\u6B21\u8F93\u5165\u9A8C\u8BC1: \u671F\u671B=${config.capcomEmail}, \u5B9E\u9645=${emailValue2}`);
      }
      debugLog("\u5F00\u59CB\u586B\u5199\u5BC6\u7801...");
      await passwordInput.click();
      await new Promise((resolve2) => setTimeout(resolve2, 500));
      await passwordInput.evaluate((el) => el.value = "");
      await new Promise((resolve2) => setTimeout(resolve2, 300));
      await passwordInput.type(config.capcomPassword, { delay: 200 });
      await new Promise((resolve2) => setTimeout(resolve2, 500));
      const passwordValue = await passwordInput.evaluate((el) => el.value);
      debugLog(`\u5BC6\u7801\u8F93\u5165\u9A8C\u8BC1: \u671F\u671B\u957F\u5EA6=${config.capcomPassword.length}, \u5B9E\u9645\u957F\u5EA6=${passwordValue.length}`);
      if (passwordValue.length !== config.capcomPassword.length) {
        debugLog("\u5BC6\u7801\u8F93\u5165\u4E0D\u5B8C\u6574\uFF0C\u91CD\u65B0\u8F93\u5165...");
        await passwordInput.evaluate((el) => el.value = "");
        await new Promise((resolve2) => setTimeout(resolve2, 300));
        await passwordInput.type(config.capcomPassword, { delay: 300 });
        await new Promise((resolve2) => setTimeout(resolve2, 500));
        const passwordValue2 = await passwordInput.evaluate((el) => el.value);
        debugLog(`\u5BC6\u7801\u4E8C\u6B21\u8F93\u5165\u9A8C\u8BC1: \u671F\u671B\u957F\u5EA6=${config.capcomPassword.length}, \u5B9E\u9645\u957F\u5EA6=${passwordValue2.length}`);
      }
      debugLog("\u767B\u5F55\u4FE1\u606F\u586B\u5199\u5B8C\u6210\uFF0C\u51C6\u5907\u63D0\u4EA4\u8868\u5355");
      await new Promise((resolve2) => setTimeout(resolve2, 1e3));
      debugLog("\u63D0\u4EA4\u767B\u5F55\u8868\u5355...");
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button[class*="submit"]',
        'button[class*="login"]',
        'button[data-testid*="submit"]',
        'button[data-testid*="login"]',
        ".submit-btn",
        '[role="button"][class*="submit"]'
      ];
      let formSubmitted = false;
      for (const selector of submitSelectors) {
        try {
          const submitBtn = await page.$(selector);
          if (submitBtn) {
            debugLog(`\u627E\u5230\u63D0\u4EA4\u6309\u94AE: ${selector}`);
            await submitBtn.click();
            formSubmitted = true;
            break;
          }
        } catch (e) {
          debugLog(`\u63D0\u4EA4\u6309\u94AE\u9009\u62E9\u5668 ${selector} \u5931\u8D25: ${e}`);
        }
      }
      if (!formSubmitted) {
        debugLog("\u5C1D\u8BD5\u6309\u56DE\u8F66\u63D0\u4EA4\u8868\u5355...");
        await passwordInput.press("Enter");
      }
      debugLog("\u7B49\u5F85\u767B\u5F55\u5B8C\u6210...");
      await new Promise((resolve2) => setTimeout(resolve2, 5e3));
      const postSubmitText = await page.evaluate(() => document.body.innerText.toLowerCase());
      if (/解决挑战|验证您不是机器人|verify you are human|确认码|验证码|cloudflare|challenge/.test(postSubmitText)) {
        warnLog("\u68C0\u6D4B\u5230\u6587\u5B57\u9A8C\u8BC1\u7801\uFF0C\u622A\u56FE\u53D1\u9001\u7ED9\u7528\u6237...");
        const captchaScreenshot = await page.screenshot({ type: "png" });
        captchaState = { page, retries: 3, maxRetries: 3, loginCredentials: { email: config.capcomEmail, password: config.capcomPassword } };
        loginInProgress = false;
        return { needsTextCaptcha: true, screenshot: captchaScreenshot, retries: 3 };
      }
      try {
        await page.waitForNavigation({ waitUntil: "networkidle2", timeout: 12e4 });
      } catch (e) {
        debugLog("\u7B49\u5F85\u5BFC\u822A\u8D85\u65F6\uFF0C\u5F00\u59CB\u8BCA\u65AD\u5931\u8D25\u539F\u56E0...");
        try {
          const screenshot = await page.screenshot({ type: "png" });
          const fs = require("fs");
          const path = require("path");
          const screenshotPath = path.join(process.cwd(), "auto_login_failure.png");
          fs.writeFileSync(screenshotPath, screenshot);
          warnLog(`\u5DF2\u4FDD\u5B58\u5931\u8D25\u622A\u56FE\u5230: ${screenshotPath}`);
        } catch (screenshotErr) {
          debugLog("\u622A\u56FE\u4FDD\u5B58\u5931\u8D25:", screenshotErr);
        }
        const currentUrl2 = page.url();
        debugLog(`\u5F53\u524DURL: ${currentUrl2}`);
        const pageText = await page.evaluate(() => document.body.innerText);
        debugLog(`\u9875\u9762\u5185\u5BB9\u524D500\u5B57\u7B26: ${pageText.substring(0, 500)}`);
        const errorElements = await page.$$('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]');
        if (errorElements.length > 0) {
          const errorText = await page.evaluate(() => {
            const errors = document.querySelectorAll('.error, .alert, [class*="error"], [class*="alert"], [data-testid*="error"]');
            return Array.from(errors).map((el) => el.textContent).join("; ");
          });
          throw new Error(`\u767B\u5F55\u5931\u8D25: ${errorText}`);
        }
        if (pageText.toLowerCase().includes("captcha") || pageText.toLowerCase().includes("\u9A8C\u8BC1\u7801") || pageText.toLowerCase().includes("verify")) {
          throw new Error("\u767B\u5F55\u5931\u8D25: \u68C0\u6D4B\u5230\u9A8C\u8BC1\u7801\u6216\u5176\u4ED6\u9A8C\u8BC1\u673A\u5236\uFF0C\u9700\u8981\u624B\u52A8\u5904\u7406");
        }
        if (currentUrl2.includes("auth") || currentUrl2.includes("login")) {
          throw new Error("\u767B\u5F55\u5931\u8D25: \u8D85\u65F6\u540E\u4ECD\u5728\u767B\u5F55\u9875\u9762\uFF0C\u53EF\u80FD\u8D26\u53F7\u5BC6\u7801\u9519\u8BEF\u6216\u7F51\u7EDC\u95EE\u9898");
        }
        throw new Error("\u767B\u5F55\u5931\u8D25: \u5BFC\u822A\u8D85\u65F6\uFF0C\u539F\u56E0\u672A\u77E5");
      }
      await new Promise((resolve2) => setTimeout(resolve2, 3e3));
      debugLog("\u8BBF\u95EEBuckler\u786E\u4FDD\u83B7\u5F97\u5B8C\u6574Cookie...");
      try {
        await page.goto(`${config.baseUrl}/${config.locale}/`, { waitUntil: "networkidle2", timeout: 12e4 });
      } catch (e) {
        debugLog("\u8BBF\u95EEBuckler\u9875\u9762\u5931\u8D25\uFF0C\u4F46\u7EE7\u7EED\u5C1D\u8BD5\u83B7\u53D6Cookie...");
      }
      const cookies = await page.cookies();
      const cookieString = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
      if (cookieString) {
        infoLog("\u81EA\u52A8\u767B\u5F55\u6210\u529F\uFF0C\u5DF2\u83B7\u53D6Cookie\uFF0C\u4FDD\u6301\u6D4F\u89C8\u5668 session \u5B58\u6D3B");
        debugLog(`\u83B7\u5F97Cookie\u957F\u5EA6: ${cookieString.length}`);
        await dismissPopups(page);
        loginInProgress = false;
        return { cookies: cookieString, page };
      } else {
        throw new Error("\u767B\u5F55\u5B8C\u6210\u4F46\u672A\u83B7\u53D6\u5230\u6709\u6548Cookie");
      }
    } catch (e) {
      warnLog("\u81EA\u52A8\u767B\u5F55\u5931\u8D25:", e?.message);
      loginInProgress = false;
      try {
        await page.close();
      } catch {
      }
      if (loginPage === page) loginPage = null;
      runtimeCookie = "";
      return null;
    }
  }
  __name(performAutoLogin, "performAutoLogin");
  async function ensureValidCookie() {
    if (loginPage) {
      try {
        await loginPage.close();
      } catch {
      }
      loginPage = null;
    }
    if (runtimeCookie) {
      debugLog(`\u5DF2\u6709 Cookie (\u957F\u5EA6: ${runtimeCookie.length})\uFF0C\u8DF3\u8FC7\u81EA\u52A8\u767B\u5F55`);
      return true;
    }
    if (config.capcomEmail && config.capcomPassword) {
      debugLog("\u68C0\u6D4B\u5230\u914D\u7F6E\u4E86\u81EA\u52A8\u767B\u5F55\u4F46\u65E0Cookie\uFF0C\u5C1D\u8BD5\u81EA\u52A8\u767B\u5F55");
      const result = await performAutoLogin();
      if (result) {
        runtimeCookie = result.cookies;
        loginPage = result.page;
        saveCookieToDisk(runtimeCookie);
        infoLog("\u5DF2\u901A\u8FC7\u81EA\u52A8\u767B\u5F55\u66F4\u65B0Cookie\uFF0C\u6D4F\u89C8\u5668 session \u4FDD\u6301\u5B58\u6D3B");
        return true;
      }
    }
    return false;
  }
  __name(ensureValidCookie, "ensureValidCookie");
  function profileUrl(id) {
    return `${config.baseUrl}/${config.locale}/profile/${id}`;
  }
  __name(profileUrl, "profileUrl");
  function playUrl(id) {
    return `${config.baseUrl}/${config.locale}/profile/${id}/play`;
  }
  __name(playUrl, "playUrl");
  function battlelogUrl(id) {
    return `${config.baseUrl}/${config.locale}/profile/${id}/battlelog`;
  }
  __name(battlelogUrl, "battlelogUrl");
  function buildHeaders() {
    const headers = {
      "User-Agent": config.userAgent,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      "Referer": `${config.baseUrl}/${config.locale}/`
    };
    if (runtimeCookie) headers["Cookie"] = runtimeCookie;
    return headers;
  }
  __name(buildHeaders, "buildHeaders");
  async function fetchPageHtml(url) {
    if (!loginPage) throw new Error("loginPage is null");
    debugLog("\u4F7F\u7528 Puppeteer \u9875\u9762\u83B7\u53D6 HTML:", url);
    await loginPage.goto(url, { waitUntil: "domcontentloaded", timeout: HTTP_TIMEOUT });
    const html = await loginPage.evaluate(() => document.documentElement.outerHTML);
    debugLog(`Puppeteer HTML \u83B7\u53D6\u5B8C\u6210\uFF0C${html.length} \u5B57\u7B26`);
    if (looksLikeLoginPage(html) || /cloudflare|challenge|verify you are human/i.test(html)) {
      warnLog("\u6570\u636E\u8BF7\u6C42\u8FD4\u56DE\u767B\u5F55\u9875/\u9A8C\u8BC1\u9875\uFF0C\u5F53\u524D session \u5DF2\u5931\u6548\uFF0C\u5173\u95ED\u5E76\u91CD\u65B0\u767B\u5F55");
      await closeLoginPage();
      runtimeCookie = "";
      throw new Error("\u767B\u5F55 session \u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u67E5\u8BE2\uFF08\u5DF2\u81EA\u52A8\u91CD\u7F6E\uFF0C\u518D\u8BD5\u4E00\u6B21\u5373\u53EF\uFF09");
    }
    return html;
  }
  __name(fetchPageHtml, "fetchPageHtml");
  async function closeLoginPage() {
    if (loginPage) {
      try {
        await loginPage.close();
      } catch {
      }
      loginPage = null;
    }
  }
  __name(closeLoginPage, "closeLoginPage");
  async function submitCaptchaCode(code) {
    if (!captchaState) return null;
    const { page } = captchaState;
    try {
      const inputSelectors = [
        'input[type="text"][name*="captcha"]',
        'input[type="text"][name*="code"]',
        'input[type="text"][id*="captcha"]',
        'input[type="text"][id*="code"]',
        'input[type="text"][class*="captcha"]',
        'input[type="text"]:not([type="email"]):not([type="password"]):not([type="hidden"])',
        'input[name*="answer"]',
        'input[placeholder*="\u9A8C\u8BC1"]',
        'input[placeholder*="code"]'
      ];
      let codeInput = null;
      for (const sel of inputSelectors) {
        try {
          codeInput = await page.$(sel);
          if (codeInput) {
            debugLog(`\u627E\u5230\u9A8C\u8BC1\u7801\u8F93\u5165\u6846: ${sel}`);
            break;
          }
        } catch {
        }
      }
      if (!codeInput) {
        warnLog("\u627E\u4E0D\u5230\u9A8C\u8BC1\u7801\u8F93\u5165\u6846\uFF0C\u53EF\u80FD\u9A8C\u8BC1\u7801\u7C7B\u578B\u5DF2\u53D8\u66F4");
        captchaState = null;
        return null;
      }
      await codeInput.click();
      await new Promise((r) => setTimeout(r, 300));
      await codeInput.evaluate((el) => el.value = "");
      await codeInput.type(code, { delay: 100 });
      infoLog(`\u5DF2\u8F93\u5165\u9A8C\u8BC1\u7801: ${"*".repeat(code.length)}`);
      const submitSelectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button[class*="submit"]',
        'button[class*="continue"]'
      ];
      let submitBtn = null;
      for (const sel of submitSelectors) {
        try {
          submitBtn = await page.$(sel);
          if (submitBtn) {
            debugLog(`\u627E\u5230\u63D0\u4EA4\u6309\u94AE: ${sel}`);
            break;
          }
        } catch {
        }
      }
      if (!submitBtn) {
        await codeInput.press("Enter");
      } else {
        await submitBtn.click();
      }
      await new Promise((r) => setTimeout(r, 4e3));
      let afterText = "";
      let currentUrl = "";
      try {
        afterText = await page.evaluate(() => document.body.innerText.toLowerCase());
        currentUrl = page.url();
      } catch (e) {
        if (e?.message?.includes("Execution context was destroyed") || e?.message?.includes("detached")) {
          currentUrl = page.url();
          debugLog(`\u9875\u9762\u5DF2\u8DF3\u8F6C \u2192 ${currentUrl}`);
          const isSuccess = currentUrl.includes("status=login") || currentUrl.includes("streetfighter.com") && !currentUrl.includes("auth.cid.capcom.com");
          if (isSuccess) {
            infoLog("\u9A8C\u8BC1\u7801\u901A\u8FC7\uFF0C\u767B\u5F55\u6210\u529F\uFF01\uFF08\u9875\u9762\u8DF3\u8F6C\u786E\u8BA4\uFF09");
            const cookies = await page.cookies();
            const cookieString = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
            if (cookieString) {
              loginPage = page;
              captchaState = null;
              runtimeCookie = cookieString;
              saveCookieToDisk(runtimeCookie);
              return { cookies: cookieString, page };
            }
          }
        }
        debugLog(`\u9875\u9762\u72B6\u6001\u5F02\u5E38: ${e?.message}`);
      }
      const hasCaptcha = /解决挑战|验证您不是机器人|verify you are human|验证码|challenge/.test(afterText);
      const hasLogin = /登录|sign\s*in/i.test(afterText) && /password|密码/.test(afterText);
      const hasError = /错误|incorrect|invalid|不正确|无效|请重试|try again/.test(afterText);
      const isAlreadyLoggedIn = currentUrl && (currentUrl.includes("status=login") || currentUrl.includes("streetfighter.com") && !currentUrl.includes("auth.cid.capcom.com"));
      if (isAlreadyLoggedIn) {
        debugLog("\u9875\u9762\u5DF2\u8DF3\u8F6C\uFF0C\u68C0\u67E5\u767B\u5F55\u72B6\u6001...");
        const cookies = await page.cookies();
        const cookieString = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
        if (cookieString) {
          loginPage = page;
          captchaState = null;
          runtimeCookie = cookieString;
          saveCookieToDisk(runtimeCookie);
          infoLog("\u9A8C\u8BC1\u7801\u901A\u8FC7\uFF0C\u767B\u5F55\u6210\u529F\uFF01");
          return { cookies: cookieString, page };
        }
      }
      captchaState.retries--;
      debugLog(`\u9A8C\u8BC1\u7801\u53EF\u80FD\u9519\u8BEF\uFF0C\u5269\u4F59\u91CD\u8BD5: ${captchaState.retries}`);
      if (captchaState.retries <= 0) {
        warnLog("\u9A8C\u8BC1\u7801\u91CD\u8BD5\u6B21\u6570\u5DF2\u7528\u5B8C");
        try {
          await page.close();
        } catch {
        }
        captchaState = null;
        return null;
      }
      const newScreenshot = await page.screenshot({ type: "png" });
      infoLog(`\u9A8C\u8BC1\u7801\u9519\u8BEF\uFF08${hasError ? "\u9875\u9762\u63D0\u793A\u9519\u8BEF" : "\u672A\u6210\u529F\u8DF3\u8F6C"}\uFF09\uFF0C\u53D1\u9001\u65B0\u622A\u56FE`);
      return { retry: true, screenshot: newScreenshot, retries: captchaState.retries };
    } catch (e) {
      warnLog("\u9A8C\u8BC1\u7801\u8F93\u5165\u5931\u8D25:", e?.message);
      try {
        await page.close();
      } catch {
      }
      captchaState = null;
      return null;
    }
  }
  __name(submitCaptchaCode, "submitCaptchaCode");
  async function fetchHtml(url) {
    debugLog("\u5F00\u59CB\u8BF7\u6C42\u9875\u9762", url);
    await ensureValidCookie();
    if (loginPage) {
      debugLog("\u4F7F\u7528\u5B58\u6D3B\u7684 Puppeteer \u9875\u9762\u4EE3\u66FF ctx.http \u83B7\u53D6\u6570\u636E");
      return await fetchPageHtml(url);
    }
    try {
      const startTime = Date.now();
      const html = await ctx.http.get(url, { headers: buildHeaders(), timeout: HTTP_TIMEOUT });
      const endTime = Date.now();
      debugLog(`HTTP \u8BF7\u6C42\u5B8C\u6210\uFF0C\u8017\u65F6 ${endTime - startTime}ms\uFF0C\u9875\u9762\u5927\u5C0F ${html.length} \u5B57\u7B26`);
      return html;
    } catch (e) {
      const body = e?.response?.data;
      if (e?.response?.status) {
        warnLog(`HTTP\u8BF7\u6C42\u5931\u8D25 ${e.response.status} for ${url}`);
      }
      if (typeof body === "string") return body;
      throw e;
    }
  }
  __name(fetchHtml, "fetchHtml");
  function looksLikeLoginPage(html) {
    const text = html.toLowerCase();
    const hasLoginKeywords = /login|signin|登录|請登入|サインイン|sign in/.test(text);
    const hasLoginForm = /type=["']password["']|login.?form|signin.?form|oauth|auth.?button/.test(text);
    const hasRealProfileContent = /character_character_status|段位积分|league.?point|所用角色|character_name/.test(text);
    if (hasLoginKeywords && hasLoginForm && !hasRealProfileContent) return true;
    return false;
  }
  __name(looksLikeLoginPage, "looksLikeLoginPage");
  async function diagnoseScreenshotFailure(page) {
    const pageHtml = await page.evaluate(() => document.documentElement.outerHTML);
    const pageText = await page.evaluate(() => document.body.innerText.toLowerCase());
    if (looksLikeLoginPage(pageHtml)) {
      return new Error("\u60A8\u53EF\u80FD\u5C1A\u672A\u767B\u5F55\u6216Cookie\u5DF2\u5931\u6548\u3002");
    }
    if (pageText.includes("error") || pageText.includes("\u30A8\u30E9\u30FC") || pageText.includes("\u30A8\u30E9\u30FC\u304C\u767A\u751F\u3057\u307E\u3057\u305F")) {
      return new Error("\u76EE\u6807\u9875\u9762\u62A5\u544A\u4E86\u4E00\u4E2A\u9519\u8BEF\u3002");
    }
    return new Error("\u627E\u4E0D\u5230\u9884\u671F\u7684\u9875\u9762\u5185\u5BB9\uFF0C\u7F51\u7AD9\u5E03\u5C40\u53EF\u80FD\u5DF2\u53D8\u66F4\u3002");
  }
  __name(diagnoseScreenshotFailure, "diagnoseScreenshotFailure");
  async function debugLogPlayPageStructure(page, label) {
    try {
      const snapshot = await page.evaluate(() => {
        const normalize = /* @__PURE__ */ __name((text) => text.replace(/\s+/g, " ").trim(), "normalize");
        const short = /* @__PURE__ */ __name((text) => normalize(text).slice(0, 80), "short");
        const topTabs = Array.from(document.querySelectorAll('li, button, a, [role="tab"]')).map((node) => node).filter((el) => {
          const text = normalize(el.innerText || "");
          if (!text || text.length > 24) return false;
          const style = window.getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden") return false;
          const rect = el.getBoundingClientRect();
          return rect.width > 30 && rect.height > 18;
        }).map((el) => ({
          text: short(el.innerText || ""),
          className: String(el.className || "").slice(0, 80),
          active: /active|current|selected/i.test(String(el.className || "")) || el.getAttribute("aria-selected") === "true"
        })).slice(0, 30);
        const playNavTabs = Array.from(document.querySelectorAll("li")).map((node) => node).filter((el) => /play_nav/i.test(String(el.className || ""))).map((el) => ({
          text: short(el.innerText || ""),
          className: String(el.className || "").slice(0, 120),
          active: /active|current|selected/i.test(String(el.className || "")) || el.getAttribute("aria-selected") === "true"
        })).slice(0, 20);
        const playContainers = Array.from(document.querySelectorAll("div, section, article, main")).map((node) => node).filter((el) => {
          const cls = String(el.className || "");
          return /play_|winning_rate|overview_/i.test(cls);
        }).map((el) => ({
          className: String(el.className || "").slice(0, 120),
          text: short(el.innerText || "")
        })).slice(0, 12);
        return {
          title: document.title,
          url: location.href,
          topTabs,
          playNavTabs,
          playContainers
        };
      });
      infoLog(`[${label}] \u9875\u9762\u6807\u9898: ${snapshot.title}`);
      infoLog(`[${label}] \u5F53\u524DURL: ${snapshot.url}`);
      infoLog(`[${label}] \u9876\u5C42tab: ${snapshot.topTabs.map((item) => `${item.active ? "*" : ""}${item.text}`).join(" | ") || "\u65E0"}`);
      infoLog(`[${label}] play_nav: ${snapshot.playNavTabs.map((item) => `${item.active ? "*" : ""}${item.text}`).join(" | ") || "\u65E0"}`);
      infoLog(`[${label}] \u5185\u5BB9\u5BB9\u5668: ${snapshot.playContainers.map((item) => `${item.className} => ${item.text}`).join(" | ") || "\u65E0"}`);
    } catch (e) {
      infoLog(`[${label}] \u9875\u9762\u7ED3\u6784\u8BCA\u65AD\u5931\u8D25`, e);
    }
  }
  __name(debugLogPlayPageStructure, "debugLogPlayPageStructure");
  async function preSetConsentCookies(page) {
    try {
      debugLog("\u9884\u8BBECookie\u540C\u610F\u6807\u8BB0...");
      const consentCookies = [
        // Cookiebot
        { name: "CookieConsent", value: "{stamp:%27" + encodeURIComponent((/* @__PURE__ */ new Date()).toISOString()) + "%27%2Cnecessary:true%2Cpreferences:true%2Cstatistics:true%2Cmarketing:true%2Cmethod:%27explicit%27%2Cver:1%2Cutc:0%2Cregion:%27cn%27}", domain: ".streetfighter.com" },
        // 通用同意标记
        { name: "cookie_consent", value: "accepted", domain: ".streetfighter.com" },
        { name: "cookies_accepted", value: "1", domain: ".streetfighter.com" },
        { name: "cookie_notice_accepted", value: "1", domain: ".streetfighter.com" },
        // OneTrust
        { name: "OptanonConsent", value: "isGpcEnabled=0&datestamp=" + (/* @__PURE__ */ new Date()).toISOString().split("T")[0] + "&version=1&isIABGlobal=false&hosts=&consentId=00000000-0000-0000-0000-000000000000&interactionCount=1&landingPath=NotLandingPage&groups=1:1,2:1,3:1,4:1", domain: ".streetfighter.com" },
        { name: "OptanonAlertBoxClosed", value: (/* @__PURE__ */ new Date()).toISOString(), domain: ".streetfighter.com" }
      ];
      for (const cookie of consentCookies) {
        try {
          await page.setCookie(cookie);
        } catch (_) {
        }
      }
      debugLog("\u9884\u8BBECookie\u540C\u610F\u6807\u8BB0\u5B8C\u6210");
    } catch (e) {
      debugLog("\u9884\u8BBECookie\u540C\u610F\u6807\u8BB0\u5931\u8D25\uFF08\u975E\u81F4\u547D\uFF09:", e?.message);
    }
  }
  __name(preSetConsentCookies, "preSetConsentCookies");
  async function dismissPopups(page) {
    try {
      await page.keyboard.press("Escape");
      await new Promise((r) => setTimeout(r, 300));
      const closeSelectors = [
        '[class*="close"]',
        '[class*="Close"]',
        '[aria-label="Close"]',
        '[aria-label="close"]',
        '[class*="dismiss"]',
        '[class*="Dismiss"]',
        "button:has(svg)",
        // 很多关闭按钮是 SVG 图标
        ".modal-close",
        ".dialog-close",
        ".popup-close",
        '[data-dismiss="modal"]'
      ];
      for (const sel of closeSelectors) {
        try {
          const btn = await page.$(sel);
          if (btn) {
            await btn.click();
            await new Promise((r) => setTimeout(r, 200));
          }
        } catch {
        }
      }
      try {
        await page.evaluate(() => {
          const overlays = document.querySelectorAll('[class*="overlay"], [class*="backdrop"], [class*="modal-backdrop"]');
          overlays.forEach((el) => {
            try {
              el.click();
            } catch {
            }
          });
        });
      } catch {
      }
      try {
        await page.evaluate(() => {
          const modals = document.querySelectorAll('div[class*="modal"], div[class*="dialog"], div[class*="popup"], div[class*="overlay"], div[class*="backdrop"]');
          modals.forEach((el) => {
            const style = window.getComputedStyle(el);
            if ((style.position === "fixed" || style.position === "absolute") && style.zIndex > "100") {
              el.remove();
            }
          });
        });
      } catch {
      }
      debugLog("\u5F39\u7A97\u5173\u95ED\u5904\u7406\u5B8C\u6210");
    } catch (e) {
      debugLog("\u5F39\u7A97\u5173\u95ED\u5904\u7406\u5931\u8D25\uFF08\u975E\u81F4\u547D\uFF09:", e?.message);
    }
  }
  __name(dismissPopups, "dismissPopups");
  async function acceptCookiesIfPresent(page) {
    try {
      debugLog("\u68C0\u67E5\u5E76\u5904\u7406Cookie\u540C\u610F\u6A2A\u5E45...");
      const cookieSelectors = [
        "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll",
        // Cookiebot
        "#CybotCookiebotDialogBodyButtonAccept",
        // Cookiebot 备用
        "#onetrust-accept-btn-handler",
        // OneTrust
        "#onetrust-reject-all-handler",
        // OneTrust 拒绝
        "#acceptAllCookies",
        // 通用
        "#accept-cookies",
        // 通用
        "#cookie-accept",
        // 通用
        "#cookie-consent-accept",
        // 通用
        '[data-testid="cookie-accept"]',
        // 通用
        '[aria-label="Accept cookies"]',
        // 通用
        ".cookie-consent .accept",
        // 通用
        ".cookie-banner .accept",
        // 通用
        ".cookie-notice .accept",
        // 通用
        'button[class*="cookie"][class*="accept"]',
        // 模糊匹配
        'button[class*="cookie"][class*="allow"]'
        // 模糊匹配
      ];
      let clicked = false;
      for (const selector of cookieSelectors) {
        try {
          await page.waitForSelector(selector, { timeout: 2e3, visible: true });
          const btn = await page.$(selector);
          if (btn) {
            debugLog(`\u627E\u5230Cookie\u6309\u94AE (${selector})\uFF0C\u6B63\u5728\u70B9\u51FB...`);
            await btn.click();
            clicked = true;
            await new Promise((resolve2) => setTimeout(resolve2, 1500));
            debugLog("Cookie\u540C\u610F\u6309\u94AE\u5DF2\u70B9\u51FB");
            break;
          }
        } catch (_) {
        }
      }
      if (!clicked) {
        try {
          const textPatterns = [
            "\u63A5\u53D7\u5168\u90E8",
            "\u5141\u8BB8\u5168\u90E8",
            "Accept All",
            "Allow All",
            "Accept All Cookies",
            "\u540C\u610F",
            "I Agree",
            "\u540C\u610F\u5E76\u7EE7\u7EED",
            "Got it",
            "OK",
            "\u6211\u77E5\u9053\u4E86",
            "\u540C\u610F\u6240\u6709",
            "\u5141\u8BB8\u6240\u6709",
            "\u5168\u90E8\u63A5\u53D7",
            "\u5168\u90E8\u5141\u8BB8",
            "Accept Cookies",
            "Allow Cookies"
          ];
          const foundByText = await page.evaluate((patterns) => {
            const allElements = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'));
            for (const el of allElements) {
              const text = (el.innerText || el.value || "").trim();
              const style = window.getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden") continue;
              for (const pattern of patterns) {
                if (text.toLowerCase().includes(pattern.toLowerCase())) {
                  el.style.outline = "3px solid red";
                  el.setAttribute("data-koishi-cookie-btn", "1");
                  return true;
                }
              }
            }
            return false;
          }, textPatterns);
          if (foundByText) {
            const textBtn = await page.$('[data-koishi-cookie-btn="1"]');
            if (textBtn) {
              debugLog("\u901A\u8FC7\u6587\u672C\u5339\u914D\u627E\u5230Cookie\u6309\u94AE\uFF0C\u6B63\u5728\u70B9\u51FB...");
              await textBtn.click();
              clicked = true;
              await new Promise((resolve2) => setTimeout(resolve2, 1500));
              debugLog("Cookie\u540C\u610F\u6309\u94AE\uFF08\u6587\u672C\u5339\u914D\uFF09\u5DF2\u70B9\u51FB");
            }
          }
        } catch (_) {
        }
      }
      if (!clicked) {
        try {
          await page.evaluate(() => {
            const bannerSelectors = [
              "#CybotCookiebotDialog",
              "#onetrust-consent-sdk",
              "#cookie-banner",
              "#cookie-consent",
              "#cookie-notice",
              '[class*="cookie-banner"]',
              '[class*="cookie-consent"]',
              '[class*="cookie-notice"]',
              '[id*="cookie-banner"]',
              '[id*="cookie-consent"]',
              '[id*="cookie-notice"]'
            ];
            let removed = 0;
            for (const sel of bannerSelectors) {
              const els = document.querySelectorAll(sel);
              els.forEach((el) => {
                const style = window.getComputedStyle(el);
                if (style.position === "fixed" || style.position === "sticky" || style.zIndex > "100") {
                  el.remove();
                  removed++;
                }
              });
            }
            return removed;
          });
          debugLog(`\u5DF2\u901A\u8FC7DOM\u79FB\u9664\u5904\u7406Cookie\u6A2A\u5E45`);
        } catch (_) {
        }
      }
      if (!clicked) {
        debugLog("\u672A\u627E\u5230\u4EFB\u4F55Cookie\u540C\u610F\u6A2A\u5E45");
      }
    } catch (e) {
      debugLog("Cookie\u6A2A\u5E45\u5904\u7406\u5F02\u5E38\uFF08\u975E\u81F4\u547D\uFF09:", e?.message);
    }
  }
  __name(acceptCookiesIfPresent, "acceptCookiesIfPresent");
  function parsePlayerSearchResults(html) {
    const results = [];
    debugLog("\u5F00\u59CB\u89E3\u6790\u641C\u7D22\u7ED3\u679C\u9875\u9762...");
    debugLog(`HTML\u957F\u5EA6: ${html.length}`);
    const fighterListRegex = /<ul class="list_fighter_list__[^"]*"[^>]*>([\s\S]*?)<\/ul>/;
    const listMatch = fighterListRegex.exec(html);
    if (listMatch) {
      debugLog("\u627E\u5230 list_fighter_list \u5BB9\u5668");
      const listContent = listMatch[1];
      debugLog(`list\u5185\u5BB9\u957F\u5EA6: ${listContent.length}`);
      const liRegex = /<li[^>]*>[\s\S]*?<\/li>/g;
      const liMatches = listContent.match(liRegex) || [];
      debugLog(`\u627E\u5230 ${liMatches.length} \u4E2A li \u5143\u7D20`);
      for (let i = 0; i < liMatches.length; i++) {
        const liContent = liMatches[i];
        debugLog(`\u5904\u7406\u7B2C ${i + 1} \u4E2A li \u5143\u7D20`);
        if (liContent.includes("list_lp__") || liContent.includes("---\u79EF\u5206") || liContent.includes('class="list_lp')) {
          debugLog(`\u7B2C ${i + 1} \u4E2Ali\u662F\u975E\u73A9\u5BB6\u9879\u76EE\uFF0C\u8DF3\u8FC7`);
          continue;
        }
        const hrefMatch = liContent.match(/href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/);
        if (!hrefMatch) {
          debugLog(`\u7B2C ${i + 1} \u4E2Ali\u672A\u627E\u5230 profile \u94FE\u63A5`);
          debugLog(`li\u5185\u5BB9\u7247\u6BB5: ${liContent.substring(0, 300)}`);
          continue;
        }
        const relativePath = hrefMatch[1];
        const playerId = hrefMatch[2];
        const fullUrl = `https://www.streetfighter.com${relativePath}`;
        debugLog(`\u7B2C ${i + 1} \u4E2Ali\u627E\u5230\u73A9\u5BB6ID: ${playerId}`);
        debugLog(`\u7B2C ${i + 1} \u4E2Ali\u76F8\u5BF9\u8DEF\u5F84: ${relativePath}`);
        debugLog(`\u7B2C ${i + 1} \u4E2Ali\u5B8C\u6574URL: ${fullUrl}`);
        const nameMatch2 = liContent.match(/<span class="list_name__[^"]*">([^<]+)<\/span>/);
        if (!nameMatch2) {
          debugLog(`\u7B2C ${i + 1} \u4E2Ali\u672A\u627E\u5230\u73A9\u5BB6\u540D\u79F0`);
          continue;
        }
        const playerName = nameMatch2[1].trim();
        debugLog(`\u7B2C ${i + 1} \u4E2Ali\u627E\u5230\u73A9\u5BB6\u540D\u79F0: ${playerName}`);
        if (playerId && playerName && !results.find((r) => r.playerId === playerId)) {
          results.push({
            playerId,
            playerName,
            url: fullUrl
            // 直接使用完整URL
          });
          debugLog(`\u7B2C ${i + 1} \u4E2Ali\u6210\u529F\u89E3\u6790: ${playerName} (ID: ${playerId})`);
        }
      }
    } else {
      debugLog("\u672A\u627E\u5230 list_fighter_list \u5BB9\u5668");
    }
    debugLog("\u4F7F\u7528\u65B9\u6CD52\uFF1A\u76F4\u63A5\u5339\u914D\u6574\u4E2AHTML...");
    const profileRegexes = [
      /href="(\/6\/buckler\/[^\/]+\/profile\/(\d+))"/g,
      // 标准格式
      /href="([^"]*\/profile\/(\d+)[^"]*)"/g
      // 更宽松的格式
    ];
    const profileMatches = [];
    for (const profileRegex of profileRegexes) {
      profileRegex.lastIndex = 0;
      let profileMatch;
      while ((profileMatch = profileRegex.exec(html)) !== null) {
        const fullPath = profileMatch[1];
        const playerId = profileMatch[2];
        if (!profileMatches.find((p) => p.playerId === playerId)) {
          const fullUrl = fullPath.startsWith("http") ? fullPath : `https://www.streetfighter.com${fullPath}`;
          profileMatches.push({
            relativePath: fullPath,
            playerId,
            fullUrl
          });
        }
      }
    }
    debugLog(`\u627E\u5230 ${profileMatches.length} \u4E2A profile \u94FE\u63A5`);
    const nameRegex = /<span class="list_name__[^"]*">([^<]+)<\/span>/g;
    const nameMatches = [];
    let nameMatch;
    while ((nameMatch = nameRegex.exec(html)) !== null) {
      nameMatches.push(nameMatch[1].trim());
    }
    debugLog(`\u627E\u5230 ${nameMatches.length} \u4E2A\u73A9\u5BB6\u540D\u79F0: ${nameMatches.join(", ")}`);
    const minLength = Math.min(profileMatches.length, nameMatches.length);
    for (let i = 0; i < minLength; i++) {
      const profile = profileMatches[i];
      const playerName = nameMatches[i];
      if (!results.find((r) => r.playerId === profile.playerId)) {
        results.push({
          playerId: profile.playerId,
          playerName,
          url: profile.fullUrl
          // 使用拼接后的完整URL
        });
        debugLog(`\u914D\u5BF9\u6210\u529F: ${playerName} (ID: ${profile.playerId})`);
      }
    }
    debugLog(`\u641C\u7D22\u7ED3\u679C\u89E3\u6790\u5B8C\u6210\uFF0C\u5171\u627E\u5230 ${results.length} \u4E2A\u73A9\u5BB6`);
    return results;
  }
  __name(parsePlayerSearchResults, "parsePlayerSearchResults");
  async function getPlayerSearchData(playerName) {
    const cacheKey = `search:${playerName}`;
    const cached = playerSearchCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4F7F\u7528\u7F13\u5B58\u7684\u641C\u7D22\u7ED3\u679C: ${playerName}\uFF0C\u7F13\u5B58\u7ED3\u679C\u6570\u91CF: ${cached.length}`);
      if (cached.length === 1) {
        debugLog("\u7F13\u5B58\u7ED3\u679C\u53EF\u80FD\u4E0D\u5B8C\u6574\uFF0C\u6E05\u7406\u7F13\u5B58\u91CD\u65B0\u83B7\u53D6");
        playerSearchCache.clear();
      } else {
        return cached;
      }
    }
    debugLog(`\u5F00\u59CB\u641C\u7D22\u73A9\u5BB6: ${playerName}`);
    const encodedName = encodeURIComponent(playerName);
    const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`;
    try {
      const html = await ctx.http.get(searchUrl, { headers: buildHeaders(), timeout: HTTP_TIMEOUT });
      debugLog(`\u83B7\u53D6\u5230HTML\uFF0C\u957F\u5EA6: ${html.length}`);
      if (looksLikeLoginPage(html)) {
        throw new Error("\u9700\u8981\u767B\u5F55 Cookie \u624D\u80FD\u641C\u7D22\u73A9\u5BB6");
      }
      const results = parsePlayerSearchResults(html);
      playerSearchCache.set(cacheKey, results);
      debugLog(`\u641C\u7D22\u5B8C\u6210\uFF0C\u627E\u5230 ${results.length} \u4E2A\u7ED3\u679C\uFF0C\u5DF2\u7F13\u5B58`);
      return results;
    } catch (e) {
      warnLog("\u641C\u7D22\u8BF7\u6C42\u5931\u8D25:", e);
      throw new Error(`\u641C\u7D22\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
    }
  }
  __name(getPlayerSearchData, "getPlayerSearchData");
  async function takePlayerSearchScreenshot(playerName) {
    const cacheKey = `search_screenshot:${playerName}`;
    const cached = playerSearchScreenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4F7F\u7528\u7F13\u5B58\u7684\u641C\u7D22\u622A\u56FE: ${playerName}`);
      return cached;
    }
    debugLog(`\u5F00\u59CB\u622A\u53D6\u641C\u7D22\u7ED3\u679C\u622A\u56FE: ${playerName}`);
    const encodedName = encodeURIComponent(playerName);
    const searchUrl = `${config.baseUrl}/${config.locale}/fighterslist/search/result?fighter_id=${encodedName}&page=1`;
    const page = await ctx.puppeteer.page();
    try {
      await page.setUserAgent(config.userAgent);
      if (runtimeCookie) {
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          const value = valueParts.join("=");
          return {
            name: name2.trim(),
            value: value?.trim() || "",
            domain: ".streetfighter.com"
          };
        }).filter((cookie) => cookie.name && cookie.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      await preSetConsentCookies(page);
      await page.goto(searchUrl, { waitUntil: "networkidle2", timeout: HTTP_TIMEOUT });
      await acceptCookiesIfPresent(page);
      debugLog("\u9875\u9762\u52A0\u8F7D\u5B8C\u6210\uFF0C\u7B49\u5F85\u641C\u7D22\u7ED3\u679C\u5143\u7D20...");
      let element = null;
      const selectors = [
        ".list_inner__hpkhV",
        '[class*="list_inner"]',
        ".fighterslist",
        "main",
        "body"
      ];
      for (const selector of selectors) {
        try {
          await page.waitForSelector(selector, { timeout: 5e3 });
          element = await page.$(selector);
          if (element) {
            debugLog(`\u627E\u5230\u5143\u7D20\u4F7F\u7528\u9009\u62E9\u5668: ${selector}`);
            break;
          }
        } catch (e) {
          debugLog(`\u9009\u62E9\u5668 ${selector} \u672A\u627E\u5230\u5143\u7D20`);
        }
      }
      if (!element) {
        debugLog("\u672A\u627E\u5230\u7279\u5B9A\u5143\u7D20\uFF0C\u5F00\u59CB\u8BCA\u65AD\u5931\u8D25\u539F\u56E0...");
        throw await diagnoseScreenshotFailure(page);
      }
      await element.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const screenshot = await element.screenshot({ type: "png" });
      playerSearchScreenshotCache.set(cacheKey, screenshot);
      debugLog(`\u641C\u7D22\u7ED3\u679C\u622A\u56FE\u5DF2\u7F13\u5B58: ${playerName}`);
      return screenshot;
    } finally {
      await page.close();
    }
  }
  __name(takePlayerSearchScreenshot, "takePlayerSearchScreenshot");
  function parseRankData(html, playerId) {
    const url = profileUrl(playerId);
    let playerName;
    const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/);
    if (statusNameMatch && statusNameMatch[1]) {
      playerName = statusNameMatch[1].trim();
      debugLog(`\u65B9\u6CD51(status_name)\u63D0\u53D6\u5230\u73A9\u5BB6\u540D\u79F0: ${playerName}`);
    }
    if (!playerName) {
      const nameClassMatch = html.match(/<span class="[^"]*name[^"]*">([^<]+)<\/span>/);
      if (nameClassMatch && nameClassMatch[1]) {
        const candidate = nameClassMatch[1].trim();
        if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
          playerName = candidate;
          debugLog(`\u65B9\u6CD52(name_class)\u63D0\u53D6\u5230\u73A9\u5BB6\u540D\u79F0: ${playerName}`);
        }
      }
    }
    if (!playerName) {
      const textContent = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const textParts = textContent.split(/\s+/).filter((part) => part.length > 0);
      for (let i = 0; i < textParts.length - 2; i++) {
        if (textParts[i] === "\u7B80\u4ECB" && textParts[i + 2] === "\u8BBE\u7F6E") {
          const candidate = textParts[i + 1];
          if (candidate && candidate.length >= 2 && candidate.length <= 20) {
            if (!/^(设置|账号|简介|格斗|排位|退出|登录|资料|CFN|CAPCOM|STREET|FIGHTER|UTC|电竞|支持|包括|服务|独有|ZH-HANS)$/i.test(candidate)) {
              playerName = candidate;
              debugLog(`\u65B9\u6CD53(\u6587\u672C\u89E3\u6790)\u63D0\u53D6\u5230\u73A9\u5BB6\u540D\u79F0: ${playerName}`);
              break;
            }
          }
        }
      }
    }
    debugLog(`\u6700\u7EC8\u63D0\u53D6\u7684\u73A9\u5BB6\u540D\u79F0: ${playerName || "\u672A\u627E\u5230"}`);
    const characterMatch = html.match(/<p class="character_name__\w+"[^>]*>所用角色<span>([^<]+)<\/span><\/p>/);
    const character = characterMatch?.[1] || "\u672A\u77E5";
    const rankPointsMatch = html.match(/<span class="character_point__\w+"[^>]*>([0-9,]+)积分<\/span>/);
    const rankPoints = rankPointsMatch ? parseInt(rankPointsMatch[1].replace(/,/g, "")) : 0;
    const rankNameMatch = html.match(/<img alt="([^"]+)"[^>]*src="[^"]*\/rank\/rank\d+_s\.png"/);
    const rankName = rankNameMatch?.[1] || "\u672A\u77E5\u6BB5\u4F4D";
    const fightingPointsMatch = html.match(/<dt><span>格斗点<\/span><\/dt><dd class="character_point__\w+"[^>]*>([0-9,]+)<\/dd>/);
    const fightingPoints = fightingPointsMatch ? parseInt(fightingPointsMatch[1].replace(/,/g, "")) : 0;
    const titleMatch2 = html.match(/<span class="character_text__\w+"[^>]*>([^<]+)<\/span>/);
    const title = titleMatch2?.[1] || "\u65E0\u79F0\u53F7";
    return {
      playerId,
      playerName,
      // 新增玩家名称
      character,
      rankName,
      rankPoints,
      fightingPoints,
      title,
      url
    };
  }
  __name(parseRankData, "parseRankData");
  function parseWinRateData(html, playerId) {
    const url = playUrl(playerId);
    let playerName;
    const statusNameMatch = html.match(/<span class="status_name__[^"]*">([^<]+)<\/span>/);
    if (statusNameMatch && statusNameMatch[1]) {
      playerName = statusNameMatch[1].trim();
      debugLog(`\u63D0\u53D6\u5230\u73A9\u5BB6\u540D\u79F0: ${playerName}`);
    }
    let totalWins = 0;
    let totalBattles = 0;
    let winRate = 0;
    const allStatsMatch = html.match(/<div class="winning_rate_inner__[^"]*">[\s\S]*?<li>[\s\S]*?<p class="winning_rate_name__[^"]*">全部<\/p>[\s\S]*?<p class="winning_rate_rate__[^"]*">(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)<\/p>[\s\S]*?<span>([0-9.]+)<\/span>%/);
    if (allStatsMatch) {
      totalWins = parseInt(allStatsMatch[1]);
      totalBattles = parseInt(allStatsMatch[2]);
      winRate = parseFloat(allStatsMatch[3]);
      debugLog(`\u65B9\u6CD51\u63D0\u53D6\u80DC\u7387\u6570\u636E: ${totalWins}\u80DC/${totalBattles}\u6218 = ${winRate}%`);
    } else {
      const winsMatch = html.match(/(\d+)胜(?:<!--[^>]*-->)*\/?(?:<!--[^>]*-->)*对战：(\d+)/);
      const rateMatch = html.match(/<span>([0-9.]+)<\/span>%/);
      if (winsMatch && rateMatch) {
        totalWins = parseInt(winsMatch[1]);
        totalBattles = parseInt(winsMatch[2]);
        winRate = parseFloat(rateMatch[1]);
        debugLog(`\u65B9\u6CD52\u63D0\u53D6\u80DC\u7387\u6570\u636E: ${totalWins}\u80DC/${totalBattles}\u6218 = ${winRate}%`);
      } else {
        warnLog("\u65E0\u6CD5\u63D0\u53D6\u80DC\u7387\u6570\u636E");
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
  __name(parseWinRateData, "parseWinRateData");
  async function getRankDataById(id) {
    const cacheKey = `rank:${id}`;
    const cached = rankCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4ECE\u7F13\u5B58\u83B7\u53D6\u6392\u4F4D\u6570\u636E: ${id}`);
      return cached;
    }
    debugLog(`\u5F00\u59CB\u83B7\u53D6\u6392\u4F4D\u6570\u636E: ${id}`);
    const url = profileUrl(id);
    const html = await fetchHtml(url);
    debugLog(`\u9875\u9762\u5185\u5BB9\u957F\u5EA6: ${html.length}`);
    debugLog(`\u9875\u9762\u524D200\u5B57\u7B26: ${html.substring(0, 200)}`);
    if (looksLikeLoginPage(html)) {
      warnLog("\u68C0\u6D4B\u5230\u767B\u5F55\u9875\u9762\uFF0CCookie\u53EF\u80FD\u65E0\u6548");
      throw new Error("\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie \u624D\u80FD\u8BBF\u95EE\u6392\u4F4D\u4FE1\u606F\u3002");
    }
    const rankData = parseRankData(html, id);
    debugLog(`\u89E3\u6790\u7ED3\u679C:`, rankData);
    if (rankData.character === "\u672A\u77E5" && rankData.rankPoints === 0) {
      warnLog("\u89E3\u6790\u7ED3\u679C\u5F02\u5E38\uFF0C\u9875\u9762\u53EF\u80FD\u9700\u8981\u767B\u5F55\u6216\u7ED3\u6784\u5DF2\u53D8\u66F4");
      throw new Error("\u65E0\u6CD5\u89E3\u6790\u6392\u4F4D\u4FE1\u606F\uFF0C\u53EF\u80FD\u9700\u8981\u91CD\u65B0\u8BBE\u7F6ECookie\u6216\u9875\u9762\u7ED3\u6784\u5DF2\u53D8\u66F4\u3002");
    }
    rankCache.set(cacheKey, rankData);
    infoLog(`\u6210\u529F\u83B7\u53D6\u5E76\u7F13\u5B58\u6392\u4F4D\u6570\u636E: ${id}`);
    return rankData;
  }
  __name(getRankDataById, "getRankDataById");
  async function getWinRateDataById(id) {
    const cacheKey = `winrate:${id}`;
    const cached = winRateCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4ECE\u7F13\u5B58\u83B7\u53D6\u80DC\u7387\u6570\u636E: ${id}`);
      return cached;
    }
    debugLog(`\u5F00\u59CB\u83B7\u53D6\u80DC\u7387\u6570\u636E: ${id}`);
    const url = playUrl(id);
    const html = await fetchHtml(url);
    if (looksLikeLoginPage(html)) {
      throw new Error("\u9700\u8981\u767B\u5F55\u624D\u80FD\u67E5\u770B\u6B64\u9875\u9762\uFF0C\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E");
    }
    const winRateData = parseWinRateData(html, id);
    debugLog(`\u80DC\u7387\u89E3\u6790\u7ED3\u679C:`, winRateData);
    if (winRateData.totalBattles === 0 && winRateData.winRate === 0) {
      warnLog("\u80DC\u7387\u89E3\u6790\u7ED3\u679C\u5F02\u5E38\uFF0C\u9875\u9762\u53EF\u80FD\u9700\u8981\u767B\u5F55\u6216\u7ED3\u6784\u5DF2\u53D8\u66F4");
      throw new Error("\u65E0\u6CD5\u89E3\u6790\u80DC\u7387\u4FE1\u606F\uFF0C\u53EF\u80FD\u9700\u8981\u91CD\u65B0\u8BBE\u7F6ECookie\u6216\u9875\u9762\u7ED3\u6784\u5DF2\u53D8\u66F4\u3002");
    }
    winRateCache.set(cacheKey, winRateData);
    infoLog(`\u6210\u529F\u83B7\u53D6\u5E76\u7F13\u5B58\u80DC\u7387\u6570\u636E: ${id}`);
    return winRateData;
  }
  __name(getWinRateDataById, "getWinRateDataById");
  async function takeScreenshot(id) {
    const cacheKey = `screenshot:${id}`;
    const cached = screenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4ECE\u7F13\u5B58\u83B7\u53D6\u622A\u56FE: ${id}`);
      return cached;
    }
    if (!ctx.puppeteer) {
      throw new Error("\u9700\u8981\u5B89\u88C5 puppeteer \u670D\u52A1\u624D\u80FD\u4F7F\u7528\u622A\u56FE\u529F\u80FD\u3002\u8BF7\u5B89\u88C5 koishi-plugin-puppeteer\u3002");
    }
    debugLog(`\u5F00\u59CB\u622A\u56FE\u6D41\u7A0B: ${id}`);
    const url = profileUrl(id);
    if (loginPage) {
      debugLog("\u590D\u7528\u767B\u5F55\u9875\u9762\u8FDB\u884C\u622A\u56FE\uFF0C\u907F\u514D Cookie \u4E22\u5931");
      try {
        await loginPage.goto(url, { waitUntil: "domcontentloaded", timeout: HTTP_TIMEOUT });
        await acceptCookiesIfPresent(loginPage);
        await new Promise((resolve2) => setTimeout(resolve2, 3e3));
        const el = await loginPage.$("body");
        if (el) {
          const screenshot = await el.screenshot({ type: "png" });
          screenshotCache.set(cacheKey, screenshot);
          infoLog(`\u6210\u529F\u5B8C\u6210\u622A\u56FE\u5E76\u7F13\u5B58: ${id}`);
          return screenshot;
        }
      } catch (e) {
        debugLog(`\u4F7F\u7528 loginPage \u622A\u56FE\u5931\u8D25: ${e?.message}\uFF0C\u56DE\u9000\u5230\u65B0\u9875\u9762`);
      }
    }
    const page = await ctx.puppeteer.page();
    try {
      debugLog("\u8BBE\u7F6E\u6D4F\u89C8\u5668\u73AF\u5883");
      await page.setUserAgent(config.userAgent);
      await page.setExtraHTTPHeaders({
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "DNT": "1",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1"
      });
      if (runtimeCookie) {
        debugLog("\u5F00\u59CB\u8BBE\u7F6ECookie");
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          const value = valueParts.join("=");
          return {
            name: name2.trim(),
            value: value?.trim() || "",
            domain: ".streetfighter.com"
          };
        }).filter((cookie) => cookie.name && cookie.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      await page.setViewport({
        width: 1920,
        height: 1080
      });
      debugLog("\u5F00\u59CB\u5BFC\u822A\u5230\u9875\u9762:", url);
      await preSetConsentCookies(page);
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: HTTP_TIMEOUT
      });
      await acceptCookiesIfPresent(page);
      debugLog("\u9875\u9762\u5BFC\u822A\u5B8C\u6210\uFF0C\u7B49\u5F85\u5185\u5BB9\u52A0\u8F7D");
      await new Promise((resolve2) => setTimeout(resolve2, 3e3));
      const pageTitle = await page.evaluate(() => document.title);
      const pageText = await page.evaluate(() => document.body.innerText);
      debugLog(`\u9875\u9762\u6807\u9898: ${pageTitle}`);
      debugLog(`\u9875\u9762\u6587\u672C\u524D200\u5B57\u7B26: ${pageText.substring(0, 200)}`);
      if (pageText.includes("403") || pageText.includes("ERROR") || pageText.includes("blocked")) {
        warnLog("\u68C0\u6D4B\u5230\u8BBF\u95EE\u88AB\u62D2\u7EDD\u9875\u9762");
        throw new Error("\u8BBF\u95EE\u88AB\u62D2\u7EDD\uFF1A\u53EF\u80FD\u662FCookie\u65E0\u6548\u6216\u7F51\u7AD9\u68C0\u6D4B\u5230\u81EA\u52A8\u5316\u8BBF\u95EE\u3002\u8BF7\u91CD\u65B0\u83B7\u53D6Cookie\u3002");
      }
      const selectors = [
        ".overview_inner__cN9HT",
        // 完整的overview区域
        ".overview_bg__13XYX",
        // overview背景区域  
        ".character_character_status__5EtcB",
        // 只是角色状态
        'article[class*="character_status"]',
        // 模糊匹配
        'article[class*="character"]',
        // 更宽泛的匹配
        "main",
        // 兜底选择器
        "body"
        // 最后的兜底
      ];
      let element = null;
      let usedSelector = "";
      for (const selector of selectors) {
        try {
          debugLog(`\u5C1D\u8BD5\u9009\u62E9\u5668: ${selector}`);
          await page.waitForSelector(selector, { timeout: 3e3 });
          element = await page.$(selector);
          if (element) {
            usedSelector = selector;
            debugLog(`\u6210\u529F\u627E\u5230\u5143\u7D20\uFF0C\u4F7F\u7528\u9009\u62E9\u5668: ${selector}`);
            break;
          }
        } catch (e) {
          debugLog(`\u9009\u62E9\u5668 ${selector} \u5931\u8D25\uFF0C\u5C1D\u8BD5\u4E0B\u4E00\u4E2A`);
          continue;
        }
      }
      if (element) {
        debugLog(`\u5F00\u59CB\u622A\u53D6\u5143\u7D20 (${usedSelector})`);
        await element.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const screenshot = await element.screenshot({ type: "png" });
        screenshotCache.set(cacheKey, screenshot);
        infoLog(`\u6210\u529F\u5B8C\u6210\u622A\u56FE\u5E76\u7F13\u5B58: ${id}`);
        return screenshot;
      }
      warnLog("\u6240\u6709\u9009\u62E9\u5668\u5931\u8D25\uFF0C\u5F00\u59CB\u8BCA\u65AD\u5931\u8D25\u539F\u56E0...");
      throw await diagnoseScreenshotFailure(page);
    } finally {
      await page.close();
      debugLog("\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED");
    }
  }
  __name(takeScreenshot, "takeScreenshot");
  async function takeWinRateScreenshot(id) {
    const cacheKey = `winrate_screenshot:${id}`;
    const cached = winRateScreenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4ECE\u7F13\u5B58\u83B7\u53D6\u80DC\u7387\u622A\u56FE: ${id}`);
      return cached;
    }
    debugLog(`\u5F00\u59CB\u80DC\u7387\u622A\u56FE\u6D41\u7A0B: ${id}`);
    const url = playUrl(id);
    const page = await ctx.puppeteer.page();
    try {
      debugLog("\u8BBE\u7F6E\u6D4F\u89C8\u5668\u73AF\u5883");
      await page.setUserAgent(config.userAgent);
      await page.setExtraHTTPHeaders({
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Referer": profileUrl(id)
      });
      await page.setViewport({ width: 1920, height: 1080 });
      if (runtimeCookie) {
        debugLog("\u5F00\u59CB\u8BBE\u7F6ECookie");
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          const value = valueParts.join("=");
          return {
            name: name2.trim(),
            value: value?.trim() || "",
            domain: ".streetfighter.com"
          };
        }).filter((cookie) => cookie.name && cookie.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      debugLog(`\u5F00\u59CB\u5BFC\u822A\u5230\u9875\u9762: ${url}`);
      await preSetConsentCookies(page);
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        // 改为更快的等待条件
        timeout: 6e4
      });
      await acceptCookiesIfPresent(page);
      debugLog("\u9875\u9762\u5BFC\u822A\u5B8C\u6210\uFF0C\u7B49\u5F85\u5185\u5BB9\u52A0\u8F7D");
      await debugLogPlayPageStructure(page, "\u80DC\u7387\u67E5\u8BE2-\u5BFC\u822A\u540E");
      try {
        await page.waitForSelector('[class*="winning_rate_winning_rate"]', { timeout: 15e3 });
        debugLog("\u80DC\u7387\u5185\u5BB9\u52A0\u8F7D\u5B8C\u6210");
      } catch (e) {
        debugLog("\u7B49\u5F85\u80DC\u7387\u5185\u5BB9\u8D85\u65F6\uFF0C\u5C1D\u8BD5\u76F4\u63A5\u622A\u56FE");
      }
      const element = await page.$('[class*="winning_rate_winning_rate"]');
      if (element) {
        debugLog("\u627E\u5230winning_rate_winning_rate\u5143\u7D20\uFF0C\u622A\u53D6\u6307\u5B9A\u533A\u57DF");
        await element.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const screenshot = await element.screenshot({ type: "png" });
        winRateScreenshotCache.set(cacheKey, screenshot);
        infoLog(`\u6210\u529F\u5B8C\u6210\u80DC\u7387\u622A\u56FE\u5E76\u7F13\u5B58: ${id}`);
        return screenshot;
      } else {
        debugLog("\u672A\u627E\u5230winning_rate_winning_rate\u5143\u7D20\uFF0C\u5F00\u59CB\u8BCA\u65AD\u5931\u8D25\u539F\u56E0...");
        await debugLogPlayPageStructure(page, "\u80DC\u7387\u67E5\u8BE2-\u5931\u8D25\u524D");
        throw await diagnoseScreenshotFailure(page);
      }
    } finally {
      await page.close();
      debugLog("\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED");
    }
  }
  __name(takeWinRateScreenshot, "takeWinRateScreenshot");
  async function takeLeaguePointScreenshot(id) {
    const cacheKey = `rank_lp_screenshot:${id}`;
    const cached = leaguePointScreenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4F7F\u7528\u7F13\u5B58LP\u622A\u56FE: ${id}`);
      return cached;
    }
    if (!ctx.puppeteer) {
      throw new Error("\u9700\u8981\u5B89\u88C5 puppeteer \u670D\u52A1\u624D\u80FD\u4F7F\u7528\u622A\u56FE\u529F\u80FD\u3002\u8BF7\u5B89\u88C5 koishi-plugin-puppeteer\u3002");
    }
    const page = await ctx.puppeteer.page();
    const NAV_KEYWORDS = [
      "\u6BB5\u4F4D\u79EF\u5206\uFF08\u5404\u89D2\u8272\uFF09",
      "\u6BB5\u4F4D\u79EF\u5206",
      "\u6392\u540D\u8D5B\u79EF\u5206\uFF08\u6309\u89D2\u8272\uFF09",
      "\u6392\u540D\u8D5B\u79EF\u5206",
      "\u6392\u540D\u8CFD\u7A4D\u5206\uFF08\u6309\u89D2\u8272\uFF09",
      "\u6392\u540D\u8CFD\u7A4D\u5206",
      "\u6392\u4F4D\u79EF\u5206\uFF08\u6309\u89D2\u8272\uFF09",
      "\u6392\u4F4D\u79EF\u5206",
      "League Points",
      "League Point",
      "LP"
    ];
    const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]'];
    const NAV_KEY_PATTERNS = NAV_KEYWORDS.map((k) => k.replace(/\s+/g, "").toLowerCase());
    try {
      debugLog(`\u5F00\u59CBLP\u622A\u56FE\u6D41\u7A0B: ${id}`);
      await page.setUserAgent(config.userAgent);
      await page.setExtraHTTPHeaders({
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Referer": profileUrl(id)
      });
      await page.setViewport({ width: 1920, height: 1080 });
      if (runtimeCookie) {
        debugLog("\u5F00\u59CB\u8BBE\u7F6ECookie");
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          const value = valueParts.join("=");
          return {
            name: name2.trim(),
            value: value?.trim() || "",
            domain: ".streetfighter.com"
          };
        }).filter((cookie) => cookie.name && cookie.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      const profile = profileUrl(id);
      debugLog(`\u5BFC\u822A\u5230\u4E2A\u4EBA\u8D44\u6599\u9875: ${profile}`);
      await preSetConsentCookies(page);
      await page.goto(profile, { waitUntil: "domcontentloaded", timeout: 12e4 });
      await acceptCookiesIfPresent(page);
      await new Promise((r) => setTimeout(r, 1e3));
      await debugLogPlayPageStructure(page, "\u6392\u4F4D\u67E5\u8BE2-profile\u540E");
      let clickedNav = false;
      const navLiSelector = await page.evaluate((KEYS) => {
        const containers = Array.from(document.querySelectorAll("nav, ul, div"));
        const lis = containers.flatMap((c) => Array.from(c.querySelectorAll("li")));
        const found = lis.find((li) => {
          const text = li.innerText?.trim() || "";
          const cls = li.className || "";
          const looksNav = /\bplay_nav\b/i.test(cls) || /\bplay_nav_active\b/i.test(cls);
          const hasKeyword = KEYS.some((k) => text.toLowerCase().includes(k.toLowerCase()));
          return looksNav && hasKeyword;
        });
        if (found) {
          found.setAttribute("data-koishi-nav-lp", "1");
          return '[data-koishi-nav-lp="1"]';
        }
        const active = document.querySelector('li[class*="play_nav_active"]');
        if (active) {
          active.setAttribute("data-koishi-nav-lp", "1");
          return '[data-koishi-nav-lp="1"]';
        }
        return null;
      }, NAV_KEYWORDS);
      if (navLiSelector) {
        try {
          await page.waitForSelector(navLiSelector, { timeout: 5e3 });
          const el = await page.$(navLiSelector);
          if (el) {
            const liClass = await el.evaluate((n) => n.className);
            debugLog(`\u70B9\u51FBLP\u5BFC\u822A li\uFF08class: ${liClass}\uFF09`);
            await el.click();
            clickedNav = true;
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 12e3 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try {
                      await page.waitForSelector(s, { timeout: 2500 });
                      return;
                    } catch {
                    }
                  }
                })()
              ]);
            } catch {
              debugLog("\u5BFC\u822A\u70B9\u51FB\u540E\u7B49\u5F85\u7ED3\u675F\uFF0C\u7EE7\u7EED\u5904\u7406");
            }
            await debugLogPlayPageStructure(page, "\u6392\u4F4D\u67E5\u8BE2-profile\u70B9\u51FB\u540E");
          }
        } catch {
        }
      }
      try {
        const currentUrl = page.url();
        if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
          const play = playUrl(id);
          debugLog(`\u8DF3\u8F6C\u5230play\u9875: ${play}`);
          await preSetConsentCookies(page);
          await page.goto(play, { waitUntil: "domcontentloaded", timeout: 12e4 });
          await acceptCookiesIfPresent(page);
        }
      } catch (e) {
        debugLog("\u8DF3\u8F6C\u5230play\u9875\u5931\u8D25\uFF08\u5FFD\u7565\u5E76\u7EE7\u7EED\uFF09", e);
      }
      try {
        const playNavLiSelector = await page.evaluate((PATTERNS) => {
          var lis = Array.from(document.querySelectorAll("li"));
          var found = null;
          for (var i = 0; i < lis.length; i++) {
            var li = lis[i];
            var text = (li.innerText || "").replace(/\s+/g, "").toLowerCase();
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
            found.setAttribute("data-koishi-nav-lp-play", "1");
            return '[data-koishi-nav-lp-play="1"]';
          }
          return null;
        }, NAV_KEY_PATTERNS);
        if (playNavLiSelector) {
          await page.waitForSelector(playNavLiSelector, { timeout: 5e3 });
          const playNavLi = await page.$(playNavLiSelector);
          if (playNavLi) {
            const clickedText = await playNavLi.evaluate((el) => el.innerText?.trim() || "");
            debugLog(`\u5728 /play \u9875\u9762\u70B9\u51FB LP \u5BFC\u822A li\uFF08text: ${clickedText}\uFF09`);
            await playNavLi.click();
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 6e3 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try {
                      await page.waitForSelector(s, { timeout: 2e3 });
                      return;
                    } catch {
                    }
                  }
                })()
              ]);
            } catch {
            }
            await debugLogPlayPageStructure(page, "\u6392\u4F4D\u67E5\u8BE2-play\u70B9\u51FB\u540E");
          }
        } else {
          debugLog("\u5728 /play \u9875\u9762\u672A\u627E\u5230 LP \u5BFC\u822A li\uFF08\u7EAF\u6587\u672C\u5173\u952E\u8BCD\u672A\u547D\u4E2D\uFF09\uFF0C\u7EE7\u7EED\u5B9A\u4F4D play_inner \u5BB9\u5668");
          await debugLogPlayPageStructure(page, "\u6392\u4F4D\u67E5\u8BE2-play\u672A\u547D\u4E2D\u5BFC\u822A");
        }
      } catch (e) {
        debugLog("\u5728 /play \u9875\u9762\u70B9\u51FB LP \u5BFC\u822A li \u5931\u8D25\uFF08\u5FFD\u7565\u5E76\u7EE7\u7EED\uFF09", e);
      }
      let targetEl = null;
      let usedSelector = "";
      for (const sel of PLAY_INNER_SELECTORS) {
        try {
          await page.waitForSelector(sel, { timeout: 5e3 });
          targetEl = await page.$(sel);
          if (targetEl) {
            usedSelector = sel;
            debugLog(`\u627E\u5230 play_inner \u5BB9\u5668: ${sel}`);
            break;
          }
        } catch {
        }
      }
      if (!targetEl) {
        debugLog("\u672A\u547D\u4E2D play_inner \u9009\u62E9\u5668\uFF0C\u5C1D\u8BD5\u667A\u80FD\u5B9A\u4F4D play \u533A\u57DF...");
        const marker = await page.evaluate(() => {
          const nodes = Array.from(document.querySelectorAll("div,section,article"));
          const likely = nodes.find((el) => {
            const cls = (el.className || "").toString();
            const isPlay = /\bplay_/i.test(cls);
            const text = el.innerText || "";
            const hasNumber = /(?:\d{1,3}(?:,\d{3})+|\d{3,})/.test(text);
            const hasLPKeyword = /LP|League\s*Point|段位积分|排名賽積分/i.test(text);
            return isPlay && (hasNumber || hasLPKeyword);
          });
          if (likely) {
            likely.setAttribute("data-koishi-play-inner", "1");
            return '[data-koishi-play-inner="1"]';
          }
          return null;
        });
        if (marker) {
          try {
            await page.waitForSelector(marker, { timeout: 4e3 });
            targetEl = await page.$(marker);
            usedSelector = marker;
            if (targetEl) {
              debugLog(`\u667A\u80FD\u5B9A\u4F4D play \u533A\u57DF\u6210\u529F\uFF0C\u4F7F\u7528\u6807\u8BB0\u9009\u62E9\u5668: ${marker}`);
            }
          } catch {
          }
        }
      }
      if (!targetEl) {
        debugLog("play_inner \u5BB9\u5668\u4ECD\u672A\u627E\u5230\uFF0C\u5F00\u59CB\u8BCA\u65AD\u5931\u8D25\u539F\u56E0...");
        await debugLogPlayPageStructure(page, "\u6392\u4F4D\u67E5\u8BE2-\u5931\u8D25\u524D");
        throw await diagnoseScreenshotFailure(page);
      }
      await targetEl.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const screenshot = await targetEl.screenshot({ type: "png" });
      leaguePointScreenshotCache.set(cacheKey, screenshot);
      infoLog(`\u6210\u529F\u5B8C\u6210LP\u622A\u56FE\u5E76\u7F13\u5B58: ${id}${usedSelector ? `\uFF08selector: ${usedSelector}\uFF09` : ""}`);
      return screenshot;
    } finally {
      await page.close();
      debugLog("\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED");
    }
  }
  __name(takeLeaguePointScreenshot, "takeLeaguePointScreenshot");
  async function takeSiblingElementScreenshot(id, tabKeywords, cachePrefix) {
    const cacheKey = `${cachePrefix}:${id}`;
    const cached = leaguePointScreenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4F7F\u7528\u7F13\u5B58\u622A\u56FE (${cachePrefix}): ${id}`);
      return cached;
    }
    if (!ctx.puppeteer) {
      throw new Error("\u9700\u8981\u5B89\u88C5 puppeteer \u670D\u52A1\u624D\u80FD\u4F7F\u7528\u622A\u56FE\u529F\u80FD\u3002\u8BF7\u5B89\u88C5 koishi-plugin-puppeteer\u3002");
    }
    const page = await ctx.puppeteer.page();
    const TAB_KEY_PATTERNS = tabKeywords.map((k) => k.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase());
    const PLAY_INNER_SELECTORS = ['[class*="play_inner__"]', '[class*="play_inner"]'];
    const waitForTargetTabActive = /* @__PURE__ */ __name(async (stage) => {
      let activeMatched = false;
      let matchedActiveText = "";
      for (let i = 0; i < 18; i++) {
        try {
          matchedActiveText = await page.evaluate((PATTERNS) => {
            const normalize = /* @__PURE__ */ __name((t) => t.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase(), "normalize");
            const isVisible = /* @__PURE__ */ __name((el) => {
              const style = window.getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden") return false;
              const rect = el.getBoundingClientRect();
              return rect.width > 20 && rect.height > 12 && rect.top >= 0 && rect.top <= 520;
            }, "isVisible");
            const isActive = /* @__PURE__ */ __name((el) => /active|current|selected/i.test(String(el.className || "")) || el.getAttribute("aria-selected") === "true", "isActive");
            const tabLike = Array.from(document.querySelectorAll('li, button, a, [role="tab"], div, span')).map((node) => node).filter((node) => isActive(node) && isVisible(node));
            for (const node of tabLike) {
              const text = (node.innerText || "").trim();
              if (!text || text.length > 30) continue;
              const norm = normalize(text);
              if (PATTERNS.some((p) => norm === p || norm.includes(p))) {
                return text;
              }
            }
            return "";
          }, TAB_KEY_PATTERNS);
          activeMatched = Boolean(matchedActiveText);
        } catch {
          activeMatched = false;
          matchedActiveText = "";
        }
        if (activeMatched) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      if (!activeMatched) {
        const activeTabs = await page.evaluate(() => {
          const lis = Array.from(document.querySelectorAll("li")).filter((li) => /play_nav/i.test(li.className || ""));
          return lis.map((li) => {
            const text = (li.innerText || "").trim();
            const active = /active|current|selected/i.test(li.className || "") || li.getAttribute("aria-selected") === "true";
            return `${active ? "*" : ""}${text}`;
          }).join(" | ");
        });
        infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] ${stage} \u70B9\u51FB\u540E\u672A\u8FDB\u5165\u76EE\u6807active\uFF0C\u5F53\u524Dplay_nav: ${activeTabs || "\u65E0"}`);
        return false;
      }
      infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] ${stage} \u6FC0\u6D3Btab: ${matchedActiveText || "\u65E0"}`);
      return true;
    }, "waitForTargetTabActive");
    try {
      debugLog(`\u5F00\u59CBplay_nav\u622A\u56FE\u6D41\u7A0B (${cachePrefix}): ${id}`);
      await page.setUserAgent(config.userAgent);
      await page.setExtraHTTPHeaders({
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Referer": profileUrl(id)
      });
      await page.setViewport({ width: 1920, height: 1080 });
      if (runtimeCookie) {
        debugLog("\u5F00\u59CB\u8BBE\u7F6ECookie");
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          return { name: name2.trim(), value: valueParts.join("=")?.trim() || "", domain: ".streetfighter.com" };
        }).filter((c) => c.name && c.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      const profile = profileUrl(id);
      debugLog(`\u5BFC\u822A\u5230\u4E2A\u4EBA\u8D44\u6599\u9875: ${profile}`);
      await preSetConsentCookies(page);
      await page.goto(profile, { waitUntil: "domcontentloaded", timeout: 12e4 });
      await acceptCookiesIfPresent(page);
      await new Promise((r) => setTimeout(r, 1e3));
      let clickedNav = false;
      const profileNavSelector = await page.evaluate((PATTERNS) => {
        const normalize = /* @__PURE__ */ __name((t) => t.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase(), "normalize");
        const lis = Array.from(document.querySelectorAll("li")).filter((li) => /play_nav/i.test(li.className || ""));
        let best = null;
        let bestScore = -1;
        for (const li of lis) {
          const norm = normalize(li.innerText || "");
          let score = -1;
          for (const p of PATTERNS) {
            if (norm === p) score = Math.max(score, 2e3 + p.length);
            else if (norm.includes(p)) score = Math.max(score, 1e3 + p.length);
          }
          if (score > bestScore) {
            best = li;
            bestScore = score;
          }
        }
        if (best && bestScore > 0) {
          best.setAttribute("data-koishi-nav-sub", "1");
          return '[data-koishi-nav-sub="1"]';
        }
        return null;
      }, TAB_KEY_PATTERNS);
      if (profileNavSelector) {
        try {
          await page.waitForSelector(profileNavSelector, { timeout: 5e3 });
          const el = await page.$(profileNavSelector);
          if (el) {
            const clickedText = await el.evaluate((n) => n.innerText?.trim() || "");
            const clickedClass = await el.evaluate((n) => n.className || "");
            infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] \u5728profile\u9875\u70B9\u51FB play_nav: "${clickedText}" (class: ${clickedClass})`);
            await el.evaluate((node) => {
              node.scrollIntoView({ block: "center" });
              node.click();
            });
            try {
              await Promise.race([
                page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 12e3 }),
                (async () => {
                  for (const s of PLAY_INNER_SELECTORS) {
                    try {
                      await page.waitForSelector(s, { timeout: 3e3 });
                      return;
                    } catch {
                    }
                  }
                })()
              ]);
            } catch {
            }
            clickedNav = await waitForTargetTabActive("profile\u9875");
          }
        } catch {
        }
      }
      if (!clickedNav) {
        try {
          const currentUrl = page.url();
          if (!/\/play(?:[\/?#]|$)/.test(currentUrl)) {
            const play = playUrl(id);
            debugLog(`\u8DF3\u8F6C\u5230play\u9875: ${play}`);
            await preSetConsentCookies(page);
            await page.goto(play, { waitUntil: "domcontentloaded", timeout: 12e4 });
            await acceptCookiesIfPresent(page);
            await new Promise((r) => setTimeout(r, 1e3));
          }
        } catch (e) {
          debugLog("\u8DF3\u8F6C\u5230play\u9875\u5931\u8D25", e);
        }
        const playNavItems = await page.evaluate(() => {
          return Array.from(document.querySelectorAll("li")).filter((li) => /play_nav/i.test(li.className || "")).map((li) => {
            const text = (li.innerText || "").trim();
            const active = /active|current|selected/i.test(li.className || "");
            return `${active ? "*" : ""}${text}`;
          });
        });
        infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] play_nav\u5168\u90E8\u9879: ${playNavItems.join(" | ") || "\u65E0"}`);
        const playNavSelector = await page.evaluate((PATTERNS) => {
          const normalize = /* @__PURE__ */ __name((t) => t.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase(), "normalize");
          const lis = Array.from(document.querySelectorAll("li")).filter((li) => /play_nav/i.test(li.className || ""));
          let best = null;
          let bestScore = -1;
          for (const li of lis) {
            const norm = normalize(li.innerText || "");
            let score = -1;
            for (const p of PATTERNS) {
              if (norm === p) score = Math.max(score, 2e3 + p.length);
              else if (norm.includes(p)) score = Math.max(score, 1e3 + p.length);
            }
            if (score > bestScore) {
              best = li;
              bestScore = score;
            }
          }
          if (best && bestScore > 0) {
            best.setAttribute("data-koishi-nav-sub-play", "1");
            return '[data-koishi-nav-sub-play="1"]';
          }
          return null;
        }, TAB_KEY_PATTERNS);
        if (playNavSelector) {
          try {
            await page.waitForSelector(playNavSelector, { timeout: 5e3 });
            const el = await page.$(playNavSelector);
            if (el) {
              const clickedText = await el.evaluate((n) => n.innerText?.trim() || "");
              const clickedClass = await el.evaluate((n) => n.className || "");
              infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] \u5728play\u9875\u70B9\u51FB play_nav: "${clickedText}" (class: ${clickedClass})`);
              await el.evaluate((node) => {
                node.scrollIntoView({ block: "center" });
                node.click();
              });
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 8e3 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try {
                        await page.waitForSelector(s, { timeout: 3e3 });
                        return;
                      } catch {
                      }
                    }
                  })()
                ]);
              } catch {
              }
              clickedNav = await waitForTargetTabActive("play\u9875");
            }
          } catch {
          }
        }
      }
      if (!clickedNav) {
        debugLog("\u5C1D\u8BD5\u5728 play_play \u5BB9\u5668\u5185\u5339\u914D\u76EE\u6807\u5B50\u9879...");
        const playPlayItems = await page.evaluate(() => {
          const containers = Array.from(document.querySelectorAll('[class*="play_play"]'));
          const allItems = [];
          for (let ci = 0; ci < containers.length; ci++) {
            const container = containers[ci];
            const children = Array.from(container.children).map((el) => el).filter((el) => {
              const style = window.getComputedStyle(el);
              return style.display !== "none" && style.visibility !== "hidden";
            });
            for (let i = 0; i < children.length; i++) {
              const text = (children[i].innerText || "").trim();
              if (text && text.length <= 24) {
                allItems.push({ text, index: i, container: ci });
              }
            }
          }
          return allItems;
        });
        infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] play_play\u5B50\u9879: ${playPlayItems.map((item) => `${item.index + 1}:${item.text}`).join(" | ") || "\u65E0"}`);
        const playPlaySelector = await page.evaluate((PATTERNS) => {
          const normalize = /* @__PURE__ */ __name((t) => t.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase(), "normalize");
          const containers = Array.from(document.querySelectorAll('[class*="play_play"]'));
          for (const container of containers) {
            const children = Array.from(container.children).map((el) => el).filter((el) => {
              const style = window.getComputedStyle(el);
              return style.display !== "none" && style.visibility !== "hidden";
            });
            let best = null;
            let bestScore = -1;
            for (const child of children) {
              const text = (child.innerText || "").trim();
              if (!text || text.length > 24) continue;
              const norm = normalize(text);
              let score = -1;
              for (const p of PATTERNS) {
                if (norm === p) score = Math.max(score, 2e3 + p.length);
                else if (norm.includes(p)) score = Math.max(score, 1e3 + p.length);
              }
              if (score > bestScore) {
                best = child;
                bestScore = score;
              }
            }
            if (best && bestScore > 0) {
              best.setAttribute("data-koishi-play-play-item", "1");
              return '[data-koishi-play-play-item="1"]';
            }
          }
          return null;
        }, TAB_KEY_PATTERNS);
        if (playPlaySelector) {
          try {
            await page.waitForSelector(playPlaySelector, { timeout: 5e3 });
            const el = await page.$(playPlaySelector);
            if (el) {
              const clickedText = await el.evaluate((n) => n.innerText?.trim() || "");
              const clickedClass = await el.evaluate((n) => n.className || "");
              infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] \u5728play_play\u5BB9\u5668\u70B9\u51FB: "${clickedText}" (class: ${clickedClass})`);
              await el.evaluate((node) => {
                node.scrollIntoView({ block: "center" });
                node.click();
              });
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 8e3 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try {
                        await page.waitForSelector(s, { timeout: 3e3 });
                        return;
                      } catch {
                      }
                    }
                  })()
                ]);
              } catch {
              }
              clickedNav = await waitForTargetTabActive("play_play\u5BB9\u5668");
            }
          } catch {
          }
        }
      }
      if (!clickedNav) {
        debugLog("play_nav/play_play\u672A\u547D\u4E2D\uFF0C\u5C1D\u8BD5\u7EAF\u6587\u672C\u515C\u5E95\u5339\u914D...");
        const fallbackSelector = await page.evaluate((PATTERNS) => {
          const normalize = /* @__PURE__ */ __name((t) => t.replace(/\s+/g, "").replace(/[（）()]/g, "").toLowerCase(), "normalize");
          const candidates = Array.from(document.querySelectorAll("li, a, button")).map((el) => el).filter((el) => {
            const text = (el.innerText || "").trim();
            if (!text || text.length > 30) return false;
            if (text.length < 4) return false;
            const style = window.getComputedStyle(el);
            return style.display !== "none" && style.visibility !== "hidden";
          });
          let best = null;
          let bestScore = -1;
          for (const el of candidates) {
            const norm = normalize(el.innerText || "");
            let score = -1;
            for (const p of PATTERNS) {
              if (norm === p) score = Math.max(score, 2e3 + p.length);
              else if (norm.includes(p)) score = Math.max(score, 1e3 + p.length);
            }
            if (score > bestScore) {
              best = el;
              bestScore = score;
            }
          }
          if (best && bestScore > 0) {
            best.setAttribute("data-koishi-nav-fallback", "1");
            return '[data-koishi-nav-fallback="1"]';
          }
          return null;
        }, TAB_KEY_PATTERNS);
        if (fallbackSelector) {
          try {
            const el = await page.$(fallbackSelector);
            if (el) {
              const clickedText = await el.evaluate((n) => n.innerText?.trim() || "");
              infoLog(`[\u65B0\u67E5\u8BE2-${cachePrefix}] \u515C\u5E95\u5339\u914D\u70B9\u51FB: "${clickedText}"`);
              await el.evaluate((node) => {
                node.scrollIntoView({ block: "center" });
                node.click();
              });
              try {
                await Promise.race([
                  page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 8e3 }),
                  (async () => {
                    for (const s of PLAY_INNER_SELECTORS) {
                      try {
                        await page.waitForSelector(s, { timeout: 3e3 });
                        return;
                      } catch {
                      }
                    }
                  })()
                ]);
              } catch {
              }
              clickedNav = await waitForTargetTabActive("\u515C\u5E95");
            }
          } catch {
          }
        }
      }
      if (!clickedNav) {
        await debugLogPlayPageStructure(page, `\u65B0\u67E5\u8BE2-${cachePrefix}-\u5168\u90E8\u5339\u914D\u5931\u8D25`);
        throw new Error(`\u672A\u627E\u5230\u76EE\u6807Tab\uFF1A${tabKeywords.join("/")}\uFF08\u8BF7\u68C0\u67E5\u65E5\u5FD7\u4E2D play_nav \u5217\u8868\uFF09`);
      }
      let targetEl = null;
      let usedSelector = "";
      for (const sel of PLAY_INNER_SELECTORS) {
        try {
          await page.waitForSelector(sel, { timeout: 8e3 });
          targetEl = await page.$(sel);
          if (targetEl) {
            usedSelector = sel;
            debugLog(`\u627E\u5230 play_inner \u5BB9\u5668: ${sel}`);
            break;
          }
        } catch {
        }
      }
      if (!targetEl) {
        debugLog("play_inner \u5BB9\u5668\u672A\u627E\u5230\uFF0C\u5F00\u59CB\u8BCA\u65AD...");
        throw await diagnoseScreenshotFailure(page);
      }
      await targetEl.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const screenshot = await targetEl.screenshot({ type: "png" });
      leaguePointScreenshotCache.set(cacheKey, screenshot);
      infoLog(`\u6210\u529F\u5B8C\u6210play_nav\u622A\u56FE\u5E76\u7F13\u5B58 (${cachePrefix}): ${id}${usedSelector ? `\uFF08selector: ${usedSelector}\uFF09` : ""}`);
      return screenshot;
    } finally {
      await page.close();
      debugLog("\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED");
    }
  }
  __name(takeSiblingElementScreenshot, "takeSiblingElementScreenshot");
  async function takeBattlelogScreenshot(id) {
    const cacheKey = `battlelog_screenshot:${id}`;
    const cached = battlelogScreenshotCache.get(cacheKey);
    if (cached) {
      debugLog(`\u4ECE\u7F13\u5B58\u83B7\u53D6\u6218\u6597\u8BB0\u5F55\u622A\u56FE: ${id}`);
      return cached;
    }
    debugLog(`\u5F00\u59CB\u6218\u6597\u8BB0\u5F55\u622A\u56FE\u6D41\u7A0B: ${id}`);
    const url = battlelogUrl(id);
    const page = await ctx.puppeteer.page();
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
      '[class*="battle_list"]'
    ];
    try {
      debugLog("\u8BBE\u7F6E\u6D4F\u89C8\u5668\u73AF\u5883");
      await page.setUserAgent(config.userAgent);
      await page.setExtraHTTPHeaders({
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Referer": profileUrl(id)
      });
      await page.setViewport({ width: 1920, height: 1080 });
      if (runtimeCookie) {
        debugLog("\u5F00\u59CB\u8BBE\u7F6ECookie");
        const cookies = runtimeCookie.split(";").map((cookie) => {
          const [name2, ...valueParts] = cookie.trim().split("=");
          const value = valueParts.join("=");
          return {
            name: name2.trim(),
            value: value?.trim() || "",
            domain: ".streetfighter.com"
          };
        }).filter((cookie) => cookie.name && cookie.value);
        if (cookies.length > 0) {
          await page.setCookie(...cookies);
          debugLog(`\u6210\u529F\u8BBE\u7F6E ${cookies.length} \u4E2ACookie`);
        }
      }
      debugLog(`\u5F00\u59CB\u5BFC\u822A\u5230\u9875\u9762: ${url}`);
      await preSetConsentCookies(page);
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 12e4
      });
      await acceptCookiesIfPresent(page);
      debugLog("\u9875\u9762\u5BFC\u822A\u5B8C\u6210\uFF0C\u7B49\u5F85\u5185\u5BB9\u52A0\u8F7D");
      let matchedBattlelogSelector = "";
      try {
        for (const sel of BATTLELOG_INNER_SELECTORS) {
          try {
            await page.waitForSelector(sel, { timeout: 8e3 });
            matchedBattlelogSelector = sel;
            debugLog(`\u6218\u6597\u8BB0\u5F55\u5185\u5BB9\u5BB9\u5668\u5DF2\u51FA\u73B0 (${sel})\uFF0C\u5F00\u59CB\u7B49\u5F85\u6240\u6709\u5143\u7D20\u52A0\u8F7D...`);
            break;
          } catch {
          }
        }
        if (!matchedBattlelogSelector) {
          debugLog("\u6240\u6709\u6218\u6597\u8BB0\u5F55\u9009\u62E9\u5668\u5747\u672A\u5339\u914D\uFF0C\u5C1D\u8BD5\u76F4\u63A5\u622A\u56FE");
        }
      } catch (e) {
        debugLog("\u7B49\u5F85\u6218\u6597\u8BB0\u5F55\u5185\u5BB9\u8D85\u65F6\uFF0C\u5C1D\u8BD5\u76F4\u63A5\u622A\u56FE");
      }
      try {
        await page.evaluate(() => {
          window.scrollTo(0, document.body.scrollHeight);
        });
        await new Promise((r) => setTimeout(r, 1200));
        await page.evaluate(() => {
          window.scrollTo(0, 0);
        });
        await new Promise((r) => setTimeout(r, 600));
      } catch {
      }
      try {
        const sweep = await page.evaluate(async (selectors) => {
          let container = null;
          for (const sel of selectors) {
            container = document.querySelector(sel);
            if (container) break;
          }
          if (!container) return { steps: 0, imagesTotal: 0, imagesPending: 0 };
          const viewport = Math.max(window.innerHeight || 0, 800);
          const pageHeight = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
          const step = Math.max(Math.floor(viewport * 0.8), 320);
          let y = 0;
          let steps = 0;
          while (y < pageHeight) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 260));
            y += step;
            steps++;
          }
          window.scrollTo(0, pageHeight);
          await new Promise((r) => setTimeout(r, 500));
          window.scrollTo(0, 0);
          await new Promise((r) => setTimeout(r, 500));
          const images = Array.from(container.querySelectorAll("img"));
          const imagesPending = images.filter((img) => !img.complete || img.naturalHeight === 0).length;
          return { steps, imagesTotal: images.length, imagesPending };
        }, BATTLELOG_INNER_SELECTORS);
        debugLog(`\u6218\u6597\u8BB0\u5F55\u61D2\u52A0\u8F7D\u626B\u63CF\u5B8C\u6210: \u6B65\u6570:${sweep.steps}, \u56FE\u7247:${sweep.imagesTotal}\u5F20, \u672A\u52A0\u8F7D:${sweep.imagesPending}\u5F20`);
      } catch (e) {
        debugLog("\u6218\u6597\u8BB0\u5F55\u61D2\u52A0\u8F7D\u626B\u63CF\u5F02\u5E38", e);
      }
      try {
        const startTime = Date.now();
        const MAX_WAIT = 12e4;
        let allReady = false;
        let lastPendingCount = -1;
        let stallCount = 0;
        let loggedProgress = false;
        while (Date.now() - startTime < MAX_WAIT) {
          const status = await page.evaluate((selectors) => {
            let container = null;
            for (const sel of selectors) {
              container = document.querySelector(sel);
              if (container) break;
            }
            if (!container) {
              return {
                hasContainer: false,
                hasContent: false,
                imagesTotal: 0,
                imagesPending: 0,
                avatarLikeNodes: 0,
                avatarMediaReady: 0,
                hasLoadingIndicator: false
              };
            }
            const hasContent = container.children.length > 0;
            const images = Array.from(container.querySelectorAll("img"));
            const imagesTotal = images.length;
            const imagesPending = images.filter((img) => !img.complete || img.naturalHeight === 0).length;
            const avatarCandidates = Array.from(container.querySelectorAll('[class*="avatar"], [class*="chara"], [class*="character"], [class*="fighter"], [class*="icon"], [class*="face"], [class*="thumb"], [class*="portrait"]'));
            const avatarMediaReady = avatarCandidates.filter((node) => {
              const bg = window.getComputedStyle(node).backgroundImage || "";
              const hasBgUrl = bg.includes("url(") && !/none/i.test(bg);
              const img = node.tagName === "IMG" ? node : null;
              const imgReady = !!img && img.complete && img.naturalHeight > 0;
              return hasBgUrl || imgReady;
            }).length;
            const anyBgMediaReady = Array.from(container.querySelectorAll("*")).some((el) => {
              const bg = window.getComputedStyle(el).backgroundImage || "";
              return bg.includes("url(") && !/none/i.test(bg);
            });
            const hasLoadingIndicator = !!container.querySelector('[class*="loading"], [class*="spinner"], [class*="progress"], [class*="skeleton"]') || /loading|加载中|読み込み中/i.test(container.innerText || "");
            const hasMediaReady = imagesTotal > 0 && imagesPending === 0 || avatarMediaReady > 0 || anyBgMediaReady;
            return {
              hasContainer: true,
              hasContent,
              imagesTotal,
              imagesPending,
              avatarLikeNodes: avatarCandidates.length,
              avatarMediaReady: hasMediaReady ? Math.max(avatarMediaReady, anyBgMediaReady ? 1 : 0) : 0,
              hasLoadingIndicator
            };
          }, BATTLELOG_INNER_SELECTORS);
          if (!status.hasContainer) {
            await new Promise((r) => setTimeout(r, 500));
            continue;
          }
          if (status.imagesPending === lastPendingCount) {
            stallCount++;
            if (stallCount > 20 && status.hasContent) {
              debugLog(`\u56FE\u7247\u52A0\u8F7D\u505C\u6EDE\uFF08${status.imagesPending} \u5F20\u672A\u52A0\u8F7D\uFF09\uFF0C\u7EE7\u7EED\u7B49\u5F85\u76F4\u5230\u8D85\u65F6`);
              stallCount = 0;
            }
          } else {
            stallCount = 0;
            lastPendingCount = status.imagesPending;
          }
          if (status.hasContent && status.imagesPending === 0 && status.avatarMediaReady > 0 && !status.hasLoadingIndicator) {
            allReady = true;
            break;
          }
          if (!loggedProgress && Date.now() - startTime > 3e3) {
            debugLog(`\u6218\u6597\u8BB0\u5F55\u52A0\u8F7D\u4E2D... \u5185\u5BB9:${status.hasContent ? "\u6709" : "\u65E0"}, \u56FE\u7247:${status.imagesTotal}\u5F20, \u672A\u52A0\u8F7D:${status.imagesPending}\u5F20, \u5934\u50CF\u5019\u9009:${status.avatarLikeNodes}, \u5934\u50CF\u5C31\u7EEA:${status.avatarMediaReady}, \u52A0\u8F7D\u6307\u793A\u5668:${status.hasLoadingIndicator ? "\u6709" : "\u65E0"}`);
            loggedProgress = true;
          }
          await new Promise((r) => setTimeout(r, 500));
        }
        if (allReady) {
          debugLog("\u6218\u6597\u8BB0\u5F55\u6240\u6709\u5143\u7D20\u52A0\u8F7D\u5B8C\u6210\uFF0C\u51C6\u5907\u622A\u56FE");
        } else {
          debugLog("\u6218\u6597\u8BB0\u5F55\u52A0\u8F7D\u7B49\u5F85\u7ED3\u675F\uFF08\u8D85\u65F6\u6216\u505C\u6EDE\uFF09\uFF0C\u7EE7\u7EED\u622A\u56FE");
        }
      } catch (e) {
        debugLog("\u7B49\u5F85\u6218\u6597\u8BB0\u5F55\u5143\u7D20\u52A0\u8F7D\u5F02\u5E38", e);
      }
      let element = null;
      let usedSelector = "";
      for (const sel of BATTLELOG_INNER_SELECTORS) {
        element = await page.$(sel);
        if (element) {
          usedSelector = sel;
          break;
        }
      }
      if (element) {
        debugLog(`\u627E\u5230\u6218\u6597\u8BB0\u5F55\u5BB9\u5668 (${usedSelector})\uFF0C\u622A\u53D6\u6307\u5B9A\u533A\u57DF`);
        await element.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const screenshot = await element.screenshot({ type: "png" });
        battlelogScreenshotCache.set(cacheKey, screenshot);
        infoLog(`\u6210\u529F\u5B8C\u6210\u6218\u6597\u8BB0\u5F55\u622A\u56FE\u5E76\u7F13\u5B58: ${id}`);
        return screenshot;
      } else {
        debugLog("\u6240\u6709\u6218\u6597\u8BB0\u5F55\u9009\u62E9\u5668\u5747\u672A\u5339\u914D\uFF0C\u8F93\u51FA\u9875\u9762\u7ED3\u6784\u8BCA\u65AD...");
        await debugLogPlayPageStructure(page, "\u6218\u6597\u8BB0\u5F55\u622A\u56FE-\u5931\u8D25\u524D");
        throw await diagnoseScreenshotFailure(page);
      }
    } finally {
      await page.close();
      debugLog("\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED");
    }
  }
  __name(takeBattlelogScreenshot, "takeBattlelogScreenshot");
  async function parseNuxtMeta(html) {
    try {
      const nuxtIdx = html.indexOf("__NUXT__");
      if (nuxtIdx >= 0) {
        const nuxtSlice = html.substring(nuxtIdx, nuxtIdx + 2e5);
        const titleMatch = nuxtSlice.match(/contentData:\{[^}]*title:"([^"]+)"/);
        const idMatch = nuxtSlice.match(/contentData:\{[^}]*_id:"([a-f0-9]{24})"/);
        if (titleMatch) {
          const title = titleMatch[1];
          const contentId = idMatch ? idMatch[1] : "";
          const versionMatch = title.match(/Ver\.?([\d.]+)/i);
          return { title, contentId, version: versionMatch ? versionMatch[1] : void 0 };
        }
      }
      const tMatch = html.match(/<title>([^<]+)<\/title>/);
      if (tMatch) {
        const title = tMatch[1].replace(/\s*-\s*sogamer\s*$/i, "").trim();
        return { title, contentId: "" };
      }
      return null;
    } catch {
      return null;
    }
  }
  __name(parseNuxtMeta, "parseNuxtMeta");
  async function fetchFrameDataMeta(url) {
    const contentId = extractContentId(url);
    if (!contentId) return null;
    const cacheKey = `meta:${contentId}`;
    const cached = framedataMetaCache.get(cacheKey);
    if (cached) return cached;
    try {
      const html = await ctx.http.get(url, {
        headers: { "User-Agent": config.userAgent, "Accept": "text/html" },
        timeout: HTTP_TIMEOUT
      });
      const meta = await parseNuxtMeta(html);
      if (meta) {
        framedataMetaCache.set(cacheKey, meta);
      }
      return meta;
    } catch (e) {
      debugLog("\u83B7\u53D6\u5E27\u6570\u9875\u9762\u5143\u6570\u636E\u5931\u8D25:", e);
      return null;
    }
  }
  __name(fetchFrameDataMeta, "fetchFrameDataMeta");
  function extractContentId(url) {
    const match = url.match(/\/content\/([a-f0-9]{24})/i);
    return match ? match[1] : null;
  }
  __name(extractContentId, "extractContentId");
  function isGoodGameWikiUrl(url) {
    try {
      const u = new URL(url);
      return u.hostname === "goodgamewiki.com";
    } catch {
      return false;
    }
  }
  __name(isGoodGameWikiUrl, "isGoodGameWikiUrl");
  async function takeWebpageScreenshot(url) {
    const cacheKey = `webpage:${url}`;
    return fetchBufferWithDiskFallback(webpageScreenshotCache, diskWebpageScreenshot, cacheKey, async () => {
      debugLog(`\u5F00\u59CB\u7F51\u9875\u622A\u56FE: ${url}`);
      const page = await ctx.puppeteer.page();
      try {
        await page.setUserAgent(config.userAgent);
        await page.setViewport({ width: 1920, height: 1080 });
        await page.goto(url, { waitUntil: "networkidle2", timeout: 6e4 });
        await new Promise((r) => setTimeout(r, 3e3));
        return await page.screenshot({ type: "png", fullPage: true });
      } finally {
        await page.close();
      }
    });
  }
  __name(takeWebpageScreenshot, "takeWebpageScreenshot");
  const FRAME_TABLE_SELECTORS = [
    '[class*="frame-data-table"]',
    '[class*="overflow-x-table"]',
    '[class*="soTable"]',
    "table.v-table",
    "table"
  ];
  async function takeFrameDataScreenshot(url) {
    const contentId = extractContentId(url) || url;
    const cacheKey = `framedata:${contentId}`;
    return fetchBufferWithDiskFallback(framedataScreenshotCache, diskFrameScreenshot, cacheKey, async () => {
      debugLog(`\u5F00\u59CB\u5E27\u6570\u622A\u56FE: ${url}`);
      const page = await ctx.puppeteer.page();
      try {
        await page.setUserAgent(config.userAgent);
        await page.setViewport({ width: 1920, height: 1080 });
        debugLog(`\u5BFC\u822A\u5230: ${url}`);
        await page.goto(url, { waitUntil: "networkidle2", timeout: 6e4 });
        let tableFound = false;
        for (const sel of FRAME_TABLE_SELECTORS) {
          try {
            await page.waitForSelector(sel, { timeout: 1e4 });
            tableFound = true;
            break;
          } catch {
          }
        }
        if (!tableFound) {
          await debugLogPlayPageStructure(page, "\u5E27\u6570\u67E5\u8BE2-\u5931\u8D25\u524D");
          throw await diagnoseScreenshotFailure(page);
        }
        let element = null;
        for (const sel of FRAME_TABLE_SELECTORS) {
          element = await page.$(sel);
          if (element) break;
        }
        if (element) {
          const box = await element.boundingBox();
          if (box) {
            const neededHeight = Math.ceil(box.y + box.height + 100);
            await page.setViewport({ width: 1920, height: Math.max(1080, neededHeight) });
          }
          await element.evaluate((el) => el.scrollIntoView({ block: "start" }));
          await new Promise((r) => setTimeout(r, 300));
          return await element.screenshot({ type: "png" });
        }
        return await page.screenshot({ type: "png", fullPage: true });
      } finally {
        await page.close();
      }
    });
  }
  __name(takeFrameDataScreenshot, "takeFrameDataScreenshot");
  async function crawlFrameDataUrls() {
    infoLog("\u5F00\u59CB\u722C\u53D6 goodgamewiki \u5E27\u6570\u8868\u6620\u5C04...");
    const page = await ctx.puppeteer.page();
    const result = {};
    try {
      await page.setUserAgent(config.userAgent);
      await page.setViewport({ width: 1920, height: 1080 });
      const GAME_ID = "62c53070c6e59e88f66c6054";
      debugLog(`\u5BFC\u822A\u5230\u8857\u97386\u6E38\u620F\u4E3B\u9875: gameMain/${GAME_ID}`);
      await page.goto(`https://goodgamewiki.com/gameMain/${GAME_ID}`, {
        waitUntil: "networkidle2",
        timeout: 3e4
      });
      await new Promise((r) => setTimeout(r, 3e3));
      debugLog("\u5C55\u5F00\u6240\u6709\u89D2\u8272\u5206\u7EC4...");
      for (let round = 0; round < 5; round++) {
        const expanded = await page.evaluate(() => {
          let count = 0;
          const headers = Array.from(document.querySelectorAll(".v-list-group__header"));
          for (const h2 of headers) {
            if (h2.getAttribute("aria-expanded") === "false") {
              h2.click();
              count++;
            }
          }
          return count;
        });
        if (expanded === 0) break;
        await new Promise((r) => setTimeout(r, 800));
      }
      const links = await page.evaluate(() => {
        const items = [];
        const allAnchors = Array.from(document.querySelectorAll("nav a"));
        for (const a of allAnchors) {
          const href = a.href;
          const text = (a.textContent || "").trim();
          if (!href.includes("/content/")) continue;
          let charName = "";
          const parent = a.closest(".v-list-group--sub-group");
          if (parent) {
            const header = parent.querySelector(".v-list-group__header .v-list-item__title");
            if (header) charName = (header.textContent || "").trim();
          }
          items.push({ charName, text, url: href });
        }
        return items;
      });
      debugLog(`\u4FA7\u8FB9\u680F\u5171\u627E\u5230 ${links.length} \u4E2A content \u94FE\u63A5`);
      for (const link of links) {
        if (link.text === "\u5E27\u6570\u8868" && link.charName) {
          result[link.charName] = link.url;
          debugLog(`  ${link.charName}: ${link.url}`);
        }
      }
      infoLog(`\u722C\u53D6\u5B8C\u6210\uFF0C\u5171\u53D1\u73B0 ${Object.keys(result).length} \u4E2A\u89D2\u8272\u7684\u5E27\u6570\u8868`);
      return result;
    } catch (e) {
      warnLog("\u722C\u53D6\u5E27\u6570\u8868\u6620\u5C04\u5931\u8D25:", e);
      return result;
    } finally {
      await page.close();
    }
  }
  __name(crawlFrameDataUrls, "crawlFrameDataUrls");
  const SF6_GAME_ID = "62c53070c6e59e88f66c6054";
  async function extractMoveList(page) {
    return await page.evaluate(() => {
      const list = document.querySelector(".hitbox-list");
      if (!list) return [];
      const items = Array.from(list.querySelectorAll("li"));
      return items.map((el) => (el.textContent || "").trim()).filter((t) => t.length > 0 && t.length < 30 && !t.includes("\u62DB\u5F0F\u5217\u8868"));
    });
  }
  __name(extractMoveList, "extractMoveList");
  async function fetchCharacterApiData(p1Param) {
    const cacheKey = `charapi:${p1Param}`;
    const cached = moveListCache.get(cacheKey);
    if (cached) return cached;
    const page = await ctx.puppeteer.page();
    try {
      await page.setUserAgent(config.userAgent);
      await page.setViewport({ width: 1920, height: 1080 });
      await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/`, {
        waitUntil: "domcontentloaded",
        timeout: 15e3
      });
      await new Promise((r) => setTimeout(r, 1e3));
      const result = await page.evaluate(async (name2) => {
        try {
          const resp = await fetch("https://goodgamewiki.com/api/get-character", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conditions: { name: name2 }, fields: ["moves", "name"] })
          });
          return await resp.json();
        } catch (e) {
          return { error: e.message };
        }
      }, p1Param);
      if (result?.character?.moves) {
        const moves = result.character.moves;
        moveListCache.set(cacheKey, moves);
        return moves;
      }
      debugLog("API \u8FD4\u56DE\u5F02\u5E38:", JSON.stringify(result).substring(0, 200));
      return null;
    } catch (e) {
      debugLog("API \u83B7\u53D6\u89D2\u8272\u6570\u636E\u5931\u8D25:", e);
      return null;
    } finally {
      await page.close();
    }
  }
  __name(fetchCharacterApiData, "fetchCharacterApiData");
  async function fetchMoveList(p1Param) {
    const cacheKey = `movelist:${p1Param}`;
    try {
      return await fetchWithDiskFallback(
        moveListCache,
        diskMoveList,
        cacheKey,
        async () => {
          const moves = await fetchCharacterApiData(p1Param);
          if (!moves || moves.length === 0) {
            debugLog("API \u83B7\u53D6\u62DB\u5F0F\u5217\u8868\u5931\u8D25\uFF0C\u964D\u7EA7\u5230 Puppeteer...");
            const page = await ctx.puppeteer.page();
            try {
              await page.setUserAgent(config.userAgent);
              await page.setViewport({ width: 1920, height: 1080 });
              await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/moves?p1=${encodeURIComponent(p1Param)}&i1=0`, {
                waitUntil: "networkidle2",
                timeout: 3e4
              });
              await new Promise((r) => setTimeout(r, 3e3));
              return await extractMoveList(page);
            } finally {
              await page.close();
            }
          }
          return moves.map((m) => m.numCmd);
        },
        (v) => Buffer.from(JSON.stringify(v)),
        (b) => JSON.parse(b.toString())
      );
    } catch (e) {
      debugLog("\u83B7\u53D6\u62DB\u5F0F\u5217\u8868\u5931\u8D25:", e);
      return [];
    }
  }
  __name(fetchMoveList, "fetchMoveList");
  async function fetchMoveMedia(p1Param, moveIndex) {
    for (const ext of ["gif", "png"]) {
      const tryCacheKey = `movemedia:${p1Param}:${moveIndex}:${ext}`;
      const memHit = moveGifCache.get(tryCacheKey);
      if (memHit !== void 0) return { buffer: memHit, type: ext };
      const diskHit = diskMoveGif.get(tryCacheKey);
      if (diskHit) {
        moveGifCache.set(tryCacheKey, diskHit);
        return { buffer: diskHit, type: ext };
      }
    }
    try {
      const moves = await fetchCharacterApiData(p1Param);
      if (!moves || moveIndex >= moves.length) {
        debugLog("API \u6570\u636E\u4E0D\u53EF\u7528\uFF0C\u964D\u7EA7\u5230 Puppeteer \u62E6\u622A...");
        return await fetchMoveMediaFallback(p1Param, moveIndex);
      }
      const move = moves[moveIndex];
      const gifUrls = move.gifs || [];
      if (gifUrls.length === 0) {
        debugLog(`\u62DB\u5F0F ${move.numCmd} \u65E0\u5A92\u4F53 (API gifs \u4E3A\u7A7A)`);
        return null;
      }
      const gifUrl = gifUrls[0];
      const isGif = gifUrl.includes(".gif");
      const mediaType = isGif ? "gif" : "png";
      debugLog(`\u4E0B\u8F7D\u62DB\u5F0F\u5A92\u4F53 (${mediaType}): ${gifUrl}`);
      const resp = await ctx.http.get(gifUrl, {
        responseType: "arraybuffer",
        timeout: 15e3
      });
      const buffer = Buffer.from(resp);
      const saveKey = `movemedia:${p1Param}:${moveIndex}:${mediaType}`;
      moveGifCache.set(saveKey, buffer);
      try {
        diskMoveGif.set(saveKey, buffer);
      } catch {
      }
      return { buffer, type: mediaType };
    } catch (e) {
      debugLog("API \u83B7\u53D6\u62DB\u5F0F\u5A92\u4F53\u5931\u8D25\uFF0C\u964D\u7EA7\u5230 Puppeteer:", e);
      return await fetchMoveMediaFallback(p1Param, moveIndex);
    }
  }
  __name(fetchMoveMedia, "fetchMoveMedia");
  async function fetchMoveMediaFallback(p1Param, moveIndex) {
    const page = await ctx.puppeteer.page();
    const mediaUrls = [];
    const handler = /* @__PURE__ */ __name((response) => {
      const url = response.url();
      if (url.includes("/games/") && (url.includes(".gif") || url.includes(".png"))) {
        if (!url.includes("/_nuxt/") && !url.includes("hm.baidu.com")) {
          mediaUrls.push(url);
        }
      }
    }, "handler");
    page.on("response", handler);
    try {
      await page.setUserAgent(config.userAgent);
      await page.setViewport({ width: 1920, height: 1080 });
      await page.goto(`https://goodgamewiki.com/gameMain/${SF6_GAME_ID}/moves?p1=${encodeURIComponent(p1Param)}&i1=${moveIndex}`, {
        waitUntil: "networkidle2",
        timeout: 3e4
      });
      await new Promise((r) => setTimeout(r, 4e3));
      if (mediaUrls.length === 0) return null;
      const gifUrl = mediaUrls.find((u) => u.includes(".gif")) || mediaUrls[0];
      const isGif = gifUrl.includes(".gif");
      const mediaType = isGif ? "gif" : "png";
      const resp = await ctx.http.get(gifUrl, { responseType: "arraybuffer", timeout: 15e3 });
      const buffer = Buffer.from(resp);
      const saveKey = `movemedia:${p1Param}:${moveIndex}:${mediaType}`;
      moveGifCache.set(saveKey, buffer);
      try {
        diskMoveGif.set(saveKey, buffer);
      } catch {
      }
      return { buffer, type: mediaType };
    } catch (e) {
      debugLog("Puppeteer \u964D\u7EA7\u83B7\u53D6\u5A92\u4F53\u5931\u8D25:", e);
      return null;
    } finally {
      page.off("response", handler);
      await page.close();
    }
  }
  __name(fetchMoveMediaFallback, "fetchMoveMediaFallback");
  function formatRankData(data) {
    const parts = [];
    const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId;
    parts.push(`\u73A9\u5BB6\uFF1A${playerInfo}`);
    parts.push(`\u4F7F\u7528\u89D2\u8272\uFF1A${data.character}`);
    parts.push(`\u6BB5\u4F4D\uFF1A${data.rankName}`);
    parts.push(`\u6392\u4F4D\u79EF\u5206\uFF1A${data.rankPoints.toLocaleString()}`);
    parts.push(`\u683C\u6597\u70B9\uFF1A${data.fightingPoints.toLocaleString()}`);
    if (data.title !== "\u65E0\u79F0\u53F7") parts.push(`\u79F0\u53F7\uFF1A${data.title}`);
    parts.push(`\u8BE6\u60C5\uFF1A${data.url}`);
    return parts.join("\n");
  }
  __name(formatRankData, "formatRankData");
  function formatWinRateData(data) {
    const parts = [];
    const playerInfo = data.playerName ? `${data.playerName} (ID: ${data.playerId})` : data.playerId;
    parts.push(`\u73A9\u5BB6\uFF1A${playerInfo}`);
    parts.push(`\u603B\u6218\u7EE9\uFF1A${data.totalWins}\u80DC/${data.totalBattles}\u6218`);
    parts.push(`\u603B\u80DC\u7387\uFF1A${data.winRate.toFixed(2)}%`);
    parts.push(`\u8BE6\u60C5\uFF1A${data.url}`);
    return parts.join("\n");
  }
  __name(formatWinRateData, "formatWinRateData");
  function inCooldown(key) {
    const last = cooldownMap.get(key) || 0;
    const now = Date.now();
    if (now - last < COOLDOWN_SEC * 1e3) return true;
    cooldownMap.set(key, now);
    return false;
  }
  __name(inCooldown, "inCooldown");
  async function getUserPlayerId(userId) {
    try {
      const bindings = await ctx.database.get("streetfighter6_binding", { userId });
      return bindings.length > 0 ? bindings[0].playerId : null;
    } catch (e) {
      warnLog("\u83B7\u53D6\u7528\u6237\u7ED1\u5B9AID\u5931\u8D25:", e);
      return null;
    }
  }
  __name(getUserPlayerId, "getUserPlayerId");
  async function parseQueryParam(session, param) {
    debugLog(`\u89E3\u6790\u67E5\u8BE2\u53C2\u6570: ${param}`);
    if (!param || param.trim() === "") {
      const playerId = await getUserPlayerId(session.userId);
      return {
        playerId,
        targetInfo: playerId ? "\uFF08\u4F7F\u7528\u5DF2\u7ED1\u5B9AID\uFF09" : ""
      };
    }
    const trimmedParam = param.trim();
    if (/^\d{5,}$/.test(trimmedParam)) {
      return {
        playerId: trimmedParam,
        targetInfo: ""
      };
    }
    if (session.elements && session.elements.length > 0) {
      const atElement = session.elements.find((el) => el.type === "at");
      if (atElement && atElement.attrs?.id) {
        const targetUserId = atElement.attrs.id;
        debugLog(`\u627E\u5230@\u7528\u6237: ${targetUserId}`);
        const playerId = await getUserPlayerId(targetUserId);
        return {
          playerId,
          targetInfo: playerId ? `\uFF08\u67E5\u8BE2\u7528\u6237 <@${targetUserId}> \u7684\u6570\u636E\uFF09` : ""
        };
      }
    }
    return {
      playerId: null,
      targetInfo: ""
    };
  }
  __name(parseQueryParam, "parseQueryParam");
  async function setUserPlayerId(userId, playerId) {
    try {
      const existing = await ctx.database.get("streetfighter6_binding", { userId });
      if (existing.length > 0) {
        await ctx.database.set("streetfighter6_binding", { userId }, { playerId });
      } else {
        await ctx.database.create("streetfighter6_binding", { userId, playerId });
      }
      infoLog(`\u6210\u529F\u8BBE\u7F6E\u7528\u6237 ${userId} \u7684\u73A9\u5BB6ID: ${playerId}`);
      return true;
    } catch (e) {
      warnLog("\u8BBE\u7F6E\u7528\u6237\u7ED1\u5B9AID\u5931\u8D25:", e);
      return false;
    }
  }
  __name(setUserPlayerId, "setUserPlayerId");
  async function removeUserPlayerId(userId) {
    try {
      await ctx.database.remove("streetfighter6_binding", { userId });
      infoLog(`\u6210\u529F\u79FB\u9664\u7528\u6237 ${userId} \u7684\u73A9\u5BB6ID\u7ED1\u5B9A`);
      return true;
    } catch (e) {
      warnLog("\u79FB\u9664\u7528\u6237\u7ED1\u5B9AID\u5931\u8D25:", e);
      return false;
    }
  }
  __name(removeUserPlayerId, "removeUserPlayerId");
  ctx.command("\u7ED1\u5B9AID <playerId:string>", "\u7ED1\u5B9A\u4F60\u7684 SF6 \u73A9\u5BB6ID").example("\u7ED1\u5B9AID 1234567890").action(async ({ session }, playerId) => {
    if (!session?.userId) {
      return "\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u7528\u6237\uFF0C\u8BF7\u5728\u79C1\u804A\u6216\u5DF2\u767B\u5F55\u72B6\u6001\u4E0B\u91CD\u8BD5\u3002";
    }
    if (!playerId) {
      return "\u7528\u6CD5\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>\n\u4F8B\u5982\uFF1A\u7ED1\u5B9AID 1234567890";
    }
    const id = playerId.trim();
    if (!/^\d{5,}$/.test(id)) {
      return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    }
    try {
      infoLog(`\u5F00\u59CB\u7ED1\u5B9AID\u64CD\u4F5C\uFF0C\u7528\u6237: ${session.userId}, \u53C2\u6570: ${playerId}`);
      const success = await setUserPlayerId(session.userId, id);
      if (success) {
        return `\u5DF2\u7ED1\u5B9A\u73A9\u5BB6ID\uFF1A${id}
\u4E4B\u540E\u53EF\u76F4\u63A5\u4F7F\u7528\uFF1A\u73A9\u5BB6\u67E5\u8BE2 / \u80DC\u7387\u67E5\u8BE2 / \u6218\u6597\u8BB0\u5F55`;
      } else {
        return "\u7ED1\u5B9A\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
      }
    } catch (e) {
      warnLog("\u7ED1\u5B9AID\u64CD\u4F5C\u5931\u8D25:", e);
      return `\u7ED1\u5B9A\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u89E3\u7ED1ID", "\u6E05\u9664\u5DF2\u7ED1\u5B9A\u7684 SF6 \u73A9\u5BB6ID").action(async ({ session }) => {
    if (!session?.userId) {
      return "\u65E0\u6CD5\u8BC6\u522B\u5F53\u524D\u7528\u6237\uFF0C\u8BF7\u5728\u79C1\u804A\u6216\u5DF2\u767B\u5F55\u72B6\u6001\u4E0B\u91CD\u8BD5\u3002";
    }
    try {
      infoLog(`\u5F00\u59CB\u89E3\u7ED1ID\u64CD\u4F5C\uFF0C\u7528\u6237: ${session.userId}`);
      const success = await removeUserPlayerId(session.userId);
      if (success) {
        return "\u5DF2\u6E05\u9664\u7ED1\u5B9A\u7684\u73A9\u5BB6ID\u3002";
      } else {
        return "\u89E3\u7ED1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
      }
    } catch (e) {
      warnLog("\u89E3\u7ED1ID\u64CD\u4F5C\u5931\u8D25:", e);
      return `\u89E3\u7ED1\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u73A9\u5BB6\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u6392\u4F4D\u79EF\u5206\u4FE1\u606F").example("\u73A9\u5BB6\u67E5\u8BE2 1234567890").example("\u73A9\u5BB6\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    try {
      infoLog(`\u5F00\u59CB\u6392\u4F4D\u67E5\u8BE2\uFF0C\u7528\u6237: ${session?.userId}, \u53C2\u6570: ${param}`);
      const { playerId: id, targetInfo } = await parseQueryParam(session, param);
      infoLog(`\u6700\u7EC8\u4F7F\u7528\u7684\u73A9\u5BB6ID: ${id}`);
      if (!id) {
        if (param && param.trim()) {
          if (session?.elements?.some((el) => el.type === "at")) {
            return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
          } else {
            return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u73A9\u5BB6\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u73A9\u5BB6\u67E5\u8BE2 @\u7528\u6237";
          }
        } else {
          return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        }
      }
      if (!/^\d{5,}$/.test(id)) {
        warnLog(`\u6392\u4F4D\u67E5\u8BE2\u5931\u8D25\uFF1AID\u683C\u5F0F\u9519\u8BEF - ${id}`);
        return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
      }
      const cdKey = session?.channelId ? `c:${session.channelId}` : `u:${session?.userId ?? "anon"}`;
      if (inCooldown(cdKey)) return `\u8BF7\u7A0D\u5019\u518D\u8BD5\uFF08\u51B7\u5374 ${COOLDOWN_SEC}s\uFF09`;
      if (!await ensureValidCookie()) {
        if (config.capcomEmail && config.capcomPassword) {
          return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
        } else {
          return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
        }
      }
      if (!config.enableTextOutput && !config.enableScreenshotOutput) {
        return "\u9519\u8BEF\uFF1A\u6587\u672C\u8F93\u51FA\u548C\u622A\u56FE\u8F93\u51FA\u90FD\u5DF2\u7981\u7528\uFF0C\u8BF7\u5728\u914D\u7F6E\u4E2D\u542F\u7528\u81F3\u5C11\u4E00\u9879\u3002";
      }
      infoLog(`\u5F00\u59CB\u67E5\u8BE2\u73A9\u5BB6: ${id}`);
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE && session) {
        try {
          const waitingMessage = await session.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u73A9\u5BB6 ${id} \u7684\u6392\u4F4D\u4FE1\u606F\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
          if (Array.isArray(waitingMessage) && waitingMessage[0]) {
            waitingMessageId = waitingMessage[0];
          }
          debugLog(`\u663E\u793A\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        } catch (e) {
          debugLog("\u53D1\u9001\u7B49\u5F85\u6D88\u606F\u5931\u8D25:", e);
        }
      }
      try {
        const results = { errors: [] };
        if (config.enableTextOutput) {
          debugLog("\u542F\u7528\u6587\u672C\u8F93\u51FA\uFF0C\u5F00\u59CB\u83B7\u53D6\u6392\u4F4D\u6570\u636E");
          try {
            const data = await getRankDataById(id);
            results.text = data;
            debugLog(`\u6392\u4F4D\u6587\u672C\u4FE1\u606F\u5DF2\u51C6\u5907`);
          } catch (e) {
            warnLog("\u6392\u4F4D\u6587\u672C\u83B7\u53D6\u5931\u8D25:", e);
            results.errors.push(`\u6587\u672C\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
          }
        }
        if (config.enableScreenshotOutput) {
          debugLog("\u542F\u7528\u622A\u56FE\u8F93\u51FA\uFF0C\u5F00\u59CB\u622A\u56FE");
          try {
            const screenshot = await takeScreenshot(id);
            results.screenshot = screenshot;
            debugLog(`\u6392\u4F4D\u622A\u56FE\u5DF2\u51C6\u5907`);
          } catch (e) {
            warnLog("\u6392\u4F4D\u622A\u56FE\u83B7\u53D6\u5931\u8D25:", e);
            results.errors.push(`\u622A\u56FE\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
          }
        }
        infoLog(`\u6392\u4F4D\u67E5\u8BE2\u5B8C\u6210`);
        await closeLoginPage();
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
            debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
          } catch (e) {
            debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F\u5931\u8D25: ${e}`);
          }
        }
        const responses = [];
        if (results.text) {
          try {
            const textOutput = formatRankData(results.text);
            await session?.send(textOutput);
            responses.push("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u6210\u529F");
          } catch (e) {
            warnLog("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u5931\u8D25:", e);
            responses.push("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u5931\u8D25");
          }
        }
        if (results.screenshot) {
          try {
            await session?.send(`\u{1F4F8} \u8BE6\u7EC6\u4FE1\u606F\u622A\u56FE\uFF1A`);
            await session?.send(import_koishi.h.image(results.screenshot, "image/png"));
            responses.push("\u622A\u56FE\u53D1\u9001\u6210\u529F");
          } catch (e) {
            warnLog("\u622A\u56FE\u53D1\u9001\u5931\u8D25:", e);
            responses.push("\u622A\u56FE\u53D1\u9001\u5931\u8D25");
          }
        }
        if (responses.length === 0) {
          if (results.errors.length > 0) {
            return `\u67E5\u8BE2\u5931\u8D25\uFF0C\u539F\u56E0\u5982\u4E0B\uFF1A
- ${results.errors.join("\n- ")}`;
          } else {
            return "\u67E5\u8BE2\u5B8C\u6210\u4F46\u6CA1\u6709\u53EF\u663E\u793A\u7684\u5185\u5BB9";
          }
        }
        if (results.errors.length > 0) {
          warnLog(`\u90E8\u5206\u67E5\u8BE2\u529F\u80FD\u5931\u8D25: ${results.errors.join(", ")}`);
        }
        return;
      } catch (e) {
        warnLog("\u67E5\u8BE2\u5931\u8D25:", e?.message);
        await closeLoginPage();
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
            debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
          } catch (e2) {
            debugLog("\u64A4\u56DE\u7B49\u5F85\u6D88\u606F\u5931\u8D25:", e2);
          }
        }
        if (String(e?.message).includes("Cookie")) {
          return "\u6392\u4F4D\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("puppeteer")) {
          return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
        }
        return `\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
    } catch (e) {
      warnLog("\u73A9\u5BB6\u67E5\u8BE2\u6574\u4F53\u5931\u8D25:", e);
      return `\u73A9\u5BB6\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u6392\u4F4D\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u6392\u4F4DLP\u4FE1\u606F\uFF08\u4EC5\u622A\u56FE\uFF09").example("\u6392\u4F4D\u67E5\u8BE2 1234567890").example("\u6392\u4F4D\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u6392\u4F4D\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u6392\u4F4D\u67E5\u8BE2 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `ranklp:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!config.enableScreenshotOutput) {
      return "\u9519\u8BEF\uFF1A\u622A\u56FE\u8F93\u51FA\u5DF2\u7981\u7528\uFF0C\u8BF7\u5728\u914D\u7F6E\u4E2D\u542F\u7528\u3002";
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        try {
          const waiting = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u6392\u4F4D\u79EF\u5206\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
          if (waiting && Array.isArray(waiting) && waiting[0]) {
            waitingMessageId = waiting[0];
          }
        } catch {
        }
      }
      try {
        const screenshot = await takeLeaguePointScreenshot(id);
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        await session?.send("\u6392\u4F4D\u4FE1\u606F\uFF1A");
        await session?.send(import_koishi.h.image(screenshot, "image/png"));
        return;
      } catch (e) {
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        warnLog("\u6392\u4F4DLP\u622A\u56FE\u5931\u8D25:", e);
        if (String(e?.message).includes("\u767B\u5F55")) {
          return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("Cookie")) {
          return "\u6392\u4F4D\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("puppeteer")) {
          return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
        }
        return `\u6392\u4F4D\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
    } catch (e) {
      warnLog("\u6392\u4F4D\u67E5\u8BE2\u6574\u4F53\u5931\u8D25:", e);
      return `\u6392\u4F4D\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u5927\u5E08\u5206\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u5927\u5E08\u5206\u4FE1\u606F\uFF08\u4EC5\u622A\u56FE\uFF09").example("\u5927\u5E08\u5206\u67E5\u8BE2 1234567890").example("\u5927\u5E08\u5206\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u5927\u5E08\u5206\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u5927\u5E08\u5206\u67E5\u8BE2 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `master_point:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!config.enableScreenshotOutput) {
      return "\u9519\u8BEF\uFF1A\u622A\u56FE\u8F93\u51FA\u5DF2\u7981\u7528\uFF0C\u8BF7\u5728\u914D\u7F6E\u4E2D\u542F\u7528\u3002";
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        try {
          const waiting = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u5927\u5E08\u5206\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
          if (waiting && Array.isArray(waiting) && waiting[0]) {
            waitingMessageId = waiting[0];
          }
        } catch {
        }
      }
      try {
        const screenshot = await takeSiblingElementScreenshot(id, ["Master\u8BC4\u5206\uFF08\u5404\u89D2\u8272\uFF09", "Master\u8BC4\u5206(\u5404\u89D2\u8272)", "Master\u8A55\u5206\uFF08\u5404\u89D2\u8272\uFF09", "Master\u8A55\u5206(\u5404\u89D2\u8272)", "Master\u8BC4\u5206\uFF08\u6309\u89D2\u8272\uFF09", "Master\u8BC4\u5206(\u6309\u89D2\u8272)", "Master\u8A55\u5206\uFF08\u6309\u89D2\u8272\uFF09", "Master\u8A55\u5206(\u6309\u89D2\u8272)"], "master_point");
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        await session?.send("\u5927\u5E08\u5206\u4FE1\u606F\uFF1A");
        await session?.send(import_koishi.h.image(screenshot, "image/png"));
        return;
      } catch (e) {
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        warnLog("\u5927\u5E08\u5206\u622A\u56FE\u5931\u8D25:", e);
        if (String(e?.message).includes("\u767B\u5F55")) {
          return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("Cookie")) {
          return "\u5927\u5E08\u5206\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("puppeteer")) {
          return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
        }
        return `\u5927\u5E08\u5206\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
    } catch (e) {
      warnLog("\u5927\u5E08\u5206\u67E5\u8BE2\u6574\u4F53\u5931\u8D25:", e);
      return `\u5927\u5E08\u5206\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u5404\u89D2\u8272\u5BF9\u6218\u6570\u4FE1\u606F\uFF08\u4EC5\u622A\u56FE\uFF09").example("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 1234567890").example("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `battle_count:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!config.enableScreenshotOutput) {
      return "\u9519\u8BEF\uFF1A\u622A\u56FE\u8F93\u51FA\u5DF2\u7981\u7528\uFF0C\u8BF7\u5728\u914D\u7F6E\u4E2D\u542F\u7528\u3002";
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        try {
          const waiting = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u5404\u89D2\u8272\u5BF9\u6218\u6570\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
          if (waiting && Array.isArray(waiting) && waiting[0]) {
            waitingMessageId = waiting[0];
          }
        } catch {
        }
      }
      try {
        const screenshot = await takeSiblingElementScreenshot(id, ["\u5BF9\u6218\uFF08\u5404\u89D2\u8272\uFF09", "\u5BF9\u6218(\u5404\u89D2\u8272)", "\u5C0D\u6230\uFF08\u5404\u89D2\u8272\uFF09", "\u5C0D\u6230(\u5404\u89D2\u8272)", "\u5BF9\u6218\uFF08\u6309\u89D2\u8272\uFF09", "\u5BF9\u6218(\u6309\u89D2\u8272)", "\u5C0D\u6230\uFF08\u6309\u89D2\u8272\uFF09", "\u5C0D\u6230(\u6309\u89D2\u8272)"], "battle_count");
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        await session?.send("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u4FE1\u606F\uFF1A");
        await session?.send(import_koishi.h.image(screenshot, "image/png"));
        return;
      } catch (e) {
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        warnLog("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u622A\u56FE\u5931\u8D25:", e);
        if (String(e?.message).includes("\u767B\u5F55")) {
          return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("Cookie")) {
          return "\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("puppeteer")) {
          return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
        }
        return `\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
    } catch (e) {
      warnLog("\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2\u6574\u4F53\u5931\u8D25:", e);
      return `\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u6210\u7EE9\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u6210\u7EE9\u4FE1\u606F\uFF08\u4EC5\u622A\u56FE\uFF09").example("\u6210\u7EE9\u67E5\u8BE2 1234567890").example("\u6210\u7EE9\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u6210\u7EE9\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u6210\u7EE9\u67E5\u8BE2 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `achievement:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!config.enableScreenshotOutput) {
      return "\u9519\u8BEF\uFF1A\u622A\u56FE\u8F93\u51FA\u5DF2\u7981\u7528\uFF0C\u8BF7\u5728\u914D\u7F6E\u4E2D\u542F\u7528\u3002";
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        try {
          const waiting = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u6210\u7EE9\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
          if (waiting && Array.isArray(waiting) && waiting[0]) {
            waitingMessageId = waiting[0];
          }
        } catch {
        }
      }
      try {
        const screenshot = await takeSiblingElementScreenshot(id, ["\u683C\u6597\u6210\u5C31", "\u683C\u9B25\u6210\u5C31", "\u5956\u7AE0\u65E5\u7A0B", "\u734E\u7AE0\u65E5\u7A0B", "\u6210\u7EE9", "\u6210\u7E3E"], "achievement");
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        await session?.send("\u6210\u7EE9\u4FE1\u606F\uFF1A");
        await session?.send(import_koishi.h.image(screenshot, "image/png"));
        return;
      } catch (e) {
        if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
          try {
            await session.bot.deleteMessage(session.channelId, waitingMessageId);
          } catch {
          }
        }
        warnLog("\u6210\u7EE9\u622A\u56FE\u5931\u8D25:", e);
        if (String(e?.message).includes("\u767B\u5F55")) {
          return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("Cookie")) {
          return "\u6210\u7EE9\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
        }
        if (String(e?.message).includes("puppeteer")) {
          return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
        }
        return `\u6210\u7EE9\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
    } catch (e) {
      warnLog("\u6210\u7EE9\u67E5\u8BE2\u6574\u4F53\u5931\u8D25:", e);
      return `\u6210\u7EE9\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u80DC\u7387\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u80DC\u7387\u4FE1\u606F").example("\u80DC\u7387\u67E5\u8BE2 1234567890").example("\u80DC\u7387\u67E5\u8BE2 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u80DC\u7387\u67E5\u8BE2 <\u73A9\u5BB6ID> \u6216 \u80DC\u7387\u67E5\u8BE2 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `winrate:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      infoLog(`\u5F00\u59CB\u67E5\u8BE2\u80DC\u7387: ${id}`);
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        const waitingMessage = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u80DC\u7387\u4FE1\u606F\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
        if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
          waitingMessageId = waitingMessage[0];
          debugLog(`\u663E\u793A\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        }
      }
      const promises = [];
      let textOutput = "";
      let screenshotBuffer;
      const results = { errors: [] };
      if (config.enableTextOutput) {
        debugLog("\u542F\u7528\u6587\u672C\u8F93\u51FA\uFF0C\u5F00\u59CB\u83B7\u53D6\u80DC\u7387\u6570\u636E");
        try {
          const data = await getWinRateDataById(id);
          results.text = data;
          textOutput = formatWinRateData(data);
          debugLog(`\u80DC\u7387\u6587\u672C\u4FE1\u606F\u5DF2\u51C6\u5907`);
        } catch (e) {
          warnLog("\u80DC\u7387\u6587\u672C\u83B7\u53D6\u5931\u8D25:", e);
          results.errors.push(`\u6587\u672C\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
        }
      }
      if (config.enableScreenshotOutput) {
        debugLog("\u542F\u7528\u622A\u56FE\u8F93\u51FA\uFF0C\u5F00\u59CB\u622A\u56FE");
        try {
          screenshotBuffer = await takeWinRateScreenshot(id);
          results.screenshot = screenshotBuffer;
          debugLog(`\u80DC\u7387\u622A\u56FE\u5DF2\u51C6\u5907`);
        } catch (e) {
          warnLog("\u80DC\u7387\u622A\u56FE\u83B7\u53D6\u5931\u8D25:", e);
          results.errors.push(`\u622A\u56FE\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
        }
      }
      infoLog(`\u80DC\u7387\u67E5\u8BE2\u5B8C\u6210`);
      if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waitingMessageId);
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        } catch (e) {
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F\u5931\u8D25: ${e}`);
        }
      }
      const responses = [];
      if (textOutput) {
        try {
          await session?.send(textOutput);
          responses.push("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u6210\u529F");
        } catch (e) {
          warnLog("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u5931\u8D25:", e);
          responses.push("\u6587\u672C\u4FE1\u606F\u53D1\u9001\u5931\u8D25");
        }
      }
      if (screenshotBuffer) {
        try {
          await session?.send(`\u{1F4F8} \u80DC\u7387\u8BE6\u60C5\u622A\u56FE\uFF1A`);
          await session?.send(import_koishi.h.image(screenshotBuffer, "image/png"));
          responses.push("\u622A\u56FE\u53D1\u9001\u6210\u529F");
        } catch (e) {
          warnLog("\u622A\u56FE\u53D1\u9001\u5931\u8D25:", e);
          responses.push("\u622A\u56FE\u53D1\u9001\u5931\u8D25");
        }
      }
      if (responses.length === 0) {
        if (results.errors.length > 0) {
          return `\u67E5\u8BE2\u5931\u8D25\uFF0C\u539F\u56E0\u5982\u4E0B\uFF1A
- ${results.errors.join("\n- ")}`;
        } else {
          return "\u67E5\u8BE2\u5B8C\u6210\u4F46\u6CA1\u6709\u53EF\u663E\u793A\u7684\u5185\u5BB9";
        }
      }
      if (results.errors.length > 0) {
        warnLog(`\u90E8\u5206\u67E5\u8BE2\u529F\u80FD\u5931\u8D25: ${results.errors.join(", ")}`);
      }
      return;
    } catch (e) {
      warnLog("\u80DC\u7387\u67E5\u8BE2\u5931\u8D25:", e);
      if (String(e?.message).includes("\u767B\u5F55")) {
        return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
      }
      if (String(e?.message).includes("Cookie")) {
        return "\u80DC\u7387\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
      }
      if (String(e?.message).includes("puppeteer")) {
        return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
      }
      return `\u80DC\u7387\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u6218\u6597\u8BB0\u5F55 [param:text]", "\u67E5\u8BE2 SF6 \u6218\u6597\u8BB0\u5F55").example("\u6218\u6597\u8BB0\u5F55 1234567890").example("\u6218\u6597\u8BB0\u5F55 @\u7528\u6237").action(async ({ session }, param) => {
    const { playerId: id, targetInfo } = await parseQueryParam(session, param);
    if (!id) {
      if (param && param.trim()) {
        if (session?.elements?.some((el) => el.type === "at")) {
          return "\u8BE5\u7528\u6237\u8FD8\u672A\u7ED1\u5B9A\u8857\u97386\u73A9\u5BB6ID\u3002\u8BF7\u63D0\u9192\u5176\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
        } else {
          return "\u53C2\u6570\u683C\u5F0F\u9519\u8BEF\u3002\u8BF7\u4F7F\u7528\uFF1A\u6218\u6597\u8BB0\u5F55 <\u73A9\u5BB6ID> \u6216 \u6218\u6597\u8BB0\u5F55 @\u7528\u6237";
        }
      } else {
        return "\u672A\u7ED1\u5B9A\u73A9\u5BB6ID\u3002\u8BF7\u5148\u4F7F\u7528\uFF1A\u7ED1\u5B9AID <\u73A9\u5BB6ID>";
      }
    }
    if (!/^\d{5,}$/.test(id)) return "\u73A9\u5BB6ID\u683C\u5F0F\u9519\u8BEF\uFF0C\u5E94\u8BE5\u662F5\u4F4D\u4EE5\u4E0A\u7684\u6570\u5B57\u3002";
    const userId = session?.userId || "unknown";
    const cooldownKey = `battlelog:${userId}:${id}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      infoLog(`\u5F00\u59CB\u67E5\u8BE2\u6218\u6597\u8BB0\u5F55: ${id}`);
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        const waitingMessage = await session?.send(`\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u6218\u6597\u8BB0\u5F55\uFF0C\u8BF7\u7A0D\u5019...${targetInfo}`);
        if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
          waitingMessageId = waitingMessage[0];
          debugLog(`\u663E\u793A\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        }
      }
      let screenshotBuffer;
      let errorMessage = "";
      try {
        debugLog("\u5F00\u59CB\u83B7\u53D6\u6218\u6597\u8BB0\u5F55\u622A\u56FE");
        screenshotBuffer = await takeBattlelogScreenshot(id);
        debugLog("\u6218\u6597\u8BB0\u5F55\u622A\u56FE\u5DF2\u51C6\u5907");
      } catch (e) {
        warnLog("\u6218\u6597\u8BB0\u5F55\u622A\u56FE\u83B7\u53D6\u5931\u8D25:", e);
        errorMessage = `\u622A\u56FE\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
      }
      infoLog(`\u6218\u6597\u8BB0\u5F55\u67E5\u8BE2\u5B8C\u6210`);
      if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waitingMessageId);
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        } catch (e) {
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F\u5931\u8D25: ${e}`);
        }
      }
      if (screenshotBuffer) {
        try {
          await session?.send(`\u{1F4F8} \u6218\u6597\u8BB0\u5F55\u622A\u56FE\uFF1A`);
          await session?.send(import_koishi.h.image(screenshotBuffer, "image/png"));
          return;
        } catch (e) {
          warnLog("\u622A\u56FE\u53D1\u9001\u5931\u8D25:", e);
          return "\u622A\u56FE\u53D1\u9001\u5931\u8D25";
        }
      } else {
        return errorMessage || "\u67E5\u8BE2\u5931\u8D25\uFF0C\u65E0\u6CD5\u83B7\u53D6\u6218\u6597\u8BB0\u5F55\u622A\u56FE";
      }
    } catch (e) {
      warnLog("\u6218\u6597\u8BB0\u5F55\u67E5\u8BE2\u5931\u8D25:", e);
      if (String(e?.message).includes("\u767B\u5F55")) {
        return "\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u767B\u5F55\u6743\u9650\u3002\u8BF7\u68C0\u67E5Cookie\u8BBE\u7F6E\u3002";
      }
      if (String(e?.message).includes("Cookie")) {
        return "\u6218\u6597\u8BB0\u5F55\u67E5\u8BE2\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
      }
      if (String(e?.message).includes("puppeteer")) {
        return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
      }
      return `\u6218\u6597\u8BB0\u5F55\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u73A9\u5BB6\u641C\u7D22 <...args>", "\u641C\u7D22 SF6 \u73A9\u5BB6").example("\u73A9\u5BB6\u641C\u7D22 \u5E7B\u60F3\u7AE5\u8A71").action(async ({ session }, ...args) => {
    const rawInput = args.join(" ");
    if (!rawInput) return "\u7528\u6CD5\uFF1A\u73A9\u5BB6\u641C\u7D22 <\u73A9\u5BB6\u540D\u79F0>\n\u4F8B\u5982\uFF1A\u73A9\u5BB6\u641C\u7D22 \u5E7B\u60F3\u7AE5\u8A71";
    let name2 = rawInput.trim().replace(/\s+/g, "");
    if (name2.length === 0) {
      return "\u73A9\u5BB6\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u4E0D\u5141\u8BB8\u4EC5\u4F7F\u7528\u7A7A\u683C\u3002";
    }
    if (/[\x00-\x1f\x7f]/.test(name2)) {
      return "\u73A9\u5BB6\u540D\u79F0\u5305\u542B\u65E0\u6548\u63A7\u5236\u5B57\u7B26\uFF0C\u8BF7\u68C0\u67E5\u540E\u91CD\u8BD5\u3002";
    }
    const userId = session?.userId || "unknown";
    const cooldownKey = `search:${userId}:${name2}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    if (!await ensureValidCookie()) {
      if (config.capcomEmail && config.capcomPassword) {
        return "\u81EA\u52A8\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u6216\u7A0D\u540E\u91CD\u8BD5\u3002\u60A8\u4E5F\u53EF\u4EE5\u5C1D\u8BD5\u624B\u52A8\u8FD0\u884C `SF6\u767B\u5F55`\u3002";
      } else {
        return "\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E Cookie \u6216 CAPCOM \u8D26\u53F7\u4FE1\u606F\u3002";
      }
    }
    try {
      infoLog(`\u5F00\u59CB\u641C\u7D22\u73A9\u5BB6: ${name2}`);
      let waitingMessageId;
      if (SHOW_WAITING_MESSAGE) {
        const waitingMessage = await session?.send(`\u{1F50D} \u6B63\u5728\u641C\u7D22\u73A9\u5BB6 "${name2}"\uFF0C\u8BF7\u7A0D\u5019...`);
        if (waitingMessage && Array.isArray(waitingMessage) && waitingMessage[0]) {
          waitingMessageId = waitingMessage[0];
          debugLog(`\u663E\u793A\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        }
      }
      const results = { errors: [] };
      if (config.enableTextOutput) {
        try {
          debugLog("\u5F00\u59CB\u83B7\u53D6\u641C\u7D22\u7ED3\u679C\u6570\u636E");
          results.text = await getPlayerSearchData(name2);
          debugLog(`\u641C\u7D22\u7ED3\u679C\u6570\u636E\u5DF2\u51C6\u5907\uFF0C\u5171 ${results.text.length} \u4E2A\u7ED3\u679C`);
        } catch (e) {
          warnLog("\u641C\u7D22\u7ED3\u679C\u83B7\u53D6\u5931\u8D25:", e);
          results.errors.push(`\u6587\u672C\u67E5\u8BE2\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
        }
      }
      if (config.enableScreenshotOutput) {
        try {
          debugLog("\u5F00\u59CB\u83B7\u53D6\u641C\u7D22\u7ED3\u679C\u622A\u56FE");
          results.screenshot = await takePlayerSearchScreenshot(name2);
          debugLog("\u641C\u7D22\u7ED3\u679C\u622A\u56FE\u5DF2\u51C6\u5907");
        } catch (e) {
          warnLog("\u641C\u7D22\u622A\u56FE\u83B7\u53D6\u5931\u8D25:", e);
          results.errors.push(`\u622A\u56FE\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`);
        }
      }
      infoLog(`\u73A9\u5BB6\u641C\u7D22\u5B8C\u6210`);
      if (waitingMessageId && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waitingMessageId);
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F: ${waitingMessageId}`);
        } catch (e) {
          debugLog(`\u64A4\u56DE\u7B49\u5F85\u6D88\u606F\u5931\u8D25: ${e}`);
        }
      }
      const responses = [];
      if (results.text && results.text.length > 0) {
        try {
          if (config.enableForwardMessage && results.text.length > 1 && ["qq", "onebot"].includes(session?.platform ?? "")) {
            const contentNodes = [
              import_koishi.h.text(`\u{1F50D} \u641C\u7D22\u5230 ${results.text.length} \u4E2A\u73A9\u5BB6\uFF1A`),
              ...results.text.map(
                (player, index) => import_koishi.h.text(`${index + 1}. ${player.playerName}
ID: ${player.playerId}
\u94FE\u63A5: ${player.url}`)
              )
            ];
            await session?.send((0, import_koishi.h)("figure", {}, contentNodes));
            responses.push("\u5408\u5E76\u8F6C\u53D1\u6D88\u606F");
          } else {
            const header = `\u{1F50D} \u641C\u7D22\u5230 ${results.text.length} \u4E2A\u73A9\u5BB6\uFF1A`;
            const lines = results.text.map((player, index) => {
              return `${index + 1}. ${player.playerName}
   ID: ${player.playerId}
   \u94FE\u63A5: ${player.url}`;
            });
            const fullText = [header, "", ...lines].join("\n");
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
            responses.push("\u6587\u672C\u4FE1\u606F");
          }
        } catch (e) {
          warnLog("\u6587\u672C\u53D1\u9001\u5931\u8D25:", e);
          responses.push("\u6587\u672C\u53D1\u9001\u5931\u8D25");
        }
      } else if (config.enableTextOutput && (!results.text || results.text.length === 0)) {
        try {
          await session?.send(`\u672A\u627E\u5230\u540D\u79F0\u5305\u542B "${name2}" \u7684\u73A9\u5BB6`);
          responses.push("\u641C\u7D22\u7ED3\u679C\u4E3A\u7A7A");
        } catch (e) {
          warnLog("\u641C\u7D22\u7ED3\u679C\u53D1\u9001\u5931\u8D25:", e);
        }
      }
      if (results.screenshot) {
        try {
          await session?.send(`\u{1F4F8} \u641C\u7D22\u7ED3\u679C\u622A\u56FE\uFF1A`);
          await session?.send(import_koishi.h.image(results.screenshot, "image/png"));
          responses.push("\u622A\u56FE");
        } catch (e) {
          warnLog("\u622A\u56FE\u53D1\u9001\u5931\u8D25:", e);
          responses.push("\u622A\u56FE\u53D1\u9001\u5931\u8D25");
        }
      }
      if (responses.length === 0) {
        if (results.errors.length > 0) {
          return `\u641C\u7D22\u5931\u8D25\uFF0C\u539F\u56E0\u5982\u4E0B\uFF1A
- ${results.errors.join("\n- ")}`;
        } else {
          return "\u641C\u7D22\u5B8C\u6210\u4F46\u6CA1\u6709\u53EF\u663E\u793A\u7684\u5185\u5BB9";
        }
      }
      if (results.errors.length > 0) {
        warnLog(`\u90E8\u5206\u67E5\u8BE2\u529F\u80FD\u5931\u8D25: ${results.errors.join(", ")}`);
      }
      return;
    } catch (e) {
      warnLog("\u641C\u7D22\u5931\u8D25:", e?.message);
      if (String(e?.message).includes("Cookie")) {
        return "\u641C\u7D22\u5931\u8D25\uFF1A\u9700\u8981\u6709\u6548\u767B\u5F55 Cookie\u3002\u8BF7\u68C0\u67E5\u914D\u7F6E\u4E2D\u7684Cookie\u8BBE\u7F6E\u3002";
      }
      if (String(e?.message).includes("puppeteer")) {
        return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
      }
      return `\u641C\u7D22\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u7F51\u9875\u622A\u56FE <...args>", "\u622A\u53D6\u4EFB\u610F\u7F51\u9875\u7684\u5168\u9875\u622A\u56FE").example("\u7F51\u9875\u622A\u56FE https://example.com").action(async ({ session }, ...args) => {
    const url = args.join(" ").trim();
    if (!url) return "\u7528\u6CD5\uFF1A\u7F51\u9875\u622A\u56FE <\u7F51\u5740>\n\u4F8B\u5982\uFF1A\u7F51\u9875\u622A\u56FE https://example.com";
    let normalizedUrl = url;
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = "https://" + normalizedUrl;
    }
    try {
      new URL(normalizedUrl);
    } catch {
      return "\u8BF7\u63D0\u4F9B\u6709\u6548\u7684\u7F51\u5740\uFF08\u9700\u4EE5 http:// \u6216 https:// \u5F00\u5934\uFF09";
    }
    if (!ctx.puppeteer) {
      return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
    }
    const userId = session?.userId || "unknown";
    const urlHash = normalizedUrl.slice(0, 60);
    const cooldownKey = `webpage:${userId}:${urlHash}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    try {
      infoLog(`\u7F51\u9875\u622A\u56FE\u8BF7\u6C42: ${normalizedUrl}`);
      const waiting = await session?.send("\u{1F4F8} \u6B63\u5728\u622A\u53D6\u7F51\u9875\uFF0C\u8BF7\u7A0D\u5019...");
      const screenshot = await takeWebpageScreenshot(normalizedUrl);
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      await session?.send(`\u{1F4F8} \u7F51\u9875\u622A\u56FE\uFF1A${normalizedUrl}`);
      await session?.send(import_koishi.h.image(screenshot, "image/png"));
    } catch (e) {
      warnLog("\u7F51\u9875\u622A\u56FE\u5931\u8D25:", e);
      if (String(e?.message).includes("puppeteer")) {
        return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
      }
      return `\u7F51\u9875\u622A\u56FE\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u5E27\u6570\u67E5\u8BE2 [param:text]", "\u67E5\u8BE2 SF6 \u89D2\u8272\u5E27\u6570\u8868").example("\u5E27\u6570\u67E5\u8BE2 \u9686").example("\u5E27\u6570\u67E5\u8BE2 https://goodgamewiki.com/content/63c4f2ba253fc792a2a22ce2").action(async ({ session }, param) => {
    if (!param) return "\u7528\u6CD5\uFF1A\u5E27\u6570\u67E5\u8BE2 <\u89D2\u8272\u540D\u6216URL>\n\u4F8B\u5982\uFF1A\u5E27\u6570\u67E5\u8BE2 \u9686\n      \u5E27\u6570\u67E5\u8BE2 https://goodgamewiki.com/content/xxx";
    const userId = session?.userId || "unknown";
    let url;
    if (/^https?:\/\//i.test(param.trim()) || /goodgamewiki\.com/i.test(param.trim())) {
      url = param.trim();
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      try {
        new URL(url);
      } catch {
        return "URL \u683C\u5F0F\u4E0D\u6B63\u786E\uFF0C\u8BF7\u68C0\u67E5\u540E\u91CD\u8BD5\u3002";
      }
    } else {
      const name2 = param.trim();
      const mergedMap = { ...DEFAULT_FRAME_DATA_MAP, ...config.frameDataUrls || {} };
      const found = mergedMap[name2];
      if (!found) {
        const fuzzyKey = Object.keys(mergedMap).find((k) => k.includes(name2) || name2.includes(k));
        if (fuzzyKey) {
          url = mergedMap[fuzzyKey];
          debugLog(`\u6A21\u7CCA\u5339\u914D\u89D2\u8272: "${name2}" \u2192 "${fuzzyKey}"`);
        } else {
          return `\u672A\u627E\u5230\u89D2\u8272\u300C${name2}\u300D\u7684\u5E27\u6570\u6570\u636E\u3002
\u8BF7\u76F4\u63A5\u63D0\u4F9B goodgamewiki \u7684 URL\uFF0C\u6216\u4F7F\u7528\u300C\u5237\u65B0\u5E27\u6570\u6620\u5C04\u300D\u547D\u4EE4\u66F4\u65B0\u6620\u5C04\u8868\u3002`;
        }
      } else {
        url = found;
      }
    }
    if (!ctx.puppeteer) {
      return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
    }
    const cooldownKey = `framedata:${userId}:${extractContentId(url) || url.slice(0, 40)}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    try {
      infoLog(`\u5E27\u6570\u67E5\u8BE2: ${url}`);
      let meta = null;
      try {
        meta = await fetchFrameDataMeta(url);
      } catch {
      }
      const waiting = await session?.send("\u{1F50D} \u6B63\u5728\u67E5\u8BE2\u5E27\u6570\u6570\u636E\uFF0C\u8BF7\u7A0D\u5019...");
      let screenshotBuffer;
      let errorMessage = "";
      if (config.enableFrameDataScreenshot !== false) {
        try {
          screenshotBuffer = await takeFrameDataScreenshot(url);
        } catch (e) {
          warnLog("\u5E27\u6570\u622A\u56FE\u83B7\u53D6\u5931\u8D25:", e);
          errorMessage = `\u622A\u56FE\u83B7\u53D6\u5931\u8D25: ${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
        }
      }
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      const textParts = [];
      if (meta) {
        textParts.push(`\u{1F4CA} ${meta.title}`);
        textParts.push(`\u6765\u6E90: ${url}`);
      } else {
        textParts.push(`\u{1F4CA} \u5E27\u6570\u6570\u636E`);
        textParts.push(`\u6765\u6E90: ${url}`);
      }
      if (screenshotBuffer) {
        await session?.send(textParts.join("\n"));
        await session?.send(import_koishi.h.image(screenshotBuffer, "image/png"));
      } else {
        textParts.push(errorMessage || "\u67E5\u8BE2\u5931\u8D25\uFF0C\u65E0\u6CD5\u83B7\u53D6\u5E27\u6570\u622A\u56FE");
        return textParts.join("\n");
      }
    } catch (e) {
      warnLog("\u5E27\u6570\u67E5\u8BE2\u5931\u8D25:", e);
      if (String(e?.message).includes("puppeteer")) {
        return "\u622A\u56FE\u529F\u80FD\u4E0D\u53EF\u7528\uFF1A\u9700\u8981\u5B89\u88C5 puppeteer \u63D2\u4EF6\u3002";
      }
      return `\u5E27\u6570\u67E5\u8BE2\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u5237\u65B0\u5E27\u6570\u6620\u5C04", "\u81EA\u52A8\u722C\u53D6 goodgamewiki \u7684\u5E27\u6570\u8868 URL \u6620\u5C04").action(async ({ session }) => {
    if (!ctx.puppeteer) {
      return "\u722C\u53D6\u529F\u80FD\u9700\u8981 puppeteer \u63D2\u4EF6\uFF0C\u8BF7\u5148\u5B89\u88C5 koishi-plugin-puppeteer\u3002";
    }
    try {
      const waiting = await session?.send("\u{1F577}\uFE0F \u6B63\u5728\u722C\u53D6 goodgamewiki \u5E27\u6570\u8868\u6620\u5C04\uFF0C\u8FD9\u53EF\u80FD\u9700\u8981 30 \u79D2...");
      const mapping = await crawlFrameDataUrls();
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      if (Object.keys(mapping).length === 0) {
        return "\u26A0\uFE0F \u722C\u53D6\u672A\u53D1\u73B0\u4EFB\u4F55\u5E27\u6570\u8868\u6620\u5C04\u3002\u8BF7\u786E\u8BA4\u7F51\u7AD9\u53EF\u8BBF\u95EE\uFF0C\u6216\u624B\u52A8\u5728\u914D\u7F6E\u4E2D\u8BBE\u7F6E frameDataUrls\u3002";
      }
      config.frameDataUrls = { ...config.frameDataUrls, ...mapping };
      const lines = Object.entries(mapping).map(([name2, url]) => `  ${name2}: ${url}`);
      infoLog(`\u5E27\u6570\u6620\u5C04\u5DF2\u66F4\u65B0\uFF0C\u5171 ${lines.length} \u4E2A\u6761\u76EE`);
      return `\u2705 \u5E27\u6570\u6620\u5C04\u5DF2\u66F4\u65B0\uFF0C\u5171\u53D1\u73B0 ${lines.length} \u4E2A\u6761\u76EE\uFF1A
${lines.join("\n")}

\u8BF7\u5728\u63D2\u4EF6\u914D\u7F6E \u2192 frameDataUrls \u4E2D\u67E5\u770B\u548C\u7F16\u8F91\u3002`;
    } catch (e) {
      warnLog("\u722C\u53D6\u5E27\u6570\u6620\u5C04\u5931\u8D25:", e);
      return `\u722C\u53D6\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u62DB\u5F0F\u5217\u8868 <...args>", "\u67E5\u770B SF6 \u89D2\u8272\u7684\u62DB\u5F0F\u5217\u8868").example("\u62DB\u5F0F\u5217\u8868 \u9686").action(async ({ session }, ...args) => {
    const rawInput = args.join(" ");
    const charName = rawInput.trim();
    if (!charName) return "\u7528\u6CD5\uFF1A\u62DB\u5F0F\u5217\u8868 <\u89D2\u8272\u540D>\n\u4F8B\u5982\uFF1A\u62DB\u5F0F\u5217\u8868 \u9686";
    const name2 = charName;
    const movesParam = DEFAULT_MOVES_PARAMS[name2];
    if (!movesParam) {
      return `\u672A\u627E\u5230\u89D2\u8272\u300C${name2}\u300D\u7684\u62DB\u5F0F\u6570\u636E\u3002
\u652F\u6301\u7684\u89D2\u8272\uFF1A${Object.keys(DEFAULT_MOVES_PARAMS).join("\u3001")}`;
    }
    if (!ctx.puppeteer) {
      return "\u6B64\u529F\u80FD\u9700\u8981 puppeteer \u63D2\u4EF6\u3002";
    }
    const userId = session?.userId || "unknown";
    const cooldownKey = `movelist:${userId}:${name2}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    try {
      const waiting = await session?.send("\u{1F50D} \u6B63\u5728\u83B7\u53D6\u62DB\u5F0F\u5217\u8868\uFF0C\u8BF7\u7A0D\u5019...");
      const [moves, apiData] = await Promise.all([
        fetchMoveList(movesParam),
        fetchCharacterApiData(movesParam)
      ]);
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      if (moves.length === 0) {
        return `\u672A\u80FD\u83B7\u53D6\u300C${name2}\u300D\u7684\u62DB\u5F0F\u5217\u8868\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002`;
      }
      const noMediaSet = /* @__PURE__ */ new Set();
      if (apiData) {
        apiData.forEach((m) => {
          if (!m.gifs || m.gifs.length === 0) noMediaSet.add(m.numCmd);
        });
      }
      const lines = moves.map((m, i) => {
        const tag = noMediaSet.has(m) ? " (\u65E0\u6F14\u793A)" : "";
        return `[${i}] ${m}${tag}`;
      });
      const noMediaCount = noMediaSet.size;
      const tip = noMediaCount > 0 ? `
\u26A0\uFE0F ${noMediaCount} \u62DB\u65E0\u6F14\u793A\u52A8\u753B` : "";
      return `\u{1F3AE} ${name2} \u62DB\u5F0F\u5217\u8868\uFF08\u5171 ${moves.length} \u62DB\uFF09\uFF1A
${lines.join("\n")}${tip}

\u4F7F\u7528\u300C\u62DB\u5F0F\u6F14\u793A ${name2} <\u62DB\u5F0F\u540D>\u300D\u67E5\u770B\u62DB\u5F0F\u52A8\u753B`;
    } catch (e) {
      warnLog("\u62DB\u5F0F\u5217\u8868\u83B7\u53D6\u5931\u8D25:", e);
      return `\u83B7\u53D6\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("\u62DB\u5F0F\u6F14\u793A <...args>", "\u67E5\u770B SF6 \u89D2\u8272\u62DB\u5F0F\u6F14\u793A\u52A8\u753B").example("\u62DB\u5F0F\u6F14\u793A \u9686 5MP").example("\u62DB\u5F0F\u6F14\u793A \u80AF 236P").action(async ({ session }, ...args) => {
    const rawInput = args.join(" ");
    const parts = rawInput.trim().split(/\s+/);
    if (parts.length < 2) return "\u7528\u6CD5\uFF1A\u62DB\u5F0F\u6F14\u793A <\u89D2\u8272\u540D> <\u62DB\u5F0F\u540D>\n\u4F8B\u5982\uFF1A\u62DB\u5F0F\u6F14\u793A \u9686 5MP\n      \u62DB\u5F0F\u6F14\u793A \u80AF 236P";
    const name2 = parts[0];
    const move = parts.slice(1).join("");
    const movesParam = DEFAULT_MOVES_PARAMS[name2];
    if (!movesParam) {
      return `\u672A\u627E\u5230\u89D2\u8272\u300C${name2}\u300D\u7684\u62DB\u5F0F\u6570\u636E\u3002`;
    }
    if (!ctx.puppeteer) {
      return "\u6B64\u529F\u80FD\u9700\u8981 puppeteer \u63D2\u4EF6\u3002";
    }
    const userId = session?.userId || "unknown";
    const cooldownKey = `movegif:${userId}:${name2}:${move}`;
    if (inCooldown(cooldownKey)) {
      return `\u67E5\u8BE2\u592A\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002\uFF08\u51B7\u5374\u65F6\u95F4\uFF1A${COOLDOWN_SEC}\u79D2\uFF09`;
    }
    try {
      const [apiData, moves] = await Promise.all([
        fetchCharacterApiData(movesParam),
        fetchMoveList(movesParam)
      ]);
      let moveIndex = moves.indexOf(move);
      if (moveIndex < 0) {
        const fuzzy = moves.findIndex(
          (m) => m.replace(/\s+/g, "") === move.replace(/\s+/g, "") || m.toLowerCase() === move.toLowerCase()
        );
        if (fuzzy >= 0) moveIndex = fuzzy;
      }
      if (moveIndex < 0) {
        return `\u672A\u627E\u5230\u62DB\u5F0F\u300C${move}\u300D\u3002
${name2} \u7684\u62DB\u5F0F\u5217\u8868\uFF1A${moves.join("\u3001")}

\u63D0\u793A\uFF1A\u4F7F\u7528\u300C\u62DB\u5F0F\u5217\u8868 ${name2}\u300D\u67E5\u770B\u5B8C\u6574\u5217\u8868\u5E76\u590D\u5236\u62DB\u5F0F\u540D`;
      }
      if (apiData && moveIndex < apiData.length) {
        const moveData = apiData[moveIndex];
        if (!moveData.gifs || moveData.gifs.length === 0) {
          return `\u26A0\uFE0F\u300C${name2} ${move}\u300D\u6682\u65E0\u6F14\u793A\u52A8\u753B\uFF08\u7F51\u7AD9\u672A\u63D0\u4F9B\uFF09`;
        }
      }
      const waiting = await session?.send(`\u{1F3AC} \u6B63\u5728\u83B7\u53D6 ${name2} ${move} \u7684\u6F14\u793A\u52A8\u753B\uFF0C\u8BF7\u7A0D\u5019...`);
      const media = await fetchMoveMedia(movesParam, moveIndex);
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      if (!media) {
        return `\u672A\u80FD\u83B7\u53D6\u300C${name2} ${move}\u300D\u7684\u6F14\u793A\u52A8\u753B\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002`;
      }
      const mimeType = media.type === "gif" ? "image/gif" : "image/png";
      const label = media.type === "gif" ? "\u{1F3AC}" : "\u{1F5BC}\uFE0F";
      await session?.send(`${label} ${name2} ${move}`);
      await session?.send(import_koishi.h.image(media.buffer, mimeType));
    } catch (e) {
      warnLog("\u62DB\u5F0F\u6F14\u793A\u83B7\u53D6\u5931\u8D25:", e);
      return `\u83B7\u53D6\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  async function downloadAllAssets(charName, force = false) {
    let success = 0, fail = 0;
    const frameUrl = DEFAULT_FRAME_DATA_MAP[charName];
    if (frameUrl) {
      try {
        if (force) {
          const contentId = extractContentId(frameUrl) || frameUrl;
          framedataScreenshotCache.delete(`framedata:${contentId}`);
        }
        await takeFrameDataScreenshot(frameUrl);
        success++;
      } catch (e) {
        warnLog(`${charName} \u5E27\u6570\u622A\u56FE\u4E0B\u8F7D\u5931\u8D25:`, e);
        fail++;
      }
    }
    const movesParam = DEFAULT_MOVES_PARAMS[charName];
    if (movesParam) {
      try {
        const moves = await fetchMoveList(movesParam);
        for (let i = 0; i < moves.length; i++) {
          try {
            if (force) {
              moveGifCache.delete(`movegif:${movesParam}:${i}`);
            }
            const media = await fetchMoveMedia(movesParam, i);
            if (media) success++;
            else fail++;
          } catch {
            fail++;
          }
        }
      } catch (e) {
        warnLog(`${charName} \u62DB\u5F0F\u5217\u8868\u83B7\u53D6\u5931\u8D25:`, e);
        fail += 10;
      }
    }
    return { success, fail, total: success + fail };
  }
  __name(downloadAllAssets, "downloadAllAssets");
  function getBaseCharNames() {
    const seen = /* @__PURE__ */ new Set();
    const result = [];
    for (const name2 of Object.keys(DEFAULT_MOVES_PARAMS)) {
      if (name2.includes("\u9E97") || name2.includes("\u723E") || name2.includes("\u5091") || name2.includes("\u746A") || name2.includes("\u9054") || name2.includes("\u862D") || name2.includes("\u7DAD") || name2.includes("\u6B77")) continue;
      if (!seen.has(name2)) {
        seen.add(name2);
        result.push(name2);
      }
    }
    return result.length > 0 ? result : Object.keys(DEFAULT_MOVES_PARAMS);
  }
  __name(getBaseCharNames, "getBaseCharNames");
  ctx.command("\u62DB\u5F0F\u672C\u5730\u4E0B\u8F7D [\u89D2\u8272\u540D:text]", "\u9884\u4E0B\u8F7D\u89D2\u8272\u5E27\u6570\u8868\u548C\u62DB\u5F0FGIF\u5230\u672C\u5730\uFF0C\u4E4B\u540E\u65E0\u9700\u7F51\u7EDC\u4E5F\u80FD\u67E5\u8BE2").example("\u62DB\u5F0F\u672C\u5730\u4E0B\u8F7D \u9686").example("\u62DB\u5F0F\u672C\u5730\u4E0B\u8F7D     \uFF08\u4E0B\u8F7D\u5168\u90E8\u89D2\u8272\uFF09").action(async ({ session }, charName) => {
    if (!ctx.puppeteer) return "\u6B64\u529F\u80FD\u9700\u8981 puppeteer \u63D2\u4EF6\u3002";
    let chars;
    if (charName) {
      const name2 = charName.trim();
      if (!DEFAULT_MOVES_PARAMS[name2] && !DEFAULT_FRAME_DATA_MAP[name2]) {
        return `\u672A\u627E\u5230\u89D2\u8272\u300C${name2}\u300D\u3002\u652F\u6301\u7684\u89D2\u8272\uFF1A${Object.keys(DEFAULT_MOVES_PARAMS).join("\u3001")}`;
      }
      chars = [name2];
    } else {
      chars = getBaseCharNames();
    }
    const waiting = await session?.send(`\u{1F577}\uFE0F \u6B63\u5728\u4E0B\u8F7D ${chars.length} \u4E2A\u89D2\u8272\u7684\u6570\u636E\u5230\u672C\u5730\uFF0C\u8FD9\u53EF\u80FD\u9700\u8981\u51E0\u5206\u949F...`);
    let totalSuccess = 0, totalFail = 0;
    for (let idx = 0; idx < chars.length; idx++) {
      const name2 = chars[idx];
      await session?.send(`[${idx + 1}/${chars.length}] \u6B63\u5728\u4E0B\u8F7D ${name2} \u7684\u6570\u636E...`);
      const r = await downloadAllAssets(name2, false);
      totalSuccess += r.success;
      totalFail += r.fail;
    }
    if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
      try {
        await session.bot.deleteMessage(session.channelId, waiting[0]);
      } catch {
      }
    }
    return `\u2705 \u62DB\u5F0F\u672C\u5730\u4E0B\u8F7D\u5B8C\u6210\uFF01
\u6210\u529F: ${totalSuccess} \u4E2A\u6587\u4EF6
\u5931\u8D25: ${totalFail} \u4E2A

\u6570\u636E\u5DF2\u4FDD\u5B58\u5230\u672C\u5730\u78C1\u76D8\uFF0C\u4E4B\u540E\u5373\u4F7F\u7F51\u7AD9\u4E0D\u53EF\u7528\u4E5F\u80FD\u6B63\u5E38\u67E5\u8BE2\u3002`;
  });
  ctx.command("\u672C\u5730\u62DB\u5F0F\u66F4\u65B0 [\u89D2\u8272\u540D:text]", "\u5F3A\u5236\u4ECE\u7F51\u7AD9\u91CD\u65B0\u540C\u6B65\u62DB\u5F0F\u6570\u636E\uFF08\u5F53\u7F51\u7AD9\u6709\u66F4\u65B0\u65F6\u4F7F\u7528\uFF09").example("\u672C\u5730\u62DB\u5F0F\u66F4\u65B0 \u9686").example("\u672C\u5730\u62DB\u5F0F\u66F4\u65B0     \uFF08\u66F4\u65B0\u5168\u90E8\u89D2\u8272\uFF09").action(async ({ session }, charName) => {
    if (!ctx.puppeteer) return "\u6B64\u529F\u80FD\u9700\u8981 puppeteer \u63D2\u4EF6\u3002";
    let chars;
    if (charName) {
      const name2 = charName.trim();
      if (!DEFAULT_MOVES_PARAMS[name2] && !DEFAULT_FRAME_DATA_MAP[name2]) {
        return `\u672A\u627E\u5230\u89D2\u8272\u300C${name2}\u300D\u3002`;
      }
      chars = [name2];
    } else {
      chars = getBaseCharNames();
    }
    const waiting = await session?.send(`\u{1F504} \u6B63\u5728\u91CD\u65B0\u540C\u6B65 ${chars.length} \u4E2A\u89D2\u8272\u7684\u6570\u636E\uFF0C\u5F3A\u5236\u4ECE\u7F51\u7AD9\u62C9\u53D6...`);
    let totalSuccess = 0, totalFail = 0;
    for (let idx = 0; idx < chars.length; idx++) {
      const name2 = chars[idx];
      await session?.send(`[${idx + 1}/${chars.length}] \u6B63\u5728\u66F4\u65B0 ${name2} \u7684\u6570\u636E...`);
      const r = await downloadAllAssets(name2, true);
      totalSuccess += r.success;
      totalFail += r.fail;
    }
    if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
      try {
        await session.bot.deleteMessage(session.channelId, waiting[0]);
      } catch {
      }
    }
    return `\u2705 \u672C\u5730\u62DB\u5F0F\u66F4\u65B0\u5B8C\u6210\uFF01
\u6210\u529F: ${totalSuccess} \u4E2A\u6587\u4EF6
\u5931\u8D25: ${totalFail} \u4E2A

\u6240\u6709\u6570\u636E\u5DF2\u4ECE\u7F51\u7AD9\u91CD\u65B0\u540C\u6B65\u5230\u672C\u5730\u78C1\u76D8\u3002`;
  });
  ctx.command("SF6\u767B\u5F55", "\u624B\u52A8\u767B\u5F55CAPCOM ID\u83B7\u53D6Cookie").action(async ({ session }) => {
    if (!config.capcomEmail || !config.capcomPassword) {
      return "\u8BF7\u5148\u5728\u63D2\u4EF6\u914D\u7F6E\u4E2D\u8BBE\u7F6ECAPCOM ID\u90AE\u7BB1\u548C\u5BC6\u7801";
    }
    if (loginInProgress) {
      return "\u767B\u5F55\u6B63\u5728\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5";
    }
    if (captchaState) {
      try {
        await captchaState.page.close();
      } catch {
      }
      captchaState = null;
    }
    try {
      infoLog(`\u7528\u6237 ${session?.userId} \u624B\u52A8\u89E6\u53D1\u767B\u5F55`);
      const waiting = await session?.send("\u{1F504} \u6B63\u5728\u5C1D\u8BD5\u767B\u5F55CAPCOM ID\uFF0C\u8BF7\u7A0D\u5019...");
      const result = await performAutoLogin(true);
      if (waiting && Array.isArray(waiting) && waiting[0] && session?.bot?.deleteMessage && session?.channelId) {
        try {
          await session.bot.deleteMessage(session.channelId, waiting[0]);
        } catch {
        }
      }
      if (!result) {
        return "\u274C \u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u914D\u7F6E\u7684\u90AE\u7BB1\u5BC6\u7801\u662F\u5426\u6B63\u786E\uFF0C\u6216\u7A0D\u540E\u91CD\u8BD5";
      }
      if ("needsTextCaptcha" in result) {
        await session?.send(import_koishi.h.image(result.screenshot, "image/png"));
        return `\u26A0\uFE0F \u68C0\u6D4B\u5230\u9A8C\u8BC1\u7801\uFF0C\u8BF7\u67E5\u770B\u4E0A\u65B9\u622A\u56FE\u3002

\u8F93\u5165\u300CSF6\u9A8C\u8BC1\u7801 <\u9A8C\u8BC1\u7801>\u300D\u6765\u5B8C\u6210\u767B\u5F55\uFF08\u5269\u4F59 ${result.retries} \u6B21\u673A\u4F1A\uFF09`;
      }
      runtimeCookie = result.cookies;
      saveCookieToDisk(runtimeCookie);
      return "\u2705 \u767B\u5F55\u6210\u529F\uFF0C\u5DF2\u83B7\u53D6\u65B0\u7684Cookie\uFF08\u5DF2\u81EA\u52A8\u4FDD\u5B58\uFF0C\u91CD\u542F\u4E0D\u4E22\uFF09";
    } catch (e) {
      warnLog("\u624B\u52A8\u767B\u5F55\u5931\u8D25:", e);
      return `\u767B\u5F55\u5931\u8D25\uFF1A${e?.message || "\u672A\u77E5\u9519\u8BEF"}`;
    }
  });
  ctx.command("SF6\u9A8C\u8BC1\u7801 <code>", "\u8F93\u5165\u9A8C\u8BC1\u7801\u5B8C\u6210\u767B\u5F55").action(async ({ session }, code) => {
    if (!captchaState) {
      return "\u5F53\u524D\u6CA1\u6709\u5F85\u8F93\u5165\u7684\u9A8C\u8BC1\u7801\u3002\u8BF7\u5148\u4F7F\u7528\u300CSF6\u767B\u5F55\u300D\u89E6\u53D1\u767B\u5F55\u6D41\u7A0B\u3002";
    }
    if (!code?.trim()) {
      return "\u8BF7\u8F93\u5165\u9A8C\u8BC1\u7801\uFF0C\u683C\u5F0F\uFF1ASF6\u9A8C\u8BC1\u7801 <\u9A8C\u8BC1\u7801>";
    }
    infoLog(`\u7528\u6237 ${session?.userId} \u8F93\u5165\u9A8C\u8BC1\u7801: ${"*".repeat(code.trim().length)}`);
    const result = await submitCaptchaCode(code.trim());
    if (!result) {
      if (!captchaState) {
        return "\u274C \u9A8C\u8BC1\u5931\u8D25\uFF0C\u9A8C\u8BC1\u7801\u53EF\u80FD\u9519\u8BEF\u6B21\u6570\u8FC7\u591A\u3002\u8BF7\u91CD\u65B0\u4F7F\u7528\u300CSF6\u767B\u5F55\u300D\u3002";
      }
      return "\u274C \u9A8C\u8BC1\u5931\u8D25\uFF0C\u9A8C\u8BC1\u7801\u8F93\u5165\u6846\u53EF\u80FD\u5DF2\u53D8\u66F4\u3002\u8BF7\u91CD\u65B0\u4F7F\u7528\u300CSF6\u767B\u5F55\u300D\u3002";
    }
    if ("cookies" in result) {
      runtimeCookie = result.cookies;
      saveCookieToDisk(runtimeCookie);
      return "\u2705 \u9A8C\u8BC1\u7801\u6B63\u786E\uFF0C\u767B\u5F55\u6210\u529F\uFF01Cookie \u5DF2\u66F4\u65B0\uFF08\u5DF2\u81EA\u52A8\u4FDD\u5B58\uFF0C\u91CD\u542F\u4E0D\u4E22\uFF09\u3002";
    }
    if (result.retry) {
      await session?.send(import_koishi.h.image(result.screenshot, "image/png"));
      return `\u274C \u9A8C\u8BC1\u7801\u9519\u8BEF\uFF0C\u8BF7\u67E5\u770B\u65B0\u7684\u622A\u56FE\u3002\u5269\u4F59 ${result.retries} \u6B21\u673A\u4F1A\u3002
\u8F93\u5165\u300CSF6\u9A8C\u8BC1\u7801 <\u9A8C\u8BC1\u7801>\u300D\u91CD\u8BD5\u3002`;
    }
    return "\u274C \u672A\u77E5\u9519\u8BEF\uFF0C\u8BF7\u91CD\u8BD5\u3002";
  });
  ctx.command("SF6\u8BBE\u7F6ECookie <cookie:text>", "\u624B\u52A8\u8BBE\u7F6E Cookie\uFF08\u624B\u673A\u53CB\u597D\uFF0C\u91CD\u542F\u4E0D\u4E22\uFF09").action(async ({ session }, cookie) => {
    if (!cookie?.trim()) {
      return "\u7528\u6CD5\uFF1ASF6\u8BBE\u7F6ECookie <cookie\u5B57\u7B26\u4E32>\n\n\u83B7\u53D6 Cookie \u7684\u65B9\u6CD5\u89C1\uFF1A\nhttps://github.com/SixFlowers/koishi-plugin-streetfighter6-search/blob/main/tools/cookie-extractor.html";
    }
    if (captchaState) {
      try {
        await captchaState.page.close();
      } catch {
      }
      ;
      captchaState = null;
    }
    if (loginPage) {
      try {
        await loginPage.close();
      } catch {
      }
      ;
      loginPage = null;
    }
    const trimmed = cookie.trim();
    runtimeCookie = trimmed;
    saveCookieToDisk(trimmed);
    infoLog(`\u7528\u6237 ${session?.userId} \u624B\u52A8\u8BBE\u7F6E Cookie\uFF0C\u957F\u5EA6: ${trimmed.length}`);
    return `\u2705 Cookie \u5DF2\u8BBE\u7F6E\u5E76\u4FDD\u5B58\u5230\u78C1\u76D8\uFF08\u957F\u5EA6: ${trimmed.length} \u5B57\u7B26\uFF09\uFF0C\u91CD\u542F\u4E0D\u4E22\u3002`;
  });
  ctx.command("SF6\u72B6\u6001", "\u68C0\u67E5\u5F53\u524D\u767B\u5F55\u72B6\u6001").action(async ({ session }) => {
    const status = [];
    if (runtimeCookie) {
      status.push(`\u2705 Cookie\u72B6\u6001\uFF1A\u5DF2\u8BBE\u7F6E (${redactCookie(runtimeCookie)})`);
    } else {
      status.push("\u274C Cookie\u72B6\u6001\uFF1A\u672A\u8BBE\u7F6E");
    }
    if (config.capcomEmail && config.capcomPassword) {
      status.push(`\u2705 \u81EA\u52A8\u767B\u5F55\uFF1A\u5DF2\u914D\u7F6E (${config.capcomEmail.replace(/^(.{3}).*(@.*)$/, "$1***$2")})`);
    } else {
      status.push("\u274C \u81EA\u52A8\u767B\u5F55\uFF1A\u672A\u914D\u7F6E");
    }
    if (loginInProgress) {
      status.push("\u{1F504} \u767B\u5F55\u72B6\u6001\uFF1A\u767B\u5F55\u4E2D");
    } else if (lastLoginAttempt) {
      const timeSinceLogin = Math.floor((Date.now() - lastLoginAttempt) / 6e4);
      status.push(`\u23F0 \u4E0A\u6B21\u767B\u5F55\uFF1A${timeSinceLogin}\u5206\u949F\u524D`);
    } else {
      status.push("\u2B55 \u767B\u5F55\u72B6\u6001\uFF1A\u672A\u767B\u5F55");
    }
    if (ctx.puppeteer) {
      status.push("\u2705 Puppeteer\uFF1A\u53EF\u7528");
    } else {
      status.push("\u274C Puppeteer\uFF1A\u4E0D\u53EF\u7528 (\u9700\u8981\u5B89\u88C5 koishi-plugin-puppeteer)");
    }
    return `\u{1F50D} Street Fighter 6 \u63D2\u4EF6\u72B6\u6001\uFF1A

${status.join("\n")}`;
  });
  ctx.command("SF6\u6E05\u9664", "\u6E05\u9664\u5F53\u524DCookie\u53CA\u6240\u6709\u767B\u5F55\u72B6\u6001").action(async ({ session }) => {
    if (loginPage) {
      try {
        const cdp = await loginPage.createCDPSession();
        await cdp.send("Network.clearBrowserCookies");
        await cdp.send("Network.clearBrowserCache");
      } catch {
      }
      try {
        await loginPage.close();
      } catch {
      }
      loginPage = null;
    }
    if (captchaState) {
      try {
        await captchaState.page.close();
      } catch {
      }
      captchaState = null;
    }
    runtimeCookie = "";
    lastLoginAttempt = 0;
    try {
      if ((0, import_fs.existsSync)(COOKIE_FILE)) (0, import_fs.writeFileSync)(COOKIE_FILE, "", "utf8");
    } catch {
    }
    infoLog(`\u7528\u6237 ${session?.userId} \u624B\u52A8\u6E05\u9664\u6240\u6709\u767B\u5F55\u72B6\u6001\uFF08\u9875\u9762+\u7F13\u5B58+Cookie\uFF09`);
    return "\u2705 \u5DF2\u5F7B\u5E95\u6E05\u9664\uFF1A\u6D4F\u89C8\u5668\u9875\u9762\u5DF2\u5173\u95ED\u3001\u7F13\u5B58\u5DF2\u6E05\u7406\u3001Cookie \u5DF2\u5220\u9664\uFF08\u5185\u5B58+\u78C1\u76D8\uFF09\u3002\n\u4E0B\u6B21 SF6\u767B\u5F55 \u5C06\u662F\u5168\u65B0\u4F1A\u8BDD\u3002";
  });
  ctx.command("\u8857\u97386\u5E2E\u52A9", "\u67E5\u770B\u8857\u9738\u516D\u67E5\u8BE2\u547D\u4EE4\u6307\u5357").action(async ({ session }) => {
    return `\u8857\u9738\u516D\u67E5\u8BE2\u547D\u4EE4\u6307\u5357
\u73A9\u5BB6\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u57FA\u672C\u8D44\u6599\u9875\u9762
\u80DC\u7387\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u80DC\u7387\u9875\u9762
\u6392\u4F4D\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u6392\u4F4D\u9875\u9762
\u5927\u5E08\u5206\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u5927\u5E08\u5206\u9875\u9762
\u5404\u89D2\u8272\u5BF9\u6218\u6570\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u5404\u89D2\u8272\u7684\u5BF9\u6218\u6570\u9875\u9762
\u6218\u6597\u8BB0\u5F55 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u6218\u6597\u8BB0\u5F55\u9875\u9762(\u6B64\u529F\u80FD\u8FD4\u56DE\u4F1A\u6BD4\u8F83\u4E45,\u56E0\u4E3A\u9700\u8981\u7B49\u56FE\u7247\u52A0\u8F7D\u5B8C\u6210)
\u6210\u7EE9\u67E5\u8BE2 [uid]  --\u67E5\u8BE2\u73A9\u5BB6\u7684\u6210\u7EE9(\u683C\u6597\u6210\u5C31)\u9875\u9762
\u73A9\u5BB6\u641C\u7D22 [playerName]  --\u641C\u7D22\u73A9\u5BB6
\u7ED1\u5B9Aid [uid]  --\u7ED1\u5B9A\u73A9\u5BB6ID,\u5C06\u53D1\u51FA\u547D\u4EE4\u7528\u6237\u4E0E\u73A9\u5BB6ID\u7ED1\u5B9A\uFF0C\u4EE5\u540E\u67E5\u770B\u4E0D\u9700\u8981\u4E13\u95E8\u5E26ID\u5373\u53EF\u67E5\u770B\u81EA\u5DF1\u7684\u6570\u636E
\u89E3\u7ED1id [uid]  --\u89E3\u7ED1\u73A9\u5BB6ID,\u89E3\u9664\u7ED1\u5B9A
sf6\u767B\u5F55  --\u767B\u5F55
sf6\u6E05\u9664  --\u6E05\u9664
sf6\u72B6\u6001  --\u67E5\u770B\u767B\u5F55\u72B6\u6001
\u5E27\u6570\u67E5\u8BE2 [\u89D2\u8272\u540D|URL]  --\u67E5\u8BE2\u8857\u97386\u89D2\u8272\u5E27\u6570\u8868
\u62DB\u5F0F\u5217\u8868 [\u89D2\u8272\u540D]  --\u67E5\u770B\u89D2\u8272\u62DB\u5F0F\u5217\u8868
\u62DB\u5F0F\u6F14\u793A [\u89D2\u8272\u540D] [\u62DB\u5F0F\u540D]  --\u67E5\u770B\u89D2\u8272\u62DB\u5F0F\u6F14\u793A\u52A8\u753B
\u62DB\u5F0F\u672C\u5730\u4E0B\u8F7D [\u89D2\u8272\u540D]  --\u9884\u4E0B\u8F7D\u89D2\u8272\u6570\u636E\u5230\u672C\u5730\u78C1\u76D8(\u7F51\u5D29\u4E86\u4E5F\u80FD\u67E5)
\u672C\u5730\u62DB\u5F0F\u66F4\u65B0 [\u89D2\u8272\u540D]  --\u5F3A\u5236\u4ECE\u7F51\u7AD9\u91CD\u65B0\u540C\u6B65\u672C\u5730\u6570\u636E
\u5237\u65B0\u5E27\u6570\u6620\u5C04  --\u81EA\u52A8\u722C\u53D6goodgamewiki\u5E27\u6570\u8868URL\u6620\u5C04
\u7F51\u9875\u622A\u56FE [URL]  --\u622A\u53D6\u4EFB\u610F\u7F51\u9875\u7684\u5168\u9875\u622A\u56FE
\u5982\u679C\u51FA\u73B0\u767B\u5F55\u5931\u8D25\uFF0C\u8BF7\u4F7F\u7528sf6\u767B\u5F55\u91CD\u65B0\u767B\u5F55
\u4EE5\u4E0A[uid]\u5747\u4E3A\u9009\u586B\u53C2\u6570\uFF0C\u4E0D\u586B\u5219\u4F7F\u7528\u7ED1\u5B9A\u7684uid
\u5982\u679C\u9047\u5230bug\u53EF\u4EE5\u53CD\u9988\u7ED9\u6211,\u867D\u7136\u6211\u4E5F\u4E0D\u4E00\u5B9A\u4F1A\u4FEEqwq`;
  });
  ctx.on("dispose", () => {
    rankCache.clear();
    screenshotCache.clear();
    winRateCache.clear();
    winRateScreenshotCache.clear();
    battlelogScreenshotCache.clear();
    playerSearchCache.clear();
    playerSearchScreenshotCache.clear();
    webpageScreenshotCache.clear();
    framedataScreenshotCache.clear();
    framedataMetaCache.clear();
    moveListCache.clear();
    moveGifCache.clear();
    cooldownMap.clear();
  });
}
__name(apply, "apply");
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  Config,
  apply,
  inject,
  name
});
