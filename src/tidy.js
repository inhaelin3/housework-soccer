// "물건 치우기" 규칙. 시작할 때 찍은 기준 장면과 지금 장면을 비교해, 표시한 자리의 물건이 사라졌는지 본다.
// 장면은 { data(RGBA), width, height }, 자리(x, y)는 화면 비율(0~1)이다.
export const BOX = 5; // 표시한 자리에서 이만큼(점)까지가 상자 안
const RING = 4; // 상자 바깥 테두리 두께. 여기까지 바뀌면 사람이 가린 것일 수 있다
const DIFFERENT = 26; // 색이 이만큼 달라진 점을 바뀐 점으로 본다 (0~255)
const GONE = 0.2; // 상자 안에서 바뀐 점의 비율
const COVERED = 0.35; // 테두리에서 바뀐 점의 비율
const MOVED_SCENE = 0.45; // 나머지 화면에서 바뀐 점의 비율
export const HOLD_MS = 1200; // 물건만 사라졌을 때 기다리는 시간
export const COVERED_HOLD_MS = 5000; // 테두리까지 바뀌었을 때 (큰 물건이거나 사람이 가림)
const BLIP_MS = 300; // 확인 중에 감지가 이만큼 잠깐 튀어도 처음부터 다시 세지 않는다
const SETTLE_MS = 2500; // 시작을 누른 뒤 기준 장면을 찍기까지

const inBox = (t, x, y, w, h, size) => Math.abs(x - t.x * w) <= size && Math.abs(y - t.y * h) <= size;

// 자리마다 'same' | 'gone' | 'covered', 그리고 화면 전체가 달라졌는지를 알려준다.
export function compareScene(before, after, targets) {
  const { width: w, height: h } = before;
  if (after.width !== w || after.height !== h) return { moved: true, states: targets.map(() => 'same') };

  // 카메라가 밝기를 스스로 조절한 만큼은 빼고 비교한다.
  const shift = [0, 1, 2].map((c) => {
    const diffs = [];
    for (let i = c; i < before.data.length; i += 4 * 3) diffs.push(after.data[i] - before.data[i]);
    return diffs.sort((a, b) => a - b)[Math.floor(diffs.length / 2)];
  });
  const box = targets.map(() => [0, 0]);
  const ring = targets.map(() => [0, 0]);
  const rest = [0, 0];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const changed = [0, 1, 2].some((c) => Math.abs(after.data[i + c] - before.data[i + c] - shift[c]) > DIFFERENT);
      const add = (count) => { count[0] += changed ? 1 : 0; count[1] += 1; };
      const inside = targets.findIndex((t) => inBox(t, x, y, w, h, BOX));
      if (inside >= 0) {
        targets.forEach((t, k) => { if (inBox(t, x, y, w, h, BOX)) add(box[k]); });
      } else {
        targets.forEach((t, k) => { if (inBox(t, x, y, w, h, BOX + RING)) add(ring[k]); });
        add(rest);
      }
    }
  }
  const share = ([changed, all]) => (all ? changed / all : 0);
  return {
    moved: share(rest) > MOVED_SCENE,
    states: targets.map((_, k) => {
      if (share(box[k]) < GONE) return 'same';
      return share(ring[k]) > COVERED ? 'covered' : 'gone';
    }),
  };
}

// 표시한 물건이 둘레의 바닥과 색이 비슷하면 true. 치워도 알아채기 어려우니 미리 알려준다.
export function isFaint({ data, width: w, height: h }, target) {
  const inside = [];
  const around = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!inBox(target, x, y, w, h, BOX + RING)) continue;
      const i = (y * w + x) * 4;
      (inBox(target, x, y, w, h, BOX) ? inside : around).push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  const floor = [0, 1, 2].map((c) => around.map((p) => p[c]).sort((a, b) => a - b)[Math.floor(around.length / 2)]);
  const differs = (p) => p.some((value, c) => Math.abs(value - floor[c]) > DIFFERENT);
  return inside.filter(differs).length / inside.length < GONE;
}

const fresh = (x, y) => ({ x, y, since: null, goneSince: null, stillAt: 0, hold: 0, blocked: false, faint: false });

export function createTidy(needed) {
  let targets = []; // 앞쪽 done개는 이미 치운 자리
  let done = 0;
  let marking = true;
  let reference = null;
  let settleAt = 0;
  let movedSince = null;

  function clear(index) {
    const [target] = targets.splice(index, 1);
    targets.splice(done, 0, fresh(target.x, target.y));
    done += 1;
  }

  return {
    get targets() { return targets; },
    get marking() { return marking; },
    get full() { return targets.length === needed; },
    get ready() { return reference !== null; },
    movedFor: (now) => (movedSince === null ? 0 : now - movedSince),
    checking: () => targets.some((t) => t.hold > 0),
    blocked: () => targets.some((t) => t.blocked),
    faint: () => targets.some((t) => t.faint),

    // 표시하는 중에 누르면 자리를 더하고, 이미 표시한 자리를 누르면 뺀다.
    mark(x, y) {
      if (!marking) return;
      const near = targets.findIndex((t, i) => i >= done && Math.hypot(t.x - x, t.y - y) < 0.09);
      if (near >= 0) targets.splice(near, 1);
      else if (targets.length < needed) targets.push(fresh(x, y));
    },

    begin(now) {
      marking = false;
      reference = null;
      movedSince = null;
      settleAt = now + SETTLE_MS;
    },

    // 휴대폰이 움직였을 때 남은 물건을 다시 표시한다.
    remark() {
      targets = targets.slice(0, done);
      marking = true;
      reference = null;
      movedSince = null;
    },

    // 감지가 안 될 때 손으로 눌러 치웠다고 알린다. 치웠으면 true.
    clearAt(x, y) {
      const index = targets.findIndex((t, i) => i >= done && Math.hypot(t.x - x, t.y - y) < 0.12);
      if (marking || index < 0) return false;
      clear(index);
      return true;
    },

    // busy(target): 그 자리에서 지금 무언가 움직이고 있는지. 하나가 치워지면 true.
    update(frame, busy, shaky, now) {
      if (!frame) return false;
      if (marking) {
        // 손이나 몸이 지나가는 동안은 판단하지 않는다.
        for (const t of targets.slice(done)) if (!shaky && !busy(t)) t.faint = isFaint(frame, t);
        return false;
      }
      const left = targets.slice(done);
      if (!reference) {
        if (now >= settleAt && !shaky && !left.some(busy)) reference = frame;
        return false;
      }
      const { moved, states } = compareScene(reference, frame, targets);
      movedSince = moved ? movedSince ?? now : null;
      for (let i = done; i < targets.length; i += 1) {
        const target = targets[i];
        const changed = !moved && states[i] !== 'same';
        const calm = changed && !shaky && !busy(target);
        if (calm) target.stillAt = now;
        const counting = calm || (changed && target.since !== null && now - target.stillAt <= BLIP_MS);
        target.since = counting ? target.since ?? now : null;
        target.goneSince = counting && states[i] === 'gone' ? target.goneSince ?? now : null;
        // 앞에 사람이 있어서 아직 확인할 수 없는 상태
        target.blocked = changed && (states[i] === 'covered' || !counting);
        target.hold = Math.min(1, Math.max(
          target.since === null ? 0 : (now - target.since) / COVERED_HOLD_MS,
          target.goneSince === null ? 0 : (now - target.goneSince) / HOLD_MS,
        ));
        // 움직이는 순간에 끝내지 않고, 멈춘 것을 본 뒤에 끝낸다.
        if (!calm) target.hold = Math.min(target.hold, 0.99);
        if (target.hold === 1) {
          clear(i);
          return true;
        }
      }
      return false;
    },
  };
}
