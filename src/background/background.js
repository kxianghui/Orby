// background.js — 后台服务工作者，仅用于响应内容脚本的「打开配置页」请求。
// 内容脚本无法直接调用 chrome.runtime.openOptionsPage，需经扩展上下文代为打开。
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg && msg.type === 'orby:openOptions') {
    try {
      chrome.runtime.openOptionsPage();
      sendResponse({ ok: true });
    } catch (e) {
      sendResponse({ ok: false });
    }
  }
  return false;
});
