export default async function run(page) {
  let jikanRequests = 0;
  await page.route('**/api/anime/popular*', async (route) => {
    jikanRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 100));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ mal_id: 100, title: 'Timeout fixture', images: { jpg: { image_url: '' } }, score: 8.1 }] }) });
  });
  await page.goto('http://localhost:3000/index.html');
  await page.waitForFunction(() => document.querySelector('#catalogGrid .media-card') || document.querySelector('#catalogStatus').dataset.state === 'error');
  const cardCount = await page.locator('#catalogGrid .media-card').count();
  const status = await page.locator('#catalogStatus').innerText();
  const dashboardLinkHref = await page.locator('#collectionLink').getAttribute('href');
  const collectionPanelPresent = await page.locator('#likedList, #savedList, #ratedList').count();
  await page.goto('http://localhost:3000/dashboard.html');
  const dashboardCollections = await page.locator('#dashboardRatings, #dashboardLikes, #dashboardSaved').count();
  return { jikanRequests, cardCount, status, dashboardLinkHref, collectionPanelPresent, dashboardCollections };
}
