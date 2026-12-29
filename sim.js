const escSim = (str) => String(str ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

window.renderSimulator = function (container, data, lang, wikiUrl) {
  if (!data.sim) {
    container.innerHTML = "";
    return;
  }

  const u = data.sim.ui[lang];
  const scenes = data.sim.scenes;
  let step = -1;
  let hp = 100;
  let pulse = 75;
  let timeLeft = 12;
  let timer = null;
  let sound = true;
  let audioCtx = null;

  function beep(freq, dur) {
    if (!sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (_) {}
  }

  function clearTick() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function renderStart() {
    clearTick();
    container.innerHTML = `
      <div class="sim-box">
        <h2>${escSim(u.title)}</h2>
        <p>${escSim(u.intro)}</p>
        <button class="sim-btn" id="sim-start-btn">${escSim(u.start)}</button>
      </div>
    `;
    container.querySelector("#sim-start-btn").onclick = () => {
      step = 0;
      hp = 100;
      pulse = 80;
      renderScene();
    };
  }

  function renderScene() {
    clearTick();
    const raw = scenes[step];
    const s = raw[lang];
    const imgUrl = wikiUrl(raw.file, 1000);
    timeLeft = 12;

    container.innerHTML = `
      <div class="sim-box">
        <div class="sim-hud">
          <span>❤️ ${escSim(u.hp)}: <strong id="sim-hp">${hp}%</strong></span>
          <span>💓 ${escSim(u.pulse)}: <strong id="sim-pulse">${pulse} BPM</strong></span>
          <span>⏱️ ${escSim(u.time)}: <strong id="sim-time">${timeLeft}s</strong></span>
          <button class="sim-opt" id="sim-sound">${escSim(sound ? u.soundOff : u.soundOn)}</button>
        </div>
        <div class="scene">
          <img src="${escSim(imgUrl)}" alt="">
          <p>${escSim(s.text)}</p>
        </div>
        <div class="sim-options">
          ${s.options.map((opt, idx) => `<button class="sim-opt" data-idx="${idx}">${escSim(opt[0])}</button>`).join("")}
        </div>
        <div id="sim-fb"></div>
      </div>
    `;

    container.querySelector("#sim-sound").onclick = (e) => {
      sound = !sound;
      e.target.textContent = sound ? u.soundOff : u.soundOn;
    };

    const optBtns = container.querySelectorAll(".sim-options .sim-opt");
    optBtns.forEach((btn) => {
      btn.onclick = () => handleAnswer(Number(btn.dataset.idx));
    });

    timer = setInterval(() => {
      timeLeft -= 1;
      pulse += 5;
      const timeEl = container.querySelector("#sim-time");
      const pulseEl = container.querySelector("#sim-pulse");
      if (timeEl) timeEl.textContent = `${timeLeft}s`;
      if (pulseEl) pulseEl.textContent = `${pulse} BPM`;
      beep(timeLeft <= 4 ? 880 : 520, 0.08);

      if (timeLeft <= 0) {
        handleAnswer(-1);
      }
    }, 1000);
  }

  function handleAnswer(pick) {
    clearTick();
    const raw = scenes[step];
    const s = raw[lang];
    const isCorrect = pick === raw.answer;
    const optBtns = container.querySelectorAll(".sim-options .sim-opt");

    optBtns.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === raw.answer) btn.classList.add("ok");
      else if (idx === pick) btn.classList.add("bad");
    });

    let feedbackText = "";
    if (pick === -1) {
      hp = Math.max(0, hp - 40);
      pulse = Math.min(185, pulse + 25);
      feedbackText = u.frozen;
      beep(200, 0.3);
    } else if (isCorrect) {
      pulse = Math.max(85, pulse - 10);
      feedbackText = s.options[pick][1];
      beep(660, 0.15);
    } else {
      hp = Math.max(0, hp - 45);
      pulse = Math.min(190, pulse + 30);
      feedbackText = s.options[pick][1];
      beep(220, 0.25);
    }

    const hpEl = container.querySelector("#sim-hp");
    const pulseEl = container.querySelector("#sim-pulse");
    if (hpEl) hpEl.textContent = `${hp}%`;
    if (pulseEl) pulseEl.textContent = `${pulse} BPM`;

    const isLast = step >= scenes.length - 1 || hp <= 0;
    const btnLabel = hp <= 0 ? u.finish : (isLast ? u.finish : u.next);

    const fbBox = container.querySelector("#sim-fb");
    fbBox.innerHTML = `
      <div class="sim-feedback">${escSim(feedbackText)}</div>
      <button class="sim-btn" id="sim-next">${escSim(btnLabel)}</button>
    `;

    fbBox.querySelector("#sim-next").onclick = () => {
      if (hp <= 0 || step >= scenes.length - 1) {
        renderEnd();
      } else {
        step += 1;
        renderScene();
      }
    };
  }

  function renderEnd() {
    clearTick();
    let summary = u.dead;
    if (hp > 0) {
      const rankIdx = hp >= 90 ? 2 : hp >= 50 ? 1 : 0;
      summary = `${u.ranks[rankIdx]} (${u.hp}: ${hp}%)`;
    }
    container.innerHTML = `
      <div class="sim-box">
        <h2>${escSim(u.title)}</h2>
        <p>${escSim(summary)}</p>
        <button class="sim-btn" id="sim-again">${escSim(u.again)}</button>
      </div>
    `;
    container.querySelector("#sim-again").onclick = renderStart;
  }

  renderStart();
};
