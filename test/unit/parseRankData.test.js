// unit/parseRankData.test.js
// Test rank data parsing with fixture HTML

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert');

// Extract parseRankData from compiled output
const compiledCode = fs.readFileSync(
  path.join(__dirname, '..', '..', 'lib', 'index.js'),
  'utf8'
);

const fnMatch = compiledCode.match(/function parseRankData\(html, playerId\) \{[\s\S]*?\n  \}/);
if (!fnMatch) throw new Error('Could not extract parseRankData');

// Inject the closure dependencies that parseRankData calls internally
const profileUrl = (id) => `https://www.streetfighter.com/6/buckler/zh-hans/profile/${id}`;
const debugLog = () => {}; // no-op for tests
const warnLog = () => {};

const parseRankData = new Function(
  'html', 'playerId', 'profileUrl', 'debugLog', 'warnLog',
  fnMatch[0]
    .replace('function parseRankData(html, playerId) {', '')
    .replace(/}$/, '')
);

const profileHtml = fs.readFileSync(
  path.join(__dirname, '..', 'fixtures', 'profile-logged-in.html'),
  'utf8'
);

test('parseRankData — 解析正常资料页', () => {
  const result = parseRankData(profileHtml, '3673694992', profileUrl, debugLog, warnLog);

  assert.strictEqual(result.playerId, '3673694992');
  assert.strictEqual(result.playerName, '玩家昵称');
  assert.strictEqual(result.character, '隆');
  assert.strictEqual(result.rankPoints, 15000);
  assert.strictEqual(result.rankName, '钻石');
});

test('parseRankData — 空 HTML 返回默认值', () => {
  const result = parseRankData('<html></html>', '123', profileUrl, debugLog, warnLog);

  assert.strictEqual(result.playerId, '123');
  assert.strictEqual(result.character, '未知');
  assert.strictEqual(result.rankPoints, 0);
  assert.strictEqual(result.rankName, '未知段位');
  assert.strictEqual(result.fightingPoints, 0);
  assert.strictEqual(result.title, '无称号');
});
