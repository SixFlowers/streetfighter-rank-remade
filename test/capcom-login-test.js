// test/capcom-login-test.js
// 独立测试脚本：直连 Capcom 登录，不走 Koishi，纯测登录流程
// 用法: node test/capcom-login-test.js <email> <password>

const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EMAIL = process.argv[2];
const PASSWORD = process.argv[3];
if (!EMAIL || !PASSWORD) {
  console.error('用法: node test/capcom-login-test.js <email> <password>');
  process.exit(1);
}

const OUTPUT_DIR = path.join(__dirname, '..', 'test-output');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

const BASE_URL = 'https://www.streetfighter.com/6/buckler';
const LOCALE = 'zh-hans';
const PROFILE_ID = '3673694992';

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  console.log('=== Capcom 登录测试 ===\n');
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: false, // 能看到浏览器窗口，方便观察
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1920, height: 1080 },
  });

  const page = await browser.newPage();
  let result = { success: false, cookies: null, message: '', screenshots: [] };

  try {
    // Step 1: 访问主页
    console.log('[1/5] 访问 Buckler 主页...');
    await page.goto(`${BASE_URL}/${LOCALE}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(2000);
    const homeHtml = await page.evaluate(() => document.documentElement.outerHTML);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'step1-homepage.png'), fullPage: false });
    result.screenshots.push('step1-homepage.png');

    // 检查主页是否已登录
    const looksLikeLogin = (html) => {
      const text = html.toLowerCase();
      const hasLoginKeywords = /login|signin|登录|請登入|サインイン|sign in/.test(text);
      const hasLoginForm = /type=["']password["']|login.?form|signin.?form|oauth|auth.?button/.test(text);
      const hasRealProfile = /character_character_status|段位积分|league.?point|所用角色|character_name/.test(text);
      if (hasLoginKeywords && hasLoginForm && !hasRealProfile) return true;
      return false;
    };
    console.log('  主页是登录页?', looksLikeLogin(homeHtml));
    console.log('  主页有 profile 链接?', /profile\/\d+/.test(homeHtml));

    // Step 2: 导航到登录页
    console.log('\n[2/5] 访问 CAPCOM 登录页面...');
    const loginUrl = `${BASE_URL}/${LOCALE}/auth/loginep?redirect_url=/`;
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'step2-login-page.png'), fullPage: false });
    result.screenshots.push('step2-login-page.png');

    // 检查跳转后的 URL
    const currentUrl = page.url();
    console.log('  当前 URL:', currentUrl.substring(0, 100));

    // 检查是否有验证码
    const pageText = await page.evaluate(() => document.body.innerText);
    if (/解决挑战|验证您不是机器人|verify you are human|确认码|验证码|cloudflare|challenge/.test(pageText.toLowerCase())) {
      console.log('  ⚠ 检测到验证码/机器人挑战！');
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'step2-captcha-detected.png') });
      result.message = 'CAPTCHA 检测到 — 无法自动通过';
      await browser.close();
      return result;
    }
    console.log('  页面内容关键词:', pageText.substring(0, 100));

    // Step 3: 填写登录表单
    console.log('\n[3/5] 填写登录表单...');
    try {
      await page.waitForSelector('input[type="email"]', { timeout: 10000 });
      const emailInput = await page.$('input[type="email"]');
      if (emailInput) {
        await emailInput.click();
        await sleep(300);
        await emailInput.evaluate(el => el.value = '');
        await emailInput.type(EMAIL, { delay: 150 });
        console.log('  ✓ 邮箱填写完成');
      }

      let passwordInput = await page.$('input[type="password"]');
      if (passwordInput) {
        await passwordInput.click();
        await sleep(300);
        await passwordInput.evaluate(el => el.value = '');
        await passwordInput.type(PASSWORD, { delay: 150 });
        console.log('  ✓ 密码填写完成');
      } else {
        console.log('  ✗ 找不到密码输入框');
      }
    } catch (e) {
      console.log('  ✗ 表单填写失败:', e.message);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'step3-form-filled.png'), fullPage: false });
    result.screenshots.push('step3-form-filled.png');

    // Step 4: 提交表单
    console.log('\n[4/5] 提交登录表单...');
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
      console.log('  ✓ 表单已提交');
    } else {
      console.log('  ✗ 找不到提交按钮');
    }

    // 等待 5 秒，检查有没有跳转或验证码
    await sleep(5000);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'step4-after-submit.png'), fullPage: false });
    result.screenshots.push('step4-after-submit.png');

    const postSubmitUrl = page.url();
    const postSubmitText = await page.evaluate(() => document.body.innerText);
    console.log('  提交后 URL:', postSubmitUrl.substring(0, 100));
    console.log('  提交后页面内容 (前 200 字):', postSubmitText.substring(0, 200));

    // 检查验证码
    if (/解决挑战|验证您不是机器人|verify you are human|确认码|验证码/.test(postSubmitText.toLowerCase())) {
      console.log('\n  ❌ 登录失败：需要人工验证码');
      result.message = 'CAPTCHA';
      await browser.close();
      return result;
    }

    // 检查是否还在登录页
    if (postSubmitUrl.includes('auth') || postSubmitUrl.includes('login')) {
      console.log('  ⚠ 仍在登录页面');

      // 等更久看会不会跳转
      console.log('  等待额外 15 秒观察...');
      await sleep(15000);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'step4-wait-more.png') });
      result.screenshots.push('step4-wait-more.png');

      const finalUrl = page.url();
      const finalText = await page.evaluate(() => document.body.innerText);
      console.log('  最终 URL:', finalUrl.substring(0, 100));
      console.log('  最终页面内容 (前 100 字):', finalText.substring(0, 100));

      if (finalUrl.includes('auth') || finalUrl.includes('login')) {
        // 再次检查验证码
        if (/验证码|challenge|captcha/i.test(finalText)) {
          result.message = 'CAPTCHA (延迟检测)';
        } else {
          result.message = '登录未跳转，可能是密码错误或页面改版';
        }
        await browser.close();
        return result;
      }
    }

    // Step 5: 检查登录是否成功
    console.log('\n[5/5] 验证登录结果...');
    await page.goto(`${BASE_URL}/${LOCALE}/profile/${PROFILE_ID}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(3000);
    await page.screenshot({ path: path.join(OUTPUT_DIR, 'step5-profile.png'), fullPage: false });
    result.screenshots.push('step5-profile.png');

    const profileText = await page.evaluate(() => document.body.innerText);
    const hasProfileData = /所用角色|段位积分|character/.test(profileText);
    const hasLogin = /登录\s*\/\s*注册|Sign\s*In/.test(profileText);

    console.log('  有排位数据?', hasProfileData);
    console.log('  有登录入口?', hasLogin);

    if (hasProfileData && !hasLogin) {
      // 提取 Cookie
      const cookies = await page.cookies();
      const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      result.cookies = cookieString;
      result.success = true;
      result.message = '登录成功';
      console.log('\n  ✅ 登录成功！');
      console.log('  Cookie 长度:', cookieString.length);
      console.log('  Cookie 数量:', cookies.length);
    } else if (hasLogin) {
      result.message = '登录失败 — 需要登录';
      console.log('\n  ❌ 未登录，profile 页面显示登录入口');
    } else {
      result.message = '登录状态不明';
      console.log('\n  ⚠ 无法确定登录状态');
    }

  } catch (e) {
    console.error('\n❌ 测试异常:', e.message);
    result.message = '异常: ' + e.message;
  } finally {
    await browser.close();
    console.log('\n浏览器已关闭');
    console.log('截图保存在: test-output/');
    console.log('结果:', JSON.stringify({ success: result.success, message: result.message }, null, 2));
  }

  return result;
}

main().catch(e => { console.error(e); process.exit(1); });
