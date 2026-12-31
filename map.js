const COUNTRY_MAPS = {
  azerbaijan: {
    viewBox: "0 0 520 340",
    zones: [
      {
        id: "caucasus",
        d: "M 55,65 Q 190,25 345,75 L 330,130 Q 185,95 65,125 Z",
        lx: 195, ly: 82
      },
      {
        id: "steppe",
        d: "M 65,125 Q 185,95 330,130 L 345,225 Q 200,240 85,195 Z",
        lx: 205, ly: 175
      },
      {
        id: "caspian",
        d: "M 345,75 Q 435,90 455,185 Q 445,275 375,310 L 335,285 Q 365,205 330,130 Z",
        lx: 400, ly: 195
      },
      {
        id: "talysh",
        d: "M 265,235 L 345,225 L 375,310 Q 315,325 265,295 Z",
        lx: 318, ly: 278
      }
    ]
  },
  australia: {
    viewBox: "0 0 520 360",
    zones: [
      {
        id: "tropical",
        d: "M 135,55 Q 260,30 375,65 L 365,130 Q 255,105 125,120 Z",
        lx: 255, ly: 85
      },
      {
        id: "desert",
        d: "M 105,120 Q 255,105 365,130 L 360,245 Q 230,255 100,235 Z",
        lx: 235, ly: 185
      },
      {
        id: "victoria",
        d: "M 275,245 L 405,235 L 390,305 Q 320,315 275,285 Z",
        lx: 340, ly: 275
      },
      {
        id: "coast",
        d: "M 75,110 L 105,120 L 100,235 L 275,245 L 275,285 Q 150,295 65,250 Z M 375,65 L 435,145 L 415,255 L 365,245 L 365,130 Z",
        lx: 135, ly: 268
      }
    ]
  },
  brazil: {
    viewBox: "0 0 520 360",
    zones: [
      {
        id: "amazon",
        d: "M 75,85 Q 195,45 315,90 L 295,180 Q 185,170 85,155 Z",
        lx: 190, ly: 125
      },
      {
        id: "pantanal",
        d: "M 135,165 L 235,175 L 225,260 Q 160,255 135,220 Z",
        lx: 185, ly: 215
      },
      {
        id: "cerrado",
        d: "M 235,175 L 345,145 L 355,245 L 225,260 Z",
        lx: 290, ly: 205
      },
      {
        id: "atlantic",
        d: "M 315,90 Q 425,115 445,185 Q 410,275 310,320 L 265,295 L 355,245 L 345,145 Z",
        lx: 385, ly: 210
      }
      
    ]
  },
    namibia: {
    viewBox: "0 0 520 360",
    zones: [
      { id: "skeleton", d: "M 95,55 L 155,55 L 195,185 L 145,195 Z", lx: 142, ly: 125 },
      { id: "etosha", d: "M 155,55 L 395,55 L 385,135 L 175,135 Z", lx: 275, ly: 95 },
      { id: "namib", d: "M 145,195 L 195,185 L 245,320 L 185,325 Z", lx: 195, ly: 255 },
      { id: "kalahari", d: "M 175,135 L 345,135 L 345,315 L 245,320 L 195,185 Z", lx: 270, ly: 225 }
    ]
  },
    japan: {
    viewBox: "0 0 520 360",
    zones: [
      { id: "hokkaido", d: "M 325,35 Q 410,25 435,85 L 365,115 L 315,85 Z", lx: 375, ly: 72 },
      { id: "honshu", d: "M 145,215 Q 245,195 315,120 L 345,140 Q 285,245 155,255 Z", lx: 255, ly: 195 },
      { id: "coast", d: "M 155,255 Q 285,245 345,140 L 370,165 Q 315,275 165,280 Z", lx: 295, ly: 245 },
      { id: "okinawa", d: "M 75,285 L 135,285 L 135,330 L 75,330 Z", lx: 105, ly: 308 }
    ]
  }


  
};


window.renderCountryMap = function (countryId, activeRegion, ui, lang) {
  const cfg = COUNTRY_MAPS[countryId];
  if (!cfg) return "";

  const hint = lang === "az"
    ? "🗺️ Bölgəyə klikləyərək canlıları süzün (yenidən kliklədikdə hamısı açılır)"
    : "🗺️ Click a region to filter wildlife (click again to reset)";

  const paths = cfg.zones.map((z) => {
    const isActive = activeRegion === z.id;
    const label = ui[z.id] || z.id;
    return `
      <g class="map-zone ${isActive ? "active" : ""}" data-map-region="${z.id}" role="button" tabindex="0">
        <path d="${z.d}"></path>
        <text x="${z.lx}" y="${z.ly}">${label}</text>
      </g>
    `;
  }).join("");

  return `
    <div class="map-card">
      <div class="map-head">
        <span>${hint}</span>
        ${activeRegion !== "all" ? `<button type="button" class="copy-btn" data-map-region="all">${ui.all}</button>` : ""}
      </div>
      <svg class="region-map" viewBox="${cfg.viewBox}" role="img" aria-label="Interactive region map">
        ${paths}
      </svg>
    </div>
  `;
};
