import sys
import json
import os
import re
import urllib.request
import urllib.parse

HEADERS = {"User-Agent": "GeoFaunaAtlasBuilder/1.0 (https://pages.dev)"}

WIKI_API = "https://commons." + "wikimedia.org/w/api.php"
EN_WIKI_REST = "https://en." + "wikipedia.org/api/rest_v1/page/summary/"
GBIF_API = "https://api." + "gbif.org/v1/"

COUNTRY_CODES = {
    "japan": ("JP", "Japan", "Yaponiya", "Tokyo", "Tokio", "JPY", "Japanese"),
    "kenya": ("KE", "Kenya", "Keniya", "Nairobi", "Nayrobi", "KES", "Swahili, English"),
    "canada": ("CA", "Canada", "Kanada", "Ottawa", "Ottava", "CAD", "English, French"),
    "india": ("IN", "India", "Hindistan", "New Delhi", "Yeni Dehli", "INR", "Hindi, English"),
    "madagascar": ("MG", "Madagascar", "Madaqaskar", "Antananarivo", "Antananarivo", "MGA", "Malagasy, French"),
    "south africa": ("ZA", "South Africa", "Cənubi Afrika", "Pretoria", "Pretoriya", "ZAR", "English, Zulu, Xhosa"),
    "indonesia": ("ID", "Indonesia", "İndoneziya", "Jakarta", "Cakarta", "IDR", "Indonesian"),
    "peru": ("PE", "Peru", "Peru", "Lima", "Lima", "PEN", "Spanish"),
    "norway": ("NO", "Norway", "Norveç", "Oslo", "Oslo", "NOK", "Norwegian"),
    "egypt": ("EG", "Egypt", "Misir", "Cairo", "Qahirə", "EGP", "Arabic")
}

def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))

def slugify(text):
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")

def find_commons_image(query):
    q = urllib.parse.quote(f"{query} filetype:bitmap")
    url = (
        f"{WIKI_API}?action=query&generator=search&gsrsearch={q}"
        "&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=size&format=json"
    )
    try:
        data = fetch_json(url)
        pages = data.get("query", {}).get("pages", {}).values()
        for p in sorted(pages, key=lambda x: x.get("index", 99)):
            title = p.get("title", "")
            if title.startswith("File:") and title.lower().endswith((".jpg", ".jpeg", ".png")):
                info = p.get("imageinfo", [{}])[0]
                if info.get("width", 0) >= 600:
                    return title.replace("File:", "", 1)
    except Exception:
        pass
    return ""

def get_species_details(latin_name):
    wiki_q = urllib.parse.quote(latin_name.replace(" ", "_"))
    try:
        w = fetch_json(f"{EN_WIKI_REST}{wiki_q}")
        common_en = w.get("title", latin_name)
        desc_en = (w.get("extract", "") or "").split(".")[0] + "."
        img_file = ""
        if w.get("originalimage", {}).get("source"):
            src = urllib.parse.unquote(w["originalimage"]["source"])
            if "/commons/" in src:
                img_file = src.split("/")[-1]
        if not img_file:
            img_file = find_commons_image(latin_name)
        if not img_file:
            return None
        return common_en, desc_en, img_file
    except Exception:
        return None
def build_country(country_query, continent):
    key = country_query.strip().lower()
    if key not in COUNTRY_CODES:
        print(f"❌ '{country_query}' siyahıda yoxdur. Mövcud ölkələr: {', '.join(COUNTRY_CODES.keys())}")
        return

    cca2_up, name_en, name_az, cap_en, cap_az, currencies, languages = COUNTRY_CODES[key]
    cca2 = cca2_up.lower()
    cid = slugify(name_en)
    flag_url = "https://flagcdn." + f"com/{cca2}.svg"
    print(f"🔍 '{name_az} ({name_en})' üzrə məlumatlar toplanır...")

    w_country = fetch_json(f"{EN_WIKI_REST}{urllib.parse.quote(name_en)}")
    intro_en = (w_country.get("extract", "") or f"Nature and biodiversity of {name_en}.").split(".")[0] + "."

    print("🖼️ Arxa fon şəkli axtarılır...")
    hero_file = find_commons_image(f"{name_en} landscape nature")

    print("🐾 GBIF və Wikipedia-dan fauna/flora siyahısı çəkilir...")
    occ_url = f"{GBIF_API}occurrence/search?country={cca2_up}"
    gbif_fauna = fetch_json(f"{occ_url}&kingdomKey=1&facet=speciesKey&facetLimit=15&limit=0")
    gbif_flora = fetch_json(f"{occ_url}&kingdomKey=6&facet=speciesKey&facetLimit=6&limit=0")

    species_list = []
    candidates = [(x["name"], "fauna") for x in gbif_fauna.get("facets", [{}])[0].get("counts", [])] + \
                 [(x["name"], "flora") for x in gbif_flora.get("facets", [{}])[0].get("counts", [])]

    for sp_key, sp_type in candidates:
        if len(species_list) >= 6:
            break
        if sp_type == "flora" and sum(1 for s in species_list if s["type"] == "flora") >= 1:
            continue
        try:
            sp_info = fetch_json(f"{GBIF_API}species/{sp_key}")
            latin = sp_info.get("canonicalName")
            if not latin or len(latin.split()) < 2:
                continue
            details = get_species_details(latin)
            if not details:
                continue
            common_en, desc_en, img_file = details
            species_list.append({
                "type": sp_type,
                "danger": "harmless",
                "regions": ["north", "south"],
                "latin": latin,
                "file": img_file,
                "credit": "Wikimedia Commons",
                "az": {
                    "name": common_en,
                    "text": desc_en,
                    "size": "Məlumat yenilənir",
                    "diet": "Təbii ekosistem qidası",
                    "areas": name_az,
                    "safety": "Vəhşi təbiətə məsafədən baxın və toxunmayın."
                },
                "en": {
                    "name": common_en,
                    "text": desc_en,
                    "size": "Data pending",
                    "diet": "Natural ecosystem diet",
                    "areas": name_en,
                    "safety": "Observe wildlife from a safe distance and do not touch."
                },
                "heightOrLengthCm": 100,
                "firstAid": {
                    "az": "Təhlükəli halda yerli təcili yardım xidmətinə müraciət edin.",
                    "en": "In case of emergency, contact local emergency services."
                }
            })
            print(f"  ✓ Əlavə edildi: {common_en} ({latin})")
        except Exception:
            continue

    country_data = {
        "ui": {
            "az": {
                "tabProfile": "Ölkə Profili", "tabAtlas": "Flora və Fauna", "title": name_az,
                "flag": "Bayraq", "intro": f"{name_az} təbiəti və biomüxtəlifliyi.",
                "cta": f"{name_az} Flora və Faunasını Kəşf Et →",
                "all": "Hamısı", "north": "Şimal bölgəsi", "south": "Cənub bölgəsi",
                "fauna": "Fauna", "flora": "Flora", "harmless": "Zərərsiz",
                "venomous": "Zəhərli", "deadly": "Çox təhlükəli", "latin": "Elmi adı",
                "size": "Ölçüsü/çəkisi", "diet": "Qidalanması", "areas": "Yaşadığı ərazilər",
                "safety": "Təhlükəsizlik tövsiyəsi", "photo": "Foto",
                "empty": "Bu bölgə üzrə məlumat yoxdur.", "close": "Bağla"
            },
            "en": {
                "tabProfile": "Country Profile", "tabAtlas": "Flora and Fauna", "title": name_en,
                "flag": "Flag", "intro": intro_en,
                "cta": f"Explore {name_en}'s Flora and Fauna →",
                "all": "All", "north": "Northern Region", "south": "Southern Region",
                "fauna": "Fauna", "flora": "Flora", "harmless": "Harmless",
                "venomous": "Venomous", "deadly": "Very dangerous", "latin": "Scientific name",
                "size": "Size/weight", "diet": "Diet", "areas": "Where it lives",
                "safety": "Safety advice", "photo": "Photo",
                "empty": "No entries for this region.", "close": "Close"
            }
        },
        "flagUrl": flag_url,
        "hero": {"file": hero_file, "credit": "Wikimedia Commons"},
        "stats": [
            {"az": ["Paytaxt", cap_az], "en": ["Capital", cap_en]},
            {"az": ["Valyuta", currencies], "en": ["Currency", currencies]},
            {"az": ["Rəsmi dil", languages], "en": ["Official language", languages]}
        ],
        "sections": [
            {
                "az": ["Coğrafiya və təbiət", f"{name_az} özünəməxsus iqlim qurşaqları və zəngin ekosistemi ilə seçilir."],
                "en": ["Geography and nature", intro_en]
            }
        ],
        "species": species_list,
        "regions": ["north", "south"],
        "sim": {
            "ui": {
                "az": {
                    "title": "Sağqalma Simulyatoru", "intro": "Təbiətdə kritik qərar anı. 12 saniyən var.",
                    "start": "Simulyasiyaya başla", "hp": "Can", "pulse": "Nəbz", "time": "Vaxt",
                    "frozen": "Vaxt bitdi!", "next": "Davam et", "finish": "Nəticəni gör",
                    "again": "Yenidən cəhd et", "dead": "Məğlub oldun", "soundOn": "Səsi aç",
                    "soundOff": "Səsi bağla", "ranks": ["Təcrübəsiz", "Ehtiyatlı Səyyah", "Peşəkar Bələdçi"]
                },
                "en": {
                    "title": "Survival Simulator", "intro": "Critical decision in the wild. You have 12 seconds.",
                    "start": "Start simulation", "hp": "Health", "pulse": "Pulse", "time": "Time",
                    "frozen": "Time ran out!", "next": "Continue", "finish": "See result",
                    "again": "Try again", "dead": "Defeated", "soundOn": "Sound on",
                    "soundOff": "Sound off", "ranks": ["Beginner", "Cautious Traveler", "Expert Guide"]
                }
            },
            "scenes": [
                {
                    "file": hero_file,
                    "answer": 1,
                    "az": {
                        "text": f"{name_az} təbiətində cığırdan kənara çıxırsan və hava qəfil pisləşir...",
                        "options": [
                            ["Tələsik naməlum istiqamətə qaçıram", "İstiqaməti tam itirirsən."],
                            ["Olduğum yerdə qalıb əsas cığırı müəyyənləşdirirəm", "Doğru qərar! Təhlükəsiz şəkildə geri qayıdırsan."],
                            ["Gecəni açıq sahədə keçirirəm", "Soyuq və külək təhlükə yaradır."]
                        ]
                    },
                    "en": {
                        "text": f"You step off the trail in {name_en} as weather suddenly worsens...",
                        "options": [
                            ["Rush blindly in an unknown direction", "You lose orientation completely."],
                            ["Stay put and locate the main trail marker", "Good choice! You safely find your way back."],
                            ["Wait exposed in the open", "Wind and cold pose a serious risk."]
                        ]
                    }
                }
            ]
        },
        "arrival": {
            "airport": f"{cap_en} International Airport",
            "az": [["İlk gün", "Qızıl qaydalar", ["Yerli təcili yardım nömrələrini qeyd edin", "Milli parklarda yalnız icazəli cığırlarla hərəkət edin"]]],
            "en": [["Day one", "Golden rules", ["Save local emergency numbers", "Stay on marked trails inside national parks"]]]
        }
    }

    os.makedirs("data", exist_ok=True)
    out_path = f"data/{cid}.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(country_data, f, ensure_ascii=False, indent=2)

    c_path = "data/countries.json"
    if os.path.exists(c_path):
        with open(c_path, "r", encoding="utf-8") as f:
            reg = json.load(f)
        if not any(c["id"] == cid for c in reg["countries"]):
            reg["countries"].append({
                "id": cid, "continent": continent, "flagUrl": flag_url,
                "az": {"name": name_az}, "en": {"name": name_en}
            })
            with open(c_path, "w", encoding="utf-8") as f:
                json.dump(reg, f, ensure_ascii=False, indent=2)

    if os.path.exists("sw.js"):
        with open("sw.js", "r", encoding="utf-8") as f:
            sw_txt = f.read()
        asset_entry = f'"/data/{cid}.json"'
        if asset_entry not in sw_txt:
            sw_txt = sw_txt.replace('"/map.js"', f'{asset_entry},\n  "/map.js"')
            with open("sw.js", "w", encoding="utf-8") as f:
                f.write(sw_txt)

    print(f"✅ Hazırdır! {out_path} yaradıldı və menyuya qoşuldu.")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("İstifadə: python add_country.py <olke_adi> <qite>")
        print("Qitələr: eurasia | africa | south_america | north_america | oceania")
    else:
        build_country(sys.argv[1], sys.argv[2])
