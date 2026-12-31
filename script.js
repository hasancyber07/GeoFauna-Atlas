const $ = id => document.getElementById(id);
const esc = str => String(str ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

const slugify = str => String(str ?? "")
  .toLowerCase()
  .replace(/ə/g, "e").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u")
  .replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

const WIKI_BASE = "https://commons." + "wikimedia.org/wiki/";
const imgUrl = (file, width = 800) =>
  WIKI_BASE + "Special:FilePath/" + encodeURIComponent(file) + "?width=" + width;

const media = (item, width, alt) => item.file
  ? `<img src="${imgUrl(item.file, width)}" alt="${esc(alt)}" loading="lazy">`
  : `<div class="noimg">${esc(data.ui[lang].noPhoto)}</div>`;

const creditLink = item => item.file
  ? `<a href="${WIKI_BASE}File:${encodeURIComponent(item.file)}" target="_blank" rel="noopener">${esc(data.ui[lang].photo)}: ${esc(item.credit)}</a>`
  : "";

const audioUrl = file => file.startsWith("/") ? file : WIKI_BASE + "Special:FilePath/" + encodeURIComponent(file);

let data, shared;
let lang = localStorage.getItem("lang") === "en" ? "en" : "az";
let countryId = localStorage.getItem("country") || "australia";
let region = "all";
let dangerFilter = "all";
let searchQuery = "";
let nightMode = false;
let activeAudio = null;
let openIndex = null;
let loadId = 0;

let globalIndex = [];

async function buildGlobalIndex() {
  if (globalIndex.length) return;
  const list = [];
  for (const c of shared.countries) {
    try {
      const cData = await loadJson(`data/${c.id}.json`);
      (cData.species || []).forEach(sp => {
        list.push({
          ...sp,
          countryId: c.id,
          countryName: c,
          flagUrl: c.flagUrl
        });
      });
    } catch (_) {}
  }
  globalIndex = list;
}

function renderCountries() {
  const current = shared.countries.find(c => c.id === countryId) || shared.countries[0];
  const t = data.ui[lang];

  const groupedHtml = Object.entries(shared.continents || {}).map(([contKey, contObj]) => {
    const items = shared.countries.filter(c => c.continent === contKey);
    if (!items.length) return "";
    const btns = items.map(c => `
      <button type="button" data-country="${esc(c.id)}" class="dropdown-item ${c.id === countryId ? "active" : ""}">
        <img src="${esc(c.flagUrl)}" alt="">${esc(c[lang].name)}
      </button>`).join("");
    return `<div class="continent-block"><div class="continent-label">${esc(contObj[lang])}</div>${btns}</div>`;
  }).join("");

  $("countries").innerHTML = `
    <div class="nav-controls">
      <div class="dropdown-wrap">
        <button type="button" id="countryMenuBtn" class="country-trigger">
          <img src="${esc(current.flagUrl)}" alt="">
          <span>${esc(current[lang].name)}</span> ▾
        </button>
        <div id="countryMenuPanel" class="dropdown-panel" hidden>
          ${groupedHtml}
        </div>
      </div>

      <div class="global-search-wrap">
        <input type="search" id="globalSearchInput" class="search-input global-input" placeholder="${esc(t.globalSearch)}" autocomplete="off">
        <div id="globalSearchDropdown" class="global-results" hidden></div>
      </div>
    </div>
  `;

  buildGlobalIndex();

  const trigger = $("countryMenuBtn");
  const panel = $("countryMenuPanel");
  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    panel.hidden = !panel.hidden;
  });

  const gInput = $("globalSearchInput");
  const gResults = $("globalSearchDropdown");

  gInput.addEventListener("input", () => {
    const q = gInput.value.trim().toLowerCase();
    if (q.length < 2) {
      gResults.hidden = true;
      return;
    }
    const hits = globalIndex.filter(sp =>
      `${sp.az.name} ${sp.en.name} ${sp.latin}`.toLowerCase().includes(q)
    ).slice(0, 8);

    if (!hits.length) {
      gResults.innerHTML = `<div class="global-empty">${esc(t.empty)}</div>`;
    } else {
      gResults.innerHTML = hits.map(sp => `
        <button type="button" class="global-hit" data-goto-country="${esc(sp.countryId)}" data-goto-slug="${esc(slugify(sp.en.name))}">
          <div>
            <strong>${esc(sp[lang].name)}</strong>
            <small><em>${esc(sp.latin)}</em></small>
          </div>
          <span class="hit-country"><img src="${esc(sp.flagUrl)}" alt="">${esc(sp.countryName[lang].name)}</span>
        </button>`).join("");
    }
    gResults.hidden = false;
  });

  gResults.addEventListener("click", async (e) => {
    const hit = e.target.closest("[data-goto-country]");
    if (!hit) return;
    gResults.hidden = true;
    gInput.value = "";
    const targetCountry = hit.dataset.gotoCountry;
    const targetSlug = hit.dataset.gotoSlug;
    if (targetCountry !== countryId) {
      await loadCountry(targetCountry, false);
    }
    location.hash = `#${targetCountry}/atlas/${targetSlug}`;
  });
}

document.addEventListener("click", (e) => {
  const panel = $("countryMenuPanel");
  if (panel && !panel.hidden && !e.target.closest(".dropdown-wrap")) panel.hidden = true;
  const gRes = $("globalSearchDropdown");
  if (gRes && !gRes.hidden && !e.target.closest(".global-search-wrap")) gRes.hidden = true;
});


function renderProfile() {
  const t = data.ui[lang];
  $("stats").innerHTML = `<div><span>${esc(t.flag)}</span><img class="flag flag-large" alt=""></div>` +
    data.stats.map(s => `<div><span>${esc(s[lang][0])}</span><strong>${esc(s[lang][1])}</strong></div>`).join("");
  $("sections").innerHTML = data.sections.map(s =>
    `<article><h2>${esc(s[lang][0])}</h2><p>${esc(s[lang][1])}</p></article>`).join("");
  document.querySelectorAll(".flag").forEach(img => { img.src = data.flagUrl; img.alt = t.flag; });
  $("heroImg").hidden = !data.hero.file;
  if (data.hero.file) $("heroImg").src = imgUrl(data.hero.file, 1600);
  $("heroCredit").innerHTML = creditLink(data.hero);
}

function renderControls() {
  const t = data.ui[lang];
  const placeholder = lang === "az" ? "Canlı axtar (ad və ya elmi ad)..." : "Search species (name or scientific)...";
  const regBtns = ["all", ...data.regions].map(r =>
    `<button type="button" data-region="${esc(r)}" class="${r === region ? "active" : ""}">${esc(t[r])}</button>`).join("");
  const dangerBtns = ["all", "harmless", "venomous", "deadly"].map(d =>
    `<button type="button" data-danger="${esc(d)}" class="${d === dangerFilter ? "active" : ""}">${esc(t[d])}</button>`).join("");
      const nightLabel = lang === "az" ? "🌙 Gecə Ovçuları" : "🌙 Night Hunters";
  const nightBtn = `<button type="button" id="nightToggle" class="night-btn ${nightMode ? "active" : ""}">${nightLabel}</button>`;

  const mapHtml = typeof window.renderCountryMap === "function"
    ? window.renderCountryMap(countryId, region, t, lang)
    : "";

  $("filters").innerHTML = `
    ${mapHtml}
    <div class="filter-row">${regBtns}</div>
    <div class="filter-row">
      ${dangerBtns}
       ${nightBtn}
      <input type="search" id="speciesSearch" class="search-input" value="${esc(searchQuery)}" placeholder="${esc(placeholder)}">
    </div>`;
}

function renderCards() {
  const t = data.ui[lang];
  const q = searchQuery.trim().toLowerCase();

  $("grid").innerHTML = data.species.map((s, i) => {
    if (region !== "all" && !s.regions.includes(region)) return "";
    if (dangerFilter !== "all" && s.danger !== dangerFilter) return "";
        if (nightMode && !s.nocturnal) return "";

    if (q) {
      const hay = `${s.az.name} ${s.en.name} ${s.latin}`.toLowerCase();
      if (!hay.includes(q)) return "";
    }
    return `<button type="button" class="card" data-index="${i}">${media(s, 800, s[lang].name)}
      <div><span class="badge ${esc(s.danger)}">${esc(t[s.danger])}</span>
        <h3>${esc(s[lang].name)}</h3>
        <p>${esc(t[s.type])} | ${esc(s.regions.map(r => t[r]).join(", "))}</p>
        <p>${esc(s[lang].text)}</p></div></button>`;
  }).join("") || `<p>${esc(t.empty)}</p>`;
}

function sizeChart(s) {
  const t = data.ui[lang];
  const size = Number(s.heightOrLengthCm) || 100;
  const scale = 180 / Math.max(175, size);
  const human = Math.max(175 * scale, 18);
  const creature = Math.max(size * scale, 1);
  return `<h3>${esc(t.compare)}</h3>
    <svg class="compare" viewBox="0 0 300 230" role="img" aria-label="${esc(t.compare)}">
      <g class="human" transform="translate(${90 - 30 * human / 175} ${195 - human}) scale(${human / 175})">
        <circle cx="30" cy="14" r="13"/>
        <path d="M18 30h24q9 0 9 10v55h-9V55v120H32v-65h-4v65H18V55v40H9V40q0-10 9-10z"/>
      </g>
      <rect class="creature" x="185" y="${195 - creature}" width="50" height="${creature}"/>
      <text x="90" y="212">${esc(t.human)}</text><text x="90" y="226">175 cm</text>
      <text x="210" y="212">${esc(s[lang].name)}</text><text x="210" y="226">${size} cm</text>
    </svg>`;
}

function getSpeciesShareUrl(s) {
  const slug = slugify(s.en.name || s.latin);
  return `${location.origin}${location.pathname}#${countryId}/atlas/${slug}`;
}

function renderModal() {
  if (openIndex === null) return;
  const s = data.species[openIndex];
  if (!s) return;
  const t = data.ui[lang];
  const copyLabel = lang === "az" ? "🔗 Linki kopyala" : "🔗 Copy link";
  const watchLabel = lang === "az" ? "🎬 Nat Geo Wild-da izlə ↗" : "🎬 Watch on Nat Geo Wild ↗";
  const ytQuery = encodeURIComponent(`Nat Geo Wild ${s.en.name} ${s.latin}`);
    const ytUrl = "https://www.youtube." + "com/results?search_query=" + ytQuery;
      const playText = lang === "az" ? "🔊 Səsini dinlə" : "🔊 Listen to call";
  const stopText = lang === "az" ? "⏹ Dayandır" : "⏹ Stop audio";
  const audioBtn = s.audio
    ? `<button type="button" id="bioAudioBtn" class="btn-audio">${esc(playText)}</button>`
    : "";


  const rows = [
    ["latin", `<em>${esc(s.latin)}</em>`],
    ...["size", "diet", "areas", "safety"].map(k => [k, esc(s[lang][k])])
  ];
  $("modalBody").innerHTML = `${media(s, 1000, s[lang].name)}
    <div>
      <div class="modal-top">
        <span class="badge ${esc(s.danger)}">${esc(t[s.danger])}</span>
        <button type="button" id="copySpeciesLink" class="copy-btn">${esc(copyLabel)}</button>
      </div>
      <h2>${esc(s[lang].name)}</h2>
      <dl>${rows.map(([k, v]) => `<dt>${esc(t[k])}</dt><dd>${v}</dd>`).join("")}</dl>
      <div class="aid"><h3>${esc(t.aid)}</h3><p>${esc(s.firstAid[lang])}</p></div>
      ${sizeChart(s)}
      <div class="modal-actions">
         ${audioBtn}
        <a href="${ytUrl}" target="_blank" rel="noopener noreferrer" class="btn-natgeo">${esc(watchLabel)}</a>
      </div>
      <p class="credit">${creditLink(s)}</p>
    </div>`;

  const copyBtn = $("copySpeciesLink");
  if (copyBtn) {
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(getSpeciesShareUrl(s));
        copyBtn.textContent = lang === "az" ? "✓ Kopyalandı!" : "✓ Copied!";
      } catch (_) {}
    };
  }
    const bioBtn = $("bioAudioBtn");
  if (bioBtn && s.audio) {
    bioBtn.onclick = () => {
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
        bioBtn.textContent = playText;
        bioBtn.classList.remove("playing");
        return;
      }
      activeAudio = new Audio(audioUrl(s.audio));
      bioBtn.textContent = stopText;
      bioBtn.classList.add("playing");
      activeAudio.play().catch(() => {
        bioBtn.textContent = playText;
        bioBtn.classList.remove("playing");
        activeAudio = null;
      });
      activeAudio.onended = () => {
        bioBtn.textContent = playText;
        bioBtn.classList.remove("playing");
        activeAudio = null;
      };
    };
  }

}
function renderArrival() {
  const t = data.ui[lang];
  let total = 0, done = 0;
  const steps = data.arrival[lang].map(([time, title, items], i) => {
    let complete = true;
    const list = items.map((item, j) => {
      const key = `check-${countryId}-${i}-${j}`;
      const checked = localStorage.getItem(key) === "1";
      total++;
      if (checked) done++; else complete = false;
      return `<label><input type="checkbox" data-key="${esc(key)}" ${checked ? "checked" : ""}><span>${esc(item)}</span></label>`;
    }).join("");
    return `<li class="${complete ? "done" : ""}"><small>${esc(time)}</small><h3>${esc(title)}</h3>${list}</li>`;
  }).join("");
  $("arrivalBox").innerHTML = `<h2>${esc(data.arrival.airport)}</h2><p>${esc(t.done)}: ${done}/${total}</p><ol class="timeline">${steps}</ol>`;
}

function renderAll() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = data.ui[lang][el.dataset.i18n]; });
  renderCountries();
  renderProfile();
  renderControls();
  renderCards();
  renderModal();
  renderArrival();
  if (typeof renderQuiz === "function") renderQuiz();
}

function parseHash() {
  const raw = location.hash.slice(1);
  if (!raw) return { country: null, view: "profile", slug: null };
  const parts = raw.split("/").filter(Boolean);
  const validViews = ["profile", "atlas", "quiz", "arrival"];

  if (validViews.includes(parts[0])) {
    return { country: null, view: parts[0], slug: parts[1] || null };
  }
  return {
    country: parts[0] || null,
    view: validViews.includes(parts[1]) ? parts[1] : "profile",
    slug: parts[2] || null
  };
}

async function handleRoute() {
  const route = parseHash();
  if (route.country && route.country !== countryId && shared?.countries?.some(c => c.id === route.country)) {
    await loadCountry(route.country, false);
  }
  document.querySelectorAll(".view").forEach(v => { v.hidden = v.id !== route.view; });
  document.querySelectorAll("[data-view]").forEach(a => a.classList.toggle("active", a.dataset.view === route.view));

  if (route.view === "atlas" && route.slug && data?.species) {
    const idx = data.species.findIndex(s =>
      slugify(s.en.name) === route.slug || slugify(s.az.name) === route.slug || slugify(s.latin) === route.slug
    );
    if (idx !== -1) {
      openIndex = idx;
      renderModal();
      if (!$("modal").open) $("modal").showModal();
    }
  } else if ($("modal").open && !route.slug) {
    $("modal").close();
  }
  window.scrollTo({ top: 0 });
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function loadCountry(id, updateHash = true) {
  const token = ++loadId;
  const country = shared.countries.find(c => c.id === id) || shared.countries[0];
  const next = await loadJson(`data/${country.id}.json`);
  if (token !== loadId) return;
  next.ui = { az: { ...shared.ui.az, ...next.ui.az }, en: { ...shared.ui.en, ...next.ui.en } };
  next.flagUrl = country.flagUrl;
  data = next;
  countryId = country.id;
  localStorage.setItem("country", countryId);
  region = "all";
  dangerFilter = "all";
  searchQuery = "";
   nightMode = false;
  document.body.classList.remove("night-vision");
  openIndex = null;
  if (typeof timerId !== "undefined") clearInterval(timerId);
  if (typeof newSim === "function") {
    sim = newSim("intro");
    simData = data.sim;
  }
  renderAll();
  if (updateHash && location.hash.includes("/")) {
    history.replaceState(null, "", `#${countryId}/profile`);
  }
}

function fail(err) {
  console.error(err);
  alert("Məlumat yüklənmədi / Could not load data: " + err.message);
}

async function init() {
  try {
    shared = await loadJson("data/countries.json");
    const route = parseHash();
    const initialCountry = (route.country && shared.countries.some(c => c.id === route.country))
      ? route.country
      : countryId;
    await loadCountry(initialCountry, false);
  } catch (err) {
    return fail(err);
  }

  $("countries").addEventListener("click", e => {
    const btn = e.target.closest("[data-country]");
    if (btn) loadCountry(btn.dataset.country).catch(fail);
  });

  $("langBtn").addEventListener("click", () => {
    lang = lang === "az" ? "en" : "az";
    localStorage.setItem("lang", lang);
    renderAll();
  });

  $("filters").addEventListener("input", e => {
    if (e.target.id === "speciesSearch") {
      searchQuery = e.target.value;
      renderCards();
    }
  });

  $("filters").addEventListener("click", e => {
        if (e.target.id === "nightToggle") {
      nightMode = !nightMode;
      document.body.classList.toggle("night-vision", nightMode);
      renderControls();
      renderCards();
      return;
    }

    const mapZone = e.target.closest("[data-map-region]");
    if (mapZone) {
      const target = mapZone.dataset.mapRegion;
      region = (region === target) ? "all" : target;
      renderControls();
      renderCards();
      return;
    }
    const regBtn = e.target.closest("[data-region]");
    if (regBtn) {
      region = regBtn.dataset.region;
      renderControls();
      renderCards();
      return;
    }
    const dangerBtn = e.target.closest("[data-danger]");
    if (dangerBtn) {
      dangerFilter = dangerBtn.dataset.danger;
      renderControls();
      renderCards();
    }
  });

  $("grid").addEventListener("click", e => {
    const card = e.target.closest("[data-index]");
    if (!card) return;
    openIndex = Number(card.dataset.index);
    const s = data.species[openIndex];
    renderModal();
    $("modal").showModal();
    history.replaceState(null, "", `#${countryId}/atlas/${slugify(s.en.name)}`);
  });

  $("arrivalBox").addEventListener("change", e => {
    localStorage.setItem(e.target.dataset.key, e.target.checked ? "1" : "0");
    renderArrival();
  });

  $("quizBox").addEventListener("click", handleQuiz);
  $("closeBtn").addEventListener("click", () => $("modal").close());
  $("modal").addEventListener("close", () => {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    openIndex = null;
    if (location.hash.includes("/atlas/")) {
      history.replaceState(null, "", "#atlas");
    }
  });


  window.addEventListener("hashchange", () => handleRoute().catch(fail));
  await handleRoute();
}

window.addEventListener("DOMContentLoaded", init);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js");
}
