// integration/login-flow.test.js
// Integration test for the auto-login + cookie verification flow

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert');

const compiledCode = fs.readFileSync(
  path.join(__dirname, '..', '..', 'lib', 'index.js'),
  'utf8'
);

// Extract looksLikeLoginPage for testing the complete flow
const fnMatch = compiledCode.match(/function looksLikeLoginPage\(html\) \{[\s\S]*?return false;\s*\}/);
const looksLikeLoginPage = new Function(
  'html',
  fnMatch[0].replace('function looksLikeLoginPage(html) {', '').replace(/}$/, '')
);

// Load fixtures
const FIXTURES = path.join(__dirname, '..', 'fixtures');
const loginHtml = fs.readFileSync(path.join(FIXTURES, 'login-page.html'), 'utf8');
const profileLoggedInHtml = fs.readFileSync(path.join(FIXTURES, 'profile-logged-in.html'), 'utf8');
const profileNotLoggedInHtml = fs.readFileSync(path.join(FIXTURES, 'profile-not-logged-in.html'), 'utf8');

test('集成: Cookie验证流程 — 页面为登录页 → 触发重新登录', () => {
  // 模拟 performAutoLogin 中验证 Cookie 的逻辑:
  // 1. 导航到 profile/3673694992
  // 2. 获取页面 HTML
  // 3. 用 looksLikeLoginPage 判断

  const verifyHtml = profileNotLoggedInHtml;
  const isLoginPage = looksLikeLoginPage(verifyHtml);

  assert.strictEqual(isLoginPage, true,
    'profile 页面显示登录UI → 应触发完整登录流程');
});

test('集成: Cookie验证流程 — 页面有真实数据 → Cookie有效', () => {
  const verifyHtml = profileLoggedInHtml;
  const isLoginPage = looksLikeLoginPage(verifyHtml);

  assert.strictEqual(isLoginPage, false,
    'profile 页面显示排位数据 → Cookie有效，直接返回');
});

test('集成: 主页登录状态检测 — 未登录主页', () => {
  const mainPageHtml = loginHtml;
  const isLoggedIn = !looksLikeLoginPage(mainPageHtml) && /profile\/\d+/.test(mainPageHtml);

  assert.strictEqual(isLoggedIn, false,
    '未登录的主页不应被判定为已登录');
});

test('集成: 主页登录状态检测 — 已登录主页', () => {
  const mainPageHtml = profileLoggedInHtml;
  const isLoggedIn = !looksLikeLoginPage(mainPageHtml) && /profile\/\d+/.test(mainPageHtml);

  assert.strictEqual(isLoggedIn, true,
    '已登录主页（有 profile 链接且无登录UI）应判定为已登录');
});
