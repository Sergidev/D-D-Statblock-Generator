"""Build the preset monster files from an Open5e data checkout.

Usage:
  git clone --depth 1 --filter=blob:none --sparse https://github.com/open5e/open5e-api.git /tmp/open5e
  (cd /tmp/open5e && git sparse-checkout set data/v1 data/v2)
  python3 scripts/build-monsters.py /tmp/open5e/data

Writes src/data/monsters/<source>.json (full stat blocks, loaded on demand) and
src/data/monsters/index.json (name, CR, type line and source of every monster, for the picker).
The SRD 5.1 file (srd51.json) and the ability library (srd-library.json) are kept as they are.

Only open-licensed content is converted. Licenses and attribution live in public/licenses.html.
"""
import json, re, sys, os

DATA = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'monsters')

# id, Open5e folder, format
SOURCES = [
    ('srd52', 'v2/wizards-of-the-coast/srd-2024', 'v2'),
    ('tob', 'v1/tob', 'v1'),
    ('tob2', 'v1/tob2', 'v1'),
    ('tob3', 'v1/tob3', 'v1'),
    ('cc', 'v1/cc', 'v1'),
    ('a5emm', 'v1/menagerie', 'v1'),
    ('bfrd', 'v1/blackflag', 'v1p'),  # its "perception" field is the passive score
]


def J(s):
    if isinstance(s, (list, dict)):
        return s
    try:
        return json.loads(s) if s else None
    except Exception:
        return None


def clean(text):
    if not text:
        return ''
    t = text.replace('\r', '').replace('\u00a0', ' ')
    t = re.sub(r'<br\s*/?>', '\n', t)
    t = re.sub(r'\s*\[[^\]]*\]\|\w+\|\w+', '', t)  # SRD 5.2 cross-reference tags: "Sphere [Area of Effect]|XPHB|Sphere"
    t = re.sub(r'</?\w+[^>]*>', '', t)
    t = re.sub(r'\b[A-Z]\w*(?: [A-Z]\w*)?\|[A-Z]{2,6}\|', '', t)  # "Cover|XPHB|Total Cover" -> "Total Cover"
    t = re.sub(r'^\s*[\*•]\s+', '', t, flags=re.M)  # markdown bullets
    t = re.sub(r'\n{2,}', '\n', t)
    t = t.replace('*', '')  # stray markdown emphasis
    t = re.sub(r'(?<![A-Za-z0-9])_([^_\n]+)_(?![A-Za-z0-9])', r'\1', t)
    t = re.sub(r'[ \t]{2,}', ' ', t)
    t = re.sub(r' +([,.;:])', r'\1', t)
    return t.strip()


def signed(n):
    return f'+{n}' if n >= 0 else f'−{abs(n)}'


def feet(s):
    """tob3 writes 60' for 60 ft."""
    return re.sub(r"(\d+)\s*['’]", r'\1 ft.', s or '')


def hit_dice(h):
    h = (h or '').strip()
    m = re.match(r'^(\d+d\d+)\s*([+-])\s*(\d+)$', h)
    return f'{m.group(1)} {m.group(2)} {m.group(3)}' if m else h


def hp(points, dice):
    d = hit_dice(dice)
    return f'{points} ({d})' if d else str(points)


def speed(s):
    s = J(s) or {}
    parts = [f"{s.get('walk') or 0} ft."]
    for k in ('burrow', 'climb', 'fly', 'swim'):
        if s.get(k):
            p = f'{k} {s[k]} ft.'
            if k == 'fly' and s.get('hover'):
                p += ' (hover)'
            parts.append(p)
    txt = ', '.join(parts)
    if s.get('notes'):
        txt += f" ({s['notes']})"
    return txt


def cr_text(v):
    v = str(v).strip()
    try:
        f = float(v)
    except ValueError:
        return v
    return {0.125: '1/8', 0.25: '1/4', 0.5: '1/2'}.get(f, str(int(f)) if f == int(f) else v)


def meta(size, typ, subtype, alignment):
    out = f'{size.title()} {typ.lower()}'
    if subtype:
        out += f' ({subtype.lower()})'
    if alignment:
        out += f', {alignment.lower()}'
    return out


ABIL = [('strength', 'Str'), ('dexterity', 'Dex'), ('constitution', 'Con'), ('intelligence', 'Int'), ('wisdom', 'Wis'), ('charisma', 'Cha')]
SKILLS = ['acrobatics', 'animal_handling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation',
          'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight_of_hand', 'stealth', 'survival']
SKILL_NAMES = {'animal_handling': 'Animal Handling', 'sleight_of_hand': 'Sleight of Hand'}


def skill_name(k):
    return SKILL_NAMES.get(k, k.replace('_', ' ').title())


def section(kind, items, intro=''):
    return {'kind': kind, 'intro': intro, 'entries': items, 'outro': ''}


# ---------------------------------------------------------------- Open5e v1 (flat monster rows)

def senses_v1(f, passive_field):
    s = feet(clean(f.get('senses') or ''))
    if s in ('-', '—'):
        s = ''
    s = re.sub(r'\bPassive Perception', 'passive Perception', s)
    if passive_field and 'passive' not in s and f.get('perception') is not None:
        s = (s + ', ' if s else '') + f"passive Perception {f['perception']}"
    return s


def convert_v1(folder, passive_field=False):
    rows = json.load(open(os.path.join(DATA, folder, 'Monster.json')))

    def entries(js):
        out = []
        for a in J(js) or []:
            name = clean(a.get('name', ''))
            text = clean(a.get('desc', ''))
            if name or text:
                out.append({'name': name, 'text': text})
        return out

    monsters = []
    for row in rows:
        f = row['fields']
        props = {}
        saves = [f"{abbr} {signed(f[k + '_save'])}" for k, abbr in ABIL if f.get(k + '_save') is not None]
        if saves:
            props['saves'] = ', '.join(saves)
        sk = J(f.get('skills_json')) or {}
        if sk:
            props['skills'] = ', '.join(f'{skill_name(k)} {signed(v)}' for k, v in sorted(sk.items()) if isinstance(v, int))
        for key, field in (('vulnerabilities', 'damage_vulnerabilities'), ('resistances', 'damage_resistances'),
                           ('immunities', 'damage_immunities'), ('conditionImmunities', 'condition_immunities')):
            if f.get(field):
                props[key] = clean(f[field])
        secs = []
        for kind, field in (('traits', 'special_abilities_json'), ('actions', 'actions_json'), ('bonus', 'bonus_actions_json'),
                            ('reactions', 'reactions_json')):
            items = entries(f.get(field))
            if items:
                secs.append(section(kind, items))
        legendary = entries(f.get('legendary_actions_json'))
        if legendary:
            secs.append(section('legendary', legendary, clean(f.get('legendary_desc', ''))))
        ac = str(f['armor_class']) + (f" ({clean(f['armor_desc'])})" if f.get('armor_desc') else '')
        monsters.append({
            'name': clean(f['name']),
            'meta': meta(f['size'], f['type'], f.get('subtype'), f.get('alignment')),
            'ac': ac,
            'hp': hp(f['hit_points'], f.get('hit_dice')),
            'speed': speed(f.get('speed_json')),
            'abilities': {'str': f['strength'], 'dex': f['dexterity'], 'con': f['constitution'],
                          'int': f['intelligence'], 'wis': f['wisdom'], 'cha': f['charisma']},
            'props': props,
            'senses': senses_v1(f, passive_field),
            'languages': re.sub(r',(?=\S)', ', ', clean(f.get('languages') or '')) or '—',
            'cr': cr_text(f['challenge_rating']),
            'sections': secs,
        })
    return monsters


# ---------------------------------------------------------------- Open5e v2 (relational, used for SRD 5.2)

ATTACK = re.compile(r'^((?:Melee or Ranged|Melee|Ranged) Attack Roll: [+−-]?\d+(?: to hit)?(?: \([^)]*\))?, .*?(?:ft|feet)\.)\s+(?=\d|[A-Z])')


def add_hit(text):
    """Open5e drops the 'Hit:' label from SRD 5.2 attacks; put it back."""
    if 'Hit:' in text:
        return text
    return ATTACK.sub(r'\1 Hit: ', text, count=1)


def uses_suffix(a):
    t, p = a.get('uses_type'), a.get('uses_param')
    if t in ('RECHARGE_ON_ROLL', 'RECHARGE'):
        return f' (Recharge {p}–6)' if p and p < 6 else ' (Recharge 6)'
    if t == 'PER_DAY' and p:
        return f' ({p}/Day)'
    if t == 'RECHARGE_AFTER_REST':
        return ' (Recharges after a Short or Long Rest)'
    return ''


def convert_v2(folder):
    base = os.path.join(DATA, folder)
    creatures = json.load(open(os.path.join(base, 'Creature.json')))
    traits, actions = {}, {}
    for t in json.load(open(os.path.join(base, 'CreatureTrait.json'))):
        traits.setdefault(t['fields']['parent'], []).append(t['fields'])
    for a in json.load(open(os.path.join(base, 'CreatureAction.json'))):
        actions.setdefault(a['fields']['parent'], []).append(a['fields'])

    monsters = []
    for c in creatures:
        f = c['fields']
        name = f['name']
        short = name.split()[-1].lower()
        props = {}
        saves = []
        for k, abbr in ABIL:
            sv = f.get('saving_throw_' + k)
            mod = (f['ability_score_' + k] - 10) // 2
            if sv is not None and sv != mod:
                saves.append(f'{abbr} {signed(sv)}')
        if saves:
            props['saves'] = ', '.join(saves)
        skills = [f'{skill_name(k)} {signed(f["skill_bonus_" + k])}' for k in SKILLS if f.get('skill_bonus_' + k) is not None]
        if skills:
            props['skills'] = ', '.join(skills)
        for key, field in (('vulnerabilities', 'damage_vulnerabilities_display'), ('resistances', 'damage_resistances_display'),
                           ('immunities', 'damage_immunities_display'), ('conditionImmunities', 'condition_immunities_display')):
            if f.get(field):
                props[key] = f[field]
        senses = [f'{s} {f[s + "_range"]} ft.' for s in ('blindsight', 'darkvision', 'tremorsense', 'truesight') if f.get(s + '_range')]
        senses.append(f'passive Perception {f["passive_perception"]}')

        trait_list = traits.get(c['pk'], [])
        secs = []
        if trait_list:
            secs.append(section('traits', [{'name': t['name'], 'text': clean(t['desc'])} for t in trait_list]))
        acts = sorted(actions.get(c['pk'], []), key=lambda a: (a.get('order_in_statblock') or 0))
        for kind, atype in (('actions', 'ACTION'), ('bonus', 'BONUS_ACTION'), ('reactions', 'REACTION'), ('legendary', 'LEGENDARY_ACTION')):
            items = []
            for a in acts:
                if a['action_type'] != atype:
                    continue
                n = a['name']
                if not re.search(r'\((?:Recharge|\d+/Day)', n):
                    n += uses_suffix(a)
                if a.get('limited_to_form'):
                    n += f" ({a['limited_to_form']})"
                if (a.get('legendary_action_cost') or 1) > 1:
                    n += f" (Costs {a['legendary_action_cost']} Actions)"
                items.append({'name': n, 'text': add_hit(clean(a['desc']))})
            if not items:
                continue
            intro = ''
            if kind == 'legendary':
                lair = any('in Lair' in t['name'] for t in trait_list)
                intro = (f"Legendary Action Uses: 3{' (4 in Lair)' if lair else ''}. Immediately after another creature's turn, "
                         f'the {short} can expend a use to take one of the following actions. '
                         f'The {short} regains all expended uses at the start of each of its turns.')
            secs.append(section(kind, items, intro))
        ac = str(f['armor_class']) + (f" ({f['armor_detail']})" if f.get('armor_detail') else '')
        monsters.append({
            'name': name,
            'meta': meta(f['size'], f['type'], None, f.get('alignment')),
            'ac': ac,
            'hp': hp(f['hit_points'], f.get('hit_dice')),
            'speed': speed({k: f.get(k) for k in ('walk', 'burrow', 'climb', 'fly', 'swim', 'hover')}),
            'abilities': {k[:3]: f['ability_score_' + k] for k, _ in ABIL},
            'props': props,
            'senses': ', '.join(senses),
            'languages': f.get('languages_desc') or '—',
            'cr': cr_text(f['challenge_rating']),
            'sections': secs,
        })
    return monsters


# ---------------------------------------------------------------- write

os.makedirs(OUT, exist_ok=True)
index = []
# SRD 5.1 is already converted (same format); include it in the index.
for i, m in enumerate(json.load(open(os.path.join(OUT, 'srd51.json')))):
    index.append([m['name'], m['cr'], m['meta'], 'srd51', i])

for sid, folder, fmt in SOURCES:
    ms = convert_v2(folder) if fmt == 'v2' else convert_v1(folder, passive_field=fmt == 'v1p')
    ms = [m for m in ms if m['name']]
    ms.sort(key=lambda m: m['name'].lower())
    json.dump(ms, open(os.path.join(OUT, f'{sid}.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    for i, m in enumerate(ms):
        index.append([m['name'], m['cr'], m['meta'], sid, i])
    print(sid, len(ms))

index.sort(key=lambda r: (r[0].lower(), r[3]))
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('index', len(index))
