const $ = id => document.getElementById(id);
const imgUrl = (file, width = 800) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
const media = (item, width, alt) => item.file
  ? `<img src="${imgUrl(item.file, width)}" alt="${alt}" loading="lazy">`
  : `<div class="noimg">${data.ui[lang].noPhoto}</div>`;
const creditLink = item => item.file
  ? `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(item.file)}" target="_blank" rel="noopener">${data.ui[lang].photo}: ${item.credit}</a>`
  : "";

let data, shared;
let lang = localStorage.getItem("lang") === "en" ? "en" : "az";
let countryId = localStorage.getItem("country") || "australia";
let region = "all";
let openIndex = null;
let loadId = 0;

function renderCountries() {
  $("countries").innerHTML = shared.countries.map(c =>
    `<button type="button" data-country="${c.id}" class="${c.id === countryId ? "active" : ""}">
      <img src="${c.flagUrl}" alt="">${c[lang].name}</button>`).join("");
}

function renderProfile() {
  const t = data.ui[lang];
  $("stats").innerHTML = `<div><span>${t.flag}</span><img class="flag flag-large" alt=""></div>` +
    data.stats.map(s => `<div><span>${s[lang][0]}</span><strong>${s[lang][1]}</strong></div>`).join("");
  $("sections").innerHTML = data.sections.map(s =>
    `<article><h2>${s[lang][0]}</h2><p>${s[lang][1]}</p></article>`).join("");
  document.querySelectorAll(".flag").forEach(img => { img.src = data.flagUrl; img.alt = t.flag; });
  $("heroImg").hidden = !data.hero.file;
  if (data.hero.file) $("heroImg").src = imgUrl(data.hero.file, 1600);
  $("heroCredit").innerHTML = creditLink(data.hero);
}

function renderCards() {
  const t = data.ui[lang];
  $("filters").innerHTML = ["all", ...data.regions].map(r =>
    `<button type="button" data-region="${r}" class="${r === region ? "active" : ""}">${t[r]}</button>`).join("");
  $("grid").innerHTML = data.species.map((s, i) => {
    if (region !== "all" && !s.regions.includes(region)) return "";
    return `<button type="button" class="card" data-index="${i}">${media(s, 800, s[lang].name)}
      <div><span class="badge ${s.danger}">${t[s.danger]}</span>
        <h3>${s[lang].name}</h3>
        <p>${t[s.type]} | ${s.regions.map(r => t[r]).join(", ")}</p>
        <p>${s[lang].text}</p></div></button>`;
  }).join("") || `<p>${t.empty}</p>`;
}

function sizeChart(s) {
  const t = data.ui[lang];
  const size = s.heightOrLengthCm;
  const scale = 180 / Math.max(175, size);
  const human = 175 * scale;
  const creature = Math.max(size * scale, 1);
  return `<h3>${t.compare}</h3>
    <svg class="compare" viewBox="0 0 300 230" role="img" aria-label="${t.compare}">
      <g class="human" transform="translate(${90 - 30 * human / 175} ${195 - human}) scale(${human / 175})">
        <circle cx="30" cy="14" r="13"/>
        <path d="M18 30h24q9 0 9 10v55h-9V55v120H32v-65h-4v65H18V55v40H9V40q0-10 9-10z"/>
      </g>
      <rect class="creature" x="185" y="${195 - creature}" width="50" height="${creature}"/>
      <text x="90" y="212">${t.human}</text><text x="90" y="226">175 cm</text>
      <text x="210" y="212">${s[lang].name}</text><text x="210" y="226">${size} cm</text>
    </svg>`;
}

function renderModal() {
  if (openIndex === null) return;
  const s = data.species[openIndex];
  const t = data.ui[lang];
  const rows = [["latin", `<em>${s.latin}</em>`], ...["size", "diet", "areas", "safety"].map(k => [k, s[lang][k]])];
  $("modalBody").innerHTML = `${media(s, 1000, s[lang].name)}
    <div><span class="badge ${s.danger}">${t[s.danger]}</span><h2>${s[lang].name}</h2>
      <dl>${rows.map(([k, v]) => `<dt>${t[k]}</dt><dd>${v}</dd>`).join("")}</dl>
      <div class="aid"><h3>${t.aid}</h3><p>${s.firstAid[lang]}</p></div>
      ${sizeChart(s)}<p class="credit">${creditLink(s)}</p></div>`;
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
      return `<label><input type="checkbox" data-key="${key}" ${checked ? "checked" : ""}><span>${item}</span></label>`;
    }).join("");
    return `<li class="${complete ? "done" : ""}"><small>${time}</small><h3>${title}</h3>${list}</li>`;
  }).join("");
  $("arrivalBox").innerHTML = `<h2>${data.arrival.airport}</h2><p>${t.done}: ${done}/${total}</p><ol class="timeline">${steps}</ol>`;
}

function renderAll() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = data.ui[lang][el.dataset.i18n]; });
  renderCountries();
  renderProfile();
  renderCards();
  renderModal();
  renderArrival();
  renderQuiz();
}

function showView() {
  const hash = location.hash.slice(1);
  const view = ["atlas", "quiz", "arrival"].includes(hash) ? hash : "profile";
  document.querySelectorAll(".view").forEach(v => { v.hidden = v.id !== view; });
  document.querySelectorAll("[data-view]").forEach(a => a.classList.toggle("active", a.dataset.view === view));
  window.scrollTo({ top: 0 });
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function loadCountry(id) {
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
  openIndex = null;
  clearInterval(timerId);
  sim = newSim("intro");
  simData = data.sim;
  renderAll();
}

function fail(err) {
  console.error(err);
  alert("Məlumat yüklənmədi / Could not load data: " + err.message);
}

async function init() {
  try {
    shared = await loadJson("data/countries.json");
    await loadCountry(countryId);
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
  $("filters").addEventListener("click", e => {
    const btn = e.target.closest("[data-region]");
    if (btn) { region = btn.dataset.region; renderCards(); }
  });
  $("grid").addEventListener("click", e => {
    const card = e.target.closest("[data-index]");
    if (!card) return;
    openIndex = Number(card.dataset.index);
    renderModal();
    $("modal").showModal();
  });
  $("arrivalBox").addEventListener("change", e => {
    localStorage.setItem(e.target.dataset.key, e.target.checked ? "1" : "0");
    renderArrival();
  });
  $("quizBox").addEventListener("click", handleQuiz);
  $("closeBtn").addEventListener("click", () => $("modal").close());
  $("modal").addEventListener("close", () => { openIndex = null; });
  window.addEventListener("hashchange", showView);
  showView();
}

window.addEventListener("DOMContentLoaded", init);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js");
}
