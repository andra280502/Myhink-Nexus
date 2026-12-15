import { register, login, logout, saveRating, toggleLike, toggleSaved, addSearchHistory, getCurrentUser } from './auth-rating.js';
const storage = new Map();
globalThis.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};
const suffix = Date.now().toString();
const password = 'SI_SECRET_PASSWORD_2Q1VY5PT';
const user = await register({ username: `verify_${suffix}`, email: `verify_${suffix}@example.test`, password });
if (!user || !getCurrentUser()) throw new Error('register/session smoke test failed');
const rating = saveRating('game:1', 9.5, 'catatan test');
const liked = toggleLike('game:1');
const saved = toggleSaved('game:1');
const history = addSearchHistory('game query');
if (rating.score !== 9.5 || !liked || !saved || history[0] !== 'game query') throw new Error('user data smoke test failed');
logout();
const logged = await login(user.email, password);
if (logged.id !== user.id || getCurrentUser()?.id !== user.id) throw new Error('login smoke test failed');
logout();
console.log(JSON.stringify({ register: true, login: true, rating: rating.score, like: liked, saved, history: history[0] }));
