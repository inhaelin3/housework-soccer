import { MATCHES, STAT_NAMES } from './matches.js';
import { createMatch, startMatch, completeOne, clock, elapsedMs, formatTime, addGoal } from './game.js';
import { createCamera } from './camera.js';
import { createMotion } from './motion.js';
import { createDust, wipe, cleaned, isClean, remaining, FEW } from './dust.js';
import { createTidy } from './tidy.js';
import { drawScene, fitCanvas, GOAL_SCENE_MS, POP_MS } from './draw.js';
import { load, save } from './storage.js';

const $ = (id) => document.getElementById(id);
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const camera = createCamera($('video'));
const motion = createMotion($('video'));
const SAMPLE_MS = 66; // 1초에 15번쯤 움직임을 본다
const HELP_MS = 12000; // 이만큼 움직임이 안 잡히면 손가락으로 닦기를 권한다

let data = load();
let rule = MATCHES[0];
let match = null; // 경기 화면에 있을 때만 값이 있다
let lastDoneAt = 0;
let dust = [];
let pops = []; // 방금 사라진 먼지 자리(화면 비율)와 시각
let tidy = null; // 물건 치우기 버전일 때만 값이 있다
let lastSampleAt = 0;
let lastWipeAt = 0;
let byTouch = false; // 카메라 대신 손가락으로 닦는 중
let finger = null; // 화면 비율로 나타낸 손가락 자리와 마지막으로 움직인 시각
let record = null; // 방금 끝난 경기 기록. 재미 점수를 여기에 적는다
let recordSaved = true;
let wakeLock = null;

function show(id) {
  for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
  scrollTo(0, 0);
}

// ---------- 경기 선택 ----------
function openSelect() {
  $('matches').replaceChildren(...MATCHES.map((item) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = !item.ready;
    for (const [tag, text] of [['span', item.name], ['small', item.rule], ['b', item.ready ? '경기하기' : '준비 중']]) {
      button.append(Object.assign(document.createElement(tag), { textContent: text }));
    }
    button.addEventListener('click', () => openMatch(item));
    li.append(button);
    return li;
  }));
  $('stats').replaceChildren(...Object.entries(STAT_NAMES).map(([key, name]) => {
    const div = document.createElement('div');
    div.append(
      Object.assign(document.createElement('dt'), { textContent: name }),
      Object.assign(document.createElement('dd'), { textContent: data.stats[key] }),
    );
    return div;
  }));
  show('select');
  drawPoster();
}

function drawPoster() {
  fitCanvas($('poster'));
  drawScene($('poster'), { done: 0, scored: false, sinceMs: 0, timeMs: 0, camera: false, calm: true });
}

// ---------- AR 경기 ----------
function openMatch(item) {
  rule = item;
  match = createMatch(rule);
  tidy = rule.mode === 'tidy' ? createTidy(rule.needed) : null;
  dust = tidy ? [] : createDust();
  pops = [];
  byTouch = false;
  finger = null;
  motion.reset();
  $('touch').hidden = true;
  $('notice').hidden = true;
  show('match');
  updateMatch();
  requestAnimationFrame(frame);
  openCamera();
}

async function openCamera() {
  $('notice').hidden = true;
  const result = await camera.start();
  if (result.cancelled || !match) return;
  $('video').classList.toggle('mirror', result.ok && camera.facesUser());
  motion.reset();
  // 경기 중에는 골대를 가리지 않게 안내를 띄우지 않고 픽셀 운동장으로 바꾼다.
  $('notice').hidden = result.ok || (match.phase !== 'ready' && !tidy);
  if (!result.ok) $('notice-text').textContent = tidy ? `${result.reason} 이 버전은 카메라가 있어야 해요.` : result.reason;
  // 카메라가 끊겼다 켜지면 자리가 달라졌을 수 있으니 다시 표시한다.
  if (tidy && match.phase === 'playing') tidy.remark();
}

function closeMatch() {
  match = null;
  camera.stop();
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

// 청소하느라 휴대폰을 내려놓아도 화면이 꺼지지 않게 한다. 지원하지 않으면 그냥 넘어간다.
async function keepAwake() {
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (match?.phase === 'playing') wakeLock = lock;
    else lock.release();
  } catch { /* 경기에는 영향이 없다 */ }
}

function tidyGuide(now) {
  if (match.phase === 'scored') return '물건 3개를 모두 치웠어요!';
  if (match.done && now - lastDoneAt < 2000) return `돌파 성공! ${match.needed - match.done}개 남았어요.`;
  if (!camera.isLive()) return '카메라가 켜지면 시작할 수 있어요.';
  if (tidy.marking) {
    const left = match.needed - tidy.targets.length;
    if (tidy.faint()) return '빨간 상자는 바닥과 색이 비슷해서 놓칠 수 있어요. 다른 물건이 더 좋아요.';
    return left ? `휴대폰을 세워 둔 뒤, 치울 물건 ${left}개를 화면에서 누르세요.` : '표시한 상자를 다시 누르면 취소돼요.';
  }
  if (byTouch) return '물건을 치운 뒤 그 자리의 수비수를 누르세요.';
  if (!tidy.ready) return '그대로 두고 비켜 주세요. 기준 장면을 찍고 있어요.';
  if (tidy.movedFor(now) > 1500) return '화면이 처음과 많이 달라요. 잠깐 비켜 보세요.';
  if (tidy.blocked()) return '물건 앞이 가려져 있어요. 화면 밖으로 비켜 주세요.';
  if (tidy.checking()) return '사라졌는지 확인하고 있어요!';
  return '표시한 물건을 치우고 잠깐 비켜 주세요.';
}

function guideText() {
  if (tidy) return tidyGuide(Date.now());
  if (match.phase === 'ready') {
    return $('notice').hidden
      ? '치울 구역이 보이게 휴대폰을 세워 두세요. 영상은 저장하지 않아요.'
      : '카메라 없이 픽셀 운동장에서도 할 수 있어요.';
  }
  if (match.phase === 'scored') return '세 구역 모두 돌파!';
  if (match.done && Date.now() - lastDoneAt < 2000) return `돌파 성공! ${match.needed - match.done}곳 남았어요.`;
  if (usesTouch()) return '손가락으로 먼지를 문질러 닦으세요.';
  if (motion.isShaky()) return '화면이 흔들려요. 휴대폰을 세워 두거나 조금 떨어져 주세요.';
  if (dust.length && remaining(dust) <= FEW) return `마무리! 노란 표시가 있는 먼지 ${remaining(dust)}개만 더 닦으세요.`;
  return '먼지가 있는 곳을 걸레나 손으로 닦으세요. 닦는 만큼 공이 나아가요.';
}

const usesTouch = () => byTouch || !camera.isLive();

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function updateMatch() {
  const now = Date.now();
  const time = clock(match, now);
  setText($('clock'), `${time.overtime ? '추가시간 +' : ''}${formatTime(time.seconds)}`);
  $('clock').classList.toggle('over', time.overtime);
  setText($('count'), `${match.done}/${match.needed}`);
  setText($('guide'), guideText());
  const percent = match.phase === 'scored' ? 100
    : Math.floor((tidy ? match.done / match.needed : cleaned(dust)) * 100);
  const marking = tidy !== null && tidy.marking && match.phase !== 'scored';
  $('action').hidden = tidy ? !marking : match.phase !== 'ready';
  setText($('action'), match.phase === 'ready' ? '경기 시작' : '이어서 하기');
  $('action').disabled = marking && (!tidy.full || !camera.isLive());
  $('progress').hidden = !$('action').hidden;
  $('progress').ariaValueNow = percent;
  $('progress').firstElementChild.style.width = `${percent}%`;
  setText($('progress').lastElementChild, match.phase === 'scored' ? '골!'
    : tidy ? `치운 물건 ${match.done}/${match.needed}` : `닦은 먼지 ${percent}%`);
  setText($('touch'), !tidy ? '감지가 안 되면 손가락으로 닦기'
    : tidy.movedFor(now) > 4000 ? '휴대폰이 움직였으면 다시 표시하기' : '감지가 안 되면 눌러서 알리기');
  $('touch').hidden = match.phase !== 'playing' || usesTouch() || marking
    || (now - lastWipeAt < (tidy ? 30000 : HELP_MS) && !(tidy?.movedFor(now) > 4000));
}

// 버튼에 가려지지 않는 세로 범위 (화면 비율)
function playArea() {
  const height = $('scene').clientHeight;
  return {
    top: $('leave').getBoundingClientRect().bottom / height,
    bottom: $('guide').getBoundingClientRect().top / height,
  };
}

function clean(area, now) {
  const elapsed = now - lastSampleAt;
  if (elapsed < SAMPLE_MS) return;
  lastSampleAt = now;
  const { clientWidth, clientHeight } = $('scene');
  if (camera.isLive()) motion.sample(clientWidth, clientHeight, $('video').classList.contains('mirror'), now);
  const busy = (t) => motion.isMoving(t.x, t.y, now);
  if (tidy?.marking && camera.isLive()) tidy.update(motion.frame(), busy, motion.isShaky(), now);
  if (match.phase !== 'playing' || now < match.lockedUntil) return;
  if (tidy) {
    if (!byTouch && camera.isLive() && tidy.update(motion.frame(), busy, motion.isShaky(), now)) breakThrough(now);
    return;
  }

  const touched = (x, y) => {
    const screenY = area.top + (area.bottom - area.top) * y;
    if (!usesTouch()) return motion.isMoving(x, screenY, now);
    return finger !== null && now - finger.at < 200
      && Math.hypot((finger.x - x) * clientWidth, (finger.y - screenY) * clientHeight) < 48;
  };
  // 화면이 잠깐 멈췄다 돌아와도 한꺼번에 닦이지 않게 한다.
  // 손가락은 닿는 자리가 좁아서 3배 빨리 닦인다.
  const next = wipe(dust, touched, Math.min(elapsed, 150) * (usesTouch() ? 3 : 1));
  if (cleaned(next) > cleaned(dust)) lastWipeAt = now;
  pops = pops.filter((p) => now - p.at < POP_MS);
  next.forEach((d, i) => {
    if (d.left === 0 && dust[i].left > 0) pops.push({ x: d.x, y: d.y, at: now });
  });
  dust = next;
  if (isClean(dust)) breakThrough(now);
}

function breakThrough(now) {
  match = completeOne(match, now);
  lastDoneAt = now;
  lastWipeAt = now;
  navigator.vibrate?.(match.phase === 'scored' ? [80, 60, 200] : 60);
  if (match.phase === 'scored') {
    dust = [];
    recordGoal(now);
  } else {
    dust = tidy ? [] : createDust();
  }
}

function frame(timeMs) {
  if (!match) return;
  const now = Date.now();
  const area = playArea();
  clean(area, now);
  updateMatch();
  const sinceMs = now - lastDoneAt;
  fitCanvas($('scene'));
  drawScene($('scene'), {
    ...area,
    // 다음 구역의 먼지는 돌파 장면이 끝난 뒤에 나타난다.
    dust: match.phase === 'playing' && now >= match.lockedUntil ? dust : [],
    progress: tidy ? 0 : cleaned(dust),
    few: remaining(dust) <= FEW,
    pops: pops.map((p) => ({ x: p.x, y: p.y, age: (now - p.at) / POP_MS })),
    marks: tidy?.targets ?? null,
    spots: match.phase === 'playing' && !usesTouch() ? motion.hotSpots(now) : [],
    done: match.done,
    scored: match.phase === 'scored',
    sinceMs,
    timeMs,
    camera: camera.isLive(),
    calm: calmQuery.matches,
  });
  if (match.phase === 'scored' && sinceMs > GOAL_SCENE_MS) openResult();
  else requestAnimationFrame(frame);
}

$('action').addEventListener('click', () => {
  if (!match || (tidy && !(tidy.marking && tidy.full))) return;
  tidy?.begin(Date.now());
  lastWipeAt = Date.now();
  if (match.phase !== 'ready') return; // 경기 중에 물건만 다시 표시한 경우
  match = startMatch(match, Date.now());
  $('notice').hidden = true;
  keepAwake();
  updateMatch();
});

$('touch').addEventListener('click', () => {
  if (tidy?.movedFor(Date.now()) > 4000) tidy.remark();
  else byTouch = true;
  updateMatch();
});
$('scene').addEventListener('click', (event) => {
  if (!tidy || !match || match.phase === 'scored' || !camera.isLive()) return;
  const now = Date.now();
  const box = $('scene').getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width;
  const y = (event.clientY - box.top) / box.height;
  if (tidy.marking) tidy.mark(x, y);
  else if (byTouch && now >= match.lockedUntil && tidy.clearAt(x, y)) breakThrough(now);
  updateMatch();
});
$('scene').addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && !event.buttons) return;
  const box = $('scene').getBoundingClientRect();
  finger = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height, at: Date.now() };
});

// 연출 중에 창을 닫아도 성장이 남도록 골이 들어간 순간 저장한다.
function recordGoal(now) {
  record = { match: rule.id, endedAt: new Date(now).toISOString(), seconds: Math.round(elapsedMs(match, now) / 1000), fun: null };
  data = { stats: addGoal(data.stats, rule.stat), history: [...data.history, record] };
  recordSaved = save(data);
}

$('leave').addEventListener('click', () => {
  // 골이 들어간 뒤에 나가면 결과를 보여준다.
  if (match?.phase === 'scored') return openResult();
  closeMatch();
  openSelect();
});
$('retry').addEventListener('click', openCamera);

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !match) return;
  if (match.phase === 'playing') keepAwake();
  // 권한 창이 떠 있거나 이미 실패를 안내한 상태가 아니라, 켜져 있던 카메라가 끊긴 경우만 다시 켠다.
  if ($('video').srcObject && !camera.isLive()) openCamera();
});

// ---------- 결과 ----------
function openResult() {
  closeMatch();
  const value = data.stats[rule.stat];
  $('growth').textContent = `${STAT_NAMES[rule.stat]} ${value - 1} → ${value}`;
  $('time').textContent = `걸린 시간 ${formatTime(record.seconds)}`;
  $('saved').textContent = recordSaved ? '' : '이 브라우저에서는 기록을 저장할 수 없어요.';
  for (const input of $('fun').querySelectorAll('input')) input.checked = false;
  show('result');
  $('result').querySelector('h2').focus();
}

$('fun').append(...[1, 2, 3, 4, 5].map((score) => {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'fun', value: score });
  input.setAttribute('aria-label', `5점 중 ${score}점`);
  input.addEventListener('change', () => {
    record.fun = score;
    $('saved').textContent = save(data) ? `${score}점으로 저장했어요.` : '이 브라우저에서는 기록을 저장할 수 없어요.';
  });
  label.append(input, Object.assign(document.createElement('span'), { textContent: score }));
  return label;
}));

$('again').addEventListener('click', () => openMatch(rule));
$('home').addEventListener('click', openSelect);
addEventListener('resize', () => { if (!$('select').hidden) drawPoster(); });
addEventListener('pagehide', () => { if (match) camera.stop(); });
addEventListener('pageshow', (event) => { if (event.persisted && match) openCamera(); });

openSelect();
