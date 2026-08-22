/* eslint-disable consistent-return */
/* eslint-disable no-param-reassign */
/* eslint-disable no-unused-vars */

function getParameterByName(name, url) {
  if (!url) url = window.location.href;
  name = name.replace(/[[\]]/g, '\\$&');
  const regex = new RegExp(`[?&]${name}(=([^&#]*)|&|#|$)`);

  const results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return '';
  return decodeURIComponent(results[2].replace(/\+/g, ' '));
}

function isElectron() {
  return window && window.process && window.process.type;
}

function isChromeExtension() {
  return typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id;
}

// Cookie 存储在 iframe 环境下的备用方案
function getCookieFromStorage(name) {
  const cookies = localStorage.getItem('iframe_cookies') || '{}';
  try {
    const cookieMap = JSON.parse(cookies);
    return cookieMap[name] || null;
  } catch {
    return null;
  }
}

function setCookieToStorage(name, value, expirationDate) {
  const cookies = localStorage.getItem('iframe_cookies') || '{}';
  try {
    const cookieMap = JSON.parse(cookies);
    cookieMap[name] = value;
    if (expirationDate) {
      cookieMap[name + '_expires'] = expirationDate;
    }
    localStorage.setItem('iframe_cookies', JSON.stringify(cookieMap));
  } catch (error) {
    console.error('Failed to set cookie to storage:', error);
  }
}

function cookieGet(cookieRequest, callback) {
  if (!isElectron() && !isChromeExtension()) {
    // 尝试从 document.cookie 读取
    const cookies = document.cookie.split(';');
    let foundCookie = null;
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.startsWith(cookieRequest.name + '=')) {
        const value = cookie.substring(cookieRequest.name.length + 1);
        foundCookie = {
          name: cookieRequest.name,
          value: value,
          domain: window.location.hostname,
          path: cookieRequest.path || '/',
        };
        break;
      }
    }

    // 如果 iframe 环境下无法读取 cookie，使用 localStorage 作为备用
    if (!foundCookie) {
      const storageValue = getCookieFromStorage(cookieRequest.name);
      if (storageValue) {
        foundCookie = {
          name: cookieRequest.name,
          value: storageValue,
          domain: cookieRequest.domain || window.location.hostname,
          path: cookieRequest.path || '/',
        };
      }
    }

    callback(foundCookie);
    return;
  }
  if (!isElectron()) {
    return chrome.cookies.get(cookieRequest, (cookie) => {
      callback(cookie);
    });
  }
  const remote = require('@electron/remote'); // eslint-disable-line
  remote.session.defaultSession.cookies
    .get(cookieRequest)
    .then((cookieArray) => {
      let cookie = null;
      if (cookieArray.length > 0) {
        [cookie] = cookieArray;
      }
      callback(cookie);
    });
}

function cookieSet(cookie, callback) {
  if (!isElectron() && !isChromeExtension()) {
    const expires = cookie.expirationDate
      ? '; expires=' + new Date(cookie.expirationDate * 1000).toUTCString()
      : '';
    const path = cookie.path ? '; path=' + cookie.path : '';
    const domain = cookie.domain ? '; domain=' + cookie.domain : '';
    const secure = cookie.secure ? '; secure' : '';
    const httpOnly = cookie.httpOnly ? '; httponly' : '';
    document.cookie = cookie.name + '=' + (cookie.value || '') + expires + path + domain + secure + httpOnly;

    // 在 iframe 环境下，同时写入 localStorage 作为备用
    setCookieToStorage(cookie.name, cookie.value || '', cookie.expirationDate);

    if (callback) callback(null, cookie);
    return;
  }
  if (!isElectron()) {
    return chrome.cookies.set(cookie, (arg1, arg2) => {
      callback(arg1, arg2);
    });
  }
  const remote = require('@electron/remote'); // eslint-disable-line
  remote.session.defaultSession.cookies.set(cookie).then((arg1, arg2) => {
    callback(null, arg1, arg2);
  });
}

function cookieRemove(cookie, callback) {
  if (!isElectron() && !isChromeExtension()) {
    document.cookie = cookie.name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=' + (cookie.path || '');

    // 在 iframe 环境下，同时从 localStorage 中删除 cookie
    const cookies = localStorage.getItem('iframe_cookies') || '{}';
    try {
      const cookieMap = JSON.parse(cookies);
      delete cookieMap[cookie.name];
      delete cookieMap[cookie.name + '_expires'];
      localStorage.setItem('iframe_cookies', JSON.stringify(cookieMap));
    } catch (error) {
      console.error('Failed to remove cookie from storage:', error);
    }

    if (callback) callback(null, true);
    return;
  }
  if (!isElectron()) {
    return chrome.cookies.remove(cookie, (arg1, arg2) => {
      callback(arg1, arg2);
    });
  }
  const remote = require('@electron/remote'); // eslint-disable-line
  remote.session.defaultSession.cookies
    .remove(cookie.url, cookie.name)
    .then((arg1, arg2) => {
      callback(null, arg1, arg2);
    });
}

function setPrototypeOfLocalStorage() {
  const proto = Object.getPrototypeOf(localStorage);
  proto.getObject = function getObject(key) {
    const value = this.getItem(key);
    try {
      return value && JSON.parse(value);
    } catch (error) {
      return {};
    }
  };
  proto.setObject = function setObject(key, value) {
    this.setItem(key, JSON.stringify(value));
  };
  Object.setPrototypeOf(localStorage, proto);
}

function getLocalStorageValue(key, defaultValue) {
  const keyString = localStorage.getItem(key);
  let result = keyString && JSON.parse(keyString);
  if (result === null) {
    result = defaultValue;
  }
  return result;
}

function easeInOutQuad(t, b, c, d) {
  // t = current time
  // b = start value
  // c = change in value
  // d = duration
  t /= d / 2;
  if (t < 1) return (c / 2) * t * t + b;
  t -= 1;
  return (-c / 2) * (t * (t - 2) - 1) + b;
}

function smoothScrollTo(element, to, duration) {
  const start = element.scrollTop;
  const change = to - start;
  const startTime = performance.now();

  const animateScroll = (currentTime) => {
    const timeElapsed = currentTime - startTime;
    const val = easeInOutQuad(timeElapsed, start, change, duration);
    element.scrollTop = val;
    if (timeElapsed < duration) {
      requestAnimationFrame(animateScroll);
    } else {
      element.scrollTop = to; // Ensure it ends exactly at 'to'
    }
  };
  requestAnimationFrame(animateScroll);
}
