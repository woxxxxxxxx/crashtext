chrome.action.onClicked.addListener(async tab => {
  if (!tab.id) return;
  const tabId = tab.id;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['panel.js'] });
    await chrome.action.setBadgeText({ tabId, text: '' });
    await chrome.action.setTitle({ tabId, title: 'CrashText · Toggle the test panel' });
  } catch {
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setTitle({ tabId, title: 'CrashText cannot run here. Open a normal web page and retry.' });
  }
});
