export default async function run(page) {
  const mocked = { jikan: 0, tvmaze: 0, openlibrary: 0, games: 0 };
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('api.jikan.moe')) {
      mocked.jikan += 1;
      return json({ data: [{ mal_id: 42, title: 'QA Media Result', title_english: 'QA Media', images: { jpg: { image_url: 'https://example.test/poster.jpg' } }, score: 8.4, synopsis: '<p>QA synopsis</p>', genres: [{ name: 'Drama' }] }] });
    }
    if (url.includes('api.tvmaze.com')) { mocked.tvmaze += 1; return json([]); }
    if (url.includes('openlibrary.org')) { mocked.openlibrary += 1; return json({ docs: [] }); }
    if (url.includes('/api/stores')) return json([]);
    if (url.includes('/api/games')) { mocked.games += 1; return json([{ gameID: '7', title: 'QA game', thumb: '', salePrice: '4.99', normalPrice: '19.99', savings: '75', steamRatingPercent: '94', metacriticScore: '88' }]); }
    if (url.startsWith('http://localhost:3000/')) return route.continue();
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123"/></svg>' });
  });
  await page.goto('http://localhost:3000/index.html');
  await page.waitForFunction(() => document.querySelectorAll('#catalogGrid .media-card').length > 0);
  const indexCards = await page.locator('#catalogGrid .media-card').count();
  const categories = [['film', 'Film'], ['game', 'Game'], ['buku', 'Buku'], ['novel', 'Novel'], ['manga', 'Manga'], ['ln', 'Light Novel'], ['anime', 'Anime']];
  for (const [category, label] of categories) {
    await page.locator(`[data-category="${category}"]`).click();
    await page.waitForFunction((expected) => document.getElementById('catalogLabel').textContent.includes(expected), label);
  }
  await page.locator('[data-category="game"]').click();
  const gameText = await page.locator('#catalogGrid').innerText().catch(() => '');
  await page.goto('http://localhost:3000/search.html');
  await page.locator('#searchQuery').fill('QA search');
  await page.locator('#searchCategory').selectOption('anime');
  await page.locator('#searchForm button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#searchResults .media-card').length > 0);
  const searchCards = await page.locator('#searchResults .media-card').count();
  await page.evaluate(() => { window.location.href = './detail.html?cat=anime&id=42'; });
  await page.waitForURL('**/detail.html?cat=anime&id=42');
  await page.waitForFunction(() => !document.getElementById('detailContent').hidden || document.getElementById('detailStatus').dataset.state === 'error');
  const detailTitle = await page.locator('#detailTitle').innerText();
  const scoreOptions = await page.locator('#ratingScore option').count();
  return { indexCards, searchCards, detailTitle, scoreOptions, gameMockRequests: mocked.games, sourceMockRequests: mocked, gameText };
}
