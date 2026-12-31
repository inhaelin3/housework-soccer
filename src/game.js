// 경기 규칙. 화면과 카메라를 전혀 모른다. 시각은 모두 밀리초로 받는다.
export const TIME_LIMIT_MS = 3 * 60 * 1000;
export const LOCK_MS = 1000;

export function createMatch(rule) {
  return { id: rule.id, needed: rule.needed, done: 0, phase: 'ready', startedAt: null, endedAt: null, lockedUntil: 0 };
}

export function startMatch(match, now) {
  if (match.phase !== 'ready') return match;
  return { ...match, phase: 'playing', startedAt: now, lockedUntil: now + LOCK_MS };
}

// 하나를 끝냈을 때 부른다. 연타이거나 경기 중이 아니면 같은 match를 그대로 돌려준다.
export function completeOne(match, now) {
  if (match.phase !== 'playing' || now < match.lockedUntil) return match;
  const done = match.done + 1;
  const scored = done >= match.needed;
  return {
    ...match,
    done,
    lockedUntil: now + LOCK_MS,
    phase: scored ? 'scored' : 'playing',
    endedAt: scored ? now : null,
  };
}

export function elapsedMs(match, now) {
  if (match.startedAt === null) return 0;
  return Math.max(0, (match.endedAt ?? now) - match.startedAt);
}

// 시간이 지나도 벌점은 없다. 추가시간으로 바뀌어 거꾸로 늘어난다.
export function clock(match, now) {
  const left = TIME_LIMIT_MS - elapsedMs(match, now);
  return left > 0
    ? { overtime: false, seconds: Math.ceil(left / 1000) }
    : { overtime: true, seconds: Math.floor(Math.abs(left) / 1000) };
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function addGoal(stats, stat) {
  return { ...stats, [stat]: (stats[stat] ?? 0) + 1 };
}
