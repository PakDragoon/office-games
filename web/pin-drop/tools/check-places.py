#!/usr/bin/env python3
"""Check Pin Drop's place coordinates against Natural Earth shapes (a dev tool; not served).

Every World row with a country code must fall inside (or within ~25 km of) that country's polygon,
and every Pakistan row inside (or within ~5 km of) the given province. Catches swapped or mistyped
coordinates. Needs the Natural Earth 10m GeoJSON files (public domain):

  B=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
  curl -O $B/ne_10m_admin_0_countries.geojson -O $B/ne_10m_admin_1_states_provinces.geojson
  python3 web/pin-drop/tools/check-places.py <dir with those two files>
"""
import json, math, re, subprocess, sys

ROOT = __file__.rsplit('/web/', 1)[0]
geo = sys.argv[1] if len(sys.argv) > 1 else '.'


def rows(name):
    # Read the JS data through node so the check sees exactly what the server ships
    script = f"import('{ROOT}/server/src/data/{name}.js').then(m => console.log(JSON.stringify(Object.values(m)[0])))"
    return json.loads(subprocess.check_output(['node', '-e', script]))


def rings(geom):
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    return []


def inside(lng, lat, polys):
    for poly in polys:
        hit = False
        for k, ring in enumerate(poly):
            j = len(ring) - 1
            c = False
            for i in range(len(ring)):
                xi, yi = ring[i]
                xj, yj = ring[j]
                if (yi > lat) != (yj > lat) and lng < (xj - xi) * (lat - yi) / (yj - yi) + xi:
                    c = not c
                j = i
            if k == 0:
                hit = c
            elif c:
                hit = False   # inside a hole
            if not hit:
                break
        if hit:
            return True
    return False


def near_km(lng, lat, polys):
    """Distance in km to the nearest edge (flat projection around the point: fine for a few km)."""
    kx = 111.32 * math.cos(math.radians(lat))
    best = 1e9
    for poly in polys:
        for ring in poly:
            for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
                ax, ay = (x1 - lng) * kx, (y1 - lat) * 110.57
                bx, by = (x2 - lng) * kx, (y2 - lat) * 110.57
                dx, dy = bx - ax, by - ay
                t = 0 if dx == dy == 0 else max(0, min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
                best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best


countries = {}
for f in json.load(open(f'{geo}/ne_10m_admin_0_countries.geojson'))['features']:
    p = f['properties']
    for code in {p.get('ISO_A2_EH'), p.get('ISO_A2'), p.get('WB_A2')}:
        if code and code != '-99':
            countries.setdefault(code, []).extend(rings(f['geometry']))

PROV = {'Punjab': 'PB', 'Sind': 'SD', 'K.P.': 'KP', 'F.A.T.A.': 'KP', 'Baluchistan': 'BL', 'F.C.T.': 'IS',
        'Northern Areas': 'GB', 'Azad Kashmir': 'AJK'}
provinces = {}
for f in json.load(open(f'{geo}/ne_10m_admin_1_states_provinces.geojson'))['features']:
    p = f['properties']
    if p['adm0_a3'] == 'PAK':
        provinces.setdefault(PROV[p['name']], []).extend(rings(f['geometry']))

bad = 0
for label, data, shapes, slack in (('world', rows('pin-drop-world'), countries, 25),
                                     ('pakistan', rows('pin-drop-pakistan'), provinces, 5)):
    for name, lat, lng, _diff, _kind, code, *_ in data:
        if not code:
            continue
        polys = shapes.get(code)
        if polys is None:
            print(f'{label}: {name}: no shape for {code}')
            continue
        if not inside(lng, lat, polys):
            d = near_km(lng, lat, polys)
            if d > (30 if 'Island' in name else slack):   # offshore islands may be missing from the 10m shapes
                bad += 1
                print(f'{label}: {name} ({lat}, {lng}) is {d:.0f} km outside {code}')
            else:
                print(f'{label}: {name} is {d:.1f} km off the {code} outline (coast or border, fine)')
print('problems:', bad)
sys.exit(1 if bad else 0)
