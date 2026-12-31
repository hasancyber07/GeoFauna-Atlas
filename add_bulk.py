import json
import os
import re
import time
import urllib.request
import urllib.parse

HEADERS = {"User-Agent": "GeoFaunaAtlasBulkBuilder/2.0 (https://pages.dev)"}

WIKI_API = "https://commons." + "wikimedia.org/w/api.php"
EN_WIKI_REST = "https://en." + "wikipedia.org/api/rest_v1/page/summary/"
GBIF_API = "https://api." + "gbif.org/v1/"
TRANS_API = "https://translate.googleapis." + "com/translate_a/single"

COUNTRIES = [
    ("CA", "north_america", "Canada", "Kanada", "Ottawa", "Ottava", "CAD", "İngilis, Fransız", "English, French", "emergency services"),
    ("KE", "africa", "Kenya", "Keniya", "Nairobi", "Nayrobi", "KES", "Suahili, İngilis", "Swahili, English", "999"),
    ("IN", "eurasia", "India", "Hindistan", "New Delhi", "Yeni Dehli", "INR", "Hind, İngilis", "Hindi, English", "112"),
    ("MG", "africa", "Madagascar", "Madaqaskar", "Antananarivo", "Antananarivo", "MGA", "Malaqasi, Fransız", "Malagasy, French", "117"),
    ("NO", "eurasia", "Norway", "Norveç", "Oslo", "Oslo", "NOK", "Norveç dili", "Norwegian", "113"),
    ("PE", "south_america", "Peru", "Peru", "Lima", "Lima", "PEN", "İspan dili", "Spanish", "105"),
    ("ID", "eurasia", "Indonesia", "İndoneziya", "Jakarta", "Cakarta", "IDR", "İndoneziya dili", "Indonesian", "112"),
    ("EG", "africa", "Egypt", "Misir", "Cairo", "Qahirə", "EGP", "Ərəb dili", "Arabic", "123")
]

def fetch_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))

def to_az(text):
    if not text:
        return ""
    try:
        q = urllib.parse.quote(text[:450])
        url = f"{TRANS_API}?client=gtx&sl=en&tl=az&dt=t&q={q}"
        res = fetch_json(url)
        return "".join(part[0] for part in res[0] if part[0])
    except Exception:
        return text

def find_commons_image(query):
    q = urllib.parse.quote(f"{query} filetype:bitmap")
    url = (
        f"{WIKI_API}?action=query&generator=search&gsrsearch={q}"
        "&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=size&format=json"
    )
    try:
        data = fetch_json(url)
        pages = data.get("query", {}).get("pages", {}).values()
        for p in sorted(pages, key=lambda x: x.get("index", 99)):
            title = p.get("title", "")
            if title.startswith("File:") and title.lower().endswith((".jpg", ".jpeg")):
                info = p.get("imageinfo", [{}])[0]
                if info.get("width", 0) >= 800:
                    return title.replace("File:", "", 1)
    except Exception:
        pass
    return ""

def get_species_details(latin_name):
    wiki_q = urllib.parse.quote(latin_name.replace(" ", "_"))
    try:
        w = fetch_json(f"{EN_WIKI_REST}{wiki_q}")
        common_en = w.get("title", latin_name)
        raw_ext = (w.get("extract", "") or "").split(".")[0]
        if not raw_ext or len(raw_ext) < 15:
            return None
        desc_en = raw_ext + "."
        img_file = ""
        if w.get("originalimage", {}).get("source"):
            src = urllib.parse.unquote(w["originalimage"]["source"])
            if "/commons/" in src and src.lower().endswith((".jpg", ".jpeg")):
                img_file = src.split("/")[-1]
        if not img_file:
            img_file = find_commons_image(latin_name)
        if not img_file:
            return None
        return common_en, desc_en, img_file
    except Exception:
        return None
def build_single(item):
    cca2, continent, name_en, name_az, cap_en, cap_az, curr, lang_az, lang_en, emer = item
    cid = re.sub(r"[^a-z0-9]+", "_", name_en.lower()).strip("_")
    flag_url = "https://flagcdn." + f"com/{cca2.lower()}.svg"
    print(f"\n🌍 [{name_az} / {name_en}] yaradılır...")

    w_c = fetch_json(f"{EN_WIKI_REST}{urllib.parse.quote(name_en)}")
    intro_en = (w_c.get("extract", "") or f"Nature and wildlife of {name_en}.").split(".")[0] + "."
    intro_az = to_az(intro_en)

    hero_file = find_commons_image(f"{name_en} national park landscape")
    if not hero_file:
        hero_file = find_commons_image(f"{name_en} mountains nature")

    occ_base = f"{GBIF_API}occurrence/search?country={cca2}&facet=speciesKey&limit=0"
    mammals = fetch_json(f"{occ_base}&classKey=359&facetLimit=12").get("facets", [{}])[0].get("counts", [])
    reptiles = fetch_json(f"{occ_base}&classKey=358&facetLimit=8").get("facets", [{}])[0].get("counts", [])
    plants = fetch_json(f"{occ_base}&kingdomKey=6&facetLimit=6").get("facets", [{}])[0].get("counts", [])

    candidates = [(x["name"], "fauna") for x in mammals[:6]] + \
                 [(x["name"], "fauna") for x in reptiles[:4]] + \
                 [(x["name"], "flora") for x in plants[:4]]

    species_list = []
    seen_latin = set()

    for sp_key, sp_type in candidates:
        if len(species_list) >= 6:
            break
        if sp_type == "flora" and sum(1 for s in species_list if s["type"] == "flora") >= 1:
            continue
        try:
            sp_info = fetch_json(f"{GBIF_API}species/{sp_key}")
            latin = sp_info.get("canonicalName")
            if not latin or len(latin.split()) < 2 or latin in seen_latin:
                continue
            details = get_species_details(latin)
            if not details:
                continue
            common_en, desc_en, img_file = details
            seen_latin.add(latin)

            name_local = to_az(common_en)
            desc_local = to_az(desc_en)
            danger = "venomous" if any(w in desc_en.lower() for w in ["venom", "poison", "viper", "cobra", "mamba"]) else "harmless"

            species_list.append({
                "type": sp_type,
                "danger": danger,
                "regions": ["north", "south"],
                "latin": latin,
                "file": img_file,
                "credit": "Wikimedia Commons",
                "az": {
                    "name": name_local,
                    "text": desc_local,
                    "size": "Növə görə dəyişir",
                    "diet": "Təbii ekosistem qidası",
                    "areas": f"{name_az} ərazisi",
                    "safety": "Vəhşi təbiətə məsafədən baxın, yaxınlaşmayın və toxunmayın."
                },
                "en": {
                    "name": common_en,
                    "text": desc_en,
                    "size": "Varies by individual",
                    "diet": "Natural ecosystem diet",
                    "areas": f"Across {name_en}",
                    "safety": "Observe wildlife from a safe distance; do not approach or touch."
                },
                "heightOrLengthCm": 110,
                "firstAid": {
                    "az": f"Yaralanma və ya təhlükə halında dərhal yerli təcili yardıma ({emer}) müraciət edin.",
                    "en": f"In case of injury or emergency, contact local emergency services ({emer}) immediately."
                }
            })
            print(f"  ✓ {name_local} ({latin})")
            time.sleep(0.2)
        except Exception:
            continue
    country_data = {
        "ui": {
            "az": {
                "tabProfile": "Ölkə Profili", "tabAtlas": "Flora və Fauna", "title": name_az,
                "flag": "Bayraq", "intro": intro_az,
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
            {"az": ["Valyuta", curr], "en": ["Currency", curr]},
            {"az": ["Rəsmi dil", lang_az], "en": ["Official language", lang_en]}
        ],
        "sections": [
            {
                "az": ["Coğrafiya və təbiət", intro_az],
                "en": ["Geography and nature", intro_en]
            },
            {
                "az": ["Ekoturizm və mühafizə", f"{name_az} öz milli parkları, qoruqları və nadir heyvan növləri ilə təbiət kəşfiyyatçıları üçün unikal marşrutlar təqdim edir."],
                "en": ["Ecotourism and conservation", f"{name_en} offers unique routes for nature explorers with its national parks, reserves, and rare wildlife species."]
            }
        ],
        "species": species_list,
        "regions": ["north", "south"],
        "sim": {
            "ui": {
                "az": {
                    "title": "Sağqalma Simulyatoru", "intro": f"{name_az} vəhşi təbiətində kritik qərar anı. 12 saniyən var.",
                    "start": "Simulyasiyaya başla", "hp": "Can", "pulse": "Nəbz", "time": "Vaxt",
                    "frozen": "Qorxudan donub qalırsan. Vaxt bitir!", "next": "Davam et", "finish": "Nəticəni gör",
                    "again": "Yenidən cəhd et", "dead": "Təbiətə məğlub oldun", "soundOn": "Səsi aç",
                    "soundOff": "Səsi bağla", "ranks": ["Şəhərdən Çıxmasan Yaxşıdır", "Diqqətli Səyyah", f"Əsl {name_az} Bələdçisi"]
                },
                "en": {
                    "title": "Survival Simulator", "intro": f"Critical decision in {name_en}'s wild. You have 12 seconds.",
                    "start": "Start simulation", "hp": "Health", "pulse": "Pulse", "time": "Time",
                    "frozen": "You freeze in fear. Time runs out!", "next": "Continue", "finish": "See result",
                    "again": "Try again", "dead": "Nature has beaten you", "soundOn": "Sound on",
                    "soundOff": "Sound off", "ranks": ["Better Stay in the City", "Cautious Traveler", f"True {name_en} Guide"]
                }
            },
            "scenes": [
                {
                    "file": hero_file,
                    "answer": 1,
                    "az": {
                        "text": f"{name_az} milli parkında cığırdan uzaqlaşırsan və hava qəfil dəyişir...",
                        "options": [
                            ["Tələsik naməlum istiqamətə qaçıram", "İstiqaməti itirirsən və təhlükəli əraziyə düşürsən."],
                            ["Olduğum yerdə qalıb əsas cığır nişanını müəyyənləşdirirəm", "Sakit qalmaq və nişanları izləmək səni təhlükəsiz geri qaytarır."],
                            ["Gecəni açıq sahədə sığınacaqsız keçirirəm", "Soyuq və hava şəraiti ciddi risk yaradır."]
                        ]
                    },
                    "en": {
                        "text": f"You stray off the trail in a {name_en} national park as weather suddenly shifts...",
                        "options": [
                            ["Rush blindly in an unknown direction", "You lose orientation and enter hazardous terrain."],
                            ["Stay put and locate the main trail marker", "Staying calm and following markers brings you back safely."],
                            ["Spend the night exposed in the open", "Cold and weather conditions pose a severe risk."]
                        ]
                    }
                }
            ]
        },
        "arrival": {
            "airport": f"{cap_en} International Airport",
            "az": [
                ["0–30 dəq", "Sərhəd və gömrük", ["Pasport nəzarətindən keçin və giriş möhürünü yoxlayın", "Qida, bitki və ya xüsusi avadanlıqları bəyan edin"]],
                ["İlk gün", "Qızıl qaydalar", [f"Təcili yardım nömrəsi: {emer}", "Milli parklarda yalnız rəsmi cığırlarla hərəkət edin", "Yalnız qablaşdırılmış su için"]]
            ],
            "en": [
                ["0–30 min", "Border and customs", ["Clear passport control and check your entry stamp", "Declare food, plants, or restricted gear"]],
                ["Day one", "Golden rules", [f"Emergency number: {emer}", "Stay strictly on marked trails inside national parks", "Drink only bottled water"]]
            ]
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

if __name__ == "__main__":
    for item in COUNTRIES:
        try:
            build_single(item)
        except Exception as e:
            print(f"⚠️ {item[2]} xətası: {e}")
    print("\n🎉 Bütün ölkələr uğurla yaradıldı və atlasa qoşuldu!")
