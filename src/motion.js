// 카메라 화면에서 움직인 곳을 찾는다. 앞뒤 장면의 밝기 차이를 칸별로 비교한다.
// 영상은 아주 작게 줄여 이 기기 안에서만 계산하고 버린다.
export const BLOCK = 4; // 한 칸 = 줄인 영상의 4x4 점
const SHORT_SIDE = 48;
const MOVED = 12; // 이만큼 밝기가 바뀌면 움직인 칸 (0~255)
const SHAKY = 14; // 화면 절반 이상이 이만큼 바뀌면 휴대폰이 흔들린 것
const HOT_MS = 200; // 움직임이 잠깐 끊겨도 이어진 것으로 본다

// 칸마다 바뀐 정도를 구하고, 화면 전체가 함께 바뀐 만큼은 휴대폰 흔들림이나 밝기 조절로 보고 뺀다.
export function compare(before, after, width, height) {
  const cols = Math.floor(width / BLOCK);
  const rows = Math.floor(height / BLOCK);
  const change = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let sum = 0;
      for (let y = 0; y < BLOCK; y += 1) {
        for (let x = 0; x < BLOCK; x += 1) {
          const i = (row * BLOCK + y) * width + col * BLOCK + x;
          sum += Math.abs(after[i] - before[i]);
        }
      }
      change.push(sum / (BLOCK * BLOCK));
    }
  }
  const middle = [...change].sort((a, b) => a - b)[Math.floor(change.length / 2)] ?? 0;
  const shaky = middle > SHAKY;
  const limit = Math.max(MOVED, middle * 2.5);
  return { cols, rows, shaky, moved: change.map((value) => !shaky && value > limit) };
}

export function createMotion(video) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let before = null;
  let frame = null;
  let grid = { cols: 0, rows: 0, shaky: false };
  let hotUntil = [];

  function reset() {
    before = null;
    frame = null;
    hotUntil = [];
    grid = { cols: 0, rows: 0, shaky: false };
  }

  // 화면에 보이는 부분(object-fit: cover)과 똑같이 잘라서 비교한다.
  function sample(viewWidth, viewHeight, mirrored, now) {
    const { videoWidth: vw, videoHeight: vh } = video;
    if (!vw || !vh || !viewWidth || !viewHeight) return;
    const unit = Math.min(viewWidth, viewHeight) / SHORT_SIDE;
    const w = Math.round(viewWidth / unit);
    const h = Math.round(viewHeight / unit);
    if (canvas.width !== w || canvas.height !== h) {
      Object.assign(canvas, { width: w, height: h });
      reset();
    }
    const scale = Math.max(w / vw, h / vh);
    ctx.setTransform(mirrored ? -1 : 1, 0, 0, 1, mirrored ? w : 0, 0);
    ctx.drawImage(video, (w - vw * scale) / 2, (h - vh * scale) / 2, vw * scale, vh * scale);
    const { data } = ctx.getImageData(0, 0, w, h);
    frame = { data, width: w, height: h };
    const after = new Float32Array(w * h);
    for (let i = 0; i < after.length; i += 1) {
      after[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
    }
    if (before) {
      const result = compare(before, after, w, h);
      grid = result;
      result.moved.forEach((moved, i) => { if (moved) hotUntil[i] = now + HOT_MS; });
    }
    before = after;
  }

  const hot = (col, row, now) => col >= 0 && row >= 0 && col < grid.cols && row < grid.rows
    && hotUntil[row * grid.cols + col] > now;

  // x, y는 화면 비율(0~1). 그 자리나 바로 옆 칸이 움직이고 있으면 true.
  function isMoving(x, y, now) {
    if (grid.shaky) return false;
    const col = Math.floor(x * grid.cols);
    const row = Math.floor(y * grid.rows);
    return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => hot(col + dx, row + dy, now));
  }

  function hotSpots(now) {
    if (grid.shaky) return [];
    const spots = [];
    for (let row = 0; row < grid.rows; row += 1) {
      for (let col = 0; col < grid.cols; col += 1) {
        if (hot(col, row, now)) spots.push([(col + 0.5) / grid.cols, (row + 0.5) / grid.rows]);
      }
    }
    return spots;
  }

  return { sample, reset, isMoving, hotSpots, isShaky: () => grid.shaky, frame: () => frame };
}
