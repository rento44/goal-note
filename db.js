// IndexedDB storage layer for My 100 PWA
// Stores goals (including compressed photo data URLs), categories, and user settings.

const DB_NAME = 'my100-pwa-db';
const DB_VERSION = 1;

export const DEFAULT_CATEGORIES = [
  { id: 'cat-self', name: 'なりたい自分', order: 0 },
  { id: 'cat-work', name: '仕事', order: 1 },
  { id: 'cat-travel', name: '旅行・体験', order: 2 },
  { id: 'cat-hobby', name: '趣味・学び', order: 3 },
  { id: 'cat-life', name: '暮らし・健康', order: 4 },
];

export const DEFAULT_SETTINGS = {
  birthYear: 1998,
  sortBy: 'order', // 'order' | 'stars' | 'date' | 'title'
  passcode: null, // 4-digit string or null
};

function makePlaceholderSvg(bg1, bg2, emoji, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" fill="url(#g)"/>
    <circle cx="190" cy="50" r="56" fill="rgba(255,255,255,0.12)"/>
    <circle cx="40" cy="200" r="64" fill="rgba(255,255,255,0.08)"/>
    <text x="120" y="122" font-size="68" text-anchor="middle" dominant-baseline="central">${emoji}</text>
    <text x="120" y="192" font-size="20" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-weight="600" fill="rgba(255,255,255,0.9)" text-anchor="middle">${label}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createSampleGoals() {
  const now = Date.now();
  return [
    {
      id: 'goal-1',
      title: 'ベンチプレス　110kg',
      categoryId: 'cat-self',
      stars: 4,
      targetDate: '2026-12-31',
      achievedDate: null,
      achieved: false,
      memo: '週3回のトレーニングとフォーム改善を継続する。',
      imageDataUrl: makePlaceholderSvg('#374151', '#111827', '🏋️', '110kg'),
      order: 0,
      createdAt: now - 5000,
      updatedAt: now - 5000,
    },
    {
      id: 'goal-2',
      title: '体重　62kg',
      categoryId: 'cat-self',
      stars: 3,
      targetDate: '2026-12-31',
      achievedDate: null,
      achieved: false,
      memo: '毎朝の体重記録とタンパク質中心の食事。',
      imageDataUrl: makePlaceholderSvg('#38bdf8', '#0284c7', '⚖️', '62kg'),
      order: 1,
      createdAt: now - 4000,
      updatedAt: now - 4000,
    },
    {
      id: 'goal-3',
      title: '資産　1000万円',
      categoryId: 'cat-self',
      stars: 3,
      targetDate: '2034-02-23',
      achievedDate: null,
      achieved: false,
      memo: '積立投資をコツコツ続ける。',
      imageDataUrl: makePlaceholderSvg('#d97706', '#78350f', '💰', '1000万円'),
      order: 2,
      createdAt: now - 3000,
      updatedAt: now - 3000,
    },
    {
      id: 'goal-4',
      title: '基本情報技術者試験　合格',
      categoryId: 'cat-work',
      stars: 4,
      targetDate: '2026-12-31',
      achievedDate: null,
      achieved: false,
      memo: '過去問道場を毎日30分進める。',
      imageDataUrl: makePlaceholderSvg('#fb923c', '#c2410c', '📝', 'FE 合格'),
      order: 3,
      createdAt: now - 2000,
      updatedAt: now - 2000,
    },
    {
      id: 'goal-5',
      title: '仕事続ける',
      categoryId: 'cat-work',
      stars: 5,
      targetDate: '2027-03-31',
      achievedDate: null,
      achieved: false,
      memo: '無理しすぎず自分のペースで成長する。',
      imageDataUrl: makePlaceholderSvg('#64748b', '#334155', '💻', 'Work'),
      order: 4,
      createdAt: now - 1000,
      updatedAt: now - 1000,
    },
  ];
}

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('goals')) {
        db.createObjectStore('goals', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(storeName, mode = 'readonly') {
  return openDB().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllGoals() {
  const store = await tx('goals', 'readonly');
  const goals = await reqToPromise(store.getAll());
  return goals.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export async function saveGoal(goal) {
  const store = await tx('goals', 'readwrite');
  await reqToPromise(store.put(goal));
  return goal;
}

export async function deleteGoal(id) {
  const store = await tx('goals', 'readwrite');
  await reqToPromise(store.delete(id));
}

export async function replaceAllGoals(goals) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('goals', 'readwrite');
    const store = transaction.objectStore('goals');
    store.clear();
    goals.forEach((g) => store.put(g));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function getMeta(key, fallback) {
  const store = await tx('meta', 'readonly');
  const row = await reqToPromise(store.get(key));
  return row ? row.value : fallback;
}

export async function setMeta(key, value) {
  const store = await tx('meta', 'readwrite');
  await reqToPromise(store.put({ key, value }));
}

export async function initializeIfNeeded() {
  const initialized = await getMeta('initialized', false);
  if (!initialized) {
    await setMeta('categories', DEFAULT_CATEGORIES);
    await setMeta('settings', DEFAULT_SETTINGS);
    await replaceAllGoals(createSampleGoals());
    await setMeta('initialized', true);
  }
  const [goals, categories, settings] = await Promise.all([
    getAllGoals(),
    getMeta('categories', DEFAULT_CATEGORIES),
    getMeta('settings', DEFAULT_SETTINGS),
  ]);
  return {
    goals,
    categories,
    settings: { ...DEFAULT_SETTINGS, ...settings },
  };
}

/**
 * Resize and compress an uploaded image file so iPhone camera photos
 * stay fast, crisp, and lightweight in IndexedDB.
 */
export function compressImage(file, maxSize = 640, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像形式を処理できませんでした'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function exportBackup() {
  const [goals, categories, settings] = await Promise.all([
    getAllGoals(),
    getMeta('categories', DEFAULT_CATEGORIES),
    getMeta('settings', DEFAULT_SETTINGS),
  ]);
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      goals,
      categories,
      settings,
    },
    null,
    2
  );
}

export async function importBackup(jsonText) {
  const data = JSON.parse(jsonText);
  if (!Array.isArray(data.goals) || !Array.isArray(data.categories)) {
    throw new Error('バックアップファイルの形式が正しくありません');
  }
  await replaceAllGoals(data.goals);
  await setMeta('categories', data.categories);
  if (data.settings) {
    await setMeta('settings', { ...DEFAULT_SETTINGS, ...data.settings });
  }
  await setMeta('initialized', true);
}
