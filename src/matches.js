// 경기 규칙 데이터. 경기를 추가할 때는 여기에 한 줄을 더한다.
export const MATCHES = [
  { id: 'cleaning', name: '먼지 닦기', rule: '화면 속 먼지를 닦아 구역 3곳 돌파', needed: 3, stat: 'dribble', mode: 'wipe', ready: true },
  { id: 'tidy', name: '물건 치우기', rule: '진짜 물건 3개를 치우면 골', needed: 3, stat: 'shoot', mode: 'tidy', ready: true },
  { id: 'laundry', name: '빨래 개기', rule: '옷 5벌을 개면 골', needed: 5, stat: 'pass', ready: false },
  { id: 'dishes', name: '설거지', rule: '그릇 5개를 닦으면 골', needed: 5, stat: 'defense', ready: false },
];

export const STAT_NAMES = { dribble: '드리블', shoot: '슈팅', pass: '패스', defense: '수비' };
