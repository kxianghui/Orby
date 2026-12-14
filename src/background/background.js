// background.js — 后台服务工作者：
//  1) 响应内容脚本「打开配置页」请求；
//  2) 主动依据配置与标签页 URL 计算是否命中规则，切换工具栏图标亮/暗；
//  3) 点击亮图标可临时关闭当前标签页的悬浮球，再点恢复。
//     「临时关闭」状态存于 storage.session（内存态，浏览器重启自动清空）。
try {
  importScripts('/src/shared/matcher.js');
} catch (e) {
  // 加载匹配器失败时，图标将保持默认暗色（不影响其余功能）
}

try {
  importScripts('/src/shared/i18n.js');
} catch (e) {
  // 加载 i18n 失败时标题将回退为中文默认文案
}

(function () {
  'use strict';

  var CONFIG_KEY = 'config';
  var DISABLED_PREFIX = 'orby:disabled:';
  var i18n = self.Orby && self.Orby.i18n;

  // 取词（i18n 未就绪时回退为键名）。
  function t(key, params) {
    if (i18n && typeof i18n.t === 'function') return i18n.t(key, params);
    return key;
  }

  // 命中规则时用彩色图标；未命中 / 已临时关闭时用灰度图标。
  // 服务工作者里 setIcon 用相对路径会 “Failed to fetch”，必须转成完整的扩展绝对地址。
  var ACTIVE_ICONS = {
    16: chrome.runtime.getURL('icons/icon16.png'),
    32: chrome.runtime.getURL('icons/icon32.png'),
    48: chrome.runtime.getURL('icons/icon48.png'),
    128: chrome.runtime.getURL('icons/icon128.png')
  };
  var DIM_ICONS = {
    16: chrome.runtime.getURL('icons/icon16-dim.png'),
    32: chrome.runtime.getURL('icons/icon32-dim.png'),
    48: chrome.runtime.getURL('icons/icon48-dim.png'),
    128: chrome.runtime.getURL('icons/icon128-dim.png')
  };

  function disabledKey(tabId) {
    return DISABLED_PREFIX + tabId;
  }

  // 依据命中/关闭状态设置标签页图标亮暗与标题。
  function setTabState(tabId, matched, disabled) {
    if (typeof tabId !== 'number' || !chrome.action) return;
    var active = matched && !disabled;
    var title;
    if (disabled && matched) title = t('titleDisabled');
    else if (matched) title = t('titleMatched');
    else title = t('titleUnmatched');
    // 传回调以消费 lastError：标签页已关闭时 setIcon/setTitle 会异步报
    // “No tab with id”，try/catch 无法捕获这类异步错误。
    var ignoreClosedTab = function () {
      void chrome.runtime.lastError;
    };
    try {
      chrome.action.setIcon({ tabId: tabId, path: active ? ACTIVE_ICONS : DIM_ICONS }, ignoreClosedTab);
      chrome.action.setTitle({ tabId: tabId, title: title }, ignoreClosedTab);
    } catch (e) {
      // 同步异常兜底
    }
  }

  // 依据配置判断给定 URL 是否命中任意规则（命中即视为可注入，含未配置模板的规则）。
  function computeMatched(url, config) {
    var matcher = self.Orby && self.Orby.matcher;
    if (!matcher || typeof url !== 'string') return false;
    var rules = config && Array.isArray(config.rules) ? config.rules : [];
    try {
      return matcher.matchRules(url, rules).length > 0;
    } catch (e) {
      return false;
    }
  }

  // 读取某标签页的「临时关闭」状态。
  function isTabDisabled(tabId, cb) {
    if (typeof tabId !== 'number' || !chrome.storage || !chrome.storage.session) {
      cb(false);
      return;
    }
    var key = disabledKey(tabId);
    chrome.storage.session.get(key, function (res) {
      cb(!!(res && res[key]));
    });
  }

  // 读取最新配置与关闭状态后刷新单个标签页图标。
  function refreshTab(tabId, url) {
    if (typeof tabId !== 'number') return;
    chrome.storage.local.get(CONFIG_KEY, function (res) {
      var config = res && res[CONFIG_KEY];
      isTabDisabled(tabId, function (disabled) {
        setTabState(tabId, computeMatched(url, config), disabled);
      });
    });
  }

  // 启动时整体校准：读一次配置与所有关闭状态，刷新全部标签页。
  function refreshAllTabs() {
    chrome.storage.local.get(CONFIG_KEY, function (res) {
      var config = res && res[CONFIG_KEY];
      var readDisabled = chrome.storage && chrome.storage.session
        ? function (cb) {
            chrome.storage.session.get(null, function (all) {
              cb(all || {});
            });
          }
        : function (cb) {
            cb({});
          };
      readDisabled(function (disabledMap) {
        chrome.tabs.query({}, function (tabs) {
          (tabs || []).forEach(function (tab) {
            var disabled = !!disabledMap[disabledKey(tab.id)];
            setTabState(tab.id, computeMatched(tab.url, config), disabled);
          });
        });
      });
    });
  }

  // 通知内容脚本销毁 / 恢复悬浮球。
  function notifyTab(tabId, disabled) {
    try {
      chrome.tabs.sendMessage(tabId, { type: 'orby:setDisabled', disabled: disabled }, function () {
        void chrome.runtime.lastError; // 内容脚本未就绪时忽略
      });
    } catch (e) {
      // 忽略
    }
  }

  // 切换当前标签页的临时关闭状态。
  function toggleTab(tab) {
    if (!tab || typeof tab.id !== 'number') return;
    chrome.storage.local.get(CONFIG_KEY, function (res) {
      var config = res && res[CONFIG_KEY];
      if (!computeMatched(tab.url, config)) return; // 未命中规则，没有可关闭的悬浮球
      isTabDisabled(tab.id, function (disabled) {
        var key = disabledKey(tab.id);
        if (disabled) {
          chrome.storage.session.remove(key, function () {
            setTabState(tab.id, true, false);
            notifyTab(tab.id, false);
          });
        } else {
          var payload = {};
          payload[key] = true;
          chrome.storage.session.set(payload, function () {
            setTabState(tab.id, true, true);
            notifyTab(tab.id, true);
          });
        }
      });
    });
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg && msg.type === 'orby:openOptions') {
      try {
        chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false });
      }
      return false;
    }
    // 内容脚本启动时询问本标签页是否被临时关闭。
    if (msg && msg.type === 'orby:init') {
      isTabDisabled(sender.tab && sender.tab.id, function (disabled) {
        sendResponse({ disabled: disabled });
      });
      return true; // 异步响应
    }
    // 内容脚本在 SPA 改 URL 后请求重算图标。
    if (msg && msg.type === 'orby:recompute') {
      refreshTab(sender.tab && sender.tab.id, msg.url || (sender.tab && sender.tab.url));
    }
    return false;
  });

  // 点击工具栏图标：临时关闭 / 恢复当前标签页的悬浮球。
  if (chrome.action && chrome.action.onClicked) {
    chrome.action.onClicked.addListener(function (tab) {
      toggleTab(tab);
    });
  }

  if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
      if (changeInfo.status === 'loading') setTabState(tabId, false, false);
      if (changeInfo.url || changeInfo.status === 'complete') {
        refreshTab(tabId, tab && tab.url);
      }
    });
  }

  if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener(function (info) {
      chrome.tabs.get(info.tabId, function (tab) {
        if (!chrome.runtime.lastError && tab) refreshTab(tab.id, tab.url);
      });
    });
  }

  // 标签页关闭后清理其临时关闭标记。
  if (chrome.tabs && chrome.tabs.onRemoved) {
    chrome.tabs.onRemoved.addListener(function (tabId) {
      if (chrome.storage && chrome.storage.session) {
        chrome.storage.session.remove(disabledKey(tabId));
      }
    });
  }

  // 配置或语言变化后，重新计算各标签页的图标与标题。
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area && area !== 'local') return; // 忽略 session（关闭状态）自身变化
      if (!changes) return;
      // 语言切换：更新内存语言并刷新全部标签页标题。
      if (i18n && changes[i18n.LANG_KEY]) {
        i18n.setCurrentLang(changes[i18n.LANG_KEY].newValue);
        refreshAllTabs();
      }
      // 配置变化：重新计算当前各活动标签页的图标。
      if (changes[CONFIG_KEY]) {
        var config = changes[CONFIG_KEY].newValue;
        chrome.tabs.query({ active: true }, function (tabs) {
          (tabs || []).forEach(function (tab) {
            isTabDisabled(tab.id, function (disabled) {
              setTabState(tab.id, computeMatched(tab.url, config), disabled);
            });
          });
        });
      }
    });
  }

  // 后台启动（含扩展 reload 后）先统一落盘语言并整体校准一次。
  if (i18n && typeof i18n.ensureLang === 'function') {
    i18n.ensureLang().then(refreshAllTabs, refreshAllTabs);
  } else {
    refreshAllTabs();
  }
})();
