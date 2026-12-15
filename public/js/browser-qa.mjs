export default async function run(page) {
  const result = await page.evaluate(async () => {
    const open = document.getElementById('authOpenButton');
    if (!open) return { error: 'auth opener missing' };
    open.click();
    const modalOpens = !document.getElementById('authModal').hidden;
    document.getElementById('registerTab').click();
    const auth = await import('./js/auth-rating.js');
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const username = `qa_${suffix}`;
    const email = `${username}@example.test`;
    const password = 'testpass';
    const user = await auth.register({ username, email, password });
    const uid = 'anime:qa_test';
    if (!user || user.username !== username) return { modalOpens, registered: false };
    auth.logout();
    const loggedIn = await auth.login(email, password).then(() => true).catch(() => false);
    if (!loggedIn) return { modalOpens, registered: true, login: false };
    const rating = auth.saveRating(uid, 7.5, 'catatan QA');
    const liked = auth.toggleLike(uid);
    const saved = auth.toggleSaved(uid);
    const history = auth.addSearchHistory('kata uji');
    const beforeLogout = {
      modalOpens,
      usernameMatches: user.username === username,
      ratingScore: rating.score,
      ratingNote: auth.getRating(uid)?.note,
      liked: auth.isLiked(uid),
      saved: auth.isSaved(uid),
      history: history[0]
    };
    auth.logout();
    const afterLogout = !auth.isLoggedIn();
    await auth.login(email, password);
    const loginRestores = auth.getCurrentUser()?.id === user.id && auth.getRating(uid)?.score === 7.5;
    auth.logout();
    return { ...beforeLogout, afterLogout, loginRestores, togglesReturned: [liked, saved] };
  });
  return result;
}
