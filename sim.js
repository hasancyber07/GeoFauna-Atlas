let simData = null;
let sim = newSim("intro");
let timerId, audio;
let soundOn = true;

function newSim(screen) {
  return { screen, index: 0, hp: 100, time: 12, picked: null, good: 0, fx: false };
}

function beep(freq, length = 0.1, delay = 0, type = "sine") {
  if (!soundOn || !audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + delay;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.15, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

function startScene() {
  Object.assign(sim, { screen: "play", time: 12, picked: null });
  clearInterval(timerId);
  timerId = setInterval(tick, 1000);
  renderQuiz();
}

function tick() {
  if (sim.screen !== "play" || location.hash !== "#quiz") return;
  sim.time--;
  if (sim.time <= 0) return choose(-1);
  if (sim.time <= 5) {
    beep(70, 0.15);
    beep(60, 0.15, 0.2);
    beep(900, 0.04, 0.5, "square");
  }
  document.getElementById("simTime").textContent = sim.time;
}

function choose(option) {
  clearInterval(timerId);
  const scene = simData.scenes[sim.index];
  const ok = option === scene.answer;
  Object.assign(sim, { screen: "result", picked: option, fx: true });
  if (ok) {
    sim.good++;
    beep(520, 0.15);
    beep(780, 0.25, 0.15);
  } else {
    sim.hp = Math.max(0, sim.hp - 40);
    beep(140, 0.5, 0, "sawtooth");
  }
  renderQuiz();
}

// script.js-dəki eyniadlı funksiyanı əvəz edir
function renderQuiz() {
  if (!simData) return;
  const t = simData.ui[lang];
  const box = document.getElementById("quizBox");
  document.querySelectorAll('[data-i18n="tabQuiz"]').forEach(el => { el.textContent = t.title; });
  const sound = `<button type="button" class="mute" data-action="sound">${soundOn ? t.soundOff : t.soundOn}</button>`;

  if (sim.screen === "intro") {
    box.innerHTML = `${sound}<p>${t.intro}</p><button type="button" data-action="start">${t.start}</button>`;
    return;
  }

  const danger = sim.screen === "play";
  const hud = `<div class="hud">
    <span>❤️ ${t.hp}: ${sim.hp}%</span>
    <span>💓 ${t.pulse}: ${danger ? 140 : 75} BPM</span>
    ${danger ? `<span>⏱ ${t.time}: <b id="simTime">${sim.time}</b></span>` : ""}
  </div>`;

  if (sim.screen === "end") {
    const title = sim.hp === 0 ? t.dead : t.ranks[Math.max(0, sim.good - 1)];
    box.innerHTML = `${sound}${hud}<h2>${title}</h2><button type="button" data-action="start">${t.again}</button>`;
    return;
  }

  const scene = simData.scenes[sim.index];
  const s = scene[lang];
  const ok = sim.picked === scene.answer;
  const effect = sim.fx ? (ok ? "safe" : "hit") : "";
  sim.fx = false;
  const image = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(scene.file)}?width=1200`;
  const last = sim.hp === 0 || sim.index === simData.scenes.length - 1;

  const body = danger
    ? s.options.map((o, i) => `<button type="button" data-option="${i}">${o[0]}</button>`).join("")
    : `<div class="feedback">${sim.picked < 0 ? `${t.frozen} ` : ""}${sim.picked < 0 ? "" : s.options[sim.picked][1]}</div>
       <button type="button" data-action="next">${last ? t.finish : t.next}</button>`;

  box.innerHTML = `${sound}<div class="sim ${effect}">${hud}
    <div class="scene" style="background-image:url('${image}')"><p>${s.text}</p></div>
    ${body}
    <p class="credit"><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(scene.file)}" target="_blank" rel="noopener">Wikimedia Commons</a></p>
  </div>`;
}

// script.js-dəki klik funksiyasını əvəz edir
function handleQuiz(e) {
  const btn = e.target.closest("button");
  if (!btn || !simData) return;
  audio = audio || new AudioContext();
  audio.resume();
  const { action, option } = btn.dataset;

  if (option !== undefined) return choose(Number(option));
  if (action === "sound") soundOn = !soundOn;
  if (action === "start") {
    sim = newSim("play");
    return startScene();
  }
  if (action === "next") {
    if (sim.hp === 0 || sim.index === simData.scenes.length - 1) sim.screen = "end";
    else {
      sim.index++;
      return startScene();
    }
  }
  renderQuiz();
}

