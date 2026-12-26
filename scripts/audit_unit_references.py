"""Compare PlotScale's classified spreadsheet rows with scoped conversion references.
Run with Python + openpyxl from the project root. Read-only for the workbooks and app.
"""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from decimal import Decimal as D, getcontext
from pathlib import Path

from openpyxl import load_workbook

getcontext().prec = 48
root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("../_legacy_reference/unit_research")
out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("outputs/unit-audit")
out.mkdir(parents=True, exist_ok=True)
packs = Path("src/data/unit-packs")


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def export(name, columns, rows):
    with (out / (name + ".csv")).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(columns.split("|"))
        for row in rows:
            w.writerow(["'" + v if isinstance(v, str) and v.startswith(("=", "+", "-", "@")) else v for v in row])


sources = read("docs/unit-intelligence/evidence.json")
units = {}
checks = []
ft = D("0.3048")
bases = {"m": D(1), "ft": ft, "in": ft/12, "m²": D(1), "ft²": ft**2,
         "yd²": (3*ft)**2, "ac": ft**2*43560}
international = {
    "METER":"1 m", "MILLIMETER":"0.001 m", "CENTIMETER":"0.01 m", "KILOMETER":"1000 m",
    "SQM":"1 m²", "CENTIARE":"1 m²", "SQKM":"1000000 m²", "HECTARE":"10000 m²", "ARE":"100 m²",
    "FOOT":"1 ft", "INCH":"1 in", "YARD":"3 ft", "MILE":"5280 ft", "ACRE":"43560 ft²",
    "SQFT":"1 ft²", "SQIN":"1/144 ft²", "SQYD":"9 ft²", "SQMI":"27878400 ft²",
    "GUNTERS_CHAIN":"66 ft","GUNTERS_LINK":"0.66 ft","ROD":"16.5 ft","FURLONG":"660 ft",
    "SQ_CHAIN":"4356 ft²","SQ_LINK":"0.4356 ft²","SQ_ROD":"272.25 ft²",
    "US_SURVEY_FOOT_LEGACY":"1200/3937 m","US_SURVEY_ACRE_LEGACY":f"{43560*1200**2}/{3937**2} m²"
}
for path in sorted(packs.glob("verified_unit_packs/*/data.json")):
    for v in read(path)["variants"]:
        uid = v["id"]
        assert uid not in units
        si = D(v["factorToBase"])
        basis = v.get("basis") or international[uid]
        source = v.get("sourceId") or ("si" if "si_metric" in str(path) else "us")
        number, symbol = basis.split()
        n, _, d = number.partition("/")
        target = D(n)*bases[symbol]/D(d or "1")
        assert abs(target-si)/target < D("1e-14"), (uid, si, target)
        country = v.get("jurisdiction",[{}])[0].get("countryCode","US" if "LEGACY" in uid else "GLOBAL")
        dim = v["dimension"]
        assert dim == ("length" if symbol in ("in","ft","m") else "area")
        state = "Legacy only" if v.get("status") == "historical" else "Available"
        units[uid] = (dim,si,sources[source])
        checks.append([uid,country,v["name"],dim,basis,str(si),str(round(si/(ft if dim=="length" else ft**2),10)),state,sources[source]])
export("references","ID|Country|Unit and scope|Dimension|Basis|SI per unit|ft or ft² per unit|Availability|Evidence",checks)

# Explicit crosswalk. A comparable definition does not confer the same scope on a raw row.
lookup = {}
for entry in """
METER meter metre len_m
CENTIMETER centimetre centimeter cm len_cm
KILOMETER kilometre kilometer km len_km
MILLIMETER millimetre millimeter mm
SQM square_metre square_meter sqm area_sqm
SQKM square_kilometre square_kilometer sq_km area_sqkm
REF_GLOBAL_SQCM square_centimetre square_centimeter area_sqcm
REF_GLOBAL_SQMM square_millimetre square_millimeter
ACRE acre area_acre
CENTIARE centiare
HECTARE hectare area_hectare
ARE are area_are
FOOT foot len_ft
YARD yard len_yd yard_/_gaj
INCH inch len_in
MILE mile
SQFT square_foot sq_ft area_sqft
SQYD square_yard sq_yd area_sqyd
SQIN square_inch area_sqin
SQMI square_mile area_sqmile
GUNTERS_CHAIN len_chain chain_gunter gunter's_chain
GUNTERS_LINK len_link link_gunter
ROD rod len_rod rod_pole_perch
SQ_ROD square_perch area_perch
FURLONG furlong
REF_US_SECTION area_section_us
REF_US_TOWNSHIP area_township_us
REF_IN_AS_BIGHA in_assam_bigha_14400 bigha_assam assam:bigha
REF_IN_AS_KATHA in_assam_katha_2880 katha_assam assam:katha
REF_IN_AS_LESSA in_assam_lessa_144 lecha_assam assam:lecha/locha
REF_IN_WB_BIGHA in_wb_bigha_rural_14400 west_bengal:bigha
REF_IN_WB_KATHA in_wb_katha_rural_720 west_bengal:katha
REF_IN_WB_CHATAK in_wb_chatak_45 west_bengal:chatak chittauk_kolkata
REF_IN_WB_DECIMAL west_bengal:decimal/satak
REF_IN_TN_GROUND in_ground_tn ground_chennai tamil_nadu:ground
REF_IN_RJ_BIGHA165 in_rajasthan_bigha_pucca
REF_IN_RJ_BIGHA132 in_rajasthan_bigha_kachha
REF_NP_ROPANI np_ropani ropani_nepal nepal_hills:ropani nepal:ropani
REF_NP_AANA np_aana aana_nepal nepal_hills:aana
REF_NP_PAISA np_paisa paisa_nepal nepal_hills:paisa
REF_NP_DAAM np_daam daam_nepal nepal_hills:daam
REF_NP_BIGHA np_bigha bigha_nepal_terai nepal_terai:bigha nepal_terai/plain:bigha
REF_NP_KATTHA np_kattha katha_nepal nepal_terai:kattha nepal_terai/plain:katha
REF_NP_DHUR np_dhur dhur_nepal nepal_terai:dhur
REF_BD_BIGHA bd_bigha_20katha_14400 bangladesh:bigha
REF_BD_KATHA bd_katha_720 bangladesh:katha
REF_BD_DECIMAL bd_decimal
REF_LK_PERCH lk_perch
REF_LK_ROOD lk_rood
REF_TW_PING tw_ping
REF_JP_TSUBO jp_tsubo tsubo_japan
REF_JP_SHAKU shaku_length
REF_JP_SQ_SHAKU sq_shaku
REF_JP_SE se_japan
REF_JP_TAN tan_japan
REF_JP_CHO_AREA cho_japan
REF_KR_PYEONG kr_pyeong
REF_TH_RAI rai_thailand th_rai
REF_TH_NGAN ngan_thailand th_ngan
REF_TH_SQWA tarang_wa_thailand th_square_wah
REF_TH_WA wa_thailand
REF_CN_MU cn_mu_modern mu_mainland_china
REF_IQ_DONUM dunam_iraq
REF_CN_QING cn_qing_modern
REF_CN_FEN cn_fen_modern
REF_AF_JERIB jerib_afghanistan
REF_EG_FEDDAN feddan_egypt eg_feddan
REF_EG_KIRAT kirat_egypt eg_qirat
REF_PR_CUERDA pr_cuerda cuerda_pr
REF_GR_STREMMA stremma_greece
REF_NO_DEKAR maal_norway_modern
REF_MU_ARPENT arpent_mauritius
REF_US_TX_VARA vara_texas
""".strip().splitlines():
    uid,*keys = entry.split()
    assert uid in units, uid
    lookup.update(dict.fromkeys(keys,uid))

# Deliberately narrower than workbook rows shared by several systems.
limited = {"dunam_metric":"IL_DUNAM","decare":"NO_DEKAR","mu_taiwan_japan":"JP_SE","in_gujarat_bigha_17424":"IN_GJ_V16","in_guntha":"IN_KA_GUNTHA","in_cent":"IN_KL_CENT",
           "in_decimal":"IN_WB_DECIMAL","in_uttarakhand_bigha_6804":"IN_UT_BIGHA",
           "in_wb_bigha_kolkata_7200":"IN_WB_BIGHA","in_wb_katha_kolkata_360":"IN_WB_KATHA",
           "pk_marla_std_272_25":"PK_IS_MARLA","pk_kanal_std_5445":"PK_IS_KANAL",
           "pk_marla_alt_225":"PK_PB_MARLA25","pk_kanal_alt_4500":"PK_PB_KANAL500",
           "bigha_bengal_bd":"BD_BIGHA","katha_bengal_bd":"BD_KATHA",
           "cent_india":"IN_KL_CENT","decimal_india":"IN_WB_DECIMAL",
           "in_kanal_north":"IN_PB_KANAL66","in_marla_north":"IN_PB_MARLA66",

           "sao_vietnam":"VN_SAON","cong_vietnam":"VN_CONGSM","mau_vietnam":"VN_MAUN",
           "mu_hk_macao":"MO_TSIN","arpent_mauritius_alt":"MU_ARPENT"}

# Preserve historical and geographic restrictions on named excerpt comparisons.
snippets = {
    3: "ACRE",
    6: "ROD",
    21: "REF_MU_ARPENT",
    22: "REF_MU_PERCHE",
    78: "REF_CN_MU",
    79: "ARE",
    80: "REF_JP_SE",
    84: "REF_JP_SQ_SHAKU",
    85: "REF_JP_TSUBO",
    86: "REF_JP_SE",
    87: "REF_JP_TAN",
    88: "REF_JP_CHO_AREA",
    89: "REF_NP_AANA",
    90: "REF_NP_ROPANI",
    91: "REF_NP_KATTHA",
    92: "REF_NP_BIGHA",
    94: "REF_IN_RJ_BIGHA132",
    95: "REF_IN_WB_BIGHA",
    121: "REF_BD_BIGHA",
    123: "REF_IN_WB_KATHA",
    124: "REF_NP_KATTHA",
    125: "REF_IN_AS_LESSA",
    128: "REF_IN_KA_GUNTHA",
    133: "REF_IN_PB_KARAM66",
    134: "REF_IN_PB_SARS66",
    135: "REF_IN_PB_MARLA66",
    136: "REF_IN_PB_KANAL66",
    137: "ACRE",
    139: "REF_IN_PB_KARAM60",
    140: "REF_IN_PB_SARS60",
    143: "REF_PK_PB_KARAM575",
    144: "REF_PK_PB_SARS575",
    149: "GUNTERS_CHAIN",
    150: "SQ_CHAIN",
    154: "REF_EG_FEDDAN",
    163: "REF_TR_DEKAR",
    168: "REF_ZA_ROOD_CAPE",
    170: "REF_SV_MANZANA",
    179: "REF_MX_MECATE_AREA",
    187: "REF_PY_SQUARE_LEGUA",
    198: "REF_US_SECTION",
}
for number, target in snippets.items():
    key = f"siz:{number:04d}"
    lookup[key] = target
    if number in (79,80,94,123,128,133,134,135,136,137,139,140,143,144,149,150,154,163,198):
        limited[key] = None

items = read("src/data/generated/researchClassification.json")
raw = {}
for file in sorted({r["sourceFile"] for r in items}):
    wb = load_workbook(root/file,read_only=True,data_only=True)
    for sheet in sorted({r["sourceSheet"] for r in items if r["sourceFile"]==file}):
        for i,values in enumerate(wb[sheet].values,1):
            raw[file,sheet,i]=values
    wb.close()


def decimal(x):
    try:
        d = D(str(x))
        return d if d.is_finite() else None
    except ArithmeticError:
        return None


def norm(text):
    return re.sub(r"\s+","_",str(text or "").strip().lower())


def unpack(r):
    s = r["sourceSheet"]
    x = raw[r["sourceFile"],s,r["sourceRow"]]
    key, place, value = x[0], r["locationLabel"], None
    if s == "units":
        value, place = x[6], " ".join(str(z) for z in x[7:12] if z)
    elif s in ("Master_Units","Converter_Index","Sizes_Snippets","Common_Units"):
        key = x[1]
        if s=="Master_Units":
            value=x[19]
        elif s=="Common_Units":
            value=x[4]
        else:
            if s=="Sizes_Snippets":
                place=" ".join(str(z) for z in (x[1],x[3]) if z)
                key=x[4]
                value=x[9] if x[9]==x[10] else None
            else:
                place=" ".join(str(z) for z in x[5:7] if z)
                key=x[1].split(" — ")[0]
                value=x[3]
            if place and norm(place+":"+key) in lookup:
                key=place+":"+key
    elif s in ("SizesCom_Data","Regional_Area_Units"):
        key,value = str(x[0])+":"+str(x[1]),x[5]
    elif s in ("Fixed_Units","Research_Advanced","Location_Estimates"):
        value,place = x[9]," ".join(str(z) for z in x[12:14] if z)
    elif s=="Hierarchies":
        value,place=x[4]," ".join(str(z) for z in x[2:4] if z)
    elif s in ("relationships","MultiSize_Ratios"):
        pass
    else:
        assert r["sourceFile"]=="PlotScale_Global_Units_Research.xlsx"
        value,place=x[8]," ".join(str(z) for z in x[4:6] if z)
    if s in ("Sizes_Snippets","Converter_Index") and norm(x[0]) in lookup:
        key=x[0]
    return norm(key),place,decimal(value),x

rows=[]
totals=Counter()
for r in items:
    key,place,num,x=unpack(r)
    uid=lookup.get(key)
    if limited.get(key):
        uid="REF_"+limited[key]
    expected=diff=url=""
    dim=r["dimension"]
    status="Unresolved"
    note="No unique regional crosswalk. Do not infer a factor from the name."
    if uid:
        dimension,expected,url=units[uid]
        if dim not in ("unknown",dimension):
            status="Dimension conflict"
            note="Review workbook dimensions."
        elif num is not None:
            diff=round((num/expected-1)*100,10)
            status="Same factor" if abs(num/expected-1)<D("1e-12") else "Near" if abs(diff)<=D("0.1") else "Different"
            note="Comparison only. Use the listed definition and jurisdiction."
            if key in limited or r["hasConflict"] or r["role"].startswith("historical"):
                note=status+" numerically. Check narrower locality, survey system and period."
                status="Scope review"
        else:
            status="No single factor"
            note="Named reference only. No single numeric value supplied."
    elif key=="in_bihar_kattha_1361":
        status="Scope review"
        url=sources["bihar"]
        note="1361 ft² in one RERA case. No statewide generalization."
    elif r["sourceSheet"]=="relationships":
        def endpoint(value):
            k=norm(value)
            return "REF_"+limited[k] if limited.get(k) else lookup.get(k)
        left,right=endpoint(x[2]),endpoint(x[4])
        note=f"{x[3]} {x[2]} = {x[5]} {x[4]}. Confirm both endpoints."
        if left and right and units[left][0]==units[right][0]:
            uid=left+" / "+right
            diff=round((D(str(x[3]))*units[left][1]/(D(str(x[5]))*units[right][1])-1)*100,10)
            status="Ratio match" if abs(diff)<D("1e-9") else "Ratio conflict"
            url=units[left][2]
    elif key.startswith(("bd_kani","bd_gonda","bd_kora","bd_kransti","bd_til")):
        status="Source conflict"
        url=sources["bd2"]
        note="Kani varies. 40 decimals gives 17424 ft² rather than 17280 ft². No single family assumed."
    elif r["hasConflict"]:
        status="Source conflict"
        note="Existing conflict flag. Do not activate."
    elif r["role"].startswith(("historical","non_geometric")):
        status="Period / use review"
        note="Requires dated legal or geometric basis."
    elif num is None:
        status="No single factor"
        note="Missing, variable, ratio-only or nonnumeric. Review source."
    elif num<=0:
        status="Invalid"
    totals[status]+=1
    rows.append([r["sourceLocator"],r["unitConcept"],dim,place,", ".join(r["countryCodes"]),num,uid,expected,diff,status,note,url,r["role"]])
export("audit","Original row|Name|Dimension|Source scope|Catalog country tags|Original m or m²|Comparison ID|Reference m or m²|Difference %|Review|Note|Evidence|Role",rows)
print(totals, len(rows),len(checks),sum(bool(x[6]) for x in rows))

# Compare every optional preset separately from the original workbook claims.
crosswalk = {
    "TW_MU":"JP_SE", "TW_PING":"TW_PING", "TH_RAI":"TH_RAI", "TH_NGAN":"TH_NGAN",
    "TH_SQUARE_WAH":"TH_SQWA", "PK_PB_KARAM_66":"PK_PB_KARAM66",
    "PK_PB_MARLA_66":"PK_PB_MARLA30", "PK_PB_KANAL_66":"PK_PB_KANAL605",
    "NP_TERAI_BIGHA":"NP_BIGHA", "NP_TERAI_KATHTHA":"NP_KATTHA", "NP_TERAI_DHUR":"NP_DHUR",
    "NO_MODERN_MAAL":"NO_DEKAR", "IN_PH_KARAM_66":"IN_PB_KARAM66",
    "IN_PH_MARLA_66":"IN_PB_MARLA66", "IN_PH_KANAL_66":"IN_PB_KANAL66",
    "GR_MODERN_STREMMA":"GR_STREMMA", "CN_MARKET_MU":"CN_MU",
}
old = {"TW_MU":"99.174","TW_PING":"3.3058","IN_AS_BIGHA":"267.5607552","IN_AS_KATHA":"66.8901888",
       "NP_TERAI_BIGHA":"6773","NP_TERAI_KATHTHA":"338.65","NP_TERAI_DHUR":"16.9325",
       "NP_HILLS_ROPANI":"508.7","NP_HILLS_AANA":"31.79375","NP_HILLS_PAISA":"7.9484375","NP_HILLS_DAAM":"1.987109375"}
presets = []
for file in sorted(packs.glob("suggested_unit_packs/*/data.json")):
    for v in read(file)["variants"]:
        k = v["id"]
        tid = "REF_"+crosswalk.get(k,k.replace("NP_HILLS_","NP_"))
        if k.endswith("_ACRE_66"):
            tid="ACRE"
        note="Use only the scope of the reference ID."
        if k.startswith("IN_PH"):
            note="Punjab 66 inch system only. Haryana not inferred."
        elif k.startswith("PK_PB"):
            note="Select the matching revenue system. Not all Punjab."
        elif k=="TW_MU":
            note="30 ping is Japanese se. Incorrect 甲 symbol replaced. Jia is 2934 ping."
        elif k.startswith("IN_AS"):
            note="AIRBMP convention, 5 × 20. Existing private ratios stay unchanged."
        if tid not in units:
            assert "JAREEB" in k
            note="Held. Math matches a chain, usage in Pakistan needs specific records."
            tid=""
        presets.append([k,old.get(k,v["suggestedFactorToBase"]),tid,units[tid][1] if tid else "",note,units[tid][2] if tid else ""])
export("presets","Suggestion ID|Old m or m²|Reference ID|Reference m or m²|Decision|Source",presets)
