"""Où sont passés les tokens de la session (conversation principale + sous-agents des workflows).
Usage effectif = entrée + 0,1 x lecture de cache + 2 x écriture de cache + 5 x sortie.
Le contenu des transcriptions est seulement compté, jamais interprété."""
import glob
import json
import os
import sys
from collections import defaultdict

# Session mesurée : celle de la vidéo 2 par défaut, ou l'identifiant passé en premier argument.
SESSION = sys.argv[1] if len(sys.argv) > 1 else '1c28a6cc-ea35-4abb-a0d4-d226de992964'
RACINE = os.path.expanduser('~/.claude/projects')


def lire(chemin):
    """Renvoie la liste des requêtes (une par identifiant de message) : modèle, usage, outils appelés."""
    req = {}
    ordre = []
    with open(chemin, encoding='utf-8', errors='replace') as f:
        for ligne in f:
            try:
                e = json.loads(ligne)
            except Exception:
                continue
            m = e.get('message') if isinstance(e, dict) else None
            if not isinstance(m, dict) or e.get('type') != 'assistant':
                continue
            u = m.get('usage') or {}
            mid = m.get('id') or e.get('uuid')
            if mid not in req:
                req[mid] = {'modele': m.get('model', '?'), 'in': 0, 'cw': 0, 'cr': 0, 'out': 0, 'outils': []}
                ordre.append(mid)
            r = req[mid]
            # la même réponse est écrite sur plusieurs lignes (un bloc par ligne) : on garde le maximum
            r['in'] = max(r['in'], u.get('input_tokens') or 0)
            r['cw'] = max(r['cw'], u.get('cache_creation_input_tokens') or 0)
            r['cr'] = max(r['cr'], u.get('cache_read_input_tokens') or 0)
            r['out'] = max(r['out'], u.get('output_tokens') or 0)
            for b in m.get('content') or []:
                if isinstance(b, dict) and b.get('type') == 'tool_use':
                    r['outils'].append(b.get('name', '?'))
    return [req[i] for i in ordre]


def eff(r):
    return r['in'] + 0.1 * r['cr'] + 2 * r['cw'] + 5 * r['out']


def brut(r):
    return r['in'] + r['cr'] + r['cw'] + r['out']


def famille(modele):
    m = (modele or '').lower()
    for nom in ('opus', 'sonnet', 'haiku', 'fable'):
        if nom in m:
            return nom
    return m or '?'


def categorie(outils):
    if not outils:
        return 'réponses et réflexion'
    if any(o.startswith('mcp__claude-in-chrome__') for o in outils):
        return 'Chrome (publication YouTube)'
    if 'Workflow' in outils:
        return 'écriture des scripts de workflow'
    if any(o in ('Read', 'Write', 'Edit', 'Bash', 'Glob', 'Grep', 'PowerShell') for o in outils):
        return 'fichiers et commandes'
    if any(o.startswith('mcp__') for o in outils):
        return 'autres outils de l’app'
    return 'questions, envois de fichiers, compétences'


# ————— conversation principale —————
principaux = [p for p in glob.glob(os.path.join(RACINE, '*', SESSION + '.jsonl'))]
groupes = defaultdict(float)
tot_principal = {'in': 0, 'cw': 0, 'cr': 0, 'out': 0, 'n': 0}
for chemin in principaux:
    reqs = lire(chemin)
    if not reqs:
        continue
    # taille des instructions (prompt système + liste d'outils) : entrée totale de la toute première requête
    premiere = reqs[0]
    sys_tokens = premiere['in'] + premiere['cw'] + premiere['cr']
    precedent = 'réponses et réflexion'
    for i, r in enumerate(reqs):
        for k in ('in', 'cw', 'cr', 'out'):
            tot_principal[k] += r[k]
        tot_principal['n'] += 1
        cat = categorie(r['outils'])
        part_sys = min(r['cr'], sys_tokens)
        groupes['instructions relues à chaque tour'] += 0.1 * part_sys
        groupes['relecture de la conversation'] += 0.1 * (r['cr'] - part_sys)
        # ce qui est écrit en cache = surtout les résultats des outils du tour précédent
        groupes[precedent] += 2 * r['cw'] + r['in']
        groupes[cat] += 5 * r['out']
        precedent = cat
    print(f'principal : {os.path.basename(os.path.dirname(chemin))[-40:]} · {len(reqs)} requêtes · instructions ≈ {sys_tokens} tokens')

# ————— sous-agents —————
NOMS_WF = {'wf_2d159bcf-a5c': '1. recherche + storyboard', 'wf_d7f3b63c-d3e': '2. briques + contrôleurs', 'wf_498bac9f-775': '3. chapitres, montage, revue, miniature'}
wf = defaultdict(lambda: {'eff': 0.0, 'brut': 0, 'n': 0, 'in': 0, 'cw': 0, 'cr': 0, 'out': 0})
par_modele = defaultdict(lambda: {'eff': 0.0, 'brut': 0})
par_agent = []
dossiers = glob.glob(os.path.join(RACINE, '*', SESSION, 'subagents', '**', 'agent-*.jsonl'), recursive=True)
for chemin in dossiers:
    d = os.path.basename(os.path.dirname(chemin))
    # libellé de l'agent d'après le journal du workflow
    agent_id = os.path.basename(chemin)[len('agent-'):-len('.jsonl')]
    reqs = lire(chemin)
    e = sum(eff(r) for r in reqs)
    b = sum(brut(r) for r in reqs)
    w = wf[d]
    w['eff'] += e
    w['brut'] += b
    w['n'] += 1
    for r in reqs:
        for k in ('in', 'cw', 'cr', 'out'):
            w[k] += r[k]
        fm = famille(r['modele'])
        par_modele[fm]['eff'] += eff(r)
        par_modele[fm]['brut'] += brut(r)
    par_agent.append((d, agent_id, e, b, famille(reqs[0]['modele']) if reqs else '?'))

labels = {}
for d in set(os.path.dirname(c) for c in dossiers):
    j = os.path.join(d, 'journal.jsonl')
    if os.path.exists(j):
        for ligne in open(j, encoding='utf-8', errors='replace'):
            try:
                e = json.loads(ligne)
            except Exception:
                continue
            if e.get('agentId') and e.get('label'):
                labels[e['agentId']] = e['label']

M = 1e6
print('\n=== CONVERSATION PRINCIPALE ===')
bp = tot_principal
ep = bp['in'] + 0.1 * bp['cr'] + 2 * bp['cw'] + 5 * bp['out']
print(f"requêtes {bp['n']} · brut {(bp['in'] + bp['cr'] + bp['cw'] + bp['out']) / M:.1f} M (entrée {bp['in'] / M:.2f} · écriture cache {bp['cw'] / M:.2f} · lecture cache {bp['cr'] / M:.1f} · sortie {bp['out'] / M:.2f}) · effectif {ep / M:.1f} M")
for k, v in sorted(groupes.items(), key=lambda x: -x[1]):
    print(f'  {v / M:6.2f} M  {k}')

print('\n=== SOUS-AGENTS PAR WORKFLOW ===')
tot_e = tot_b = 0
for d, w in sorted(wf.items(), key=lambda x: NOMS_WF.get(x[0], x[0])):
    tot_e += w['eff']
    tot_b += w['brut']
    print(f"{NOMS_WF.get(d, d):42s} agents {w['n']:3d} · brut {w['brut'] / M:7.1f} M (lecture cache {w['cr'] / M:6.1f} · écriture {w['cw'] / M:5.2f} · entrée {w['in'] / M:5.2f} · sortie {w['out'] / M:5.2f}) · effectif {w['eff'] / M:6.1f} M")
print(f'TOTAL sous-agents : brut {tot_b / M:.1f} M · effectif {tot_e / M:.1f} M')
print('\npar modèle (sous-agents) :', {k: f"effectif {v['eff'] / M:.1f} M, brut {v['brut'] / M:.1f} M" for k, v in par_modele.items()})

print('\n=== LES 22 AGENTS LES PLUS COÛTEUX (effectif) ===')
for d, a, e, b, fm in sorted(par_agent, key=lambda x: -x[2])[:22]:
    print(f"  {e / M:5.2f} M  [{fm:6s}] {NOMS_WF.get(d, d)[:2]} {labels.get(a, a)}")

# regroupement par rôle pour le workflow 3 et 2
roles = defaultdict(float)
for d, a, e, b, fm in par_agent:
    lab = labels.get(a, '?')
    if d == 'wf_498bac9f-775':
        if lab.startswith('chapitre'):
            r = '3a. les 5 chapitres'
        elif lab.startswith('critique'):
            r = '3c. critiques (2 tours)'
        elif lab.startswith('corrections'):
            r = '3d. corrections (2 tours)'
        elif 'miniature' in lab:
            r = '3e. miniature'
        else:
            r = '3b. mixage + assemblage'
    elif d == 'wf_d7f3b63c-d3e':
        r = '2b. contrôleurs' if lab.startswith('contrôle') else '2a. briques'
    else:
        r = '1. recherche + storyboard'
    roles[r] += e
print('\n=== PAR ÉTAPE (effectif) ===')
for k, v in sorted(roles.items()):
    print(f'  {v / M:6.2f} M  {k}')
print(f'\nTOTAL SESSION effectif : {(ep + tot_e) / M:.1f} M (principal {ep / M:.1f} M + sous-agents {tot_e / M:.1f} M)')
