// 능력치와 경기 기록을 이 기기에만 저장한다.
const KEY = 'housework-soccer:v1';
const EMPTY_STATS = { dribble: 0, shoot: 0, pass: 0, defense: 0 };

export function load(store = globalThis.localStorage) {
  try {
    const saved = JSON.parse(store.getItem(KEY)) ?? {};
    const stats = { ...EMPTY_STATS };
    for (const key of Object.keys(stats)) {
      if (Number.isInteger(saved.stats?.[key]) && saved.stats[key] >= 0) stats[key] = saved.stats[key];
    }
    return { stats, history: Array.isArray(saved.history) ? saved.history : [] };
  } catch {
    return { stats: { ...EMPTY_STATS }, history: [] };
  }
}

// 저장 공간을 쓸 수 없으면 false. 경기는 계속할 수 있다.
export function save(data, store = globalThis.localStorage) {
  try {
    store.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
