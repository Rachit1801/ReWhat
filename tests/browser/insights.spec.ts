import { expect, test } from '@playwright/test';
import path from 'node:path';

test('insights work offline and open the source messages for peaks, days, starters, reunions and phrases', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Just looking? Try a demo' }).click();
  const requests: string[] = [];
  page.on('request', request => {
    if (!/^https?:/.test(request.url())) return;
    const url = new URL(request.url());
    if (url.origin === new URL(page.url()).origin && ['/favicon.svg', '/whatsapp-wallpaper.svg'].includes(url.pathname)) return;
    requests.push(request.url());
  });
  await context.setOffline(true);
  const open = () => page.getByRole('button', { name: 'Insights', exact: true }).click();

  await open();
  await expect(page.getByRole('heading', { name: 'Chat insights' })).toBeFocused();
  await expect(page.getByRole('log')).toHaveCount(0);
  await page.getByRole('button', { name: 'September 2026, 8 messages' }).click();
  await expect(page.getByRole('table', { name: 'September 2026 chat activity' })).toBeVisible();
  await page.getByRole('button', { name: /Open week Sept? 1–6, 6 messages/ }).click();
  await expect(page.locator('.insight-match')).toContainText('Emergency coffee and a walk?');
  await expect(page.getByRole('log')).toBeFocused();

  await open();
  await page.getByRole('button', { name: 'Next calendar month' }).click();
  const activeDay = page.getByRole('button', { name: 'Open 9 Oct 2026, 8 messages' });
  await expect(activeDay).toHaveAttribute('data-level', '2');
  await expect(page.getByRole('button', { name: 'Open 1 Oct 2026, 1 message' })).toHaveAttribute('data-level', '1');
  await activeDay.click();
  await expect(page.locator('.insight-match')).toContainText('Emergency coffee before we plan?');

  await open();
  await page.getByRole('button', { name: /^Alex, \d+ starts, \d+ messages\. Open latest start$/ }).click();
  await expect(page.locator('.insight-match')).toContainText('On my way!');

  await open();
  await page.getByRole('button', { name: /You 14 Aug 2026 40 days quiet/ }).click();
  await expect(page.locator('.insight-match')).toContainText('Emergency coffee is now officially a thing.');

  await open();
  await page.getByRole('group', { name: 'Repeated phrases' }).getByRole('button', { name: /Emergency coffee/i }).click();
  await expect(page.getByText('Found in 4 messages. Select an example to open it.')).toBeVisible();
  await page.getByRole('button', { name: /Alex 3 July 2026 Emergency coffee/ }).click();
  await expect(page.locator('.insight-match')).toContainText('Emergency coffee?');
  expect(requests).toEqual([]);
});

test('insights fit narrow screens and follow the chat theme', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Just looking? Try a demo' }).click();
  await page.getByRole('button', { name: 'Insights' }).click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator('.insights-view').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.locator('.chat-header').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  const day = page.getByRole('button', { name: 'Open 9 Oct 2026, 8 messages' });
  const dark = await day.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.getByRole('button', { name: 'Chat options' }).click();
  await page.getByRole('button', { name: 'Light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await day.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(dark);
  await page.getByRole('button', { name: 'Back to chat' }).click();
  await expect(page.getByRole('log')).toBeVisible();
});

test('large exports load insights and still jump through the virtualized conversation', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles(path.resolve('.local', 'large.zip'));
  await page.getByRole('button', { name: 'You', exact: true }).click();
  await page.getByRole('button', { name: 'Insights' }).click();
  await expect(page.getByText('No repeated phrases or emojis found in this export.')).toBeVisible();
  await page.getByRole('button', { name: /Busiest day.*100,000 messages/ }).click();
  await expect(page.locator('.insight-match')).toContainText('Message 0');
  expect(await page.locator('.message-row').count()).toBeLessThan(100);
});
