"""Regenerate the second review with python scripts/review_remaining_units.py [workbook-directory].
The release-1 crosswalk defines the cohort. Runtime data never comes from these spreadsheets.
"""
import re, json, runpy, sys, csv
from collections import Counter
from decimal import Decimal as D
from pathlib import Path

out = Path("outputs/unit-audit-2")
sys.argv = [sys.argv[0], sys.argv[1] if len(sys.argv)>1 else "../_legacy_reference/unit_research", str(out)]
audit = runpy.run_path("scripts/audit_unit_references.py")
read, export = audit["read"], audit["export"]
pack = read("src/data/unit-packs/verified_unit_packs/regional_references/data.json")
directory = read("docs/unit-intelligence/india-directory.json")
urls = read("docs/unit-intelligence/review-sources.json")
urls.update(audit["sources"])
qudt = read("docs/unit-intelligence/qudt-linked.json")
units = audit['units']
variants = {x['id']:x for x in pack['variants']}
assert len(variants)==len(pack['variants'])
names = {r[0]:r[2] for r in audit['checks']}
new = list(variants)[142:]
assert new[0]=='REF_IN_DL_BIGHA'
def links(*keys):
    return ' '.join(dict.fromkeys(urls[k] for k in keys))
def written(d):
    if d is None:return ''
    return str(d.normalize()) if d and (abs(d)<D("1e-10") or abs(d)>D("1e14")) else format(d.normalize(),'f')
def rowid(name):
    return name if name in units else 'REF_'+name

# Comparators, never blanket assertions. Only exact workbook keys and matched dimensions.
bykey = {}
for line in """
GB_ROOD AREA_ROOD rood
GB_PERCH AREA_PERCH
IN_HR_HATH18 hath_18in WD:Q19285006
IN_HR_GAZ36 guz
IN_UP_GAZ SIZ:0152
IN_UP_BIGHA_MRT SIZ:0097
IN_UP_BIGHA_VAR SIZ:0098
IN_UP_BIGHA_AGR SIZ:0101
IN_UP_BIGHA165 IN_BIGHA_PUCCA_NORTH IN_UP_BIGHA_EAST_27225 bigha_up_east
IN_UP_BISWA165 IN_BISWA_PUCCA_NORTH katha_up
IN_UP_BISWANSI165 IN_BISWANSI_PUCCA_NORTH dhur_up_model
IN_UP_BIGHA3 IN_BIGHA_KACHHA_NORTH
IN_UP_BISWA3 IN_BISWA_KACHHA_NORTH
IN_RJ_BISWA165 IN_RAJASTHAN_BISWA_NORTH
IN_RJ_BISWA132 IN_RAJASTHAN_BISWA_LOWER
IN_HP_BIGHA54 IN_HP_BIGHA_8100
IN_HP_BIGHA56 IN_HP_BIGHA_8712
IN_HR_BIGHA99 IN_HARYANA_BIGHA_27225
IN_PB_BIGHA99 SIZ:0148
IN_HR_KILLA IN_KILLA
IN_HR_GHUMAN IN_GHUMAON
IN_HR_KANAL kanal WD:Q6360474
IN_HR_MARLA marla
IN_HR_MURABBA SIZ:0138
IN_HR_KARAM57 SIZ:0141
IN_HR_BISWANSI57 SIZ:0142
IN_HR_BIGHA57 SIZ:0146
IN_AP_KUNCHAM IN_KUNCHAM_AP
IN_AP_GUNTA WD:Q5619428
IN_TN_GROUND WD:Q5610850
IN_WB_DECIMAL WD:Q5249167
US_TX_LABOR labor_texas
US_TX_LEAGUE league_area_texas
DE_MORGEN DE_MORGEN_PRUSSIA
DE_TAG DE_MORGEN_BAVARIA_TAGWERK
DK_TONDE tonde_land_denmark SIZ:0041
DK_SKAEPPE skaeppe_denmark SIZ:0043
NO_TONNE tonne_land_norway
NO_MAAL maal_norway_old
NO_MIL WD:Q42764
SE_TUNN tunnland_sweden
SE_KAPP kappland_sweden SIZ:0039
FI_KAP SIZ:0046
FI_TYN SIZ:0048
FI_TUUMA SIZ:0050
FI_JAL SIZ:0052
FI_KYY SIZ:0053
FI_SYLI SIZ:0054
FI_VIR SIZ:0056
ZA_MORGEN SIZ:0035
KR_PYEONG WD:Q706688
TH_NGAN WD:Q717727
CN_MU WD:Q836651
JP_SHAKU WD:Q931805
TH_RAI WD:Q935614
JP_CHO_LEN WD:Q1185752
NO_DEKAR WD:Q1380510
EG_FEDDAN WD:Q1399890
CN_CHI WD:Q2963205
JP_KEN WD:Q3195007
TH_WA WD:Q4347344
TH_SQWA WD:Q4347407
AF_JERIB WD:Q6182109
JP_TAN WD:Q11410513
CN_QING WD:Q11664412
EG_KIRAT WD:Q12233980
NP_ROPANI WD:Q12450671
JP_RI WD:Q14285348
GR_STREMMA WD:Q15179422
IL_DUNAM WD:Q23931109 SIZ:0164
CY_DONUM WD:Q23931116
IQ_DONUM WD:Q23931127
PR_CUERDA WD:Q23931245
MILE WD:Q61750260
US_SURVEY_ACRE_LEGACY WD:Q100055982
""".strip().splitlines():
    target,*keys=line.split()
    assert rowid(target) in units,target
    bykey.update(dict.fromkeys(keys,rowid(target)))
common={'hath':'IN_HR_HATH18','square yard / gaj':'SQYD','cent':'IN_TN_CENT','decimal / dismil / satak':'IN_WB_DECIMAL','guntha / gunta':'IN_AP_GUNTA','ground':'IN_TN_GROUND','kuncham':'IN_AP_KUNCHAM','marla':'IN_HR_MARLA','kanal':'IN_HR_KANAL'}
regional={'bigha pucca / 20 biswa':'IN_UP_BIGHA165','biswa/katha':'IN_UP_BISWA165','dhur/biswansi':'IN_UP_BISWANSI165','sarsahi':'IN_HR_SARS','marla':'IN_HR_MARLA','kanal':'IN_HR_KANAL','guntha':'IN_AP_GUNTA','kuncham':'IN_AP_KUNCHAM','decimal':'IN_OD_DECIMAL','bigha pucca':'IN_RJ_BIGHA165'}
other={('Nepal','bigha'):'NP_BIGHA',('Nepal','kattha/katha'):'NP_KATTHA',('Nepal','dhur'):'NP_DHUR',('Assam','locha/lecha'):'IN_AS_LESSA',('India/Bengal','katha'):'IN_WB_KATHA',('Punjab','bigha'):'IN_PB_BIGHA99',('Gujarat/Rajasthan','bigha'):'IN_RJ_BIGHA132'}
si=dict(zip('yocto zepto atto femto pico nano micro milli centi deci deca hecto kilo mega giga tera peta exa zetta yotta ronna quetta ronto quecto'.split(),[-24,-21,-18,-15,-12,-9,-6,-3,-2,-1,1,2,3,6,9,12,15,18,21,24,27,30,-27,-30]))
simple={'decimetre':'DM','decametre':'DAM','hectometre':'HM','square decimetre':'SQDM','square decametre':'SQDAM','square hectometre':'SQHM','mm²':'SQMM'}
# Distinguish contrary evidence from an applicable conversion.
holds={}
def hold(keys,reason,*refs):
    for key in keys.split():holds[key]=(reason,links(*refs))
hold('IN_UP_BIGHA_27000','27,000 ft² needs a matching tehsil record. The Meerut 3,025 yd² system yields 27,225 ft².','meerut')
hold('IN_UP_DHUR_36 IN_UP_KATHA_720 REL_0010','720 ft² occurs in Bengal. The specific UP village and 36 ft² Dhur need a local record.','wb')
hold('IN_BIHAR_KATTHA_1361 IN_BIHAR_BIGHA_27220 IN_BIHAR_DHUR_68_05 REL_0011 REL_0012','A RERA case uses 1,361 ft². Patna building fees use 1,361.25 ft². The latter is available separately. No statewide family assumed.','bihar','bh3','bh49')
hold('IN_PUNJAB_BIGHA_9070 bigha_punjab_haryana biswa_punjab biswansi_punjab','Confirm Karam and settlement. PUDA prints inconsistent values for the 57.157-inch area table. Its 99-inch family is separate.','pun7','oldpb')
hold('IN_JHARKHAND_BIGHA_27211','Dismil is documented. No evidence here establishes 27,211 ft² as a state Bigha.','jhDec','hr')
hold('IN_MP_BIGHA_12000 IN_MP_KATTHA_600 REL_0017','Need a Madhya Pradesh revenue circle showing 12,000 ft² and 600 ft². Historical Central Provinces land measures vary.','central')
hold('IN_ANKANAM_AP_72 IN_ANKANAM_TIRUPATI_36 ankanam','The AP table covers Gunta and Kuncham. Need a local registration schedule distinguishing 36 and 72 ft².','ap')
hold('SIZ:0100','Historical Delhi average conflicts with current South Delhi table. Date and settlement required.','dms')
hold('SIZ:0096 SIZ:0102','Historical Bengal size needs a dated local source. See the separate registration convention.','wb')
hold('SIZ:0105 SIZ:0106 SIZ:0107','Bamboo length varies. Historical Bihar ratios alone cannot fix this Bigha.','bh49')
hold('SIZ:0093 SIZ:0099 SIZ:0108 SIZ:0131','Check old presidency and local survey. Reported Vigha sizes and subdivisions differ.','bom60')
hold('SIZ:0130','Marathi area fraction needs its own evidence. Existing Anna is a length.','mh')
hold('SIZ:0132','Assam glossary documents the Bigha family. Pura needs a dated local definition.','asm')
hold('SIZ:0145 SIZ:0147','The survey length is documented. Verify how many squares constitute this specific land unit.','pu','oldpb')
hold('SIZ:0151 jareeb_length jareeb_area','A Jarib depends on the survey and can denote length or derived area. Specify the local chain.','rj','akbar')
hold('WD:Q42593','The 0.0254 m field describes an international inch. The historical Dutch definition requires locality and date.','us')
hold('SIZ:0059','A historical 10,688.4 m definition cannot be inferred from the metric 10,000 m penikulma.','finlen')
hold('BD_BIGHA_33DECIMAL_14374_8 REL_0025','33 decimal and 14,400 ft² give different areas. Check district practice.','bd2')
hold('SIZ:0040 SIZ:0042','Different historical Danish basis. Check which ell applies.','dk')
hold('arpent_na ARPENT_NA','Québec conversion table rounds to 0.341 ha. Need a dated local survey definition.','que')
hold('bigha_generic','No single all-India Bigha. Specify jurisdiction, settlement and chain.','rj','pun7','weights')
hold('SIZ:0155 SIZ:0156','Modern Egyptian data cannot validate a period-specific feddan.','eg4')
hold('SIZ:0161 SIZ:0162','The modern Turkish dönüm is 1,000 m². This older definition needs a period-specific record.','tr3')

bykey.update({"WD:Q1051913":"REF_IN_TN_KANI","kani_chennai":"REF_IN_TN_KANI","WD:Q56293633":"REF_IN_DANDA","WD:Q7286255":"REF_IN_RAJJU",'WD:Q56294486':'REF_FI_JAL','WD:Q60846944':'REF_FI_TUUMA','WD:Q70283580':'REF_DE_BAYFT','WD:Q70290763':'REF_DE_RUTE','WD:Q70292272':'REF_DE_QRUTE','WD:Q70293899':'REF_DE_MORGEN'})
hold('cawnee_kolkata','The Madras size cannot be transferred to Kolkata. Obtain the local survey record.','madras','wb')
hold('India-General','No pan-India conversion. Select an estate or survey table.','rj','pun7')
hold('SIZ:0126 SIZ:0127','Kuzhi varies by measuring rod. Need the document and its local rod length.','kuzhi')
hold('SIZ:0103 SIZ:0104','Require the original gutta dimensions. Regional tables show multiple historical standards.','weights')
hold('UP/Bihar/Jharkhand Haryana/Punjab/Rajasthan/UK/HP','Shared cross-state convention cannot be assigned to a district. Identify its settlement schedule.','weights','pun7','rj')
recover=read("docs/unit-intelligence/recovered-labels.json")
queue=[]
for item,r in zip(audit['items'],audit['rows']):
    if r[6]:continue
    loc,name,dim,place,countries,num=r[:6]
    sheet=item['sourceSheet']
    x=audit['unpack'](item)[3]
    key=str(x[0])
    code=key
    if key in recover:
        label,description,where=recover[key]
        name=label
        if not place:place=', '.join(where)
    tag=bykey.get(key)
    check='';detail='';factor=None;url='';src=''
    if sheet=='Common_Units':
        key=name
        tag=common.get(name)
    if sheet in ['Regional_Area_Units','SizesCom_Data']:
        tag=other.get((key,name),regional.get(name))
        if key=='Madras' and name=='kauni':tag='IN_TN_KANI'
        if key=='Tripura':
            check='Hold'
            detail='Tripura schedules vary. Belonia 0.40 acre is a separate context. Confirm the Kani before using subdivisions.'
            url=links('tr2','trnew')
        if key=='Madhya Pradesh':key='IN_MP_BIGHA_12000'
        if name=='ankanam':key=name
    if key.startswith('WD:'):src='https://www.wikidata.org/wiki/'+key[3:]
    if sheet=='Sizes_Snippets':src=str(x[15] or '')
    if sheet=='relationships':
        a,b=bykey.get(x[2]),bykey.get(x[4])
        detail=r[10]
        if a and b:
            ok=units[a][1]*D(str(x[3]))==units[b][1]*D(str(x[5]))
            check='Ratio match' if ok else 'Hold'
            detail=f'{x[3]} × {names[a]} = {x[5]} × {names[b]} within this system.' if ok else 'Endpoints disagree.'
            url=' '.join(dict.fromkeys([units[a][2],units[b][2]]))
    if sheet=='MultiSize_Ratios':
        ratios={'ngan':('TH_NGAN','TH_SQWA',100),'rai':('TH_RAI','TH_SQWA',400),'kanal':('IN_HR_KANAL','IN_HR_MARLA',20),'rood':('GB_ROOD','GB_PERCH',40),'acre':('ACRE','GB_PERCH',160),'katha':('NP_KATTHA','NP_DHUR',20),'bigha':('NP_BIGHA','NP_DHUR',400)}
        if x[1] in ratios:
            a,b,n=ratios[x[1]]
            a,b=rowid(a),rowid(b)
            assert units[a][1]==n*units[b][1]
            check='Ratio match';url=units[b][2]
            detail=f'Only the cited system: {names[a]} = {n} × {names[b]}.'
        else:
            detail=str(x[6])+'. Confirm both endpoints and the region.'
    if key.startswith('WD:') and name in simple:tag='GLOBAL_'+simple[name]
    if tag:
        tag=rowid(tag)
        dtype,factor,url=units[tag]
        detail=names[tag]+'. '+(' '.join(variants.get(tag,{}).get('warnings',[])) or 'Use only this specific jurisdiction and definition.')
        if dtype!=dim:
            check='Dimension conflict';factor=None
    elif key.startswith('WD:'):
        word=name.lower()
        length=word.removeprefix('square ')
        if length.endswith('metre') and length[:-5] in si and (dim=='area')==word.startswith('square '):
            factor=D(10)**(si[length[:-5]]*(2 if dim=='area' else 1))
            url=urls['si'];detail='SI prefix power verified. Outside normal plot scale. Reference only.'
            tag='SI • '+name
        elif key in qudt and len(qudt[key])==1:
            q,power,f=qudt[key][0]
            if dim=={'1':'length','2':'area'}[power]:
                factor=D(f);url=urls['qudtunit']+q
                tag='QUDT • '+q
                detail='QUDT 3.5.5 identifier and dimension comparison only. No location inferred.'
        elif key=='WD:Q5564114':
            factor=D('0.9144')/16;tag='Girah, cloth';url=urls['hath7']
            detail='The 57.15 value is mm in this cloth convention. The workbook SI field treats it as metres. Excluded from land tools.'
    if key in holds and not tag:
        check='Hold';detail,url=holds[key]
    if key.startswith(('BD_KANI','BD_GONDA','BD_KORA','BD_KRANSTI','BD_TIL','REL_0026','REL_0027','REL_0028','REL_0029')):
        check='Hold';detail='17,280 ft² and 40 decimals (17,424 ft²) disagree. Require one district-specific family.';url=urls['bn7']
    if key in ('fjerdingkar_denmark','album_denmark','penning_denmark'):
        check='Hold';detail='Rounded genealogical table only. Need to distinguish fiscal assessment from surface measure.';url=urls['dkalt']
    if code=='Madras' and name=='kauni':detail='Check the spelling and subunit. This Kauni figure is one sixth of the historical Madras Kani. Do not merge them.'
    if code=='SIZ:0097':detail='Agra Presidency 60 × 33-inch gaz agrees with the historical Meerut basis. Agra district had a different 2,756.25 yd² table.';url=links('benar','meerut','weights')
    if code=='IN_UP_BIGHA_EAST_27225':detail='Compare the Pucca 165 ft convention only. Eastern UP is too broad. See Benares 1795.';url=links('brai','benar')
    if code=='WD:Q5610850':detail='203 m² catalog entry does not match the Chennai 2,400 ft² ground. Different scope.'
    delta=None
    if factor is not None and num is not None:
        delta=(num/factor-1)*100
        if not check:check='Factor match' if delta==0 else 'Precision review' if abs(delta)<=D('.1') else 'Different'
    elif factor is not None:check='Named only'
    if not check:
        if r[12]=='non_geometric_reference_only' or re.search(r'light-|solar radius|lunar distance|planck|jupiter radius|astronomical|horse length|typographic|font size|tokyo dome|beard-second|pixel|french gauge',name,re.I):
            check='Other use';detail='No stable cadastral use established. Excluded from plot conversion.'
        elif item['hasConflict']:
            check='Hold';detail='Conflicting dimensions or values. Need disambiguated documentation.'
        elif re.fullmatch(r'Q\d+',name):
            check='Identity needed';detail='Identifier only. Establish the local name, place and period before matching.'
        elif num is None:
            check='Missing basis';detail=detail or 'Missing or variable SI factor. Obtain the local rule or both endpoints.'
        else:
            check='Source needed';detail=detail or 'Find a matching '+('dated survey or archive.' if r[12].startswith('historical') or key.startswith('SIZ') else 'land record, legal schedule or standard.')
    if sheet=='Master_Units' and x[5] and not tag:detail+=' Catalog description: '+str(x[5])[:125]
    if sheet=='Sizes_Snippets' and not tag and x[13]:detail+=' Catalog basis: '+str(x[13])[:86]
    if code in recover:
        detail+=' Wikidata label recovered.'+(' '+description[:125] if description else '')
    india='IN' in [a.strip() for a in countries.split(',')] or bool(re.search('India|Assam|Madhya Pradesh|Tripura|Madras|Rajasthan|Punjab|Haryana|UP/Bihar|Odisha|Andhra|Maharashtra|Gujarat|Bengal',str(place))) or 'IN_' in str(x[:3]) or str(tag).startswith('REF_IN_') or key in ('WD:Q5564114','WD:Q5249167') or sheet in ('Common_Units','Regional_Area_Units')
    queue.append([loc,code,name,dim,place or '',countries,'India' if india else 'Other / unspecified',written(num),tag or '',written(factor),written(delta) if delta is None or abs(delta)>D("1e-16") else str(delta),check,detail,url,src if src.startswith('https://') else ''])
assert len(queue)==2263 and len(set(r[0] for r in queue))==2263

claimset=read("docs/unit-intelligence/catalog-claims.json")
catalog=[]
for row in queue:
    key=row[1]
    if not key.startswith('WD:'):continue
    entries=claimset[key]
    refs=[]
    numbers=[]
    for prop,amt,target,rank,ref in entries:
        if rank=='deprecated':continue
        if prop=='P2370' and target=={'area':'Q25343','length':'Q11573'}.get(row[3]):numbers.append(D(amt))
        for title,page,url in ref:
            refs.append((title+(' p. '+page if page else ''),url))
    refs=list(dict.fromkeys(refs))
    status='Missing SI claim'
    if numbers:
        status='Multiple SI claims' if len(set(numbers))>1 else 'No workbook value' if not row[7] else 'Reproduces catalog' if D(row[7]) in numbers else 'Recheck catalog'
    if not entries:status='No numerical statement'
    if refs:
        row[12]+=' Catalog citations to check: '+', '.join(t[0] or 'URL' for t in refs[:3])+'.'
        row[14]=' '.join(dict.fromkeys([row[14]]+[t[1] for t in refs]))
    if not row[8] and row[11] in ('Source needed','Missing basis','Hold'):
        row[12]+=' '+status+'.'
    catalog.append([row[0],key,row[2],row[7],', '.join(written(n) for n in numbers),status,' | '.join(t[0] for t in refs),row[14]])
export('catalog-check','Workbook row|Identifier|Name|Workbook SI|Direct catalog SI|Catalog check only|Bibliography to inspect|Catalog links',catalog)
print('Catalog',Counter(a[5] for a in catalog),'refs',sum(bool(a[6]) for a in catalog))

queue.sort(key=lambda r:(r[6],r[11],r[2].lower()))
cols='Workbook row|Source key|Unit|Type|Workbook scope|Tags|Priority|Original SI|Comparator|Reference SI|Delta %|Result|Review note|Evidence|Catalog link'
export('review',cols,queue)
export('india-review',cols,[r for r in queue if r[6]=='India'])
newrows=[]
districts=[]
stateRows=[]
for s in directory:
    st='UT' if s['code']=='UK' else s['code']
    vs=[u for u in variants.values() if u['jurisdiction'][0].get('admin1Code')==st and u['jurisdiction'][0]['countryCode']=='IN']
    covered=0
    for d in s['districts']:
        hits=[u for u in vs if d in u['jurisdiction'][0].get('districtNames',[])]
        covered+=bool(hits)
        desc=' | '.join(u['name']+' = '+u['basis']+' '+u['jurisdiction'][0].get('districtNotes',{}).get(d,'') for u in hits)
        districts.append([s['name'],d,'Scoped lead' if hits else 'Open',desc or 'Need district / tehsil evidence. No automatic state fallback.',' '.join(dict.fromkeys(urls[u['sourceId']] for u in hits)),s['url']])
    stateRows.append([s['name'],s['expected'],covered,len(vs),' | '.join(u['name'] for u in vs) or 'No local definition confirmed',s['url']])
for uid in new:
    u=variants[uid]
    j=u['jurisdiction'][0]
    newrows.append([uid,j['countryCode'],j.get('admin1Code') or '',u['name'],u['dimension'],u['basis'],u['factorToBase'],u['exactness'],', '.join(d+(' ('+j['districtNotes'][d]+')' if d in j.get('districtNotes',{}) else '') for d in j.get('districtNames',[])),' '.join(u.get('warnings',[])),urls[u['sourceId']]])
export('additions','ID|Country|Region|Name|Dimension|Basis|SI|Precision|District search|Restriction|Source',newrows)
export('districts','State or UT|District|Status|Applicable references only|Evidence|Directory',districts)
export('states','State or UT|Directory entries|With leads|Local options|Names|Directory',stateRows)
print('Reviews',Counter(r[11] for r in queue))
print('India',Counter(r[11] for r in queue if r[6]=='India'))
print('New',len(new),Counter(r[4] for r in newrows),sum(r[1]=='IN' for r in newrows),'Active',Counter(r[3] for r in audit['checks'] if r[7]=='Available'))
print('Districts',len(districts),sum(bool(r[4]) for r in districts),'states',sum(bool(r[3]) for r in stateRows))

from html import escape
summary=Counter(r[11] for r in queue)
matches=summary['Factor match']+summary['Ratio match']
facts=(f"{summary['Factor match']} rows ka number reference se match hua aur {summary['Ratio match']} ratios mile. "
       f"{summary['Precision review']} mein chhota farq hai, {summary['Different']} mein 0.1% se zyada. "
       f"Baaki {len(queue)-matches-summary['Precision review']-summary['Different']} rows mein single comparison pending hai ya unit ka use alag hai. "
       f"710 Wikidata IDs se 726 rows ke naam mile. Har row ki independent verification abhi complete nahi hai.")
print('Rows with catalog URLs',len(catalog))
tpl=Path('scripts/unit_review.html').read_text('utf-8-sig')
for k,v in {**urls,'NEW':len(newrows),'IND':sum(r[1]=='IN' for r in newrows),'ACTIVE':sum(r[7]=='Available' for r in audit['checks']),'HITS':sum(bool(r[4]) for r in districts),'RESULT':facts}.items():
    tpl=tpl.replace('@@'+k+'@@',escape(str(v)))
tpl=tpl.replace('@@JSON@@',json.dumps([queue,newrows,districts,stateRows],ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
assert '@@' not in tpl
(out/'index.html').write_text(tpl,'utf8')
