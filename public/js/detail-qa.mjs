export default async function run(page) {
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.includes('api.jikan.moe')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { mal_id: 42, title: 'Detail QA', images: { jpg: { image_url: '' } }, score: 8.4, synopsis: '<p>Synopsis</p>', genres: [{ name: 'Drama' }] } }) });
    if (url.includes('/api/stores')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (url.startsWith('http://localhost:3000/')) return route.continue();
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>' });
  });
  await page.goto('http://localhost:3000/detail.html?cat=anime&id=42');
  await page.waitForFunction(() => !document.getElementById('detailContent').hidden);
  await page.locator('#authOpenButton').click();
  await page.locator('#registerTab').click();
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await page.locator('#authUsername').fill(`qa_${suffix}`);
  await page.locator('#authEmail').fill(`qa_${suffix}@example.test`);
  const password = 'SI_SECRET_PASSWORD_F5N4X98P';
  await page.locator('#authPassword').fill(password);
  await page.locator('#authForm button[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('authModal').hidden && !document.getElementById('logoutButton').hidden);
  await page.locator('#ratingScore').selectOption('9.5');
  await page.locator('#ratingNote').fill('Catatan tersimpan lewat UI');
  await page.locator('#saveRatingButton').click();
  const ratingMessage = await page.locator('#ratingMessage').innerText();
  await page.locator('#detailLikeButton').click();
  await page.locator('#detailSaveButton').click();
  const score = await page.locator('#yourScore').innerText();
  const likeLabel = await page.locator('#detailLikeButton').innerText();
  const saveLabel = await page.locator('#detailSaveButton').innerText();
  await page.locator('#logoutButton').click();
  await page.locator('#authOpenButton').click();
  await page.locator('#authIdentifier').fill(`qa_${suffix}`);
  await page.locator('#authPassword').fill(password);
  await page.locator('#authForm button[type="submit"]').click();
  await page.waitForFunction(() => document.getElementById('authModal').hidden && !document.getElementById('logoutButton').hidden);
  return { ratingMessage, score, likeLabel, saveLabel, loginRestoredScore: await page.locator('#yourScore').innerText(), loginRestoredLike: await page.locator('#detailLikeButton').innerText() };
}
