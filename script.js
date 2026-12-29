const esc = (str) => String(str ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const wikiUrl = (file, width = 1000) =>
  `https://wikimedia.org{encodeURIComponent(file)}?width=${width}`;


let countries = [];
let currentCountry = "australia";
let currentLang = "az";
let currentData = null;
let selectedRegion = "all";
let selectedType = "all";

async function init() {
  const res = await fetch("/data/countries.json");
  const rawCountries = await res.json();
countries = Array.isArray(rawCountries)
  ? rawCountries
  : Array.isArray(rawCountries.countries)
    ? rawCountries.countries
    : Object.entries(rawCountries).map(([id, val]) => ({ id, ...val }));

  if (countries.length && !countries.some((c) => c.id === currentCountry)) {
    currentCountry = countries[0].id;
  }
  renderCountrySwitcher();
  bindEvents();
  await loadCountry(currentCountry);
}

function renderCountrySwitcher() {
  const box = document.getElementById("country-switcher");
  box.innerHTML = countries.map((c) => {
    const label = typeof c.name === "object" ? c.name[currentLang] : (c[currentLang] || c.id);
    const flag = c.flagUrl || c.flag || "";
    const active = c.id === currentCountry ? "active" : "";
    return `
      <button class="country-btn ${active}" data-id="${esc(c.id)}">
        ${flag ? `<img src="${esc(flag)}" alt="" width="20">` : ""}
        <span>${esc(label)}</span>
      </button>
    `;
  }).join("");

  box.querySelectorAll(".country-btn").forEach((btn) => {
    btn.onclick = () => loadCountry(btn.dataset.id);
  });
}

async function loadCountry(id) {
  currentCountry = id;
  selectedRegion = "all";
  selectedType = "all";
  renderCountrySwitcher();
  const res = await fetch(`/data/${encodeURIComponent(id)}.json`);
  currentData = await res.json();
  renderAll();
}

function renderAll() {
  if (!currentData) return;
  const ui = currentData.ui[currentLang];

  document.getElementById("nav-profile").textContent = ui.tabProfile;
  document.getElementById("nav-atlas").textContent = ui.tabAtlas;
  document.getElementById("nav-sim").textContent = currentData.sim?.ui?.[currentLang]?.title || "Sim";
  document.getElementById("nav-arrival").textContent = currentLang === "az" ? "Ölkəyə Giriş" : "Arrival Guide";

  renderProfile();
  renderAtlas();
  renderArrival();
  if (typeof window.renderSimulator === "function") {
    window.renderSimulator(document.getElementById("tab-sim"), currentData, currentLang, wikiUrl);
  }
}

function renderProfile() {
  const ui = currentData.ui[currentLang];
  const heroImg = wikiUrl(currentData.hero.file, 1400);
  const el = document.getElementById("tab-profile");

  el.innerHTML = `
    <div class="hero-card">
      <img class="hero-bg" src="${esc(heroImg)}" alt="${esc(ui.title)}">
      <div class="hero-overlay">
        <div class="hero-title-row">
          <img src="${esc(currentData.flagUrl)}" alt="${esc(ui.flag)}" class="hero-flag">
          <h1>${esc(ui.title)}</h1>
        </div>
        <p>${esc(ui.intro)}</p>
      </div>
    </div>
    <p class="credit">${esc(ui.photo)}: ${esc(currentData.hero.credit)}</p>

    <div class="stats-grid">
      ${currentData.stats.map((st) => `
        <div class="stat-card">
          <span class="stat-label">${esc(st[currentLang][0])}</span>
          <strong class="stat-val">${esc(st[currentLang][1])}</strong>
        </div>
      `).join("")}
    </div>

    <div class="sections-list">
      ${currentData.sections.map((sec) => `
        <article class="info-section">
          <h2>${esc(sec[currentLang][0])}</h2>
          <p>${esc(sec[currentLang][1])}</p>
        </article>
      `).join("")}
    </div>

    <button class="cta-btn" id="go-atlas">${esc(ui.cta)}</button>
  `;

  el.querySelector("#go-atlas").onclick = () => switchTab("atlas");
}

function renderAtlas() {
  const ui = currentData.ui[currentLang];
  const el = document.getElementById("tab-atlas");
  const regions = ["all", ...(currentData.regions || [])];

  const filtered = currentData.species.filter((s) => {
    const regOk = selectedRegion === "all" || s.regions.includes(selectedRegion);
    const typeOk = selectedType === "all" || s.type === selectedType;
    return regOk && typeOk;
  });

  el.innerHTML = `
    <div class="filters">
      <div class="filter-group">
        ${regions.map((r) => `
          <button class="filter-btn ${selectedRegion === r ? "active" : ""}" data-reg="${esc(r)}">
            ${esc(ui[r] || r)}
          </button>
        `).join("")}
      </div>
      <div class="filter-group">
        ${["all", "fauna", "flora"].map((t) => `
          <button class="filter-btn ${selectedType === t ? "active" : ""}" data-type="${esc(t)}">
            ${esc(ui[t] || t)}
          </button>
        `).join("")}
      </div>
    </div>

    ${filtered.length === 0 ? `<p>${esc(ui.empty)}</p>` : `
      <div class="species-grid">
        ${filtered.map((s) => {
          const d = s[currentLang];
          const idx = currentData.species.indexOf(s);
          const regNames = s.regions.map((r) => ui[r] || r).join(", ");
          return `
            <article class="species-card" data-idx="${idx}">
              <img src="${esc(wikiUrl(s.file, 600))}" alt="${esc(d.name)}">
              <div class="card-body">
                <span class="badge ${esc(s.danger)}">${esc(ui[s.danger])}</span>
                <h3>${esc(d.name)}</h3>
                <small>${esc(ui[s.type])} | ${esc(regNames)}</small>
                <p>${esc(d.text)}</p>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `}
  `;

  el.querySelectorAll("[data-reg]").forEach((btn) => {
    btn.onclick = () => {
      selectedRegion = btn.dataset.reg;
      renderAtlas();
    };
  });

  el.querySelectorAll("[data-type]").forEach((btn) => {
    btn.onclick = () => {
      selectedType = btn.dataset.type;
      renderAtlas();
    };
  });

  el.querySelectorAll(".species-card").forEach((card) => {
    card.onclick = () => openSpeciesModal(currentData.species[Number(card.dataset.idx)]);
  });
}

function openSpeciesModal(s) {
  const ui = currentData.ui[currentLang];
  const d = s[currentLang];
  const modal = document.getElementById("species-modal");

  modal.innerHTML = `
    <div class="modal-inner">
      <img src="${esc(wikiUrl(s.file, 900))}" alt="${esc(d.name)}">
      <h2>${esc(d.name)}</h2>
      <p><strong>${esc(ui.latin)}:</strong> <em>${esc(s.latin)}</em></p>
      <p><strong>${esc(ui.size)}:</strong> ${esc(d.size)}</p>
      <p><strong>${esc(ui.diet)}:</strong> ${esc(d.diet)}</p>
      <p><strong>${esc(ui.areas)}:</strong> ${esc(d.areas)}</p>
      <p><strong>${esc(ui.safety)}:</strong> ${esc(d.safety)}</p>
      ${s.firstAid ? `<p><strong>112 / First Aid:</strong> ${esc(s.firstAid[currentLang])}</p>` : ""}
      <small>${esc(ui.photo)}: ${esc(s.credit)}</small>
      <button id="close-modal" class="cta-btn">${esc(ui.close)}</button>
    </div>
  `;

  modal.showModal();
  modal.querySelector("#close-modal").onclick = () => modal.close();
}

function renderArrival() {
  const el = document.getElementById("tab-arrival");
  const arr = currentData.arrival;
  if (!arr) {
    el.innerHTML = "";
    return;
  }

  const steps = arr[currentLang] || [];
  el.innerHTML = `
    <div class="arrival-wrap">
      <h2>✈️ ${esc(arr.airport)}</h2>
      <div class="arrival-list">
        ${steps.map(([time, title, items]) => `
          <div class="arrival-card">
            <span class="time-badge">${esc(time)}</span>
            <h3>${esc(title)}</h3>
            <ul>
              ${items.map((item) => `<li>${esc(item)}</li>`).join("")}
            </ul>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function switchTab(tabName) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });
}

function bindEvents() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  document.getElementById("lang-toggle").onclick = () => {
    currentLang = currentLang === "az" ? "en" : "az";
    renderCountrySwitcher();
    renderAll();
  };
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js");
}

init();
