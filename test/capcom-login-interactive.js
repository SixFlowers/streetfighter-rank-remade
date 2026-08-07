// test/capcom-login-interactive.js
// 交互式登录测试：填表提交 → 碰到验证码 → 截图展示 → 等你输入 → 自动提交
// 用法: node test/capcom-login-interactive.js <email> <password>

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const EMAIL = process.argv[2];
const PASSWORD = process.argv[3];
if (!EMAIL || !PASSWORD) {
  console.error('用法: node test/capcom-login-interactive.js <email> <password>');
  process.exit(1);
}

const OUT = path.join(__dirname, '..', 'test-output');
const CODE_FILE = path.join(OUT, 'captcha-code.txt');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// 通过文件等待用户输入验证码（每 2 秒检查一次）
async function waitForCode(timeoutSec = 120) {
  // 删除旧文件
  try { fs.unlinkSync(CODE_FILE); } catch {}
  console.log(`等待验证码输入... (文件: ${CODE_FILE})`);
  console.log('写入格式: echo "你的验证码" > test-output/captcha-code.txt\n');
  const start = Date.now();
  while (Date.now() - start < timeoutSec * 1000) {
    try {
      if (fs.existsSync(CODE_FILE)) {
        const code = fs.readFileSync(CODE_FILE, 'utf8').trim();
        if (code) {
          fs.unlinkSync(CODE_FILE);
          return code;
        }
      }
    } catch {}
    await sleep(2000);
  }
  return null;
}

async function tryEnterCode(page, code, attempt) {
  console.log(`\n[尝试 ${attempt}/3] 输入验证码: ${'*'.repeat(code.length)}`);

  // 找验证码输入框
  const inputSelectors = [
    'input[type="text"][name*="captcha"]',
    'input[type="text"][name*="code"]',
    'input[type="text"][id*="captcha"]',
    'input[type="text"][class*="captcha"]',
    'input[name*="answer"]',
    'input[placeholder*="验证"]',
    'input[placeholder*="code"]',
    'input[type="text"]:not([name*="email"]):not([type="email"]):not([type="password"]):not([type="hidden"])',
  ];

  let codeInput = null;
  for (const sel of inputSelectors) {
    try {
      codeInput = await page.$(sel);
      if (codeInput) {
        const name = await codeInput.evaluate(el => el.name || el.id || el.className || '?');
        console.log(`  ✓ 找到输入框: ${sel} (${name})`);
        break;
      }
    } catch {}
  }

  if (!codeInput) {
    console.log('  ✗ 找不到验证码输入框！列出所有 input...');
    const inputs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('input')).map(el => ({
        type: el.type,
        name: el.name,
        id: el.id,
        className: el.className?.substring(0, 40),
        placeholder: el.placeholder,
        visible: el.offsetParent !== null
      }));
    });
    console.log('  页面上的 input 元素:', JSON.stringify(inputs, null, 2));
    return false;
  }

  // 清空并输入
  await codeInput.click();
  await sleep(200);
  await codeInput.evaluate(el => el.value = '');
  await codeInput.type(code, { delay: 80 });

  // 找提交按钮
  const submitBtn = await page.$('button[type="submit"], input[type="submit"], button[class*="submit"], button[class*="continue"]');
  if (submitBtn) {
    await submitBtn.click();
  } else {
    await codeInput.press('Enter');
  }
  console.log('  ✓ 已提交');

  // 等待结果（页面可能已跳转，用 try 包裹）
  let afterText = '';
  let currentUrl = '';
  try {
    await sleep(5000);
    currentUrl = page.url();
    afterText = await page.evaluate(() => document.body.innerText.toLowerCase());
  } catch (e) {
    // 页面跳转导致 execution context 销毁 → 登录成功！
    if (e.message?.includes('Execution context was destroyed') || e.message?.includes('detached')) {
      currentUrl = page.url();
      console.log(`  🔄 页面已跳转 → ${currentUrl.substring(0, 80)}`);
      if (!currentUrl.includes('login') && !currentUrl.includes('auth')) {
        console.log('  ✅ 跳转后不在登录页，登录成功！');
        return 'success';
      }
    }
    console.log('  ⚠ 页面状态异常:', e.message?.substring(0, 80));
    return 'retry';
  }
  console.log('  提交后 URL:', currentUrl.substring(0, 100));
  console.log('  页面关键词:', afterText.substring(0, 150));

  // 截图
  const screenshotPath = path.join(OUT, `captcha-attempt-${attempt}.png`);
  try { await page.screenshot({ path: screenshotPath }); } catch {}

  // 判断
  const hasCaptcha = /解决挑战|验证您不是机器人|verify you are human|验证码|challenge/.test(afterText);
  const hasError = /错误|incorrect|invalid|不正确|无效|请重试|try again/.test(afterText);

  if (!currentUrl.includes('login') && !currentUrl.includes('auth')) {
    console.log('  ✅ 页面已跳转，登录成功！');
    return 'success';
  }
  if (hasCaptcha || hasError) {
    console.log(`  ❌ ${hasError ? '页面提示验证码错误' : '仍在验证码页面'}`);
    return 'retry';
  }
  if (/password|密码/.test(afterText)) {
    console.log('  ⚠ 仍在登录页面');
    return 'retry';
  }
  console.log('  ⚠ 状态不确定，假设成功');
  return 'success';
}

async function main() {
  console.log('=== Capcom 交互式登录测试 ===\n');

  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: false,
    args: ['--no-sandbox'],
    defaultViewport: { width: 1920, height: 1080 },
  });

  const page = await browser.newPage();

  try {
    // Step 1: 导航到登录页
    console.log('[1/5] 访问 Capcom 登录页...');
    await page.goto('https://www.streetfighter.com/6/buckler/zh-hans/auth/loginep?redirect_url=/', {
      waitUntil: 'domcontentloaded', timeout: 30000
    });
    await sleep(2000);
    console.log('  当前 URL:', page.url().substring(0, 80));

    // Step 2: 填写表单
    console.log('[2/5] 填写登录信息...');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    const emailInput = await page.$('input[type="email"]');
    await emailInput.click();
    await sleep(200);
    await emailInput.evaluate(el => el.value = '');
    await emailInput.type(EMAIL, { delay: 100 });
    console.log('  ✓ 邮箱已填写');

    const pwInput = await page.$('input[type="password"]');
    await pwInput.click();
    await sleep(200);
    await pwInput.evaluate(el => el.value = '');
    await pwInput.type(PASSWORD, { delay: 100 });
    console.log('  ✓ 密码已填写');

    // Step 3: 提交
    console.log('[3/5] 提交表单...');
    const submitBtn = await page.$('button[type="submit"]');
    await submitBtn.click();
    console.log('  ✓ 已提交');

    await sleep(5000);
    const afterText = await page.evaluate(() => document.body.innerText);
    console.log('  页面内容 (前 200 字):', afterText.substring(0, 200));

    // Step 4: 检查验证码
    if (/解决挑战|验证您不是机器人|verify you are human|验证码|challenge/.test(afterText.toLowerCase())) {
      console.log('\n⚠️ 检测到验证码！开始交互式处理...');
      await page.screenshot({ path: path.join(OUT, 'captcha-initial.png') });
      console.log('  截图已保存: test-output/captcha-initial.png\n');

      for (let attempt = 1; attempt <= 3; attempt++) {
        const code = await waitForCode(300); // 等 5 分钟
        if (!code) {
          console.log('  超时未收到验证码');
          continue;
        }
        console.log(`  ✓ 收到验证码: ${'*'.repeat(code.length)}`);

        const result = await tryEnterCode(page, code, attempt);
        if (result === 'success') {
          console.log('\n✅ 登录成功！');
          break;
        }
        if (attempt === 3) {
          console.log('\n❌ 3 次机会已用完');
        } else {
          console.log(`  剩余 ${3 - attempt} 次机会，验证码可能已刷新\n`);
        }
      }
    } else {
      // 没有验证码，检查是否登录成功
      console.log('[4/5] 未检测到验证码，检查登录状态...');
      const url = page.url();
      if (url.includes('login') || url.includes('auth')) {
        console.log('  ⚠ 仍在登录页，可能需要验证码但未被检测到');
        await page.screenshot({ path: path.join(OUT, 'stuck-on-login.png') });
        console.log('  截图: test-output/stuck-on-login.png');
      } else {
        console.log('  ✓ 已跳出登录页');
      }
    }

    // Step 5: 验证结果
    console.log('\n[5/5] 验证登录...');
    await page.goto('https://www.streetfighter.com/6/buckler/zh-hans/profile/3673694992', {
      waitUntil: 'domcontentloaded', timeout: 15000
    });
    await sleep(3000);
    await page.screenshot({ path: path.join(OUT, 'final-profile.png') });
    const profileText = await page.evaluate(() => document.body.innerText);
    const hasData = /所用角色|段位积分|character/.test(profileText);
    const hasLogin = /登录\s*\/\s*注册/i.test(profileText);
    console.log('  有排位数据?', hasData);
    console.log('  有登录入口?', hasLogin);

    if (hasData && !hasLogin) {
      const cookies = await page.cookies();
      const cookieStr = cookies.map(c => `${c.name}=${c.value}`).join('; ');
      console.log('\n🎉 登录成功！Cookie 长度:', cookieStr.length);
      // 保存 cookie 到文件
      fs.writeFileSync(path.join(OUT, 'success-cookie.txt'), cookieStr);
      console.log('Cookie 已保存到: test-output/success-cookie.txt');
    } else {
      console.log('\n❌ 登录未成功');
    }

  } catch (e) {
    console.error('异常:', e.message);
  } finally {
    console.log('\n浏览器保持打开 10 秒，可手动操作...');
    await sleep(10000);
    await browser.close();
    console.log('浏览器已关闭');
  }
}

main().catch(e => { console.error(e); process.exit(1); });
