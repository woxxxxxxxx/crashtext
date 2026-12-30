import { chromium } from 'playwright-core';
import { access } from 'node:fs/promises';

export async function browserChannel() {
  if (process.env.CRASH_TEST_BROWSER) return process.env.CRASH_TEST_BROWSER;
  try { await access(chromium.executablePath()); return 'chromium'; }
  catch { return 'chrome'; }
}

export async function openBrowser() {
  return chromium.launch({ channel: await browserChannel(), headless:true });
}
