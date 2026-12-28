const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const spriteRoot = 'assets/sprites/';
const random = (min, max) => min + Math.random() * (max - min);
const characters = {
  cat: {
    idle: 'cat-sit',
    walk: ['cat-walk_a', 'cat-trot', 'cat-walk_b', 'cat-trot'],
    run: ['cat-sprint', 'cat-trot', 'cat-coil', 'cat-trot'],
    brake: 'cat-brake',
    settle: 'cat-settle_stand',
    turn: 'cat-probe',
    skills: [
      { name: '猫鼠接力', frames: ['cat-mouse_lean', 'cat-mouse_reach', 'cat-mouse_land', 'cat-mouse_reach'], duration: 1000 },
      { name: '橘猫跳舞', frames: ['cat-d_ballet0', 'cat-d_ballet4', 'cat-d_ballet8', 'cat-d_ballet4'], duration: 1900 },
      { name: '橘猫跳跃', frames: ['cat-coil', 'cat-leap', 'cat-leap', 'cat-land_front'], duration: 620, jump: 29 },
      { name: '橘猫打盹', frames: ['cat-sleep'], duration: 2700 }
    ]
  },
  liang: {
    idle: 'liang-Idle',
    walk: ['liang-Jog', 'liang-Jog1', 'liang-Jog2', 'liang-Jog3'],
    run: ['liang-Sprint0', 'liang-Sprint1', 'liang-Sprint2', 'liang-Sprint3'],
    brake: 'liang-Jump3',
    settle: 'liang-Idle',
    turn: 'liang-Jog1',
    skills: [
      { name: '梁祖出拳', frames: ['liang-Punch0', 'liang-Punch1', 'liang-Punch', 'liang-Punch3'], duration: 580 },
      { name: '梁祖飞踢', frames: ['liang-Kick0', 'liang-Kick1', 'liang-Kick', 'liang-Kick3'], duration: 580 },
      { name: '梁祖变身', frames: ['liang-Emperor'], duration: 1900 },
      { name: '梁祖跳跃', frames: ['liang-Jump0', 'liang-Jump1', 'liang-Jump2', 'liang-Jump3'], duration: 620, jump: 36 },
      { name: '梁祖落印', frames: ['liang-Emperor'], duration: 1250, seal: true }
    ]
  }
};

const desktopPointer = matchMedia('(hover: hover) and (pointer: fine)');
const modeDialog = document.querySelector('#cursor-mode-dialog');
const modeButton = document.querySelector('#cursor-mode-open');
const hotspot = document.querySelector('#cursor-hotspot');
const interactive = 'a, button, input, textarea, select, label, video, audio, summary, [contenteditable], [role="button"], [tabindex]';
const modeNames = { liang: '梁祖模式', cat: '橘猫模式', default: '光标模式' };
const savedChoiceKey = 'shiyue-cursor-mode';
let chosenMode = '';
let trackedPointer = null;
let visiblePointer = false;
let triggerPlayer;

try {
  chosenMode = localStorage.getItem(savedChoiceKey) || '';
} catch {
  // Mode selection remains available if storage is blocked.
}
if (!Object.hasOwn(modeNames, chosenMode)) chosenMode = '';

function syncMode() {
  modeButton.hidden = !desktopPointer.matches;
  modeButton.textContent = modeNames[chosenMode] || modeNames.default;
  for (const choice of modeDialog.querySelectorAll('.cursor-choice')) {
    choice.setAttribute('aria-pressed', String(choice.dataset.cursorMode === chosenMode));
  }
  if (desktopPointer.matches && !chosenMode && !document.querySelector('dialog[open]')) modeDialog.showModal();
  if (!desktopPointer.matches && modeDialog.open) modeDialog.close();
}

modeButton.addEventListener('click', () => modeDialog.showModal());
modeDialog.addEventListener('click', (event) => {
  const mode = event.target.closest('[data-cursor-mode]')?.dataset.cursorMode;
  if (!mode || !Object.hasOwn(modeNames, mode)) return;
  chosenMode = mode;
  try {
    localStorage.setItem(savedChoiceKey, mode);
  } catch {
    // The selected mode still applies for this page.
  }
  syncMode();
  modeDialog.close();
});
desktopPointer.addEventListener('change', syncMode);
syncMode();

document.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const previous = trackedPointer;
  trackedPointer = {
    x: event.clientX,
    y: event.clientY,
    facing: previous && event.clientX !== previous.x ? Math.sign(event.clientX - previous.x) : previous?.facing || 1,
    speed: previous ? Math.hypot(event.clientX - previous.x, event.clientY - previous.y) *
      1000 / Math.max(12, performance.now() - previous.time) : 0,
    time: performance.now()
  };
});
document.documentElement.addEventListener('pointerleave', () => { trackedPointer = null; });
window.addEventListener('blur', () => { trackedPointer = null; });

document.addEventListener('click', (event) => {
  if (!event.detail || !Object.hasOwn(characters, chosenMode) || !trackedPointer || !desktopPointer.matches) return;
  if (event.target.closest(interactive) || document.querySelector('dialog[open]') || window.getSelection()?.type === 'Range') return;
  triggerPlayer?.();
});

function updateHotspot() {
  const pointerTarget = trackedPointer && document.elementFromPoint(trackedPointer.x, trackedPointer.y);
  const show = Boolean(desktopPointer.matches && Object.hasOwn(characters, chosenMode) && pointerTarget?.closest('main') &&
    !pointerTarget.closest(interactive) && !document.querySelector('dialog[open]'));
  if (show !== visiblePointer) {
    visiblePointer = show;
    hotspot.hidden = !show;
    document.body.classList.toggle('character-pointer', show);
  }
  if (show) hotspot.style.transform = 'translate3d(' + (trackedPointer.x - 4) + 'px,' + (trackedPointer.y - 4) + 'px,0)';
  requestAnimationFrame(updateHotspot);
}
requestAnimationFrame(updateHotspot);

function roam(button, index) {
  const moves = characters[button.dataset.character];
  const image = button.querySelector('img');
  let x = innerWidth * (.23 + index * .52);
  let y = innerHeight * (.57 + index * .14);
  let targetX = x;
  let targetY = y;
  let nextMove = 0;
  let nextSkill = performance.now() + random(4500, 9000);
  let skill;
  let skillStart;
  let pointer;
  let facing = 1;
  let previousTime = performance.now();
  let currentSprite;
  let isPlayer = false;
  let vx = 0;
  let vy = 0;
  let stride = 0;
  let pace = 0;
  let lift = 0;
  let lean = 0;
  let nextTurn = 0;
  let brakeUntil = 0;
  let wasMoving = false;

  function paint(frame) {
    if (frame !== currentSprite) {
      image.src = spriteRoot + frame + '.webp';
      currentSprite = frame;
    }
    image.style.transform = 'translateY(' + (-lift) + 'px) rotate(' + lean + 'deg) scaleX(' + facing + ')';
    button.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
  }

  function clamp() {
    x = Math.max(4, Math.min(innerWidth - button.offsetWidth - 4, x));
    y = Math.max(document.querySelector('.topbar').offsetHeight, Math.min(innerHeight - button.offsetHeight - 12, y));
  }

  function trigger(time) {
    const available = moves.skills.filter((item) => item !== skill);
    skill = available[Math.floor(Math.random() * available.length)];
    skillStart = time;
    nextSkill = time + random(5500, 12500);
    button.dataset.skill = skill.name;
    button.classList.toggle('has-seal', Boolean(skill.seal));
    paint(skill.frames[0]);
  }

  function gait(speed, dt, time, player = false) {
    const moving = speed > 9 && !reduceMotion.matches;
    if (moving) {
      wasMoving = true;
      const running = speed > (player ? 330 : 98);
      const frames = running ? moves.run : moves.walk;
      stride += Math.min(player ? 480 : 180, speed) * dt / (running ? 10 : 7);
      lift = Math.abs(Math.sin(stride * Math.PI / 2)) * (running ? 5 : 2);
      lean = facing * (running ? 6 : 1.5);
      return time < nextTurn ? moves.turn : frames[Math.floor(stride) % frames.length];
    }
    if (wasMoving) {
      wasMoving = false;
      brakeUntil = time + 170;
    }
    lift = 0;
    lean = 0;
    if (time >= brakeUntil || reduceMotion.matches) return moves.idle;
    return brakeUntil - time > 75 ? moves.brake : moves.settle;
  }

  function travel(time, dt) {
    let dx = targetX - x;
    let dy = targetY - y;
    let distance = Math.hypot(dx, dy);
    if (distance < 4 && time >= nextMove) {
      const angle = random(0, Math.PI * 2);
      const length = random(95, Math.min(320, innerWidth * .58));
      const limit = (value, low, high) => Math.max(low, Math.min(high, value));
      targetX = limit(x + Math.cos(angle) * length, 12, innerWidth - button.offsetWidth - 14);
      targetY = limit(y + Math.sin(angle) * length * .72, 105, innerHeight - button.offsetHeight - 14);
      dx = targetX - x;
      dy = targetY - y;
      distance = Math.hypot(dx, dy);
      pace = random(70, 155);
      nextMove = time + random(950, 2000);
      if (Math.abs(dx) > 12 && Math.sign(dx) !== facing) {
        facing = Math.sign(dx);
        nextTurn = time + 125;
      }
    }
    const speed = Math.min(pace, distance * 4);
    const blend = 1 - Math.exp(-dt * 8);
    const unit = distance > 1 ? 1 / distance : 0;
    vx += (dx * unit * speed - vx) * blend;
    vy += (dy * unit * speed - vy) * blend;
    if (distance <= 2) {
      x = targetX;
      y = targetY;
      vx = 0;
      vy = 0;
    } else {
      x += vx * dt;
      y += vy * dt;
    }
    clamp();
    return Math.hypot(vx, vy);
  }

  function step(time) {
    const dt = Math.min((time - previousTime) / 1000, .05);
    previousTime = time;
    const modalOpen = Boolean(document.querySelector('dialog[open]'));
    const player = desktopPointer.matches && chosenMode === button.dataset.character;
    if (player !== isPlayer) {
      isPlayer = player;
      button.classList.toggle('is-pointer', player);
      button.tabIndex = player ? -1 : 0;
      if (player) triggerPlayer = () => trigger(performance.now());
      nextMove = 0;
      targetX = x;
      targetY = y;
    }
    const following = player && trackedPointer && !modalOpen;
    const paused = reduceMotion.matches || modalOpen || button.matches(':hover,:focus-visible');
    if (following) {
      facing = trackedPointer.facing;
      x = trackedPointer.x + (trackedPointer.x + button.offsetWidth + 12 < innerWidth ? 12 : -button.offsetWidth - 12);
      y = trackedPointer.y + (trackedPointer.y + button.offsetHeight + 13 < innerHeight ? 9 : -button.offsetHeight - 9);
      clamp();
    }
    if (skill && time - skillStart >= skill.duration) {
      skill = undefined;
      delete button.dataset.skill;
      button.classList.remove('has-seal');
    }
    if (skill) {
      const progress = Math.min(1, (time - skillStart) / skill.duration);
      const frame = reduceMotion.matches ? 0 : skill.jump ? Math.min(skill.frames.length - 1, Math.floor(progress * skill.frames.length)) :
        Math.floor((time - skillStart) / 145) % skill.frames.length;
      lift = !reduceMotion.matches && skill.jump ? Math.sin(Math.PI * progress) * skill.jump : 0;
      lean = 0;
      paint(skill.frames[frame]);
    } else if (following) {
      const speed = time - trackedPointer.time < 135 ? trackedPointer.speed : 0;
      paint(gait(speed, dt, time, true));
    } else if (!paused && !pointer) {
      if (time >= nextSkill) trigger(time);
      else paint(gait(travel(time, dt), dt, time));
    } else {
      clamp();
      paint(gait(0, dt, time));
    }
    requestAnimationFrame(step);
  }

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, dragged: false };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;
    pointer.dragged ||= Math.hypot(dx, dy) > 5;
    if (!pointer.dragged) return;
    x = pointer.x + dx;
    y = pointer.y + dy;
    clamp();
    paint(currentSprite);
  });
  button.addEventListener('pointerup', (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (!pointer.dragged) trigger(performance.now());
    pointer = undefined;
    nextMove = 0;
    targetX = x;
    targetY = y;
  });
  button.addEventListener('lostpointercapture', () => { pointer = undefined; });
  button.addEventListener('click', (event) => {
    if (event.detail === 0) trigger(performance.now());
  });
  button.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[event.key];
    if (!direction) return;
    event.preventDefault();
    x += direction[0];
    y += direction[1];
    clamp();
    targetX = x;
    targetY = y;
    nextMove = 0;
    paint(currentSprite);
  });
  clamp();
  paint(moves.idle);
  requestAnimationFrame(step);
}
document.querySelectorAll('[data-character]').forEach(roam);
