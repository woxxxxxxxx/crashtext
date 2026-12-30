// The caller owns navigation, credentials and the lifetime of the Page.
// A JSHandle keeps the test session off the application's global namespace.
import { createCrashText } from './engine.mjs';

export async function testPage(page, {
  scenario = 'name', selector = '', limit = 60, text = '', repair = true,
  budget = 40, onStage,
} = {}) {
  const session = await page.evaluateHandle('(' + createCrashText.toString() + ')(document)');
  try {
    const result = await session.evaluate((s, args) => s.run(args), { scenario, selector, limit, text });
    const verify = async () => session.evaluate(s => s.verify());
    if (onStage) {
      await onStage('stressed', result);
      await verify();
    }
    if (repair && result.stressed.findings.some(f => !f.review)) {
      result.repair = await session.evaluate((s, budget) => s.repair({ budget }), budget);
      if (onStage && result.repair.css) await onStage('repaired', result);
    }
    await verify();
    return result;
  } finally {
    try { await session.evaluate(s => s.reset()); }
    finally { await session.dispose(); }
  }
}

export function hasFailure(result) {
  return result.stressed.pageDelta > 2 || result.stressed.findings.some(f => !f.review);
}
