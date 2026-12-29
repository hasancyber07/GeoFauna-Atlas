# 🌍 GeoFauna Atlas

**Interactive World Nature, Wildlife & Survival Platform (AZ / EN)**  
🔗 **Live Demo:** [geofauna-atlas.pages.dev](https://pages.dev)

GeoFauna Atlas is a fast, lightweight, framework-free interactive nature encyclopedia and field guide inspired by wildlife documentaries. Unlike traditional text-heavy encyclopedias, it combines visual species profiles, size comparisons, offline travel checklists, and a decision-based survival simulator.

---

## ✨ Key Features

* **Multi-Country Dynamic Architecture:** Powered by modular JSON data files (`data/countries.json`, `data/australia.json`, `data/azerbaijan.json`) with instant bilingual switching (**Azerbaijani / English**).
* **Flora & Fauna Explorer:**
  * Filter species by **region** and **danger level** (*Harmless*, *Venomous*, *Very Dangerous*).
  * Real-time **search** across Azerbaijani, English, and Latin scientific names.
  * Detailed modal view with **human-to-creature SVG size comparison** and **112 / First Aid** emergency instructions.
* **Shareable Deep Links:** Direct URL routing (e.g., `#azerbaijan/atlas/caucasian-leopard`) with a one-click **Copy Link** button inside every species modal.
* **Survival Simulator:** Time-pressured wildlife encounter scenarios featuring live **Health (HP)**, **Heart Rate (BPM)** tracking, Web Audio API sound cues, and biological feedback.
* **Arrival Guide (Offline Checklist):** Step-by-step airport-to-city survival and safety checklist saved locally via `localStorage`.
* **Progressive Web App (PWA):** Installable on mobile and desktop devices with Service Worker (`sw.js`) caching for offline access in remote areas.

---

## 🛡️ Security Hardening (`D` → `A+`)

The application was audited and hardened against common client-side web vulnerabilities, upgrading its **SecurityHeaders.com** grade from **D** to **A+**:

| Security Control | Implementation | Purpose |
| :--- | :--- | :--- |
| **Content Security Policy (CSP)** | Strict `default-src 'self'`, zero `'unsafe-inline'` scripts or styles | Mitigates Cross-Site Scripting (XSS) and unauthorized resource loading |
| **DOM XSS Sanitization** | Custom `esc()` HTML entity encoder across all dynamic renders | Prevents HTML injection from data sources |
| **Clickjacking Protection** | `X-Frame-Options: DENY` & `frame-ancestors 'none'` | Blocks embedding inside malicious iframes |
| **Transport Security** | `Strict-Transport-Security` (HSTS preload, 1 year) | Enforces HTTPS connections |
| **MIME & Referrer Control** | `X-Content-Type-Options: nosniff`, `strict-origin-when-cross-origin` | Prevents MIME-sniffing and referrer leakage |
| **Permissions Policy** | Disabled unused browser APIs (`camera`, `microphone`, `geolocation`, `payment`) | Reduces browser attack surface |

*(Tip: You can add your before/after `SecurityHeaders.com` screenshots to a `docs/` folder and link them here!)*

---

## 📂 Project Structure

```text
GeoFauna-Atlas/
├── index.html          # Main semantic layout & modal dialog
├── style.css           # Core responsive dark-nature UI theme
├── sim.css             # Survival Simulator HUD & scene styles
├── script.js           # Dynamic JSON loader, search/filters, deep routing & XSS sanitization
├── sim.js              # Interactive simulator engine & Web Audio synthesizer
├── manifest.json       # PWA web app manifest
├── sw.js               # Service Worker for offline asset caching
├── _headers            # Cloudflare Pages HTTP security & CSP headers
└── data/
    ├── countries.json  # Country registry & shared UI translations
    ├── australia.json  # Australia profile, wildlife, simulator & arrival data
    └── azerbaijan.json # Azerbaijan profile, wildlife, simulator & arrival data
```

---

## 🚀 Roadmap

* [x] **v5:** Multi-country JSON architecture & Survival Simulator
* [x] **v6:** Security Hardening (`A+` CSP/Headers, XSS sanitization) & Offline PWA
* [x] **v7:** Real-time species search, danger-level filtering & shareable deep links
* [ ] **v8:** Interactive SVG country region maps & additional countries (Brazil, Madagascar)

---

## 🛠️ Tech Stack

* **Frontend:** Vanilla HTML5, CSS3, ES6+ JavaScript (Zero external frameworks)
* **APIs:** Web Audio API, Service Worker API, Clipboard API, Wikimedia Commons Media
* **Hosting & Edge Security:** Cloudflare Pages
