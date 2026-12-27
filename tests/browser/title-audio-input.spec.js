import { test, expect } from '@playwright/test';
import { launchOptions, monitorTitleAudio, expectTitle } from './audio-monitor.js';

test.beforeEach(monitorTitleAudio);
test.use({launchOptions:launchOptions('document-user-activation-required'),
  viewport:{width:320,height:568},hasTouch:true,isMobile:true});

for (const input of ['button','title','keyboard','settings']) {
  test('first input unlocks a single loop via ' + input, async ({page}) => {
    await page.goto('/');
    await expect(page.locator('#title-audio')).toBeVisible();
    if (input === 'button') await page.tap('#title-audio');
    if (input === 'title') await page.tap('#lobby-title');
    if (input === 'keyboard') await page.keyboard.press('Space');
    if (input === 'settings') {
      await page.tap('#title-settings');
      await page.tap('#settings .primary');
    }
    await expectTitle(page);
    await page.tap('#lobby-title');
    await expectTitle(page);
  });
}
