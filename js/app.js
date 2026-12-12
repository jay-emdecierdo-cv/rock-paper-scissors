// Counter-Strike Rock Paper Scissors: 3D cubes, round logic, Web Audio sound effects
(() => {
  const $ = s => document.querySelector(s);
  const CH = ['rock', 'paper', 'scissors'];
  const NAME = { rock: 'HE Grenade', paper: 'Kevlar Vest', scissors: 'Knife' };
  const LABEL = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
  const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  const FACE = { rock: 0, paper: 270, scissors: 180 }; // cube rotateY that shows each face in front
  const ICON = {
    rock: '<svg viewBox="0 0 48 48"><circle cx="24" cy="29" r="13"/><rect x="20" y="7" width="8" height="9" rx="1"/><path d="M28 10h8l3 5M16 24h16M15 32h18"/></svg>',
    paper: '<svg viewBox="0 0 48 48"><path d="M15 7l-8 9v26h34V16l-8-9-9 6z"/><path d="M24 13v29M13 26h8M27 26h8"/></svg>',
    scissors: '<svg viewBox="0 0 48 48"><path d="M8 42L35 6c6 4 8 11 4 17L19 41z"/><path d="M8 42l-3 3M18 30l7 6"/></svg>'
  };
  const WIN = 5;
  let ps = 0, bs = 0, round = 1, busy = false, over = false, run = 0, timers = [];
  // ---- sound ----
  let ac = null, on = true;
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} return ac; };
  function tone(f, d, type, v, t0) {
    if (!on) return; const c = ctx(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (t0 || 0);
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(v || .05, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .02);
  }
  function noise(d, v, t0, hp) {
    if (!on) return; const c = ctx(); if (!c) return;
    const n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'highpass'; f.frequency.value = hp || 700; g.gain.value = v || .2; s.buffer = b;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(c.currentTime + (t0 || 0));
  }
  const sfx = {
    pick: () => { tone(420, .05, 'square', .05); noise(.04, .06, 0, 2000); },
    beep: () => tone(820, .12, 'sine', .09),
    go: () => tone(1240, .25, 'sine', .09),
    win: () => { noise(.22, .3, 0, 600); tone(90, .25, 'sawtooth', .1); },
    lose: () => { tone(70, .5, 'sine', .22); noise(.3, .12, 0, 200); },
    draw: () => { tone(300, .08, 'square', .05); tone(300, .08, 'square', .05, .12); },
    end: win => (win ? [523, 659, 784, 1046] : [392, 330, 262, 196]).forEach((f, i) => tone(f, .35, win ? 'triangle' : 'sawtooth', .07, i * .16))
  };
  $('#snd').onclick = e => { on = !on; e.target.textContent = 'Sound: ' + (on ? 'on' : 'off'); e.target.setAttribute('aria-pressed', on); if (on) sfx.pick(); };
  // ---- 3D cubes ----
  const faces = (q) => '<div class="f q" style="transform:rotateY(-90deg) translateZ(calc(var(--s)/2))">?</div>' +
    CH.map((c, i) => '<div class="f" style="transform:rotateY(' + [0, 90, 180][i] + 'deg) translateZ(calc(var(--s)/2))">' + ICON[c] + LABEL[c].toUpperCase() + '</div>').join('') +
    '<div class="f q" style="transform:rotateX(90deg) translateZ(calc(var(--s)/2))">' + q + '</div><div class="f q" style="transform:rotateX(-90deg) translateZ(calc(var(--s)/2))">' + q + '</div>';
  const cube = { p: { el: $('#cp'), rx: 0, ry: 90 }, b: { el: $('#cb'), rx: 0, ry: 90 } };
  cube.p.el.innerHTML = faces('CT'); cube.b.el.innerHTML = faces('T');
  function turn(c, rx, ry, ms) {
    c.rx = rx; c.ry = ry;
    c.el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.2,.8,.2,1)';
    c.el.style.transform = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
  }
  const settle = (c, choice) => turn(c, Math.ceil(c.rx / 360) * 360 + 360, c.ry + 720 + ((FACE[choice] - c.ry) % 360 + 360) % 360, 900);
  const spin = () => { turn(cube.p, cube.p.rx + 180, cube.p.ry + 270, 520); turn(cube.b, cube.b.rx - 180, cube.b.ry - 270, 520); };
  // ---- UI helpers ----
  const buttons = [];
  CH.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = ICON[c] + LABEL[c] + '<i>' + NAME[c] + ' · ' + (i + 1) + '</i>';
    b.onclick = () => play(c); buttons.push(b); $('#ch').appendChild(b);
  });
  const lock = v => buttons.forEach(b => { b.disabled = !v; if (v) b.classList.remove('sel'); });
  function feed(html, cls) {
    const f = $('#feed'), d = document.createElement('div'); d.className = cls || ''; d.innerHTML = html; f.appendChild(d);
    while (f.children.length > 4) f.firstChild.remove();
    setTimeout(() => d.remove(), 4500);
  }
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
  const score = () => { $('#ps').textContent = ps; $('#bs').textContent = bs; $('#rd').textContent = round; };
  // ---- game ----
  function play(ch) {
    if (busy || over) return;
    busy = true; const id = ++run;
    lock(false); buttons[CH.indexOf(ch)].classList.add('sel'); sfx.pick();
    cube.p.el.classList.remove('win'); cube.b.el.classList.remove('win');
    const msg = $('#msg'), cd = $('#cd'); msg.className = ''; msg.textContent = 'Locked in…';
    let n = 3;
    const tick = () => {
      if (id !== run) return;
      if (n > 0) {
        cd.textContent = n; cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
        sfx.beep(); spin(); n--; later(tick, 650);
      } else {
        cd.textContent = ''; sfx.go();
        const bot = CH[Math.floor(Math.random() * 3)];
        settle(cube.p, ch); settle(cube.b, bot);
        later(() => { if (id === run) resolve(ch, bot); }, 1000);
      }
    };
    tick();
  }
  function resolve(me, bot) {
    const msg = $('#msg');
    if (me === bot) {
      msg.textContent = 'Draw – replay round'; sfx.draw();
      feed('Both used <b>' + NAME[me] + '</b> – round draw');
    } else if (BEATS[me] === bot) {
      ps++; msg.textContent = 'Round won!'; msg.className = 'w'; cube.p.el.classList.add('win'); sfx.win();
      feed('<b style="color:var(--ct)">You</b> killed <b style="color:var(--t)">Bot</b> with ' + NAME[me], 'w');
    } else {
      bs++; msg.textContent = 'Round lost'; msg.className = 'l'; cube.b.el.classList.add('win'); sfx.lose();
      feed('<b style="color:var(--t)">Bot</b> killed <b style="color:var(--ct)">You</b> with ' + NAME[bot], 'l');
    }
    if (me !== bot) round++;
    score();
    if (ps >= WIN || bs >= WIN) { over = true; later(finish, 900); return; }
    busy = false; lock(true);
  }
  function finish() {
    const w = ps >= WIN;
    $('#et').textContent = w ? 'Counter-Terrorists Win' : 'Terrorists Win';
    $('#et').style.color = w ? 'var(--ct)' : 'var(--t)';
    $('#ep').textContent = 'Final score ' + ps + ' – ' + bs + (w ? ' · You cleared the match.' : ' · Better luck next time.');
    $('#end').hidden = false; sfx.end(w); $('#again').focus();
  }
  function reset() {
    run++; timers.forEach(clearTimeout); timers = [];
    ps = bs = 0; round = 1; busy = false; over = false; score();
    $('#end').hidden = true; $('#cd').textContent = ''; $('#msg').className = ''; $('#msg').textContent = 'Choose your weapon';
    ['p', 'b'].forEach(k => { const c = cube[k]; c.el.classList.remove('win'); turn(c, Math.ceil(c.rx / 360) * 360, Math.ceil(c.ry / 360) * 360 + 90, 700); });
    lock(true); sfx.pick();
  }
  $('#again').onclick = reset;
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (over) { if (k === 'enter' && document.activeElement !== $('#again')) reset(); return; }
    const i = { 1: 0, r: 0, 2: 1, p: 1, 3: 2, s: 2 }[k];
    if (i !== undefined) play(CH[i]);
  });
  score();
})();
