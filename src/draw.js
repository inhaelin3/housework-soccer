// 작은 캔버스에 도트로 그리고 CSS로 키운다. 카메라가 있으면 배경을 비워 둔다.
const COLORS = {
  k: '#1b1626', s: '#f2b888', r: '#e4483b', d: '#a92f35', w: '#fff3d0', g: '#8d8799', y: '#ffd23f', b: '#2d6cdf',
};

const DEFENDER = [
  '...kkkkkk...',
  '..kggggggk..',
  '..kgssssgk..',
  '..kskssksk..',
  '..kssssssk..',
  '...kskksk...',
  '.kkkrrrrkkk.',
  'krrrrwwrrrrk',
  'ksrrrrwrrrsk',
  'kskrrrwrrksk',
  '.k.krwwwk.k.',
  '...kddddk...',
  '...kwwwwk...',
  '...kwkkwk...',
  '...kskksk...',
  '..kkk..kkk..',
];

const BALL = [
  '..kkkk..',
  '.kwwwwk.',
  'kwwkkwwk',
  'kwkkkkwk',
  'kwwkkwwk',
  'kkwwwwkk',
  '.kwwwwk.',
  '..kkkk..',
];

// 옆으로 90도 구른 공
const BALL_ROLLED = BALL.map((_, y) => BALL.map((row) => row[y]).reverse().join(''));

const DUST = [
  '...gg.g..',
  '.gggggg..',
  'ggwgggggg',
  '.ggkggkg.',
  'gggggggg.',
  '.ggkkkggg',
  'ggggggg..',
  '..g.gg.g.',
];

const LETTERS = {
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
};

// [가로, 세로]. 세로는 골대가 0, 처음 공 자리가 1이다.
const GOAL_AT = [0.5, 0];
const DEFENDERS_AT = [[0.32, 0.8], [0.68, 0.57], [0.42, 0.33]];
const BALL_AT = [[0.5, 1], [0.5, 0.69], [0.5, 0.45], [0.55, 0.22]];

const DRIBBLE = 0.6; // 먼지를 다 닦기 전까지 공이 갈 수 있는 거리. 나머지는 돌파할 때 간다
const PASS_MS = 700;
const SHOT_MS = 500;
const KICK = 0.45; // 물건 치우기에서 공이 수비수에게 날아가는 구간. 나머지는 수비수가 튕겨 나간다
export const GOAL_SCENE_MS = 3200;
export const POP_MS = 450;

const clamp = (n) => Math.min(1, Math.max(0, n));
const mix = (a, b, t) => a + (b - a) * t;

function sprite(ctx, rows, cx, cy, scale = 1, fallen = false) {
  const h = rows.length;
  const w = rows[0].length;
  const x0 = Math.round(cx - ((fallen ? h : w) * scale) / 2);
  const y0 = Math.round(cy - ((fallen ? w : h) * scale) / 2);
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x += 1) {
      const color = COLORS[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      const [px, py] = fallen ? [h - 1 - y, x] : [x, y];
      ctx.fillRect(x0 + px * scale, y0 + py * scale, scale, scale);
    }
  });
}

function shadow(ctx, cx, y, width) {
  ctx.fillStyle = 'rgba(27, 22, 38, 0.45)';
  ctx.fillRect(Math.round(cx - width / 2), Math.round(y), width, 3);
}

function goal(ctx, cx, cy, w, h, shake) {
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h / 2);
  ctx.fillStyle = 'rgba(27, 22, 38, 0.35)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255, 243, 208, 0.6)';
  for (let i = 6; i < w; i += 6) ctx.fillRect(x + i + shake, y + 3, 1, h - 3);
  for (let i = 7; i < h - 2; i += 6) ctx.fillRect(x + 3, y + i + shake, w - 6, 1);
  for (const [color, grow] of [[COLORS.k, 1], [COLORS.w, 0]]) {
    ctx.fillStyle = color;
    ctx.fillRect(x - grow, y - grow, w + grow * 2, 3 + grow * 2);
    ctx.fillRect(x - grow, y - grow, 3 + grow * 2, h + grow);
    ctx.fillRect(x + w - 3 - grow, y - grow, 3 + grow * 2, h + grow);
  }
}

function pitch(ctx, w, h) {
  const band = Math.ceil(h / 10);
  for (let i = 0; i * band < h; i += 1) {
    ctx.fillStyle = i % 2 ? '#2f8a4b' : '#287a42';
    ctx.fillRect(0, i * band, w, band);
  }
}

function word(ctx, text, cx, cy, scale) {
  const width = (text.length * 6 - 1) * scale;
  const x0 = Math.round(cx - width / 2);
  const y0 = Math.round(cy - (7 * scale) / 2);
  for (const [color, offset] of [[COLORS.k, Math.ceil(scale / 2)], [COLORS.y, 0]]) {
    ctx.fillStyle = color;
    [...text].forEach((letter, i) => LETTERS[letter].forEach((row, y) => {
      for (let x = 0; x < 5; x += 1) {
        if (row[x] === '#') ctx.fillRect(x0 + (i * 6 + x) * scale + offset, y0 + y * scale + offset, scale, scale);
      }
    }));
  }
}

function confetti(ctx, w, h, ms) {
  const colors = [COLORS.y, COLORS.r, COLORS.w, COLORS.b];
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 53 + Math.sin(ms / 300 + i) * 5) % w;
    const y = ((i * 37) % 60) - 60 + (ms / 1000) * (70 + (i % 5) * 28);
    ctx.fillStyle = colors[i % colors.length];
    if (y < h) ctx.fillRect(Math.round(x), Math.round(y), 3, 3);
  }
}

// 한 점에서 사방으로 튀는 조각. age는 0~1
function burst(ctx, cx, cy, age, reach, color) {
  if (age < 0 || age >= 1) return;
  const size = age < 0.5 ? 3 : 2;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const far = reach * Math.sqrt(age) * (i % 2 ? 0.7 : 1);
    ctx.fillStyle = i % 2 ? COLORS.w : color;
    ctx.fillRect(Math.round(cx + Math.cos(angle) * far) - 1, Math.round(cy + Math.sin(angle) * far) - 1, size, size);
  }
}

// 화면 위 느낌표. 앞이 가려져 확인할 수 없다는 뜻
function alarm(ctx, cx, cy) {
  for (const [color, grow] of [[COLORS.k, 1], [COLORS.r, 0]]) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx) - 2 - grow, Math.round(cy) - grow, 4 + grow * 2, 8 + grow * 2);
    ctx.fillRect(Math.round(cx) - 2 - grow, Math.round(cy) + 10 - grow, 4 + grow * 2, 3 + grow * 2);
  }
}

// 표시 상자. 사라진 것을 확인하는 동안 아래 막대가 찬다.
function bracket(ctx, cx, cy, hold, r = 20, tint = COLORS.y) {
  const x = Math.round(cx - r);
  const y = Math.round(cy - r);
  for (const [color, grow] of [[COLORS.k, 1], [tint, 0]]) {
    ctx.fillStyle = color;
    for (const [px, py] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      ctx.fillRect(x + px * (r * 2 - 8) - grow, y + py * (r * 2 - 2) - grow, 8 + grow * 2, 2 + grow * 2);
      ctx.fillRect(x + px * (r * 2 - 2) - grow, y + py * (r * 2 - 8) - grow, 2 + grow * 2, 8 + grow * 2);
    }
  }
  if (hold > 0) {
    ctx.fillStyle = COLORS.k;
    ctx.fillRect(x, y + r * 2 + 3, r * 2, 5);
    ctx.fillStyle = COLORS.y;
    ctx.fillRect(x + 1, y + r * 2 + 4, Math.round((r * 2 - 2) * hold), 3);
  }
}

// k번째 수비수를 제치는 길에서 u(0~1)만큼 간 공의 자리
function ballOn(balls, defenders, k, u, straight) {
  const from = balls[k];
  const to = balls[k + 1] ?? from;
  const side = (defenders[k]?.[0] ?? 1) < 0.5 ? 1 : -1;
  const bend = straight || to === from ? 0 : Math.sin(u * Math.PI) * 0.12 * side;
  return [mix(from[0], to[0], u) + bend, mix(from[1], to[1], u)];
}

// 캔버스를 짧은 변 180도트로 맞춘다.
export function fitCanvas(canvas) {
  const { clientWidth: cw, clientHeight: ch } = canvas;
  if (!cw || !ch) return;
  const unit = Math.min(cw, ch) / 180;
  const w = Math.round(cw / unit);
  const h = Math.round(ch / unit);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
}

// done: 끝낸 구역 수, sinceMs: 마지막 돌파 뒤 지난 시간, timeMs: 움직임용 시계
// marks: 물건 치우기에서 표시한 자리들(화면 비율). 있으면 수비수가 그 위에 선다
// few: 먼지가 몇 개 안 남아 표시해 줄 때, pops: 방금 사라진 먼지와 지난 정도(age 0~1)
// progress: 지금 구역을 닦은 정도(0~1), dust: 남은 먼지, spots: 움직임이 감지된 자리
// top, bottom: 버튼에 가려지지 않는 세로 범위 (0~1)
export function drawScene(canvas, { done, scored, sinceMs, timeMs, camera, calm, progress = 0, dust = [], few = false, pops = [], spots = [], marks = null, top = 0.05, bottom = 0.95 }) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const big = (bottom - top) * h > 180 ? 2 : 1;
  const goalY = top * h + 14 * big;
  const ballY = bottom * h - 8 * big;
  const at = ([x, y]) => [x * w, mix(goalY, ballY, y)];
  const inField = (t) => [t.x, (t.y * h - goalY) / (ballY - goalY)];
  const defenders = marks ? marks.map(inField) : DEFENDERS_AT;
  const balls = marks ? [BALL_AT[0], ...defenders] : BALL_AT;
  ctx.clearRect(0, 0, w, h);
  if (!camera) pitch(ctx, w, h);

  const power = marks !== null; // 물건 치우기는 강한 슛, 먼지 닦기는 드리블로 뚫는다
  const pass = done ? clamp(sinceMs / PASS_MS) : 1;
  const shot = scored ? clamp((sinceMs - PASS_MS) / SHOT_MS) : 0;
  const cheer = scored ? sinceMs - PASS_MS - SHOT_MS : -1;

  const [gx, gy] = at(GOAL_AT);
  const shake = !calm && cheer > 0 && cheer < 500 ? Math.round(Math.sin(cheer / 30) * (power ? 4 : 2)) : 0;
  goal(ctx, gx, gy, 46 * big, 22 * big, shake);

  // 멀리 있는 선수부터 그려야 앞사람이 위에 온다.
  for (let i = defenders.length - 1; i >= 0; i -= 1) {
    const [x, y] = at(defenders[i]);
    if (i >= done) {
      // 지금 상대하는 수비수는 먼지가 줄수록 다급하게 움직인다.
      const hurry = marks ? 1 + marks[i].hold * 3 : i === done ? 1 + progress * 2 : 1;
      const step = calm ? 0 : Math.round(Math.sin(timeMs / 260 + i * 2) * 3 * hurry);
      shadow(ctx, x + step, y + 7 * big, 14 * big);
      sprite(ctx, DEFENDER, x + step, y, big);
    } else if (power && !calm && i === done - 1 && pass < 1) {
      // 공에 맞기 전까지는 서 있다가, 맞으면 빙글빙글 튕겨 나간다.
      const v = clamp((pass - KICK) / (1 - KICK));
      const away = x < w / 2 ? -1 : 1;
      sprite(ctx, DEFENDER, x + away * v * w * 0.45, y - Math.sin(v * Math.PI * 0.7) * h * 0.12, big, Math.floor(v * 7) % 2 === 1);
    } else if (i === done - 1 && pass < 1) {
      const blink = !calm && pass > 0.6 && Math.floor(sinceMs / 70) % 2;
      if (!blink) sprite(ctx, DEFENDER, x, y + 3 * big, big, true);
    }
  }

  const passing = done > 0 && pass < 1;
  // 돌파 장면의 t(0~1)에 공이 있는 자리
  const passAt = (t) => at(power
    ? ballOn(balls, defenders, done - 1, clamp(t / KICK), true)
    : ballOn(balls, defenders, done - 1, mix(DRIBBLE, 1, t)));
  let [bx, by] = passing ? passAt(pass) : at(ballOn(balls, defenders, done, progress * DRIBBLE));
  const from = [bx, by];
  const net = [gx + 9 * big, gy + 3 * big];
  const shotAt = (t) => [mix(from[0], net[0], t), mix(from[1], net[1], t)];
  if (shot > 0) [bx, by] = shotAt(shot);

  // 공이 지나온 자리. 강한 슛일수록 길고 굵다.
  if (!calm && (passing || (shot > 0 && shot < 1))) {
    ctx.fillStyle = power ? COLORS.y : COLORS.w;
    const gap = power ? 0.05 : 0.14;
    for (let i = 1; i <= (power ? 7 : 4); i += 1) {
      const [tx, ty] = passing ? passAt(Math.max(0, pass - i * gap)) : shotAt(Math.max(0, shot - i * gap));
      const size = Math.max(1, (power ? 7 : 4) - i) * (power ? big : 1);
      ctx.fillRect(Math.round(tx - size / 2), Math.round(ty - size / 2), size, size);
    }
  }
  const hop = calm || passing || scored ? 0 : Math.abs(Math.sin(timeMs / 350)) * 3;
  // 앞으로 나아가는 만큼 공이 구른다.
  const rolled = !calm && Math.floor((passing ? pass : shot > 0 ? shot : progress * 3) * 8) % 2 === 1;
  shadow(ctx, bx, by + 4 * big, 8 * big);
  sprite(ctx, rolled ? BALL_ROLLED : BALL, bx, by - hop, big);
  if (power && !calm && passing) burst(ctx, bx, by, (pass - KICK) / 0.4, 22 * big, COLORS.y);

  marks?.slice(done).forEach((mark) => {
    bracket(ctx, mark.x * w, mark.y * h, mark.hold, 20, mark.blocked || mark.faint ? COLORS.r : COLORS.y);
    if (mark.blocked) alarm(ctx, mark.x * w, mark.y * h - 38);
  });
  for (const { x, y, left } of dust) {
    if (left <= 0) continue;
    const size = left > 0.5 ? 2 : 1;
    const wobble = calm || left === 1 ? 0 : Math.round(Math.sin(timeMs / 40 + x * 9) * 1.5);
    sprite(ctx, DUST, x * w + wobble, mix(top, bottom, y) * h, size);
    if (few) bracket(ctx, x * w, mix(top, bottom, y) * h, 0, 14);
  }
  for (const { x, y, age } of calm ? [] : pops) burst(ctx, x * w, mix(top, bottom, y) * h, age, 16, COLORS.y);
  // 움직임을 알아챘다는 표시
  ctx.fillStyle = COLORS.y;
  for (const [x, y] of spots) {
    if (y < top || y > bottom) continue;
    ctx.fillRect(Math.round(x * w) - 2, Math.round(y * h), 5, 1);
    ctx.fillRect(Math.round(x * w), Math.round(y * h) - 2, 1, 5);
  }

  if (cheer > 0) {
    if (!calm) confetti(ctx, w, h, cheer);
    word(ctx, 'GOAL!', w / 2, mix(goalY, ballY, 0.5), calm ? 5 : Math.min(5, 2 + Math.floor(cheer / 60)));
  }
}
