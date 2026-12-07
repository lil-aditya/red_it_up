// Local stand-in for @devvit/web/client, used only by the preview server.
const params = new URLSearchParams(window.location.search);
const date = params.get('date');
const anon = params.has('anon');

export const context = {
  postData: date ? { date } : undefined,
  username: anon ? undefined : (params.get('user') ?? 'lantern_lee'),
  userId: anon ? undefined : 't2_preview',
};

const toastHost = () => {
  let el = document.getElementById('mock-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'mock-toast';
    el.style.cssText =
      'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);background:#fff;color:#111;padding:8px 14px;border-radius:999px;font:14px system-ui;z-index:99;display:none';
    document.body.appendChild(el);
  }
  return el;
};

export const showToast = (t: string | { text: string }) => {
  const el = toastHost();
  el.textContent = typeof t === 'string' ? t : t.text;
  el.style.display = 'block';
  window.setTimeout(() => (el.style.display = 'none'), 2500);
};

export const requestExpandedMode = (_e: MouseEvent, entry: string) => {
  const url = new URL(window.location.href);
  url.pathname = url.pathname.replace(/[^/]+\.html$/, `${entry}.html`);
  window.location.href = url.toString();
};

export const navigateTo = (url: string) => console.log('navigateTo', url);
export const showLoginPrompt = () => showToast('(login prompt)');
export const exitExpandedMode = () => undefined;
export const getWebViewMode = () => 'expanded';
export const showShareSheet = async () => undefined;
