"""Rebuild the small, offline species tables. Python 3.10+, standard library only."""
import csv
import hashlib
import io
import json
import subprocess
import sys
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from statistics import median, quantiles

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(sys.argv[1])
catalogue = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {assetCatalog} from './src/catalog.js'; console.log(JSON.stringify(assetCatalog))"
], cwd=ROOT))
names = {x['botanicalName']: x for x in catalogue if x['kind'] != 'rock'}
records = defaultdict(dict)
validation = defaultdict(dict)


def verified(name, md5):
    path = DATA / name
    # Reproduce the checksum provided in the corresponding Zenodo file listing.
    if hashlib.md5(path.read_bytes(), usedforsecurity=False).hexdigest() != md5:
        raise ValueError(f'Unexpected version or incomplete download: {name}')
    return path


def number(s):
    return float(s) if s and s != 'NA' else 0


def precision(v):
    return float(f'{v:.6g}')


def summary(rows):
    values = [v for v, _, _ in rows]
    stats = quantiles(values, n=4, method='inclusive') if len(values) > 1 else values * 3
    return dict(n=len(rows), sites=len({site for _, site, _ in rows}),
                quartiles=list(map(precision, stats)), refs=sorted({ref for _, _, ref in rows}))


def tallo():
    # Jucker et al. (2022), 10.1111/gcb.16302. Tallo 1.0.0, CC BY 4.0.
    path = verified('Tallo.csv', '39bc05164a8cafa237c9b5fea5d73544')
    by_taxon = defaultdict(lambda: defaultdict(list))
    with path.open(newline='') as f:
        for r in csv.DictReader(f):
            taxon = r['species']
            item = names.get(taxon)
            if not item or not item['isTree'] or r['height_outlier'] != 'N':
                continue
            h = number(r['height_m'])
            if h <= 0 or 'NA' in (r['latitude'], r['longitude']):
                continue
            site = r['latitude'] + ',' + r['longitude']
            ref = int(r['reference_id'])
            # Never mix individuals at the same reported coordinates across sets.
            holdout = int(hashlib.sha256(site.encode()).hexdigest(), 16) % 5 == 0
            add = by_taxon[taxon]
            add[('height', holdout)].append((h, site, ref))
            if not 0.75 <= h / item['height'] <= 1.25:
                continue
            d, cr = number(r['stem_diameter_cm']) / 100, number(r['crown_radius_m'])
            if d > 0:
                add[('diameter', holdout)].append((d / h, site, ref))
            if cr > 0 and r['crown_radius_outlier'] == 'N':
                add[('crown', holdout)].append((cr / h, site, ref))
    for taxon, traits in by_taxon.items():
        for (key, held), rows in traits.items():
            if held:
                if key != 'height':
                    validation[taxon][key] = summary(rows)
            else:
                entry = records[taxon].setdefault('tallo', {'heightM': names[taxon]['height']})
                entry[key] = summary(rows)


def australian_traits():
    # Falster, Gallagher et al. (2021), 10.1038/s41597-021-01006-6. AusTraits 6.0.0.
    path = verified('austraits-6.0.0.zip', '9e056c14fad2856b338d238e188f28bd')
    numeric = {'plant_height': 'm', 'leaf_length': 'mm', 'leaf_width': 'mm'}
    categorical = {'leaf_phyllotaxis', 'leaf_margin', 'leaf_compoundness', 'leaf_shape'}
    grouped = defaultdict(lambda: defaultdict(lambda: defaultdict(set)))
    with zipfile.ZipFile(path) as archive, archive.open('austraits-6.0.0/traits.csv') as raw:
        # Only ASCII identifiers, controlled terms and numeric values are consumed.
        for r in csv.DictReader(io.TextIOWrapper(raw, encoding='utf-8', errors='replace', newline='')):
            taxon, key, value = r['taxon_name'], r['trait_name'], r['value']
            if taxon not in names or r['life_stage'] != 'adult' or r['entity_type'] != 'species':
                continue
            if key in numeric:
                if r['unit'] != numeric[key] or r['basis_of_value'] != 'measurement':
                    continue
                if r['value_type'] not in ('minimum', 'maximum') or number(value) <= 0:
                    continue
                key += '_' + r['value_type']
                value = float(value)
            elif key not in categorical or r['value_type'] != 'mode' or not value:
                continue
            grouped[taxon][key][r['dataset_id']].add(value)
    for taxon, traits in grouped.items():
        entry = {}
        # One vote per dataset. Do not silently reconcile contradictory descriptions.
        for key in sorted(categorical):
            sources = traits[key]
            if sources:
                entry[key[5:]] = dict(values=sorted(set.union(*sources.values())), refs=sorted(sources))
        for key, label in [('leaf_length', 'lengthMM'), ('leaf_width', 'widthMM')]:
            low, high = traits[key+'_minimum'], traits[key+'_maximum']
            ids = sorted(low.keys() & high.keys())
            if ids:
                entry[label] = dict(range=[min(min(low[i]) for i in ids),
                                           max(max(high[i]) for i in ids)], refs=ids)
        heights = traits['plant_height_maximum']
        if heights:
            entry['maxM'] = dict(value=precision(median(median(sorted(v)) for v in heights.values())),
                                 refs=sorted(heights))
        if entry:
            records[taxon]['aus'] = entry


def grasses():
    path = verified('Master_trait_table_ecography.csv', '4538a322516049102fe841bf226f9333')
    with path.open(newline='') as f:
        for r in csv.DictReader(f):
            taxon = r['Species']
            if names.get(taxon, {}).get('kind') == 'grass' and number(r['Height']) > 0:
                records[taxon]['grassMeanM'] = precision(float(r['Height']))


def wood_density():
    # GWDD v2.2. Use model estimates, never pooled genera or ambiguous names.
    path = verified('gwddagg_v2.2_species.csv', 'a8f0317b62e9412df00bffc329015c89')
    with path.open(newline='') as f:
        for row in csv.DictReader(f):
            name = row['species']
            if name not in names or row['status_taxonomic'] != 'accepted':
                continue
            records[name]['wood'] = dict(
                mean=float(row['wsg_est']), trunk=float(row['wsg_est_trunk']),
                branch=float(row['wsg_est_branch']), n=int(row['nb']), sources=int(row['nb_sources']))


def habitat():
    # Read just the final harmonized sheet of the pinned workbook with the standard library.
    path = verified('Indicator.values-tables-2022-11-07-Zenodo.v2.xlsx',
                    '3519d41639647dde8d80042fc98b2ef5')
    with zipfile.ZipFile(path) as archive:
        strings = [''.join(node.itertext()) for node in ET.fromstring(archive.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(archive.read('xl/worksheets/sheet10.xml')).find('{*}sheetData')

    def value(cell):
        raw = cell.findtext('{*}v')
        if cell.get('t') == 's':
            return strings[int(raw)]
        return precision(float(raw))

    axes = [value(cell).lower() for cell in sheet[0][-6:]]
    assert axes == ['light', 'temperature', 'moisture', 'reaction', 'nutrients', 'salinity']
    for row in sheet[2:]:
        assert len(row) == 8
        name = value(row[1])
        if name in names:
            # No numeric value for x (indifferent) or NA. Zero salinity is a real value.
            ranks = {key: value(cell) for key, cell in zip(axes, row[2:]) if cell.get('t') != 's'}
            if ranks:
                records[name]['habitat'] = ranks


def write(dest, data, label):
    lines = ['// Generated by scripts/studies/import.py. See docs/studies.md for methods and attribution.',
             '// Jucker et al. (2022) doi:10.5281/zenodo.6637599 · CC BY 4.0']
    if label == 'observations':
        lines += ['// Falster, Gallagher et al. (2021) doi:10.5281/zenodo.11188867 · CC BY 4.0',
                  '// Fischer et al. (2026) doi:10.5281/zenodo.18262736 · CC BY 4.0',
                  '// Tichý et al. (2023) doi:10.5281/zenodo.7427088 · CC BY 4.0',
                  '// Grass means doi:10.5061/dryad.931zcrjqm']
    lines += ['// prettier-ignore', 'export const ' + label + ' = {']
    for name, row in sorted(data.items()):
        lines.append('  ' + json.dumps(name) + ': ' + json.dumps(row, separators=(',', ':')) + ',')
    (ROOT / dest).write_text('\n'.join(lines) + '\n}\n', encoding='utf-8')


tallo()
australian_traits()
grasses()
wood_density()
habitat()
write('src/studies/observations.js', records, 'observations')
write('scripts/studies/holdout.js', validation, 'holdout')
print(f'{len(records)} exact matches, {len(validation)} taxa with reserved measurements')
