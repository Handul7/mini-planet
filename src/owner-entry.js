const agentNames = { rodi: '로디', jarvis: '자비스', yul: '율', ludwig: '루드비히', anne: '앤', argos: '아르고스' };
const labels = { idle: '대기', working: '작업 중', review: '검토 중', offline: '오프라인' };

async function request(path, options) {
  const response = await fetch(path, { cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(6000), ...options });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('no host');
  return { status: response.status, data: await response.json() };
}

export async function openOwner() {
  const dialog = document.getElementById('ownerDialog');
  const form = dialog.querySelector('form');
  const password = form.elements.password;
  const notice = dialog.querySelector('[role=status]');
  const content = document.getElementById('ownerContent');
  const list = document.getElementById('ownerProviders');
  const refresh = document.getElementById('refreshOwner');
  const logout = document.getElementById('logoutOwner');
  let epoch = 0;
  let expiry = 0;
  function lock(message, allowLogin = false) {
    epoch++;
    expiry = 0;
    content.hidden = true;
    list.replaceChildren();
    form.hidden = !allowLogin;
    password.value = '';
    notice.textContent = message;
  }
  async function renderProviders() {
    const version = ++epoch;
    try {
      const { status, data } = await request('/owner/providers');
      if (version !== epoch) return;
      if (status === 401) return lock('세션이 만료됐어요. 다시 로그인해주세요.', true);
      if (status !== 200 || !Array.isArray(data.providers)) throw new Error('feed unavailable');
      list.replaceChildren();
      for (const provider of data.providers) {
        const item = document.createElement('li');
        const title = document.createElement('strong');
        title.textContent = provider.name;
        const detail = document.createElement('p');
        const names = Object.entries(provider.agents).map(([id, state]) => agentNames[id] + ' · ' + labels[state]);
        detail.textContent = provider.state === 'unconfigured' ? '연결 대기' :
          (provider.state === 'stale' ? '갱신 지연' : '수신 중') + ' · ' + (names.join(' / ') || '배정된 에이전트 없음');
        item.append(title, detail);
        if (provider.url) {
          const link = document.createElement('a');
          link.href = provider.url;
          link.textContent = provider.name + ' 열기 ↗';
          item.append(link);
        }
        list.append(item);
      }
      notice.textContent = '한들 관리자 · 맥 미니 작업실';
    } catch {
      if (version === epoch) { list.replaceChildren(); notice.textContent = '맥 미니 상태 파일을 읽지 못했어요.'; }
    }
  }
  async function unlock(data) {
    expiry = Date.parse(data.expiresAt);
    if (!(expiry > Date.now())) return lock('다시 로그인해주세요.', true);
    form.hidden = true;
    content.hidden = false;
    await renderProviders();
  }
  dialog.querySelector('.owner-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { lock(''); location.replace('./'); }, { once: true });
  dialog.showModal();
  notice.textContent = '작업실 연결 확인 중…';
  try {
    const session = await request('/owner/session');
    if (session.status === 200 && session.data.authenticated === true) await unlock(session.data);
    else if (session.status === 401 && session.data.authenticated === false) lock('관리자 계정으로 로그인하세요.', true);
    else throw new Error('host unavailable');
  } catch { lock('맥 미니 관리자 서버가 아직 연결되지 않았어요.'); }
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    submit.disabled = true;
    const value = password.value;
    password.value = '';
    try {
      const result = await request('/owner/session', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ password:value }) });
      if (result.status === 200 && result.data.authenticated === true) await unlock(result.data);
      else lock(result.status === 429 ? '잠시 후 다시 시도해주세요.' : '로그인 정보를 확인해주세요.', true);
    } catch { lock('연결을 확인하고 다시 시도해주세요.', true); }
    finally { submit.disabled = false; }
  };
  refresh.onclick = renderProviders;
  logout.onclick = async () => {
    lock('로그아웃 중…');
    try {
      const result = await request('/owner/session', { method:'DELETE' });
      if (result.status !== 200 || result.data.authenticated !== false) throw new Error();
      lock('로그아웃했어요.', true);
    } catch { notice.textContent = '로그아웃을 확인하지 못했어요. 다시 열어 세션을 확인해주세요.'; }
  };
  const timer = setInterval(() => {
    if (expiry && expiry <= Date.now()) lock('세션이 만료됐어요.', true);
    else if (expiry && !document.hidden) renderProviders();
  }, 15000);
  window.addEventListener('pagehide', () => { clearInterval(timer); lock(''); }, { once:true });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}
