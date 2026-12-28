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

const playground = $('#play-dialog');
const stage = $('#stage');
const actor = $('#actor');
const partner = $('#partner');
const seal = $('#seal');
const sprite = (name) => 'assets/sprites/' + name + '.webp';
const modes = {
  cat: {
    name: '橘猫和小灰鼠',
    idle: 'cat-sit',
    moves: [['接力', 'swap'], ['跳舞', 'dance'], ['打盹', 'sleep']]
  },
  liang: {
    name: '梁祖',
    idle: 'liang-Idle',
    moves: [['出拳', 'punch'], ['飞踢', 'kick'], ['变身', 'transform'], ['盖章', 'stamp']]
  }
};
let mode;
let position = { x: 0, y: 0 };
let usingMouse = false;
let animationId;
let returnId;

function stopAnimation() {
  clearTimeout(returnId);
  clearInterval(animationId);
}
function setActor(name) {
  actor.src = sprite(name);
}
function place(element, x, y) {
  element.style.left = x + 'px';
  element.style.top = y + 'px';
}
function moveActor(x, y) {
  position = { x: Math.min(stage.clientWidth - 20, Math.max(20, x)), y: Math.min(stage.clientHeight - 18, Math.max(20, y)) };
  place(actor, position.x, position.y);
  if (mode === 'cat') {
    place(partner, position.x - 38, position.y + 12);
    if (animationId === undefined) setActor(usingMouse ? 'cat-mouse_reach' : 'cat-trot');
  }
}
function act(action) {
  stopAnimation();
  animationId = undefined;
  seal.hidden = true;
  const status = $('#move-status');
  if (action === 'swap') {
    usingMouse = !usingMouse;
    setActor(usingMouse ? 'cat-mouse_reach' : 'cat-sit');
    partner.src = sprite(usingMouse ? 'cat-trot' : 'cat-mouse_reach');
    partner.hidden = false;
    place(partner, position.x - 38, position.y + 12);
    status.textContent = usingMouse ? '小灰鼠接班了。' : '橘猫接班了。';
    return;
  }
  if (action === 'dance') {
    const frames = ['cat-d_ballet0', 'cat-d_ballet4', 'cat-d_ballet8', 'cat-d_ballet4'];
    let frame = 0;
    setActor(frames[0]);
    animationId = setInterval(() => setActor(frames[++frame % frames.length]), 150);
    status.textContent = '橘猫跳了一小段舞。';
  } else if (action === 'stamp') {
    place(seal, position.x + 15, position.y + 14);
    seal.hidden = false;
    status.textContent = '御印已落下。';
  } else {
    const moves = {
      sleep: ['cat-sleep', '橘猫打了个盹。'],
      punch: ['liang-Punch', '梁祖出拳。'],
      kick: ['liang-Kick', '梁祖飞踢。'],
      transform: ['liang-Emperor', '梁祖变身为帝王形态。']
    };
    setActor(moves[action][0]);
    status.textContent = moves[action][1];
  }
  returnId = setTimeout(() => {
    stopAnimation();
    animationId = undefined;
    setActor(mode === 'cat' && usingMouse ? 'cat-mouse_reach' : modes[mode].idle);
  }, action === 'dance' ? 3000 : action === 'sleep' ? 4200 : action === 'transform' ? 1800 : 680);
}
for (const trigger of document.querySelectorAll('[data-play]')) {
  trigger.addEventListener('click', () => {
    mode = trigger.dataset.play;
    const game = modes[mode];
    usingMouse = false;
    partner.hidden = true;
    seal.hidden = true;
    $('#play-title').textContent = game.name;
    $('#move-status').textContent = '';
    setActor(game.idle);
    $('#move-buttons').replaceChildren(...game.moves.map(([label, action]) => {
      const button = document.createElement('button');
      button.className = 'button dark';
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => act(action));
      return button;
    }));
    playground.showModal();
    position = { x: stage.clientWidth / 2, y: stage.clientHeight * .62 };
    place(actor, position.x, position.y);
  });
}
playground.addEventListener('close', () => {
  stopAnimation();
  animationId = undefined;
});
stage.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch' && !event.buttons) return;
  const bounds = stage.getBoundingClientRect();
  moveActor(event.clientX - bounds.left, event.clientY - bounds.top);
});
stage.addEventListener('click', (event) => {
  if (event.detail) {
    const bounds = stage.getBoundingClientRect();
    moveActor(event.clientX - bounds.left, event.clientY - bounds.top);
  }
  act(mode === 'cat' ? 'swap' : 'punch');
});
stage.addEventListener('keydown', (event) => {
  const directions = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] };
  if (event.key in directions) {
    event.preventDefault();
    const [dx, dy] = directions[event.key];
    moveActor(position.x + dx, position.y + dy);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    act(mode === 'cat' ? 'swap' : 'punch');
  }
});

const topics = {
  cat: '橘猫和小灰鼠', liang: '梁祖', campus: '碰爪校园', hackathon: '大湾区黑客松',
  'first-site': '第一个网页', shop: '小店', life: '日常', about: '关于我', guestbook: '留言板'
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
    return distance(left) - distance(right);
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
