# 집안일 축구를 만들며 배울 GitHub

모두 미리 공부할 필요는 없다. 그날 필요한 것만 익히고 바로 이 저장소에 써 본다.

## 1. 꼭 필요한 기능

| 순서 | 기능 | 이 프로젝트에서 쓰는 곳 | 무료 실습 |
|---|---|---|---|
| 1 | 커밋, 푸시 | 하루 작업을 저장하고 올리기 | [introduction-to-git](https://github.com/skills/introduction-to-git) |
| 2 | 브랜치, Pull Request | `main`은 항상 되는 상태로 두고 기능을 따로 만들기 | [introduction-to-github](https://github.com/skills/introduction-to-github) |
| 3 | Markdown | README, PRD, 이슈 쓰기 | [communicate-using-markdown](https://github.com/skills/communicate-using-markdown) |
| 4 | Issues | PRD의 F1~F6을 할 일로 만들기 | 아래 연습 |
| 5 | GitHub Pages | 휴대폰에서 열 게임 주소 만들기 | [github-pages](https://github.com/skills/github-pages) |

실습은 GitHub 공식 강좌인 GitHub Skills다. 저장소를 열고 README의 안내를 따라 하면 된다.

## 2. 나중에 배워도 되는 기능

| 기능 | 필요한 때 | 실습 |
|---|---|---|
| Actions | 올릴 때마다 테스트를 자동으로 돌리고 싶을 때 | [hello-github-actions](https://github.com/skills/hello-github-actions), [test-with-actions](https://github.com/skills/test-with-actions) |
| 충돌 해결 | 두 브랜치에서 같은 줄을 고쳤을 때 | [resolve-merge-conflicts](https://github.com/skills/resolve-merge-conflicts) |
| PR 리뷰 | 친구와 함께 만들 때 | [review-pull-requests](https://github.com/skills/review-pull-requests) |

## 3. 코드를 참고할 저장소

| 저장소 | 볼 것 | 필요한 날 |
|---|---|---|
| [webrtc/samples](https://github.com/webrtc/samples/tree/gh-pages/src/content/getusermedia) | `gum`은 카메라 켜기, `canvas`는 영상과 캔버스 | 12/30, 12/31 |
| [mdn/dom-examples](https://github.com/mdn/dom-examples) | `canvas`는 그림 그리기, `web-storage`는 능력치 저장 | 12/31, 1/2 |
| [immersive-web/webxr-samples](https://github.com/immersive-web/webxr-samples) | 웹 공간 인식 AR 예제. **v0.1에는 필요 없다** | 나중에 |

코드를 그대로 가져올 때는 저장소의 LICENSE를 먼저 확인한다.

## 4. Claude에 붙여 쓰는 스킬

"스킬"이 Claude 스킬을 뜻한다면 이 두 저장소를 보면 된다. 스킬은 `SKILL.md`라는 글로 된 작업 지침이라 읽는 것만으로도 공부가 된다.

| 저장소 | 볼 스킬 | 쓰는 곳 |
|---|---|---|
| [anthropics/skills](https://github.com/anthropics/skills) | `frontend-design` | 레트로 픽셀 화면 |
| | `webapp-testing` | 브라우저에서 게임 테스트 |
| [obra/superpowers](https://github.com/obra/superpowers) | `writing-plans` | PRD를 작은 작업으로 나누기 |
| | `test-driven-development` | 골과 성장 규칙 |
| | `systematic-debugging` | 카메라가 안 켜질 때 원인 찾기 |

superpowers는 지금 Claude에 이미 설치되어 있다.

## 5. 날짜별 연습

| 날짜 | GitHub에서 해 볼 것 |
|---|---|
| 12/29 | F1~F6을 이슈로 만든다. `feat/screens` 브랜치에서 작업하고 첫 PR을 합친다 |
| 12/30 | 저장소를 공개로 바꾸고 GitHub Pages를 켠 뒤 휴대폰에서 주소를 연다 |
| 12/31 | PR 설명에 `Closes #이슈번호`를 적어 이슈가 자동으로 닫히는지 본다 |
| 1/2 | 완성본에 `v0.1` 태그를 달고 Release를 만든다 |

### 매일 쓰는 순서 (GitHub Desktop)

1. `main`에서 **Fetch origin**을 눌러 최신으로 맞춘다.
2. **Current Branch → New Branch**로 브랜치를 만든다.
3. 작업하고, 한 가지 일이 끝날 때마다 **Commit** 한다.
4. **Publish branch**를 누르고 **Create Pull Request**를 누른다.
5. GitHub에서 바뀐 내용을 읽고 **Merge** 한다.

커밋 메시지는 "수정"보다 "완료 버튼 연타 막기"처럼 무엇이 바뀌었는지 적는다.
