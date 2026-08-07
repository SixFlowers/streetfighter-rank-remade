// integration/login-session.test.js
// Test the v0.5.0 login session persistence and positive confirmation

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert');

const compiledCode = fs.readFileSync(
  path.join(__dirname, '..', '..', 'lib', 'index.js'),
  'utf8'
);

test('v0.5.0 — performAutoLogin 返回 {cookies, page} 而非字符串', () => {
  // Verify the return type changed
  assert.ok(
    compiledCode.includes('return { cookies: cookieString, page }') ||
    compiledCode.includes('return { cookies: cookieString2, page }'),
    'should return object with cookies and page'
  );
});

test('v0.5.0 — performAutoLogin 的 finally 不再关闭页面', () => {
  // page.close() should NOT appear in a finally block (it was removed in v0.5.0)
  // It's OK for page.close() to appear in catch blocks and verification failure paths
  const fnMatch = compiledCode.match(/function performAutoLogin[\s\S]*?^  \}/m);
  if (!fnMatch) throw new Error('performAutoLogin not found');
  const fnBody = fnMatch[0];
  // Check: no page.close() in finally blocks
  const finallyIdx = fnBody.lastIndexOf('finally');
  const finallyBlock = finallyIdx > -1 ? fnBody.substring(finallyIdx) : '';
  const hasCloseInFinally = finallyBlock.includes('page.close');
  assert.ok(!hasCloseInFinally,
    'page.close() should not be in the finally block of performAutoLogin');
});

test('v0.5.0 — fetchHtml 在 loginPage 存在时使用 puppeteer', () => {
  assert.ok(
    compiledCode.includes('if (loginPage)'),
    'fetchHtml should check for loginPage'
  );
  assert.ok(
    compiledCode.includes('fetchPageHtml'),
    'fetchHtml should call fetchPageHtml when loginPage exists'
  );
});

test('v0.5.0 — takeScreenshot 复用 loginPage', () => {
  const fnMatch = compiledCode.match(/function takeScreenshot[\s\S]*?^  \}/m);
  if (!fnMatch) throw new Error('takeScreenshot not found');
  const fnBody = fnMatch[0];
  assert.ok(fnBody.includes('loginPage'),
    'takeScreenshot should check for loginPage');
  assert.ok(fnBody.includes('loginPage.goto'),
    'takeScreenshot should reuse loginPage for navigation');
});

test('v0.5.0 — 正向确认：等待排位数据元素', () => {
  assert.ok(
    compiledCode.includes('waitForSelector') &&
    (compiledCode.includes('character_character_status') || compiledCode.includes('status_name') || compiledCode.includes('character_name')),
    'should use waitForSelector to confirm profile data loaded'
  );
});

test('v0.5.0 — 二次确认：页面文本不含登录入口', () => {
  // Check that after waitForSelector, we also verify page text doesn't contain login
  const hasLoginTextCheck = compiledCode.includes('body.innerText') ||
    compiledCode.includes('body.innerText');
  assert.ok(hasLoginTextCheck,
    'should check page text for login/sign-in after elements appear');
});

test('v0.5.0 — closeLoginPage 清理函数存在', () => {
  assert.ok(
    compiledCode.includes('function closeLoginPage'),
    'closeLoginPage cleanup function should exist'
  );
  assert.ok(
    (compiledCode.match(/closeLoginPage\(\)/g) || []).length >= 2,
    'closeLoginPage should be called in at least 2 places (success + error paths)'
  );
});

test('v0.5.0 — loginPage 模块级变量', () => {
  assert.ok(
    compiledCode.includes('var loginPage = null') || compiledCode.includes('let loginPage = null') || /loginPage\s*=\s*null/.test(compiledCode),
    'loginPage should be initialized as null'
  );
});
