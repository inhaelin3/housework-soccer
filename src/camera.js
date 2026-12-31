// 후면 카메라를 켜고 끈다. 영상은 화면에만 보여주고 저장하거나 전송하지 않는다.
const REASONS = {
  NotAllowedError: '카메라 권한이 꺼져 있어요.',
  NotFoundError: '카메라를 찾지 못했어요.',
  NotReadableError: '다른 앱이 카메라를 쓰고 있어요.',
  InsecureContext: 'https 주소에서만 카메라가 켜져요.',
};

export function createCamera(video) {
  let stream = null;
  let request = 0; // 권한 창이 떠 있는 동안 경기를 나가면 늦게 온 카메라를 버리기 위한 번호

  function stop() {
    request += 1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
  }

  // { ok: true } | { ok: false, reason } | { cancelled: true }
  async function start() {
    stop();
    const mine = request;
    let opened = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'InsecureContext' });
      opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (mine !== request) {
        opened.getTracks().forEach((track) => track.stop());
        return { cancelled: true };
      }
      stream = opened;
      video.srcObject = stream;
      await video.play();
      return mine === request ? { ok: true } : { cancelled: true };
    } catch (error) {
      opened?.getTracks().forEach((track) => track.stop());
      if (mine !== request) return { cancelled: true };
      stop();
      return { ok: false, reason: REASONS[error.name] ?? '카메라를 켜지 못했어요.' };
    }
  }

  const isLive = () => Boolean(stream?.getVideoTracks().some((track) => track.readyState === 'live'));

  // 나를 비추는 카메라(노트북 웹캠 등)는 거울처럼 뒤집어야 손을 맞추기 쉽다.
  function facesUser() {
    const facing = stream?.getVideoTracks()[0]?.getSettings().facingMode;
    return facing ? facing === 'user' : matchMedia('(pointer: fine)').matches;
  }

  return { start, stop, isLive, facesUser };
}
