// unit/looksLikeLoginPage.test.js
// Test the login page detection function with real-world HTML fixtures

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert');

// Extract looksLikeLoginPage from compiled output
const compiledCode = fs.readFileSync(
  path.join(__dirname, '..', '..', 'lib', 'index.js'),
  'utf8'
);

const fnMatch = compiledCode.match(/function looksLikeLoginPage\(html\) \{[\s\S]*?return false;\s*\}/);
if (!fnMatch) throw new Error('Could not extract looksLikeLoginPage from compiled output');

// Create testable function
const looksLikeLoginPage = new Function(
  'html',
  fnMatch[0]
    .replace('function looksLikeLoginPage(html) {', '')
    .replace(/}$/, '')
);

// Load fixtures
const FIXTURES = path.join(__dirname, '..', 'fixtures');
const loginHtml = fs.readFileSync(path.join(FIXTURES, 'login-page.html'), 'utf8');
const profileLoggedInHtml = fs.readFileSync(path.join(FIXTURES, 'profile-logged-in.html'), 'utf8');
const profileNotLoggedInHtml = fs.readFileSync(path.join(FIXTURES, 'profile-not-logged-in.html'), 'utf8');

test('looksLikeLoginPage — 登录页应返回 true', () => {
  assert.strictEqual(looksLikeLoginPage(loginHtml), true,
    '登录页应被检测为登录页');
});

test('looksLikeLoginPage — 已登录资料页应返回 false', () => {
  assert.strictEqual(looksLikeLoginPage(profileLoggedInHtml), false,
    '包含排位数据的资料页不应被检测为登录页');
});

test('looksLikeLoginPage — profile URL 但显示登录UI 应返回 true (v0.4.9 修复)', () => {
  assert.strictEqual(looksLikeLoginPage(profileNotLoggedInHtml), true,
    '即使 HTML 中包含 "profile"、"CFN" 等词，只要显示登录UI就应检测为登录页');
});

test('looksLikeLoginPage — 空 HTML 应返回 false', () => {
  assert.strictEqual(looksLikeLoginPage('<html><body></body></html>'), false);
});

test('looksLikeLoginPage — 只有登录关键词无表单应返回 false', () => {
  assert.strictEqual(
    looksLikeLoginPage('<html><body><a>登录</a><a>注册</a></body></html>'),
    false,
    '只有关键词没有表单元素不算登录页'
  );
});
