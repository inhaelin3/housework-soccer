// 한 구역에 깔리는 먼지. 자리(x, y)는 경기장 안의 비율(0~1)이다.
const COLS = 4;
const ROWS = 3;
export const WIPE_MS = 1500; // 먼지 하나를 없애려면 그 위에서 움직여야 하는 시간
export const FEW = 3; // 이만큼 남으면 마무리. 구석에 남은 먼지를 찾느라 지치지 않게 2배 빨리 닦인다

export function createDust(random = Math.random) {
  return Array.from({ length: COLS * ROWS }, (_, i) => ({
    x: ((i % COLS) + 0.25 + random() * 0.5) / COLS,
    y: (Math.floor(i / COLS) + 0.25 + random() * 0.5) / ROWS,
    left: 1,
  }));
}

export const remaining = (dust) => dust.filter((d) => d.left > 0).length;

// touched(x, y)가 true인 먼지만 dtMs만큼 닦인다.
export function wipe(dust, touched, dtMs) {
  const speed = remaining(dust) <= FEW ? 2 : 1;
  return dust.map((d) => (d.left > 0 && touched(d.x, d.y)
    ? { ...d, left: Math.max(0, d.left - (dtMs * speed) / WIPE_MS) }
    : d));
}

export function cleaned(dust) {
  return dust.length ? 1 - dust.reduce((sum, d) => sum + d.left, 0) / dust.length : 0;
}

export const isClean = (dust) => dust.length > 0 && dust.every((d) => d.left === 0);
