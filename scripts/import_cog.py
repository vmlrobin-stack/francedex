#!/usr/bin/env python3
"""FranceDex - import du Code officiel géographique (COG) 2026 de l'INSEE.

Produit le catalogue complet des communes jouables :
  * les 34 875 communes de métropole et des DROM (TYPECOM = COM du COG 2026) ;
  * les communes des collectivités d'outre-mer : Saint-Pierre-et-Miquelon (975),
    Polynésie française (987), Nouvelle-Calédonie (988).
Ne sont PAS comptés comme communes : arrondissements municipaux (ARM),
communes déléguées (COMD) et associées (COMA), ni Saint-Barthélemy et Saint-Martin
(collectivités sans communes), Wallis-et-Futuna (circonscriptions), TAAF (districts)
et Clipperton.

Sources (Licence Ouverte) :
  - INSEE, COG 2026 : https://www.insee.fr/fr/information/8740222
  - INSEE, populations légales en vigueur au 1er janvier 2026 (millésime 2023)
  - INSEE, populations des COM ; Mayotte : recensement 2017
Les mêmes fichiers sont publiés par Etalab/DINUM dans le dépôt
https://github.com/datagouv/decoupage-administratif (dossier sources/), qui alimente
geo.api.gouv.fr. Ce script lit un dossier local de sources ou les télécharge.

Usage :
  python3 scripts/import_cog.py --sources sources/cog2026 --out data
  python3 scripts/import_cog.py --download --out data      # depuis insee.fr / GitHub
Aucune dépendance hors bibliothèque standard Python 3.9+.
"""
import argparse, csv, hashlib, io, json, math, os, sys, time, unicodedata, urllib.request
from collections import defaultdict, Counter

COG_YEAR = 2026
# Fichiers officiels publiés par l'INSEE (page COG 2026) puis miroir Etalab sur GitHub.
DOWNLOADS = {
    'communes.csv': ['https://www.insee.fr/fr/statistiques/fichier/8740222/v_commune_2026.csv'],
    'departements.csv': ['https://www.insee.fr/fr/statistiques/fichier/8740222/v_departement_2026.csv'],
    'regions.csv': ['https://www.insee.fr/fr/statistiques/fichier/8740222/v_region_2026.csv'],
    'arrondissements.csv': ['https://www.insee.fr/fr/statistiques/fichier/8740222/v_arrondissement_2026.csv'],
    'mouvements-communes.csv': ['https://www.insee.fr/fr/statistiques/fichier/8740222/v_mvt_commune_2026.csv'],
}
GITHUB_RAW = 'https://raw.githubusercontent.com/datagouv/decoupage-administratif/master/sources/'
REPO_ONLY = ['donnees_communes.csv', 'donnees_communes_mayotte.csv', 'collectivites-outremer.csv']
UA = 'FranceDex-import/2.0 (jeu non commercial ; contact via le dépôt du projet)'

COM_KEEP = {'975': "Saint-Pierre-et-Miquelon", '987': 'Polynésie française', '988': 'Nouvelle-Calédonie'}
COM_EXCLUDED = {'977': 'Saint-Barthélemy (collectivité sans communes)', '978': 'Saint-Martin (collectivité sans communes)',
                '984': 'TAAF (districts, pas de communes)', '986': 'Wallis-et-Futuna (circonscriptions)', '989': 'Clipperton (pas de commune)'}

# Îles maritimes de métropole (hors Corse), appariées par (nom, département).
ISLANDS = {'29': ['Ouessant', 'Île-Molène', 'Île-de-Sein', 'Île-de-Batz'], '22': ['Île-de-Bréhat'],
           '56': ['Groix', 'Île-aux-Moines', "Île-d'Arz", "Île-d'Houat", 'Hœdic', 'Le Palais', 'Bangor', 'Sauzon', 'Locmaria'],
           '85': ["L'Île-d'Yeu", "Noirmoutier-en-l'Île", 'Barbâtre', 'La Guérinière', "L'Épine"],
           '17': ["Île-d'Aix", 'Ars-en-Ré', 'La Couarde-sur-Mer', 'Le Bois-Plage-en-Ré', 'La Flotte', 'Loix', 'Les Portes-en-Ré',
                  'Rivedoux-Plage', 'Saint-Clément-des-Baleines', 'Saint-Martin-de-Ré', 'Sainte-Marie-de-Ré', "Le Château-d'Oléron",
                  "Dolus-d'Oléron", 'La Brée-les-Bains', 'Le Grand-Village-Plage', "Saint-Denis-d'Oléron", "Saint-Georges-d'Oléron",
                  "Saint-Pierre-d'Oléron", 'Saint-Trojan-les-Bains']}
ISLAND_DEPS = {'2A', '2B', '971', '972', '974', '976', '975', '987', '988'}

# Sélection éditoriale « patrimoine » (en plus des 54 communes de la Phase 1) : (nom, dép., patrimoine, notoriété) sur 5.
HERITAGE = [
    ('Arles', '13', 5, 5), ('Nîmes', '30', 5, 5), ('Orange', '84', 5, 4), ('Vers-Pont-du-Gard', '30', 5, 5), ('Albi', '81', 5, 4),
    ('Le Havre', '76', 4, 4), ('Nancy', '54', 5, 4), ('Bourges', '18', 5, 3), ('Chartres', '28', 5, 4), ('Arc-et-Senans', '25', 5, 3),
    ('Salins-les-Bains', '39', 4, 2), ('Briançon', '05', 4, 3), ('Mont-Dauphin', '05', 4, 2), ('Neuf-Brisach', '68', 4, 2),
    ('Besançon', '25', 4, 3), ('Blaye', '33', 4, 2), ('Saint-Martin-de-Ré', '17', 4, 3), ('Camaret-sur-Mer', '29', 4, 2),
    ('Arras', '62', 4, 3), ('Villefranche-de-Conflent', '66', 5, 3), ('Mont-Louis', '66', 4, 2), ('Saint-Vaast-la-Hougue', '50', 4, 2),
    ('Saint-Savin', '86', 5, 2), ('Marmagne', '21', 4, 2), ('Conques-en-Rouergue', '12', 5, 4), ('Saumur', '49', 4, 4), ('Blois', '41', 4, 4),
    ('Chinon', '37', 4, 3), ('Chenonceaux', '37', 5, 5), ('Orléans', '45', 4, 4), ('Angers', '49', 4, 3), ('Les Eyzies', '24', 5, 4),
    ('Eguisheim', '68', 4, 3), ('Roussillon', '84', 4, 4), ('Les Baux-de-Provence', '13', 4, 4), ('Moustiers-Sainte-Marie', '04', 4, 4),
    ('Èze', '06', 4, 4), ('Saint-Paul-de-Vence', '06', 4, 4), ('Cassis', '13', 3, 4), ('Aigues-Mortes', '30', 4, 4), ('Uzès', '30', 4, 3),
    ('Cordes-sur-Ciel', '81', 4, 4), ('Saint-Guilhem-le-Désert', '34', 5, 4), ('Minerve', '34', 4, 3), ('Saint-Jean-de-Luz', '64', 3, 4),
    ('Espelette', '64', 3, 4), ('Saint-Jean-Pied-de-Port', '64', 4, 4), ('La Roque-Gageac', '24', 4, 4), ('Beynac-et-Cazenac', '24', 4, 4),
    ('Domme', '24', 4, 3), ('Collonges-la-Rouge', '19', 4, 4), ('Turenne', '19', 4, 3), ('Oradour-sur-Glane', '87', 5, 5),
    ('Talmont-sur-Gironde', '17', 4, 3), ('Cognac', '16', 3, 4), ('Dinan', '22', 4, 3), ('Rochefort-en-Terre', '56', 4, 4),
    ('Pont-Aven', '29', 4, 4), ('Bayeux', '14', 5, 4), ('Deauville', '14', 3, 5), ('Lyons-la-Forêt', '27', 4, 3), ('Beuvron-en-Auge', '14', 4, 3),
    ('Barfleur', '50', 4, 3), ('Pierrefonds', '60', 4, 4), ('Le Touquet-Paris-Plage', '62', 3, 4), ('Épernay', '51', 4, 4),
    ('Hautvillers', '51', 4, 3), ('Aÿ-Champagne', '51', 4, 3), ('Flavigny-sur-Ozerain', '21', 4, 3), ('Cluny', '71', 5, 4),
    ('Yvoire', '74', 4, 4), ('Vichy', '03', 4, 4), ('Salers', '15', 4, 4), ('Saintes-Maries-de-la-Mer', '13', 4, 4), ('Calvi', '2B', 4, 4),
    ('Corte', '2B', 4, 3), ('Gavarnie-Gèdre', '65', 5, 4), ('Azay-le-Rideau', '37', 5, 4), ('Villandry', '37', 4, 4), ('Cheverny', '41', 4, 4),
    ('Marennes-Hiers-Brouage', '17', 4, 3), ('Moissac', '82', 5, 3), ('Gorges du Tarn Causses', '48', 4, 3), ('Lagrasse', '11', 4, 3), ('Peyrepertuse', '11', 0, 0)]
CAPITAL = '75056'


def norm(s):
    s = unicodedata.normalize('NFD', s)
    return ''.join(ch for ch in s if unicodedata.category(ch) != 'Mn').lower()


def fetch(url, dest):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=120) as r, open(dest, 'wb') as f:
        f.write(r.read())


def download(srcdir):
    os.makedirs(srcdir, exist_ok=True)
    for name, urls in list(DOWNLOADS.items()) + [(n, []) for n in REPO_ONLY]:
        dest = os.path.join(srcdir, name)
        for url in urls + [GITHUB_RAW + name]:
            try:
                print('  téléchargement', url); fetch(url, dest); break
            except Exception as e:
                print('   échec :', e)
        else:
            sys.exit(f'Impossible de récupérer {name}')
        time.sleep(1)


def read_csv(path, delim=','):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f, delimiter=delim))


def series_index(code):
    """Indice de série : nombre fixe entre 0 et 1, reproductible, dérivé du code INSEE."""
    h = hashlib.sha256(('FranceDex-serie-2026:' + code).encode()).digest()
    return int.from_bytes(h[:8], 'big') / 2 ** 64


def pretty_date(d):
    y, m, j = d.split('-')
    mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][int(m) - 1]
    return f"{'1er' if j == '01' else int(j)} {mois} {y}"


def liste(names):
    names = list(dict.fromkeys(names))
    if len(names) <= 1: return ''.join(names)
    if len(names) > 6: return ', '.join(names[:5]) + f' et {len(names) - 5} autres'
    return ', '.join(names[:-1]) + ' et ' + names[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sources', default='sources/cog2026')
    ap.add_argument('--download', action='store_true')
    ap.add_argument('--curated', default='sources/phase1_communes.json')
    ap.add_argument('--out', default='data')
    a = ap.parse_args()
    if a.download: download(a.sources)
    S = lambda n: os.path.join(a.sources, n)

    cog = read_csv(S('communes.csv'))
    regions = {r['REG']: r['LIBELLE'] for r in read_csv(S('regions.csv'))}
    reg_cl = {r['CHEFLIEU']: r['REG'] for r in read_csv(S('regions.csv'))}
    deps = {d['DEP']: d for d in read_csv(S('departements.csv'))}
    arr = read_csv(S('arrondissements.csv'))
    pref = {d['CHEFLIEU'] for d in deps.values()}
    souspref = {r['CHEFLIEU'] for r in arr} - pref
    arr_name = {r['ARR']: r['LIBELLE'] for r in arr}

    # Populations légales
    pop = {}
    for r in read_csv(S('donnees_communes.csv'), ';'):
        pop[r['COM']] = int(r['PMUN'].replace(' ', '') or 0)
    for r in read_csv(S('donnees_communes_mayotte.csv'), ';'):
        pop['97' + r['CODCOM']] = int(r['PMUN'].replace(' ', '') or 0)  # DEP 976 + CODCOM 601 -> 97601
    # Paris, Lyon, Marseille : somme des arrondissements municipaux
    plm = defaultdict(int)
    for r in cog:
        if r['TYPECOM'] == 'ARM': plm[r['COMPARENT']] += pop.get(r['COM'], 0)
    for k, v in plm.items(): pop[k] = v

    comd = Counter(r['COMPARENT'] for r in cog if r['TYPECOM'] in ('COMD', 'COMA'))
    rows = []
    for r in cog:
        if r['TYPECOM'] != 'COM': continue
        rows.append(dict(code=r['COM'], nom=r['LIBELLE'], dep=r['DEP'], reg=r['REG'], arr=r['ARR'], pop=pop.get(r['COM']), zone='drom' if r['DEP'].startswith('97') else 'metro'))
    n_cog = len(rows)
    excluded_com = Counter()
    for r in read_csv(S('collectivites-outremer.csv')):
        c = r['code_collectivite']
        if c in COM_KEEP:
            rows.append(dict(code=r['code_commune'], nom=r['nom_commune'], dep=c, reg='COM', arr='', pop=int(r['population'] or 0), zone='com'))
        else:
            excluded_com[COM_EXCLUDED.get(c, c)] += 1
    regions['COM'] = "Collectivités d'outre-mer"
    depnames = {k: v['LIBELLE'] for k, v in deps.items()}; depnames.update(COM_KEEP)
    depreg = {k: v['REG'] for k, v in deps.items()}; depreg.update({k: 'COM' for k in COM_KEEP})
    codes = [r['code'] for r in rows]
    assert len(codes) == len(set(codes)), 'codes INSEE en double'
    missing_pop = [r['code'] for r in rows if r['pop'] is None]
    for r in rows:
        if r['pop'] is None: r['pop'] = -1

    # Historique (mouvements du COG) -> faits vérifiables
    mv = read_csv(S('mouvements-communes.csv'))
    current = set(codes)
    nouvelle = defaultdict(lambda: defaultdict(list)); renames = defaultdict(list); absorbed = defaultdict(lambda: defaultdict(list))
    for m in mv:
        ap_, av = m['COM_AP'], m['COM_AV']
        if ap_ not in current or m['TYPECOM_AP'] != 'COM': continue
        if m['MOD'] == '32' and m['TYPECOM_AV'] == 'COM':
            nouvelle[ap_][m['DATE_EFF']].append(m['LIBELLE_AV'])
        elif m['MOD'] in ('31', '33') and m['TYPECOM_AV'] == 'COM' and av != ap_:
            absorbed[ap_][m['DATE_EFF']].append(m['LIBELLE_AV'])
        elif m['MOD'] == '10' and av == ap_ and m['LIBELLE_AV'] != m['LIBELLE_AP']:
            renames[ap_].append((m['DATE_EFF'], m['LIBELLE_AV'], m['LIBELLE_AP']))
    history = {}
    for c in current:
        facts = []
        for d, lst in sorted(nouvelle.get(c, {}).items(), reverse=True):
            lst = list(dict.fromkeys(lst))
            if len(lst) >= 2: facts.append(f"Commune nouvelle créée le {pretty_date(d)} par le regroupement de {len(lst)} communes : {liste(lst)}.")
        for d, lst in sorted(absorbed.get(c, {}).items(), reverse=True)[:2]:
            lst = list(dict.fromkeys(lst))
            facts.append(f"A fusionné avec {liste(lst)} le {pretty_date(d)}.")
        rn = sorted(renames.get(c, []))
        if rn:
            d, old, new = rn[0]
            facts.append(f"Portait le nom de « {old} » jusqu'au {pretty_date(d)}.")
        if facts: history[c] = facts[:3]

    # Sélection éditoriale (Phase 1 + patrimoine)
    cur54 = {c['id']: c for c in json.load(open(a.curated, encoding='utf-8'))} if os.path.exists(a.curated) else {}
    by_name = defaultdict(list)
    for r in rows: by_name[(norm(r['nom']), r['dep'])].append(r['code'])
    heritage = {}; misses = []
    for c in cur54.values(): heritage[c['id']] = (c['s'][1], c['s'][2], c['fact'], c['tags'])
    for nom, dep, pa, no in HERITAGE:
        if pa == 0: continue
        k = by_name.get((norm(nom), dep))
        if not k: misses.append(f'{nom} ({dep})'); continue
        heritage.setdefault(k[0], (pa, no, '', []))
    islands = set()
    for dep, names in ISLANDS.items():
        for nm in names:
            k = by_name.get((norm(nm), dep))
            if k: islands.add(k[0])
            else: misses.append(f'île {nm} ({dep})')

    # Rangs de population par département
    bydep = defaultdict(list)
    for r in rows: bydep[r['dep']].append(r)
    for dep, lst in bydep.items():
        lst.sort(key=lambda r: -r['pop'])
        for i, r in enumerate(lst): r['rank'] = i + 1

    # Indice de rareté
    for r in rows:
        c, p = r['code'], max(r['pop'], 0)
        z = math.log10(p + 1)
        big = min(1, max(0, (z - 4) / 2.33)); small = min(1, max(0, (2.0 - z) / 2.0))
        P = max(big, small * .9)
        A = 1.0 if c in reg_cl else .75 if c in pref else .35 if c in souspref else 0
        G = .7 if r['zone'] == 'com' else .55 if r['zone'] == 'drom' else .5 if c in islands else .25 if r['dep'] in ('2A', '2B') else 0
        H = 0.0
        if c in heritage: pa, no = heritage[c][:2]; H = (pa + no) / 10
        if r['pop'] == 0 and r['dep'] == '55': H = 1.0  # villages morts pour la France
        if c == CAPITAL: H = 1.0
        R = series_index(c)
        r['ix'] = [round(H, 3), round(P, 3), A, G, round(R, 4)]
        # Tirage pondéré (clé d'Efraimidis-Spirakis) : chaque commune garde une chance d'être très rare,
        # le patrimoine, une population exceptionnelle (très grande ou minuscule), le statut et l'insularité
        # augmentent cette chance sans rien imposer.
        w = 1 + 100 * H + 4 * P + 3 * A + 2 * G
        r['score'] = R ** (1 / w) + (1 if c in ('75056', '50353') or (r['pop'] == 0 and r['dep'] == '55') else 0)
        flags = 0
        if c in pref: flags |= 1
        if c in reg_cl: flags |= 2
        if c in souspref: flags |= 4
        if c in islands or r['dep'] in ISLAND_DEPS: flags |= 8
        if r['zone'] == 'drom': flags |= 16
        if r['zone'] == 'com': flags |= 32
        if r['pop'] >= 50000: flags |= 64
        if 0 <= r['pop'] < 200: flags |= 128
        if c in heritage: flags |= 256
        if r['pop'] == 0 and r['dep'] == '55': flags |= 512
        if c in nouvelle: flags |= 1024
        if c == CAPITAL: flags |= 2048
        r['flags'] = flags

    total = len(rows)
    QUOTA = {5: 300, 4: 1960, 3: 3700, 2: 6500, 1: 8500}
    QUOTA[0] = total - sum(QUOTA.values())
    order = sorted(rows, key=lambda r: -r['score'])
    i = 0
    for t in (5, 4, 3, 2, 1, 0):
        for r in order[i:i + QUOTA[t]]: r['tier'] = t
        i += QUOTA[t]
    tiers = Counter(r['tier'] for r in rows)

    os.makedirs(a.out, exist_ok=True)
    rows.sort(key=lambda r: (r['dep'].replace('2A', '20A').replace('2B', '20B'), r['code']))
    with open(os.path.join(a.out, 'communes.tsv'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('code\tnom\tdep\tpop\ttier\tflags\trank\tix\n')
        for r in rows:
            f.write('\t'.join([r['code'], r['nom'], r['dep'], str(r['pop']), str(r['tier']), str(r['flags']), str(r['rank']), ','.join(str(x) for x in r['ix'])]) + '\n')
    json.dump(history, open(os.path.join(a.out, 'history.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    curated = {c: {'pa': v[0], 'no': v[1], 'fact': v[2]} for c, v in heritage.items()}
    for c in rows:
        if c['flags'] & 512:
            curated[c['code']] = {'pa': 5, 'no': 4, 'fact': "Village détruit pendant la bataille de Verdun en 1916 et jamais reconstruit : la commune, « morte pour la France », n'a aucun habitant."}
    json.dump(curated, open(os.path.join(a.out, 'curated.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    depcount = Counter(r['dep'] for r in rows)
    ART = {'0': 'de ', '1': "d'", '2': 'du ', '3': 'de la ', '4': 'des ', '5': "de l'", '6': 'des ', '7': 'de las ', '8': 'de los '}
    de_dep = {k: ART.get(v['TNCC'], 'de ') + v['NCCENR'] for k, v in deps.items()}
    de_dep.update({'975': 'de Saint-Pierre-et-Miquelon', '987': 'de la Polynésie française', '988': 'de la Nouvelle-Calédonie'})
    regrows = {r['REG']: r for r in read_csv(S('regions.csv'))}
    de_reg = {k: ART.get(v['TNCC'], 'de ') + v['NCCENR'] for k, v in regrows.items()}; de_reg['COM'] = "des collectivités d'outre-mer"
    zones = {'regions': {k: v for k, v in regions.items() if k in {r['reg'] for r in rows}},
             'regde': {k: de_reg[k] for k in regions if k in {r['reg'] for r in rows}},
             'deps': {d: {'n': depnames[d], 'de': de_dep[d], 'reg': depreg[d], 'count': depcount[d], 'pref': deps[d]['CHEFLIEU'] if d in deps else ''} for d in depcount},
             'arr': {}}
    json.dump(zones, open(os.path.join(a.out, 'zones.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    meta = {'cog': COG_YEAR, 'generated': time.strftime('%Y-%m-%d'), 'total': total, 'cog_communes': n_cog,
            'com_communes': total - n_cog, 'by_zone': Counter(r['zone'] for r in rows), 'tiers': {str(k): tiers[k] for k in range(6)},
            'excluded': {'arrondissements_municipaux': sum(1 for r in cog if r['TYPECOM'] == 'ARM'),
                         'communes_deleguees': sum(1 for r in cog if r['TYPECOM'] == 'COMD'),
                         'communes_associees': sum(1 for r in cog if r['TYPECOM'] == 'COMA'), 'collectivites': dict(excluded_com)},
            'population_missing': missing_pop, 'heritage': len(heritage), 'islands': sum(1 for r in rows if r['flags'] & 8),
            'curation_misses': misses, 'history_facts': len(history),
            'sources': ['INSEE, Code officiel géographique 2026', 'INSEE, populations légales en vigueur au 1er janvier 2026',
                        'INSEE, populations des collectivités d\'outre-mer', 'INSEE, recensement de Mayotte 2017']}
    json.dump(meta, open(os.path.join(a.out, 'meta.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({k: meta[k] for k in ('total', 'cog_communes', 'com_communes', 'by_zone', 'tiers', 'excluded', 'heritage', 'islands', 'history_facts')}, ensure_ascii=False))
    if misses: print('Non appariés :', misses)
    if missing_pop: print('Sans population :', missing_pop)


if __name__ == '__main__':
    main()
