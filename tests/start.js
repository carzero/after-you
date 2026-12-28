// Gameplay tests take the real fast path. Story tests also cover reading each page.
export async function startGame(page, button = page.locator('#start')) {
  await button.click();
  const skip = page.locator('#story-skip');
  if (await skip.isVisible()) await skip.click();
}
