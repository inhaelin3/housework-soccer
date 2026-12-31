import test from 'node:test';
import assert from 'node:assert/strict';
import { compareScene, createTidy, isFaint, HOLD_MS, COVERED_HOLD_MS } from '../src/tidy.js';

const W = 48;
const H = 80;
const A = { x: 0.25, y: 0.5 };
const B = { x: 0.7, y: 0.5 };

// 무늬 있는 바닥 위에 네모를 그린 장면
function scene(rects = [], { light = 0, slide = 0 } = {}) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let color = (Math.floor((x + slide) / 6) + Math.floor(y / 6)) % 2 ? [150, 130, 105] : [90, 75, 60];
      for (const [t, size, c] of rects) {
        if (Math.abs(x - t.x * W) <= size && Math.abs(y - t.y * H) <= size) color = c;
      }
      data.set([...color.map((v) => v + light), 255], (y * W + x) * 4);
    }
  }
  return { data, width: W, height: H };
}
const RED = [220, 50, 50];
const BLUE = [40, 60, 200];
const both = scene([[A, 3, RED], [B, 3, BLUE]]);
const states = (after) => compareScene(both, after, [A, B]);

test('물건이 그대로면 바뀐 것이 없다', () => {
  assert.deepEqual(states(both), { moved: false, states: ['same', 'same'] });
});

test('치운 물건만 사라진 것으로 본다', () => {
  assert.deepEqual(states(scene([[B, 3, BLUE]])).states, ['gone', 'same']);
});

test('조명이 전체적으로 밝아져도 그대로다', () => {
  assert.deepEqual(states(scene([[A, 3, RED], [B, 3, BLUE]], { light: 30 })), { moved: false, states: ['same', 'same'] });
});

test('사람이 넓게 가리면 사라진 것과 구분한다', () => {
  assert.equal(states(scene([[B, 3, BLUE], [A, 9, [30, 30, 30]]])).states[0], 'covered');
});

test('휴대폰이 옮겨져 화면 전체가 달라지면 알아챈다', () => {
  assert.equal(states(scene([[A, 3, RED], [B, 3, BLUE]], { slide: 6 })).moved, true);
});

function started() {
  const tidy = createTidy(2);
  tidy.mark(A.x, A.y);
  tidy.mark(B.x, B.y);
  tidy.begin(0);
  tidy.update(both, () => false, false, 3000);
  assert.equal(tidy.ready, true);
  return tidy;
}

test('물건이 사라진 채 잠시 유지되어야 치운 것이 되고, 순서는 상관없다', () => {
  const tidy = started();
  const noB = scene([[A, 3, RED]]);
  assert.equal(tidy.update(noB, () => false, false, 4000), false);
  assert.equal(tidy.update(noB, () => false, false, 4000 + HOLD_MS - 1), false);
  assert.equal(tidy.update(noB, () => false, false, 4000 + HOLD_MS), true);
  assert.equal(tidy.targets[0].x, B.x);
  assert.equal(tidy.update(noB, () => false, false, 20000), false);
  assert.equal(tidy.update(scene(), () => false, false, 21000), false);
  assert.equal(tidy.update(scene(), () => false, false, 21000 + HOLD_MS), true);
});

test('움직이는 중이거나 잠깐 가린 것은 세지 않는다', () => {
  const tidy = started();
  const noA = scene([[B, 3, BLUE]]);
  for (let t = 4000; t < 9000; t += 100) assert.equal(tidy.update(noA, () => true, false, t), false);
  const hidden = scene([[B, 3, BLUE], [A, 9, [30, 30, 30]]]);
  tidy.update(hidden, () => false, false, 10000);
  assert.equal(tidy.update(hidden, () => false, false, 10000 + COVERED_HOLD_MS - 1), false);
  tidy.update(both, () => false, false, 15100);
  assert.equal(tidy.update(hidden, () => false, false, 15200), false);
});

test('확인 중에 감지가 잠깐 튀어도 이어서 세고, 움직이는 순간에는 끝나지 않는다', () => {
  const tidy = started();
  const noA = scene([[B, 3, BLUE]]);
  for (let t = 4000; t < 4600; t += 100) tidy.update(noA, () => false, false, t);
  tidy.update(noA, () => true, false, 4700);
  assert.ok(tidy.checking());
  assert.equal(tidy.blocked(), false);
  for (let t = 4800; t < 5100; t += 100) tidy.update(noA, () => false, false, t);
  assert.equal(tidy.update(noA, () => true, false, 4000 + HOLD_MS), false);
  assert.equal(tidy.update(noA, () => false, false, 4100 + HOLD_MS), true);
});

test('계속 움직이면 가려졌다고 알리고 처음부터 다시 센다', () => {
  const tidy = started();
  const noA = scene([[B, 3, BLUE]]);
  tidy.update(noA, () => false, false, 4000);
  for (let t = 4100; t < 5000; t += 100) tidy.update(noA, () => true, false, t);
  assert.equal(tidy.blocked(), true);
  assert.equal(tidy.checking(), false);
});

test('오래 가렸던 사람이 조금 비켜도 바로 치운 것이 되지 않는다', () => {
  const tidy = started();
  const hidden = scene([[B, 3, BLUE], [A, 9, [30, 30, 30]]]);
  for (let t = 4000; t <= 7000; t += 100) tidy.update(hidden, () => false, false, t);
  const half = scene([[B, 3, BLUE], [A, 5, [30, 30, 30]]]);
  assert.equal(tidy.update(half, () => false, false, 7100), false);
});

test('바닥과 색이 비슷한 물건을 미리 알아챈다', () => {
  const plain = (color) => {
    const data = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i += 1) {
      const near = Math.abs((i % W) - A.x * W) <= 3 && Math.abs(Math.floor(i / W) - A.y * H) <= 3;
      data.set([...(near ? color : [150, 130, 105]), 255], i * 4);
    }
    return { data, width: W, height: H };
  };
  assert.equal(isFaint(plain([160, 140, 110]), A), true);
  assert.equal(isFaint(plain(RED), A), false);
});

test('표시는 필요한 만큼만 되고 다시 누르면 빠진다', () => {
  const tidy = createTidy(2);
  tidy.mark(0.2, 0.2);
  tidy.mark(0.5, 0.5);
  tidy.mark(0.8, 0.8);
  assert.equal(tidy.targets.length, 2);
  tidy.mark(0.21, 0.2);
  assert.equal(tidy.targets.length, 1);
});
