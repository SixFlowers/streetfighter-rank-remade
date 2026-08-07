// helpers/mock-puppeteer.js
// Mock puppeteer for testing login flow without real browser

const fs = require('fs');
const path = require('path');
const FIXTURES = path.join(__dirname, '..', 'fixtures');

class MockElement {
  constructor(selector) {
    this.selector = selector;
  }

  async screenshot() {
    return Buffer.from('mock-screenshot');
  }

  async click() {
    return;
  }

  async evaluate(fn, ...args) {
    return fn({ value: '', innerText: '登录', className: '' }, ...args);
  }

  async type(text, opts) {
    return;
  }

  async press(key) {
    return;
  }
}

class MockPage {
  constructor(fixtures) {
    this._fixtures = fixtures || {};
    this._currentUrl = '';
    this._cookies = [];
    this._closed = false;
  }

  async setUserAgent(ua) {}
  async setViewport(vp) {}
  async setExtraHTTPHeaders(h) {}
  async setCookie(...cookies) { this._cookies.push(...cookies); }

  async goto(url, opts) {
    this._currentUrl = url;
    return;
  }

  url() {
    return this._currentUrl;
  }

  async waitForSelector(sel, opts) {
    return;
  }

  async waitForNavigation(opts) {
    return;
  }

  $(selector) {
    return new MockElement(selector);
  }

  $$(selector) {
    return [new MockElement(selector)];
  }

  async evaluate(fn, ...args) {
    // Return the fixture HTML for the current URL
    const fixtureKey = this._currentUrl.includes('/profile/')
      ? (this._fixtures.profile || this._fixtures.default)
      : this._fixtures.default;

    if (typeof fn === 'function') {
      return fn({ value: fixtureKey || '<html></html>', innerText: fixtureKey || '', className: '' }, ...args);
    }
    return fixtureKey || '<html></html>';
  }

  async cookies(...urls) {
    return this._cookies;
  }

  async screenshot(opts) {
    return Buffer.from('mock-screenshot');
  }

  async close() {
    this._closed = true;
  }

  on() {}
  off() {}
}

class MockPuppeteer {
  constructor(fixtures) {
    this._fixtures = fixtures || {};
  }

  async page() {
    return new MockPage(this._fixtures);
  }
}

module.exports = { MockPuppeteer, MockPage, MockElement };
