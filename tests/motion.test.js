import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../src/motion.js';
import { createDust, wipe, cleaned, isClean, remaining, FEW, WIPE_MS } from '../src/dust.js';

const W = 48;
const H = 96;
const flat = (value) => new Float32Array(W * H).fill(value);
const count = (r) => r.moved.filter(Boolean).length;

test('가만히 있거나 약한 노이즈만 있으면 움직임이 없다', () => {
  const noisy = flat(100).map((v, i) => v + ((i * 7) % 9) - 4);
  assert.equal(count(compare(flat(100), noisy, W, H)), 0);
});

test('손이 지나간 칸만 움직인 것으로 본다', () => {
  const after = flat(100);
  for (let y = 40; y < 48; y += 1) for (let x = 8; x < 16; x += 1) after[y * W + x] = 180;
  const r = compare(flat(100), after, W, H);
  assert.equal(count(r), 4);
  assert.equal(r.moved[10 * r.cols + 2], true);
  assert.equal(r.shaky, false);
});

test('휴대폰이 흔들려 화면 전체가 바뀌면 세지 않는다', () => {
  const r = compare(flat(100), flat(140), W, H);
  assert.equal(r.shaky, true);
  assert.equal(count(r), 0);
});

test('밝기가 전체적으로 조금 변해도 움직임이 아니다', () => {
  assert.equal(count(compare(flat(100), flat(110), W, H)), 0);
});

test('닿은 먼지만 닦이고 모두 닦아야 깨끗해진다', () => {
  let dust = createDust(() => 0.5);
  assert.equal(cleaned(dust), 0);
  dust = wipe(dust, (x) => x < 0.5, WIPE_MS);
  assert.equal(cleaned(dust), 0.5);
  assert.equal(isClean(dust), false);
  dust = wipe(dust, () => true, WIPE_MS / 2);
  assert.equal(isClean(dust), false);
  dust = wipe(dust, () => true, WIPE_MS);
  assert.equal(isClean(dust), true);
  assert.equal(cleaned(dust), 1);
});

test('몇 개 안 남은 먼지는 2배 빨리 닦인다', () => {
  let dust = createDust(() => 0.5).map((d, i) => ({ ...d, left: i < FEW ? 1 : 0 }));
  assert.equal(remaining(dust), FEW);
  dust = wipe(dust, () => true, WIPE_MS / 2);
  assert.equal(isClean(dust), true);
});

test('먼지는 언제나 경기장 안에 있다', () => {
  for (const r of [0, 0.999]) for (const d of createDust(() => r)) assert.ok(d.x > 0 && d.x < 1 && d.y > 0 && d.y < 1);
});
