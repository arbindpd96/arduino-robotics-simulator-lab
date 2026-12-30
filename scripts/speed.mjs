// Fair times for the browser tests. A time depends on the computer, and on the old memory of the browser.

/** How many times slower this computer is now than the one that set the limits. A faster computer gives less than 1. */
const slowness = page =>
  page.evaluate(() => {
    const start = performance.now();
    let n = 0;
    for (let i = 0; i < 2e7; i++) n += Math.sqrt(i);
    return n && (performance.now() - start) / 30;
  });

/**
 * Runs the work in the page and gives its result. "slower" is the slowness, measured before and after the work.
 * Chromium 161 keeps the old lines of a text field, and each change of the text is then slower. So the memory is clear first.
 */
export async function fair(page, work, value) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.detach();
  const before = await slowness(page),
    result = await page.evaluate(work, value);
  return { ...result, slower: (before + (await slowness(page))) / 2 };
}
