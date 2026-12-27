import { expect } from '@playwright/test';

export const launchOptions = policy => ({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=' + policy]
});

export async function monitorTitleAudio({page}) {
  await page.route('**/api/**', r => r.fulfill({status:503, json:{}}));
  await page.addInitScript(() => {
    // Observe the real decoded buffers and output, without granting media permission.
    const active = new Set();
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(destination, ...args) {
      if (destination === this.context.destination) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.call(this, destination, ...args);
    };
    AudioBufferSourceNode.prototype.start = function(...args) {
      const result = start.apply(this, args);
      if (this.loop) {
        active.add(this);
        window.firstLoopBeforeInput ??= !navigator.userActivation.hasBeenActive;
        this.addEventListener('ended', () => active.delete(this));
      }
      return result;
    };
    AudioBufferSourceNode.prototype.stop = function(...args) {
      active.delete(this);
      return stop.apply(this, args);
    };
    window.loops = () => [...active].map(node => Math.round(node.loopEnd));
    window.heard = () => {
      const data = new Float32Array(2048);
      window.meter?.getFloatTimeDomainData(data);
      return data.some(v => Math.abs(v) > 0.0001);
    };
  });
}

export async function expectTitle(page) {
  await expect.poll(() => page.evaluate(() => window.loops())).toEqual([37]);
  await expect.poll(() => page.evaluate(() => window.heard())).toBe(true);
  await expect(page.locator('#title-audio')).toBeHidden();
}
