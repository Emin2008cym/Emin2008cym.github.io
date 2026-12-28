const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const spriteRoot = 'assets/sprites/';
const random = (min, max) => min + Math.random() * (max - min);
const characters = {
  cat: {
    idle: 'cat-sit',
    walk: 'cat-trot',
    skills: [
      { name: '猫鼠接力', frames: ['cat-mouse_reach', 'cat-trot', 'cat-mouse_reach'], duration: 1000 },
      { name: '橘猫跳舞', frames: ['cat-d_ballet0', 'cat-d_ballet4', 'cat-d_ballet8', 'cat-d_ballet4'], duration: 1900 },
      { name: '橘猫打盹', frames: ['cat-sleep'], duration: 2700 }
    ]
  },
  liang: {
    idle: 'liang-Idle',
    walk: 'liang-Jog',
    skills: [
      { name: '梁祖出拳', frames: ['liang-Punch'], duration: 650 },
      { name: '梁祖飞踢', frames: ['liang-Kick'], duration: 750 },
      { name: '梁祖变身', frames: ['liang-Emperor'], duration: 1900 },
      { name: '梁祖落印', frames: ['liang-Emperor'], duration: 1250, seal: true }
    ]
  }
};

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

  function paint(frame) {
    if (frame !== currentSprite) {
      image.src = spriteRoot + frame + '.webp';
      currentSprite = frame;
    }
    image.style.transform = 'scaleX(' + facing + ')';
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

  function step(time) {
    const dt = Math.min((time - previousTime) / 1000, .05);
    previousTime = time;
    const paused = reduceMotion.matches || document.querySelector('dialog[open]') || button.matches(':hover,:focus-visible');
    if (skill && time - skillStart >= skill.duration) {
      skill = undefined;
      delete button.dataset.skill;
      button.classList.remove('has-seal');
    }
    if (skill) {
      const frame = reduceMotion.matches ? 0 : Math.floor((time - skillStart) / 145) % skill.frames.length;
      paint(skill.frames[frame]);
    } else if (!paused && !pointer) {
      if (time >= nextSkill) trigger(time);
      else {
        if (time >= nextMove) {
          targetX = random(12, Math.max(13, innerWidth - 88));
          targetY = random(110, Math.max(111, innerHeight - 87));
          nextMove = time + random(2300, 4900);
        }
        const dx = targetX - x;
        const dy = targetY - y;
        const distance = Math.hypot(dx, dy);
        const travel = Math.min(distance, 44 * dt);
        if (distance > 1) {
          facing = dx > 0 ? 1 : -1;
          x += dx / distance * travel;
          y += dy / distance * travel;
        }
        clamp();
        paint(distance > 1 ? moves.walk : moves.idle);
      }
    } else {
      clamp();
      paint(moves.idle);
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
    paint(currentSprite);
  });
  clamp();
  paint(moves.idle);
  requestAnimationFrame(step);
}
document.querySelectorAll('[data-character]').forEach(roam);
