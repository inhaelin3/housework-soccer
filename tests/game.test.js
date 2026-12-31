import test from 'node:test';
import assert from 'node:assert/strict';
import { MATCHES } from '../src/matches.js';
import { createMatch, startMatch, completeOne, clock, elapsedMs, formatTime, addGoal, TIME_LIMIT_MS } from '../src/game.js';
import { load, save } from '../src/storage.js';

const T = 1_000_000;
const playing = () => startMatch(createMatch(MATCHES[0]), T);

test('구역 3곳을 끝내면 골이 들어가고 그 뒤에는 더 세지 않는다', () => {
  let m = playing();
  m = completeOne(m, T + 2000);
  m = completeOne(m, T + 4000);
  assert.equal(m.phase, 'playing');
  m = completeOne(m, T + 6000);
  assert.equal(m.phase, 'scored');
  assert.equal(completeOne(m, T + 9000), m);
  assert.equal(elapsedMs(m, T + 99000), 6000);
});

test('연타하면 한 번만 센다', () => {
  let m = completeOne(playing(), T + 2000);
  m = completeOne(m, T + 2100);
  m = completeOne(m, T + 2999);
  assert.equal(m.done, 1);
  assert.equal(completeOne(m, T + 3000).done, 2);
});

test('시작 버튼을 두 번 눌러도 구역이 끝나지 않는다', () => {
  assert.equal(completeOne(playing(), T + 200).done, 0);
});

test('시작 전에는 완료할 수 없다', () => {
  assert.equal(completeOne(createMatch(MATCHES[0]), T).done, 0);
});

test('시간이 끝나면 추가시간이 되고 골을 넣을 수 있다', () => {
  let m = playing();
  assert.deepEqual(clock(m, T), { overtime: false, seconds: 180 });
  const late = T + TIME_LIMIT_MS;
  assert.deepEqual(clock(m, late), { overtime: true, seconds: 0 });
  assert.deepEqual(clock(m, late + 5000), { overtime: true, seconds: 5 });
  for (const s of [10, 20, 30]) m = completeOne(m, late + s * 1000);
  assert.equal(m.phase, 'scored');
});

test('시간 표시', () => {
  assert.equal(formatTime(180), '3:00');
  assert.equal(formatTime(9), '0:09');
});

test('골 하나에 해당 능력치만 1 오른다', () => {
  assert.deepEqual(addGoal({ dribble: 2, pass: 1, defense: 0 }, 'dribble'), { dribble: 3, pass: 1, defense: 0 });
});

test('준비된 두 경기는 서로 다른 능력치를 키우고, 예전 기록도 그대로 읽는다', () => {
  const stats = MATCHES.filter((m) => m.ready).map((m) => m.stat);
  assert.deepEqual(stats, ['dribble', 'shoot']);
  const old = { getItem: () => JSON.stringify({ stats: { dribble: 2, pass: 0, defense: 0 }, history: [] }) };
  assert.deepEqual(load(old).stats, { dribble: 2, shoot: 0, pass: 0, defense: 0 });
});

test('저장한 값을 다시 읽고, 깨진 값이나 막힌 저장소도 견딘다', () => {
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  assert.equal(load(store).stats.dribble, 0);
  save({ stats: { dribble: 4, pass: 0, defense: 0 }, history: [{ fun: 5 }] }, store);
  assert.equal(load(store).stats.dribble, 4);
  assert.equal(load(store).history[0].fun, 5);
  map.set([...map.keys()][0], '{깨짐');
  assert.equal(load(store).stats.dribble, 0);
  const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.equal(load(blocked).stats.dribble, 0);
  assert.equal(save({}, blocked), false);
});
