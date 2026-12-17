const el = (id) => document.getElementById(id);
const token = document.querySelector('meta[name=nowcoding-page]').content;
const theme = new URL(location.href).searchParams.get('theme');
document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
const format = (value) => new Intl.NumberFormat('zh-CN').format(BigInt(value));
const dateTime = (value, timeZone) =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value));
const selected = () =>
  [...el('source-form').querySelectorAll('input:checked')].map((input) => input.value);
let state;
let view;
let account;
let published;
let category = 'card';
let period = '7d';
let style;
let retryAction;
let revision = 0;
let pollId = 0;
let updating = false;
let verifying = false;
let syncing = false;
let autoTimer;

async function call(action, body = null) {
  const response = await fetch(`api/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-NowCoding-Page': token },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function status(message = '', retry = null, error = false) {
  el('status').textContent = message;
  el('status').dataset.error = String(error);
  retryAction = retry;
  el('retry').hidden = !retry;
}
function failure(error, retry) {
  const raw = String(error?.message || '');
  const message = /401|403|unauthorized/i.test(raw)
    ? '设备授权已失效，请在设置中重新连接。'
    : /410|expired|过期/i.test(raw)
      ? '授权已过期，请重新连接 GitHub。'
      : /failed|fetch|network|timed out|abort|timeout/i.test(raw)
        ? '暂时无法连接服务。本机预览已保留，请检查网络后重试。'
        : raw.length < 130 && !raw.includes('/')
          ? raw
          : '未能完成操作，请检查工具记录和连接状态。';
  status(message, retry, true);
}
function on(id, fn, event = 'click') {
  el(id).addEventListener(event, async (e) => {
    if (event !== 'change') e.preventDefault();
    const control = e.currentTarget;
    control.disabled = true;
    const retry = id === 'retry' ? retryAction : fn;
    try {
      await fn();
    } catch (error) {
      failure(error, retry);
    } finally {
      if (id === 'sync') updateSyncButton();
      else control.disabled = false;
    }
  });
}

function show(section) {
  category = section;
  for (const name of ['card', 'activity', 'setup']) el(name).hidden = section !== name;
  for (const button of document.querySelectorAll('[data-tab]'))
    button.setAttribute('aria-pressed', String(button.dataset.tab === section));
  el('settings').setAttribute('aria-pressed', String(section === 'setup'));
  if (section === 'setup') drawSources();
}

function drawSources() {
  const editing = state.sources.length > 0;
  el('setup').classList.toggle('edit', editing);
  el('setup-title').textContent = editing ? '数据来源' : '选择你的编程工具';
  el('setup-tag').textContent = editing ? '设置' : '仅在本机';
  el('save-sources').textContent = editing ? '保存选择' : '预览我的卡片 →';
  el('cancel-edit').hidden = !editing;
  el('advanced').hidden = !editing;
  el('device-info').textContent = state.device
    ? [state.device.username, state.device.endpoint].filter(Boolean).join(' · ')
    : '仅在本机查看';
  el('sync-info').textContent = state.device
    ? '插件与 NowCoding CLI 共用同步目标。更改来源后需重新开启自动同步。'
    : '可在「我的卡片」连接 GitHub。';
  el('devices').hidden = state.device?.mode !== 'cloud';
  el('reconnect').hidden = !state.device || state.pendingLogin;
  const nodes = state.availableSources.map(({ displayName, source }) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = source;
    input.checked = state.sources.includes(source);
    label.append(input, displayName);
    return label;
  });
  el('choices').replaceChildren(...nodes.slice(0, 6));
  el('others').replaceChildren(...nodes.slice(6));
  el('other-tools').open = !!el('others').querySelector('input:checked');
}

function sourceList() {
  return state.availableSources
    .filter((item) => state.sources.includes(item.source))
    .map((item) => item.displayName)
    .join('、');
}
function rows(id, entries, bars = false) {
  const max = bars ? Math.max(1, ...entries.map((row) => Number(row[1]))) : 1;
  el(id).replaceChildren(
    ...entries.map(([name, total]) => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = name;
      row.append(label);
      if (bars) {
        const bar = document.createElement('progress');
        bar.max = max;
        bar.value = Number(total);
        bar.setAttribute('aria-label', name);
        row.append(bar);
      }
      const value = document.createElement('span');
      value.textContent = format(total);
      row.append(value);
      return row;
    }),
  );
}

function drawActivity() {
  const data = view.activity[period];
  el('activity-title').textContent = { today: '今天', '7d': '最近七天', '30d': '最近三十天' }[
    period
  ];
  for (const button of document.querySelectorAll('[data-period]'))
    button.setAttribute('aria-pressed', String(button.dataset.period === period));
  el('total').textContent = format(data.totalTokens);
  el('active').textContent = `${data.activeDays} 天`;
  const missing = BigInt(data.unpricedTokens);
  const empty = data.totalTokens === '0';
  el('cost').textContent =
    data.costUsd === null
      ? empty
        ? '—'
        : '暂无价格'
      : new Intl.NumberFormat('zh-CN', {
          style: 'currency',
          currency: 'USD',
          maximumFractionDigits: 4,
        }).format(data.costUsd);
  el('unpriced').textContent = empty
    ? ''
    : data.costUsd === null
      ? '所用模型暂无价格，无法估算费用。'
      : missing > 0n
        ? `仅估算了 ${data.pricedPercent}% 的用量。${format(missing)} 个 Token 暂无价格。`
        : '按模型公开单价估算，实际账单以服务商为准。';
  el('empty').hidden = !empty;
  rows(
    'days',
    data.days.map((day) => [day.day.slice(5), day.tokens]),
    true,
  );
  rows('models', data.models);
  rows('token-details', [
    ['未缓存输入', data.inputTokens],
    ['缓存输入', data.cachedInputTokens],
    ['输出', data.outputTokens],
    ['推理', data.reasoningTokens],
  ]);
  el('as-of').textContent =
    `${data.timezone} · 含今天 · 本机刷新于 ${dateTime(data.asOf, data.timezone)}`;
}

function drawCard() {
  const week = view.activity['7d'];
  const local = view.cards.find((item) => item.id === style) ?? view.cards[0];
  const paused = account?.paused === true;
  const shared = published?.available === true && !paused;
  // The account decides what is public. Fetching a different style must not
  // turn an existing profile back into a first-publish prompt.
  const isPublic = state.device?.mode === 'cloud' ? account?.hasPublicProfile : shared;
  const noteOnly = isPublic && state.device?.mode === 'cloud' && !account.hasUsage;
  el('preview').src = shared ? published.src : local.src;
  el('preview-label').textContent = shared ? '公开名片' : '本机预览';
  el('now').textContent = shared
    ? `@${state.device.username || 'NowCoding'}`
    : week.status === 'live'
      ? '正在编程'
      : week.activeDays
        ? `近七天活跃 ${week.activeDays} 天`
        : '我的编程名片';
  el('open-profile').hidden = !shared;
  el('last-active').hidden = shared;
  el('last-active').textContent = week.lastActiveAt
    ? `本机最近活跃 · ${dateTime(week.lastActiveAt, week.timezone)}`
    : '本机尚未读取到活动';
  el('styles').replaceChildren(
    ...view.cards.map((item) => {
      const button = document.createElement('button');
      button.className = 'tab';
      button.textContent = item.name;
      button.setAttribute('aria-pressed', String(local.id === item.id));
      button.onclick = async () => {
        if (style === item.id) return;
        style = item.id;
        published = null;
        drawCard();
        try {
          await readPublished();
        } catch (error) {
          failure(error, readPublished);
        }
      };
      return button;
    }),
  );
  el('preview-caption').textContent = shared
    ? '这是访客看到的名片。点击 GitHub 上的卡片会打开 NowCoding 官方仓库。'
    : !week.activeDays
      ? '最近七天没有活动。请检查工具选择，或在本机用量中查看更长周期。'
      : state.device
        ? '预览仅含本机记录，公开名片以同步结果为准。'
        : '这是本机预览。连接后会使用你的 GitHub 昵称。';
  el('share').hidden = !shared || state.pendingLogin;
  if (!shared) {
    el('manual-copy').hidden = true;
    el('manual-text').value = '';
  }
  el('markdown').value = shared ? published.markdown : '';
  el('paused').hidden = !paused;
  el('login-panel').hidden = !!state.device || state.pendingLogin;
  el('waiting').hidden = !state.pendingLogin;
  el('connection').hidden = !state.device || state.pendingLogin || verifying;
  el('privacy').hidden = state.device?.mode !== 'cloud';
  el('publish-title').hidden = isPublic || paused;
  const offline = state.device?.mode === 'cloud' && !account;
  el('disclosure').textContent = offline
    ? '连接后可确认同步内容。'
    : paused
      ? '当前仅同步到账号，名片保持暂停。'
      : noteOnly
        ? '当前只公开了近况。确认同步后，名片会加入所选工具的编程活动。'
        : isPublic
          ? `本次同步来源 · ${sourceList()}`
          : `将同步 ${sourceList()} 的汇总用量和经哈希处理的会话统计。公开页展示编程节奏、活跃状态和工具，提示词、回复和代码留在本机。`;
  el('sync').hidden = offline;
  el('sync').textContent = paused
    ? '仅同步记录'
    : noteOnly
      ? '同步并公开用量'
      : isPublic
        ? '立即同步'
        : '同步并公开名片';
  el('sync').classList.toggle('primary', !isPublic && !paused);
  updateSyncButton();
  el('sync-time').textContent = state.lastSync
    ? `上次同步 · ${dateTime(state.lastSync, week.timezone)} · ${week.timezone}`
    : '本机尚未同步';
  el('automatic-label').hidden = !shared || noteOnly;
  el('automatic').checked = !!state.autoSync;
  el('sources-line').textContent =
    `${sourceList()} · ${week.timezone} · 本机刷新于 ${dateTime(week.asOf, week.timezone)}`;
}
function updateSyncButton() {
  el('sync').disabled =
    updating || syncing || !!view?.errors?.length || (state?.device?.mode === 'cloud' && !account);
}
async function readPublished() {
  const request = ++revision;
  if (
    verifying ||
    !state.profile ||
    account?.paused ||
    (state.device?.mode === 'cloud' && !account?.hasPublicProfile) ||
    (state.device?.mode === 'self-hosted' && !state.lastSync)
  )
    return;
  const result = await call('published', style);
  if (request !== revision) return;
  published = result;
  drawCard();
  if (!result.available) status('公开卡片尚未就绪，请稍后刷新。', refresh);
}

async function refresh(quiet = false) {
  if (updating) return;
  updating = true;
  updateSyncButton();
  try {
    const next = await call('state');
    ++revision;
    if (state?.profile !== next.profile || state?.device?.deviceId !== next.device?.deviceId) {
      style = undefined;
      account = null;
      published = null;
    }
    state = next;
    el('toolbar').hidden = el('tabs').hidden = !state.sources.length;
    if (!state.sources.length) {
      show('setup');
      status();
      return;
    }
    if (!quiet) status('正在读取所选工具…');
    const cloud = state.device?.mode === 'cloud';
    const previous = account;
    // Reading the local files must not depend on network latency or a valid Cloud session.
    const connection = cloud
      ? call('connection').then(
          (value) => ({ value }),
          (error) => ({ error }),
        )
      : null;
    verifying = cloud && !previous;
    view = await call('preview');
    if (!style) style = view.defaultStyle;
    drawCard();
    drawActivity();
    if (!quiet) show(category === 'setup' ? 'card' : category);
    if (connection) {
      if (verifying) status('本机预览已就绪，正在检查公开设置…');
      const result = await connection;
      verifying = false;
      account = result.value;
      if (!account?.hasPublicProfile) published = null;
      if (account?.paused || !account?.hasUsage) state.autoSync = false;
      if (result.error) {
        drawCard();
        failure(result.error, refresh);
        return;
      }
      if (account && JSON.stringify(previous) !== JSON.stringify(account)) {
        if (
          previous?.cardStyle !== account.cardStyle &&
          (!previous || style === previous.cardStyle)
        )
          style = account.cardStyle ?? view.defaultStyle;
        view = await call('preview');
        drawActivity();
      }
      drawCard();
    }
    if (
      !quiet ||
      el('status').dataset.error === 'true' ||
      el('status').textContent.includes('检查公开设置')
    )
      status();
    if (view.errors.length)
      status(
        `${view.errors.join('、')} 部分记录读取失败。已暂停上传，请检查日志后重试。`,
        refresh,
        true,
      );
    else if (state.lastError && !quiet)
      status('上一次同步未完成，本机预览已保留。', () => sync(false), true);
    else if (!quiet && !state.device && !state.pendingLogin) status();
    await readPublished();
    if (state.autoSync && !autoTimer && !account?.paused) startAutomatic();
  } finally {
    updating = false;
    updateSyncButton();
  }
}

function startAutomatic() {
  clearInterval(autoTimer);
  autoTimer = setInterval(() => {
    if (
      document.hidden ||
      category === 'setup' ||
      !state.autoSync ||
      account?.paused ||
      updating ||
      syncing
    )
      return;
    sync(true).catch((error) => failure(error, () => sync(false)));
  }, 300000);
}

async function sync(automatic = false) {
  if (syncing || updating || state.pendingLogin || (state.device?.mode === 'cloud' && !account))
    return;
  syncing = true;
  try {
    status('正在同步选中的用量…');
    const result = await call('sync', { automatic });
    published = null;
    await refresh();
    if (el('retry').hidden)
      status(
        result.buckets || result.sessions
          ? `同步成功 · ${result.buckets} 个用量时段，${result.sessions} 个会话`
          : !view.activity['30d'].lastActiveAt
            ? '本机未读取到活动，本次没有上传用量。请检查所选工具。'
            : '已是最新，没有重复上传。',
      );
  } finally {
    syncing = false;
    updateSyncButton();
  }
}

async function poll() {
  const id = ++pollId;
  while (id === pollId) {
    await new Promise((done) => setTimeout(done, 2200));
    if (id !== pollId) return;
    try {
      const result = await call('poll');
      if (id !== pollId) return;
      if (!result.pending) {
        await refresh();
        if (el('retry').hidden) status('已连接设备。确认同步后，所选工具的用量才会上传。');
        return;
      }
    } catch (error) {
      if (id !== pollId) return;
      state.pendingLogin = false;
      drawCard();
      failure(error, login);
      return;
    }
  }
}
async function login() {
  await call('login', { arena: el('arena').checked });
  state.pendingLogin = true;
  state.autoSync = false;
  status();
  drawCard();
  void poll();
}

async function copy(value) {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    // The sandboxed Magpie web panel can copy a user-selected value even
    // when the async Clipboard API is unavailable. Keep it selected on failure.
    const field = el('manual-text');
    el('manual-copy').hidden = false;
    field.value = value;
    field.focus({ preventScroll: true });
    field.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      // Some webviews only support the system copy shortcut.
    }
    if (!copied) {
      field.scrollIntoView({ block: 'nearest' });
      status('请使用系统快捷键复制已选中的内容。');
      return;
    }
  }
  el('manual-copy').hidden = true;
  el('manual-text').value = '';
  status('已复制。');
}
// Magpie embeds the page with allow-scripts only. A native submit can be
// blocked by the sandbox before the form's submit event ever fires.
on('save-sources', async () => {
  const choices = selected();
  if (!choices.length && !state.sources.length) {
    status('请先选择至少一个工具。');
    return;
  }
  await call('sources', choices);
  pollId++;
  published = null;
  await refresh();
});
on('cancel-edit', () => show('card'));
on('refresh', () => refresh());
on('retry', async () => {
  const retry = retryAction;
  status();
  await retry?.();
});
on('settings', () => show(category === 'setup' ? 'card' : 'setup'));
on('login', login);
on('reconnect', async () => {
  el('arena').checked = false;
  show('card');
  await login();
});
on('cancel-login', async () => {
  pollId++;
  await call('cancel-login');
  state.pendingLogin = false;
  drawCard();
});
on('sync', () => sync(false));
on(
  'automatic',
  async () => {
    let result;
    try {
      result = await call('auto-sync', el('automatic').checked);
    } catch (error) {
      el('automatic').checked = !!state.autoSync;
      throw error;
    }
    state.autoSync = result.enabled;
    if (result.enabled) startAutomatic();
    else {
      clearInterval(autoTimer);
      autoTimer = undefined;
    }
    status(result.enabled ? '已开启当前面板的自动同步。' : '已停止面板自动同步。');
  },
  'change',
);
on('copy', () => copy(published?.markdown));
on('copy-link', () => copy(published?.profile));
on('connect-server', async () => {
  const form = el('self-host');
  if (!form.reportValidity()) return;
  await call('self-host', Object.fromEntries(new FormData(form)));
  form.reset();
  await refresh();
});
el('self-host').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing && event.target instanceof HTMLInputElement) {
    event.preventDefault();
    el('connect-server').click();
  }
});
for (const button of document.querySelectorAll('[data-open]')) {
  button.onclick = () =>
    call('open', { target: button.dataset.open, style }).catch((error) => failure(error));
}
for (const button of document.querySelectorAll('[data-tab]'))
  button.onclick = () => show(button.dataset.tab);
for (const button of document.querySelectorAll('[data-period]'))
  button.onclick = () => {
    period = button.dataset.period;
    drawActivity();
  };
function refreshVisible() {
  if (
    !document.hidden &&
    state?.sources.length &&
    !state.pendingLogin &&
    category !== 'setup' &&
    !syncing &&
    !updating
  )
    refresh(true).catch((error) => failure(error, refresh));
}
document.addEventListener('visibilitychange', refreshVisible);
setInterval(refreshVisible, 60000);
refresh()
  .then(() => {
    if (state.pendingLogin) void poll();
  })
  .catch((error) => failure(error, refresh));
