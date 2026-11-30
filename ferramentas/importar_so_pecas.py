#!/usr/bin/env python3
# importar_so_pecas.py — gera o SQL que grava, em RASCUNHO, so a aula e os slides de um tema (hoje, o T001).
# Nao conecta ao banco, nao roda psql: so le conteudo/<TEMA>/pecas/aula.md, slides.md e afirmacoes.csv e escreve um .sql.
# Uso (pelo importar_so_pecas_v1.0.sh):
#   python3 -I ferramentas/importar_so_pecas.py <TEMA> <pasta_de_saida> [--aplicar]
# Padrao = simulacao: o SQL termina em ROLLBACK. Com --aplicar termina em COMMIT; --aplicar exige arvore git limpa e
# branch diferente de main/master.
# O que o SQL faz (e nada alem disso):
#   1. confere o formato das duas pecas com conteudo.conferir_formato / conteudo.erros_formato (como o importador geral);
#   2. cria a versao max+1 de cada tipo em rascunho, com checklist_conforme = false, salvo se ja existir versao com corpo igual;
#   3. grava as afirmacoes (codigos A#, D#, G#, H#, P# citados no corpo e presentes em afirmacoes.csv) SO na versao criada
#      agora, com ON CONFLICT DO NOTHING; nunca regrava afirmacao de versao existente;
#   4. mostra, antes de fechar, tipo, versao, status, caracteres e afirmacoes da versao nova.
# Nao toca em nenhuma outra peca nem em nenhuma outra tabela alem de conteudo.artefato e conteudo.afirmacao.
# A normalizacao do texto e a regra do titulo sao as mesmas de ferramentas/importar_tema.py (linhas 57-61).
import csv, datetime, os, re, subprocess, sys

TIPOS = ['aula', 'slides']
REF = re.compile(r'\b[ADPHG]\d+\b')

def dq(s, tag='cut'):
    s = s if isinstance(s, str) else str(s)
    k = tag
    while f'${k}$' in s: k += 'x'
    return f'${k}${s}${k}$'
def lit(v): return 'NULL' if v in (None, '') else dq(v)

def sair(msg, cod=1):
    print('ERRO: ' + msg); sys.exit(cod)

args = [a for a in sys.argv[1:] if not a.startswith('--')]
flags = [a for a in sys.argv[1:] if a.startswith('--')]
if len(args) != 2 or any(f != '--aplicar' for f in flags):
    sair('uso: python3 -I ferramentas/importar_so_pecas.py T001 <pasta_de_saida> [--aplicar]')
APLICAR = '--aplicar' in flags
tema = args[0].upper().replace('-', '')
if not re.fullmatch(r'T\d{3}', tema): sair(f'tema "{args[0]}" fora do padrao (exemplo: T001).')
AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pasta = os.path.join(AQUI, 'conteudo', tema)
if not os.path.isdir(pasta): sair(f'nao achei {pasta}')
pasta_saida = os.path.abspath(os.path.expanduser(args[1]))
if os.path.commonpath([pasta_saida, AQUI]) == AQUI: sair(f'a pasta de saida precisa ficar FORA do repositorio ({AQUI}).')

def git(*a):
    return subprocess.run(['git', '-C', AQUI, *a], capture_output=True, text=True)

if APLICAR:
    br = git('rev-parse', '--abbrev-ref', 'HEAD')
    if br.returncode != 0: sair('--aplicar exige repositorio git.')
    ramo = br.stdout.strip()
    if ramo in ('main', 'master', 'HEAD'): sair(f'--aplicar recusado: o branch atual e "{ramo}". Use um branch de trabalho.')
    st = git('status', '--porcelain')
    if st.returncode != 0 or st.stdout.strip(): sair('--aplicar recusado: a arvore git nao esta limpa (ha alteracoes ou arquivos novos).')

erros, avisos = [], []

# ---------- pecas (mesma leitura do importar_tema.py) ----------
pecas = {}
for tipo in TIPOS:
    f = os.path.join(pasta, 'pecas', f'{tipo}.md')
    if not os.path.exists(f): erros.append(f'falta {f}'); continue
    corpo = open(f, encoding='utf-8').read().replace('\r\n', '\n')
    m = re.search(r'^# (.+)$', corpo, re.M)
    titulo = re.sub(rf'^{tema[0]}-?{tema[1:]}\s*[—-]\s*', '', m.group(1).strip()) if m else tipo
    if not m: avisos.append(f'{tipo}: sem titulo "# {tema} — ..." (usei o nome do tipo)')
    pecas[tipo] = {'titulo': titulo, 'corpo': corpo}

# ---------- afirmacoes (mesmo CSV e mesmas regras do importar_tema.py) ----------
afirm = {}
fa = os.path.join(pasta, 'afirmacoes.csv')
if not os.path.exists(fa): erros.append(f'falta {fa}')
else:
    for i, r in enumerate(csv.DictReader(open(fa, encoding='utf-8-sig'), delimiter=';'), 2):
        cod = (r.get('codigo') or '').strip()
        if not REF.fullmatch(cod): erros.append(f'afirmacoes.csv linha {i}: codigo "{cod}" fora do padrao'); continue
        if cod in afirm: erros.append(f'afirmacoes.csv: codigo {cod} repetido'); continue
        if not (r.get('texto') or '').strip(): erros.append(f'afirmacoes.csv: {cod} sem texto')
        afirm[cod] = {k: (r.get(k) or '').strip() for k in ('texto', 'fonte_arquivo', 'trecho_literal')}
if erros:
    print('ERROS (nada foi gerado):'); [print('  - ' + e) for e in erros]; sys.exit(2)

usados = {}
for tipo, pc in pecas.items():
    citados = sorted(set(REF.findall(pc['corpo'])))
    usados[tipo] = [c for c in citados if c in afirm]
    fora = [c for c in citados if c not in afirm]
    if fora: avisos.append(f'{tipo}: citados no texto mas fora de afirmacoes.csv (nao entram): {", ".join(fora)}')

# ---------- SQL ----------
TEMA_SQL = f"replace(t.codigo,'-','')='{tema}'"
modo = 'APLICAR (COMMIT)' if APLICAR else 'SIMULACAO (ROLLBACK)'
L = [f'-- importar_so_pecas.py: {tema}, so aula e slides, em rascunho. Modo: {modo}.',
     '-- Gerado a partir de conteudo/' + tema + '/pecas/ e afirmacoes.csv. Nao ha nada alem de conteudo.artefato e conteudo.afirmacao.',
     '\\set ON_ERROR_STOP on', 'BEGIN;',
     f"DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM app.tema t WHERE {TEMA_SQL}) THEN RAISE EXCEPTION 'tema {tema} nao existe no banco'; END IF; END $$;",
     'CREATE TEMP TABLE _imp (tipo TEXT PRIMARY KEY, titulo TEXT, corpo TEXT);']
for tipo, pc in pecas.items():
    L.append(f"INSERT INTO _imp VALUES ('{tipo}', {dq(pc['titulo'])}, {dq(pc['corpo'])});")
L += ["\\echo 'conferencia de formato (erro impede; aviso nao):'",
      "SELECT tipo, f.gravidade, f.mensagem FROM _imp CROSS JOIN LATERAL conteudo.conferir_formato(tipo, corpo) f ORDER BY f.gravidade, tipo;",
      "DO $$ DECLARE e TEXT; BEGIN SELECT string_agg(tipo || ': ' || conteudo.erros_formato(tipo, corpo), ' | ') INTO e FROM _imp WHERE conteudo.erros_formato(tipo, corpo) IS NOT NULL;"
      " IF e IS NOT NULL THEN RAISE EXCEPTION 'formato_invalido: %', e; END IF; END $$;",
      'CREATE TEMP TABLE _novo (artefato_id BIGINT, tipo TEXT);',
      # versao nova em rascunho, so se nenhuma versao do tipo (em qualquer status) tem corpo igual
      f"""WITH ins AS (
INSERT INTO conteudo.artefato (tema_id, tipo, versao, status, titulo, corpo, checklist_conforme)
SELECT t.tema_id, i.tipo, coalesce((SELECT max(versao) FROM conteudo.artefato a WHERE a.tema_id = t.tema_id AND a.tipo::text = i.tipo), 0) + 1,
       'rascunho', i.titulo, i.corpo, false
  FROM _imp i CROSS JOIN app.tema t WHERE {TEMA_SQL}
   AND NOT EXISTS (SELECT 1 FROM conteudo.artefato a WHERE a.tema_id = t.tema_id AND a.tipo::text = i.tipo AND a.corpo = i.corpo)
RETURNING artefato_id, tipo::text AS tipo)
INSERT INTO _novo SELECT artefato_id, tipo FROM ins;"""]
for tipo in TIPOS:
    for cod in usados[tipo]:
        a = afirm[cod]
        L.append(f"""INSERT INTO conteudo.afirmacao (artefato_id, codigo, texto, fonte_arquivo, trecho_literal)
SELECT n.artefato_id, '{cod}', {dq(a['texto'])}, {lit(a['fonte_arquivo'])}, {dq(a['trecho_literal'] or '')}
  FROM _novo n WHERE n.tipo = '{tipo}'
ON CONFLICT (artefato_id, codigo) DO NOTHING;""")
esp = {t: (len(pecas[t]['corpo']), len(usados[t])) for t in TIPOS}
L += ["\\echo 'versoes criadas agora (esperado: uma linha para aula e uma para slides):'",
      "SELECT a.tipo::text AS tipo, a.versao, a.status::text AS status, length(a.corpo) AS caracteres,"
      " (SELECT count(*) FROM conteudo.afirmacao f WHERE f.artefato_id = a.artefato_id) AS afirmacoes"
      " FROM conteudo.artefato a JOIN _novo n USING (artefato_id) ORDER BY a.tipo::text;",
      f"\\echo 'esperado: {'; '.join(f'{t} {esp[t][0]} caracteres e {esp[t][1]} afirmacoes' for t in TIPOS)}'",
      "\\echo 'todas as versoes de aula e slides do tema, para conferir a numeracao:'",
      f"SELECT a.tipo::text AS tipo, a.versao, a.status::text AS status, length(a.corpo) AS caracteres FROM conteudo.artefato a JOIN app.tema t USING (tema_id) WHERE {TEMA_SQL} AND a.tipo::text IN ('aula','slides') ORDER BY a.tipo::text, a.versao;",
      'COMMIT;' if APLICAR else 'ROLLBACK;']

os.makedirs(pasta_saida, exist_ok=True)
carimbo = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
saida = os.path.join(pasta_saida, f'importar_so_pecas_{tema}_{"aplicar" if APLICAR else "simulacao"}_{carimbo}.sql')
with open(saida, 'x', encoding='utf-8') as fo: fo.write('\n'.join(L) + '\n')

print(f'{tema}: SQL de {"APLICACAO (termina em COMMIT)" if APLICAR else "SIMULACAO (termina em ROLLBACK)"} gerado. Nada foi enviado ao banco.')
print('Pecas lidas de conteudo/' + tema + '/pecas/: ' + ', '.join(f'{t}.md ({esp[t][0]} caracteres, {esp[t][1]} afirmacoes)' for t in TIPOS))
if avisos: print('AVISOS (nao impedem):'); [print('  - ' + a) for a in avisos]
print(f'\nArquivo gerado (fora do repositorio):\n  {saida}')
print('\nPara rodar (voce, no WSL):\n  sudo -u postgres psql -X -P pager=off programa < ' + saida)
if not APLICAR:
    print('\nO que esperar na simulacao:')
    print('  1. A conferencia de formato nao mostra linha com gravidade "erro" (aviso pode aparecer).')
    print('  2. O primeiro quadro tem exatamente 2 linhas, status rascunho, versao = ultima existente + 1,')
    for t in TIPOS: print(f'     {t}: {esp[t][0]} caracteres e {esp[t][1]} afirmacoes.')
    print('  3. O ultimo quadro lista as versoes antigas intactas e as duas novas; nada fica gravado (ROLLBACK).')
    print('Se algo divergir:')
    print('  - ERRO "formato_invalido": leia a mensagem; nao aplique. Pode ser a conferir_formato instalada ser diferente da do arquivo 88.')
    print('  - Primeiro quadro vazio ou com 1 linha: ja existe versao com corpo identico; nao ha nada a gravar naquele tipo.')
    print('  - Numero de caracteres ou de afirmacoes diferente do esperado: nao aplique; me mande o quadro.')
    print('  - Qualquer outro erro do psql: nada foi gravado (ROLLBACK/erro aborta a transacao). Me mande a mensagem.')
    print('Para gravar de verdade (so depois do backup e do seu OK): bash importar_so_pecas_v1.0.sh ' + tema + ' --aplicar')
