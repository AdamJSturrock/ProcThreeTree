"""Replay every default trial from the audit, testing both GLBs and rendering pairs."""
import csv
import json
import os
import subprocess
import sys
from pathlib import Path

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('dist/studies/catalogue.csv')
destination = Path('dist/studies/gallery')
destination.mkdir(exist_ok=True, parents=True)
with source.open(encoding='utf-8', newline='') as file:
    changes = [r for r in csv.DictReader(file) if r['changes']]

index = ['# Default trials', '',
         'Each pair shows the original on the left and the trial on the right. '
         'Both are exported GLBs rendered after reloading. The camera, lighting and scale are shared '
         'within each pair. Each label highlights one measurement or arrangement. '
         'The [catalogue](../catalogue.csv) lists all adjustments and full dimensions in metres.', '',
         '[Methods and limitations](../../studies.md)', '']
for offset in range(0, len(changes), 15):
    rows = changes[offset:offset+15]
    name = 'pairs-' + str(1 + offset // 15).zfill(2)
    title = f"{rows[0]['species']} to {rows[-1]['species']}"
    index += ['## ' + title, '', f'![Before and after, {title}]({name}.webp)', '',
              ', '.join(r['species'] for r in rows), '']
    if len(sys.argv) > 2 and name not in sys.argv[2:]:
        continue
    config = dict(name=name, rows=[[int(r['id']), r['changes'].split()[0]] for r in rows])
    print(name, title, flush=True)
    subprocess.run(['node', 'test/gpu.js', '--study-render'], check=True,
                   env=dict(os.environ, STUDY_ASSETS=json.dumps(config)))
    subprocess.run(['magick', 'dist/test/'+name+'.png', '-quality', '90', destination / (name+'.webp')],
                   check=True)
(destination / 'README.md').write_text('\n'.join(index), encoding='utf-8')
