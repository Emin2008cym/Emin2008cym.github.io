const $ = (selector) => document.querySelector(selector);

const audio = $('#record-audio');
const audioButtons = [$('.sound-toggle'), $('.record-toggle')];
audio.volume = 0.34;
function updateAudio() {
  audioButtons.forEach((button) => button.setAttribute('aria-pressed', String(!audio.paused)));
  $('.sound-toggle').setAttribute('aria-label', audio.paused ? '播放背景音乐' : '暂停背景音乐');
  $('.record-toggle').setAttribute('aria-label', audio.paused ? '播放唱片' : '暂停唱片');
  $('#record-state').textContent = audio.paused ? '播放唱片' : '暂停唱片';
}
async function startAudio() {
  try {
    await audio.play();
  } catch {
    updateAudio();
  }
}
audio.addEventListener('play', updateAudio);
audio.addEventListener('pause', updateAudio);
for (const button of audioButtons) {
  button.addEventListener('click', () => {
    if (audio.paused) void startAudio();
    else audio.pause();
  });
}
const recordPosition = $('#record-position');
function updateRecordProgress() {
  const time = Math.floor(audio.currentTime);
  $('#record-time').textContent = Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0');
  recordPosition.value = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
}
audio.addEventListener('loadedmetadata', () => {
  recordPosition.disabled = !Number.isFinite(audio.duration);
  updateRecordProgress();
});
audio.addEventListener('timeupdate', updateRecordProgress);
recordPosition.disabled = !Number.isFinite(audio.duration);
recordPosition.addEventListener('input', () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number(recordPosition.value) / 100;
});
void startAudio();

$('#copy-wechat').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('syyr_2026');
    $('#copy-status').textContent = '已复制';
  } catch {
    $('#copy-status').textContent = '微信号 syyr_2026';
  }
});

const cloudPlayEndpoint = $('meta[name="cloud-play-url"]')?.content;
if (cloudPlayEndpoint) {
  let launch;
  try {
    launch = new URL(cloudPlayEndpoint);
  } catch {
    // Keep the offline status if the endpoint is invalid.
  }
  if (launch?.protocol === 'https:' && !launch.username && !launch.password) {
    for (const status of document.querySelectorAll('[data-cloud-play]')) {
      launch.searchParams.set('app', status.dataset.cloudPlay);
      const entry = document.createElement('a');
      entry.className = 'button dark';
      entry.href = launch.href;
      entry.textContent = '启动 Windows 原版';
      status.replaceWith(entry);
    }
  }
}

const sceneNav = $('.scene-nav');
const sceneGroups = [...document.querySelectorAll('.scene-group')].reverse();
let sceneNavUpdatePending = false;
function updateSceneNav() {
  sceneNavUpdatePending = false;
  const lastGroup = sceneGroups[0];
  const guide = sceneNav.getBoundingClientRect().bottom + 40;
  const current = lastGroup.getBoundingClientRect().bottom > guide
    ? sceneGroups.find((group) => group.getBoundingClientRect().top <= guide)
    : null;
  for (const link of sceneNav.querySelectorAll('a')) {
    if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function scheduleSceneNav() {
  if (sceneNavUpdatePending) return;
  sceneNavUpdatePending = true;
  requestAnimationFrame(updateSceneNav);
}
window.addEventListener('scroll', scheduleSceneNav, { passive: true });
window.addEventListener('resize', scheduleSceneNav);
window.addEventListener('pageshow', scheduleSceneNav);
updateSceneNav();

const topics = {
  cat: '橘猫和小灰鼠', liang: '梁祖', campus: '碰爪校园', hackathon: '大湾区黑客松',
  'first-site': '第一个网页', shop: '小店', life: '生活', about: '关于我', guestbook: '留言板',
  technology: '科技', sports: '运动', entertainment: '娱乐', 'ps-color': 'PS 调色', fish: '高三养的小鱼',
  tangyuan: '手搓汤圆', badminton: '羽毛球', fitness: '健身', photography: '摄影', karting: '卡丁车'
};
const form = $('#comment-form');
const commentDialog = $('#comment-dialog');
const messageList = $('#message-list');
const configuredUrl = document.querySelector('meta[name="guestbook-api"]')?.content;
const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const api = configuredUrl || (local ? 'api/comments' : '');
let topic = 'guestbook';
let adminToken = '';

const guestbook = $('#guestbook');
$('#guestbook-open').addEventListener('click', () => {
  const activeSections = [...document.querySelectorAll('main [id]')].filter(({ id }) =>
    Object.hasOwn(topics, id) && id !== 'guestbook');
  const readingLine = Math.max(110, innerHeight * .38);
  const visible = activeSections.filter((section) => {
    const bounds = section.getBoundingClientRect();
    return bounds.bottom > 100 && bounds.top < innerHeight;
  });
  visible.sort((left, right) => {
    const distance = (section) => {
      const bounds = section.getBoundingClientRect();
      return Math.max(bounds.top - readingLine, readingLine - bounds.bottom, 0);
    };
    return distance(left) - distance(right) || (left.contains(right) ? 1 : right.contains(left) ? -1 : 0);
  });
  topic = visible[0]?.id || 'guestbook';
  $('#write-here').textContent = '留言 · ' + topics[topic];
  guestbook.showModal();
});
$('#write-here').addEventListener('click', () => {
  $('#comment-context').textContent = '留言位置：' + topics[topic];
  $('#comment-status').textContent = api ? '' : '线上留言服务准备中。';
  form.querySelector('button').disabled = !api;
  commentDialog.showModal();
});

async function requestComments(options = {}, id = '') {
  const result = await fetch(api + id, options);
  if (!result.ok) throw new Error(result.status === 429 ? '操作太频繁，请稍后再试。' : '留言服务暂时不可用。');
  return result.status === 204 ? null : result.json();
}

async function renderMessages() {
  try {
    const rows = await requestComments();
    messageList.replaceChildren(...rows.map((row) => {
      const item = document.createElement('li');
      const user = document.createElement('strong');
      user.textContent = row.name;
      const link = document.createElement('a');
      link.href = row.topic === 'guestbook' ? '#main' : '#' + row.topic;
      link.addEventListener('click', () => guestbook.close());
      link.textContent = topics[row.topic];
      const body = document.createElement('p');
      body.textContent = row.body;
      item.append(user, link, body);
      if (adminToken) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'text-button';
        remove.textContent = '删除';
        remove.addEventListener('click', async () => {
          try {
            await requestComments({ method: 'DELETE', headers: { Authorization: 'Bearer ' + adminToken } }, '/' + row.id);
            await renderMessages();
          } catch {
            $('#message-status').textContent = '删除未成功，请检查管理口令后重试。';
          }
        });
        item.append(remove);
      }
      return item;
    }));
    $('#message-status').textContent = rows.length ? '' : '还没有留言，来写第一条吧。';
    $('#admin-open').hidden = false;
  } catch (error) {
    $('#message-status').textContent = error.message;
  }
}
if (api) void renderMessages();
else $('#message-status').textContent = '线上留言服务准备中。';

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!api) return;
  const data = new FormData(form);
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    await requestComments({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, name: data.get('name'), body: data.get('body') })
    });
    form.reset();
    commentDialog.close();
    await renderMessages();

  } catch (error) {
    $('#comment-status').textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
$('#admin-open').addEventListener('click', async () => {
  const token = prompt('输入站主管理口令，留空可退出管理。');
  if (token === null) return;
  adminToken = token.trim();
  await renderMessages();
});

const photoViewer = $('#photo-viewer');
document.querySelectorAll('a.photo').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const expanded = $('#enlarged-photo');
    expanded.src = link.href;
    expanded.alt = link.querySelector('img').alt;
    photoViewer.showModal();
  });
});
