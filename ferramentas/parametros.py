#!/usr/bin/env python3
"""Projeto 2 do CUT: fonte única dos parâmetros do curso (parametros.yaml).

Modos:
  --verificar      SOMENTE LEITURA. Compara os arquivos do repositório com parametros.yaml e lista as divergências.
                   Código de saída: 0 = nenhuma divergência ativa; 1 = há divergência ativa; 2 = erro de uso ou do YAML.
  --gerar PASTA    Escreve parametros.env, parametros.ts e parametros_banco.sql em PASTA. A pasta precisa ficar FORA do
                   repositório. O parametros_banco.sql é só texto: nenhuma ferramenta do projeto o executa.
  --ajuda          Mostra este texto.

Este programa só lê arquivos do repositório (a lista vem de "git ls-files") e, no modo --gerar, escreve
dois arquivos de texto numa pasta fora dele. Não usa banco de dados, rede nem serviços, e não executa
nenhum outro script do projeto.
"""
import datetime as dt
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

try:
    import yaml
except ImportError:
    yaml = None

REPO = Path(__file__).resolve().parents[1]
ARQ_YAML = REPO / "parametros.yaml"
# arquivos do próprio projeto de parâmetros e os gerados a partir dele: não entram na busca
# (o YAML e os gerados citam os nomes antigos de propósito, para que o verificador os reconheça)
ESTES = {"parametros.yaml", "ferramentas/parametros.py", "110_regenerar_parametros_v1.0.sh",
         "parametros.env", "parametros.ts", "parametros_banco.sql"}
# fora da busca: código gerado, dados enormes e arquivos que não são texto
EXCLUIR_PREFIXOS = ("programa-cut/", "fontes/")
EXCLUIR_PADROES = [r"^3[1367]_(importar|banco|carga)", r"^33_carga", r"\.svg$", r"package-lock\.json$",
                   r"^conteudo/(?!.*\.md$)",
                   r"\.(png|jpe?g|gif|ico|woff2?|zip|pdf|mp3|gz|tar|gpg|xlsx?|docx?)$"]
# documentos históricos (datados): divergências neles são listadas, mas marcadas como "histórico"
HISTORICOS = [r"^docs/atualizacao_v2[a-z]\.md$", r"^docs/T001_atualizacao_", r"^docs/BUSCAS_PUBMED_150_temas\.txt$",
              r"^docs/fila_producao_150\.md$", r"2026-11-(0\d|1\d)", r"^conteudo/[^/]+/v\d+/"]
CABECALHO = "ARQUIVO GERADO por 110_regenerar_parametros_v1.0.sh a partir de parametros.yaml. Não edite à mão."
DIAS = {"segunda": 0, "terça": 1, "terca": 1, "quarta": 2, "quinta": 3, "sexta": 4, "sábado": 5, "sabado": 5, "domingo": 6}
ORDEM_CLASSE = {"ATIVO": 0, "histórico": 1, "aviso": 2, "exceção registrada": 3}


# ---------------------------------------------------------------- utilidades
def classificar(cam, lin, bloco=None):
    """ATIVO (conferir/corrigir) ou histórico (documento, pasta de versão antiga ou comentário datado até 18/11/2026).
    bloco = data do comentário anterior que abriu o bloco, quando a linha é continuação sem data própria."""
    if any(re.search(p, cam) for p in HISTORICOS):
        return "histórico"
    if lin.lstrip().startswith(("--", "#", "//")):
        datas = [(int(a), int(m), int(d)) for d, m, a in re.findall(r"(\d{2})/(\d{2})/(\d{4})", lin)]
        if not datas and bloco:
            datas = [bloco]
        if any(x <= (2026, 11, 18) for x in datas):
            return "histórico"
    return "ATIVO"


class Ctx:
    def __init__(self):
        self.bons = {}
        self.ruins = []
        self.lidos = 0
        self.v_ini = {}   # arquivo -> dias de abertura declarados na variável v_ini (SQL 54)
        self.data_bloco = None   # data do comentário que abriu o bloco atual (para linhas de continuação)
        self.excecoes = {}   # (arquivo, linha) -> exceção registrada em parametros.yaml
        self.excecoes_usadas = set()

    def bom(self, chave, cam, n):
        self.bons.setdefault(chave, []).append(f"{cam}:{n}")

    def ruim(self, chave, cam, n, lin, achado, esperado, classe=None, nota=""):
        c = classe or classificar(cam, lin, self.data_bloco)
        ex = self.excecoes.get((cam, n))
        if classe is None and ex is not None and str(ex["valor"]) == str(achado):
            c = "exceção registrada"
            nota = ex["motivo"]
            self.excecoes_usadas.add((cam, n))
        self.ruins.append((chave, c, cam, n, str(achado), str(esperado), lin.strip()[:110], nota))


def carregar_yaml():
    if yaml is None:
        sys.exit("ERRO: o módulo PyYAML não está disponível neste Python.")
    if not ARQ_YAML.is_file():
        sys.exit(f"ERRO: {ARQ_YAML} não existe.")
    try:
        return yaml.safe_load(ARQ_YAML.read_text(encoding="utf-8"))
    except Exception as e:
        sys.exit(f"ERRO: parametros.yaml inválido: {e}")


def arquivos_rastreados():
    r = subprocess.run(["git", "-C", str(REPO), "ls-files", "-z"], capture_output=True, check=True)
    return sorted(x.decode("utf-8") for x in r.stdout.split(b"\0") if x)


def ler_linhas(cam):
    p = REPO / cam
    try:
        b = p.read_bytes()
    except OSError:
        return None
    if len(b) > 3_000_000 or b"\0" in b[:8192]:
        return None
    return b.decode("utf-8", "replace").split("\n")


def procurar(cam):
    """True se o arquivo deve entrar na busca por valores repetidos."""
    if cam in ESTES or cam.startswith(EXCLUIR_PREFIXOS):
        return False
    return not any(re.search(p, cam) for p in EXCLUIR_PADROES)


# ---------------------------------------------------------------- regras de busca, linha a linha
def numero(m):
    return next(int(g) for g in m.groups() if g is not None)


def regras(P):
    t = P["programa"]; e = P["encontro"]; o = P["ondas"]; pz = P["prazos"]; pr = P["presenca"]
    fmt = e["formato_min"]
    fmt_tupla = (fmt["aula"], fmt["caso"], fmt["votacao"], fmt["sintese"], fmt["fechamento"])
    novos = [x["codigo"] for x in o["lista"]]
    horas = int(e["hora"].split(":")[0])
    R = []

    def comparar(chave, esperado, rotulo=None):
        def f(ctx, cam, n, lin, m):
            v = numero(m)
            if v == esperado:
                ctx.bom(chave, cam, n)
            else:
                ctx.ruim(chave, cam, n, lin, v, esperado, nota=rotulo or "")
        return f

    # total de temas
    for rx in (r"(?<![0-9A-Za-z])(1[3-6]\d)(?![0-9])[ _]+temas",
               r"(?<![0-9A-Za-z])(1[3-6]\d)(?![0-9])\s+desde\s+\d{2}/\d{2}",
               r"cat[aá]logo\s+(1[3-6]\d)\b",
               r"len\((?:temas|final)\)\s*==\s*(1[3-6]\d)"):
        R.append(("total_temas", re.compile(rx, re.I), comparar("total_temas", t["total_temas"])))

    def esperado_de_temas(ctx, cam, n, lin, m):
        if re.search(r"tema", lin, re.I):
            comparar("total_temas", t["total_temas"])(ctx, cam, n, lin, m)
    R.append(("total_temas", re.compile(r"\(esperado\s+(1[3-6]\d)\)"), esperado_de_temas))

    # módulos e principais
    def modulos(ctx, cam, n, lin, m):
        if re.search(r"tema", lin, re.I):
            comparar("modulos", t["modulos"])(ctx, cam, n, lin, m)
    R.append(("modulos", re.compile(r"(?<![0-9A-Za-z_])(\d{1,3})\s+m[óo]dulos", re.I), modulos))
    R.append(("principais", re.compile(
        r"(?<![0-9A-Za-z_])(\d{1,3})\s+(?:temas\s+)?(?:principais|nucleares)\b|(?<![0-9A-Za-z_])(\d{2})\s+quintas", re.I),
        comparar("principais", t["principais"])))

    # duração e formato do encontro
    R.append(("duracao", re.compile(r"'duracao_aula_min',\s*'(\d+)'"),
              comparar("duracao", e["duracao_min"], "valor gravado no banco (troca por script separado, rodada B)")))
    R.append(("duracao", re.compile(r"(?:reuni[aã]o|encontro) de (\d{2,3})\b", re.I), comparar("duracao", e["duracao_min"])))
    R.append(("duracao", re.compile(r"\d+\s*%\s+dos\s+(\d+)\s*min", re.I), comparar("duracao", e["duracao_min"])))

    def formato_antigo(ctx, cam, n, lin, m):
        ctx.ruim("formato", cam, n, lin, "/".join(m.groups()) + " (aula/caso/pós-teste)",
                 "/".join(str(x) for x in fmt_tupla) + " (aula/caso/votação/síntese/fechamento)")
    R.append(("formato", re.compile(r"aula (\d+), caso(?: da aula)? (\d+), p[óo]s-teste D0 (\d+)", re.I), formato_antigo))

    def formato_novo(ctx, cam, n, lin, m):
        v = tuple(int(x) for x in m.groups())
        if v == fmt_tupla:
            ctx.bom("formato", cam, n)
        else:
            ctx.ruim("formato", cam, n, lin, "/".join(map(str, v)), "/".join(map(str, fmt_tupla)))
    R.append(("formato", re.compile(
        r"aula do residente (\d+), caso (\d+), vota[cç][aã]o (\d+), s[ií]ntese do R\+ (\d+), fechamento do preceptor (\d+)", re.I),
        formato_novo))

    # número de ondas por tema
    for rx in (r"(?:cria|agenda)\s+as\s+(\d+)\s+ondas", r"lista os (\d+) testes do tema",
               r"testes[^|\n]*?\(esperado\s+(\d+)\)", r"teste_num[^\n]*BETWEEN 1 AND (\d+)",
               r"/\s?(\d)\s+testes", r"testes_feitos\s*>=\s*(\d+)"):
        R.append(("ondas_n", re.compile(rx, re.I), comparar("ondas_n", o["por_tema"])))

    # hora, dia e fuso
    def hora_sql(ctx, cam, n, lin, m):
        if m.group(1) == e["hora"]:
            ctx.bom("hora", cam, n)
        else:
            ctx.ruim("hora", cam, n, lin, m.group(1), e["hora"])
    R.append(("hora", re.compile(r"\btime\s+''?(\d{2}:\d{2})''?", re.I), hora_sql))

    def hora_texto(ctx, cam, n, lin, m):
        if int(m.group(1)) == horas:
            ctx.bom("hora", cam, n)
        else:
            ctx.ruim("hora", cam, n, lin, f"{m.group(1)}h", f"{horas}h")
    R.append(("hora", re.compile(r"quintas?(?:-feiras?)?,?\s+(?:[àa]s\s+)?(\d{1,2})\s?h", re.I), hora_texto))
    def hora_h00(ctx, cam, n, lin, m):
        if re.search(r"quinta", lin, re.I):   # "20h00" só vale como hora do encontro quando a linha fala de quinta
            hora_texto(ctx, cam, n, lin, m)
    R.append(("hora", re.compile(r"(\d{1,2})h00"), hora_h00))

    def fuso(ctx, cam, n, lin, m):
        if m.group(1) == e["fuso"]:
            ctx.bom("fuso", cam, n)
        else:
            ctx.ruim("fuso", cam, n, lin, m.group(1), e["fuso"])
    R.append(("fuso", re.compile(r"AT TIME ZONE '([A-Za-z_/]+)'"), fuso))
    R.append(("fuso", re.compile(r"timeZone: '([A-Za-z_/]+)'"), fuso))

    # nome do curso
    for antigo in P["curso"]["nomes_antigos"]:
        rx = re.escape(antigo).replace("ê", "[eê]").replace("\\ ", " ")
        if antigo.isupper():
            rx = re.escape(antigo).replace("\\ ", r"[ _-]")

        def achou_nome(ctx, cam, n, lin, m, antigo=antigo):
            if re.search(r"regexp_replace|re\.sub|\.replace\(", lin):
                ctx.bom("nome_regra", cam, n)
            else:
                ctx.ruim("nome", cam, n, lin, antigo, P["curso"]["nome_sem_acento"] + " / " + P["curso"]["nome"])
        R.append(("nome", re.compile(rx), achou_nome))

    def nome_estranho(ctx, cam, n, lin, m):
        ctx.ruim("nome", cam, n, lin, "forma diferente do nome do curso", "as duas formas do YAML", classe="aviso")
    R.append(("nome", re.compile(r"Curso de Cirurgia Geral(?!, Urg[eê]ncia e Trauma)"), nome_estranho))

    # prazos e presença
    def prazo(chave, esperado):
        return comparar(chave, esperado)
    R.append(("prazos", re.compile(r"produ[çc][aã]o pronta (\d+) semanas antes", re.I), prazo("prazos", pz["producao_semanas_antes"])))
    R.append(("prazos", re.compile(r"revis[aã]o conclu[ií]da(?: e publicado)? (\d+) semanas antes", re.I),
              prazo("prazos", pz["revisao_semanas_antes"])))
    R.append(("prazos", re.compile(r"abre (\d+) dias antes", re.I), prazo("prazos", pz["pretest1_dias_antes"])))

    def duvida(ctx, cam, n, lin, m):
        if re.search(r"d[uú]vida", lin, re.I):
            prazo("prazos", pz["duvida_horas"])(ctx, cam, n, lin, m)
    R.append(("prazos", re.compile(r"(?:em|at[eé]) at[eé] (\d+)\s?(?:h|horas)\b|responder em at[eé] (\d+)\s?h", re.I), duvida))
    R.append(("presenca", re.compile(r"'horas_por_tema',\s*'(\d+)'"), comparar("presenca", pr["horas_por_tema"])))
    R.append(("presenca", re.compile(r"'presenca_minima_pct',\s*'(\d+)'"), comparar("presenca", pr["minima_pct"])))

    # aulas contadas a partir do prazo no SQL de prazos de produção
    dias_ok = {pz["producao_semanas_antes"] * 7, pz["revisao_semanas_antes"] * 7,
               pz["producao_semanas_antes"] * 7 + 14, pz["revisao_semanas_antes"] * 7 + 14}

    def aula_menos(ctx, cam, n, lin, m):
        if not cam.startswith("92_"):
            return
        if int(m.group(1)) in dias_ok:
            ctx.bom("prazos_sql92", cam, n)
        else:
            ctx.ruim("prazos_sql92", cam, n, lin, m.group(1), "um de " + "/".join(map(str, sorted(dias_ok))))
    R.append(("prazos_sql92", re.compile(r"aula - (\d+)"), aula_menos))

    # códigos e dias das ondas (SQL 43, 54, 90)
    pelo_codigo = {x["codigo"]: x for x in o["lista"]}
    rx_cod = re.compile(r"'(PRE1|PRE2|POS-D\d+)'")

    def onda_linha(ctx, cam, n, lin, m):
        cod = m.group(1)
        if cod not in pelo_codigo:
            ctx.ruim("ondas_codigo", cam, n, lin, cod, "/".join(novos))
            return
        ctx.bom("ondas_codigo", cam, n)
        base = Path(cam).name
        if not base.startswith(("43_", "54_", "90_")):
            return
        resto = lin[m.end():]
        dv = [int(s + d) if s == "-" else int(d) for s, d in re.findall(r"\bv_dia\s*([+-])\s*(\d+)", resto)]
        if "v_ini" in resto and cam in ctx.v_ini:
            dv.insert(0, ctx.v_ini[cam])
        uma_hora = bool(re.search(r"interval '1 hour'", resto))
        if not dv and not uma_hora:
            return
        x = pelo_codigo[cod]
        if "fecha_horas_antes_da_aula" in x:
            esp_dv, esp_h = [x["abre_dias"]], x["fecha_horas_antes_da_aula"] == 1
        elif x["abre_dias"] == 0:
            esp_dv, esp_h = [x["fecha_dias"]], False
        else:
            esp_dv, esp_h = [x["abre_dias"], x["fecha_dias"]], False
        if dv == esp_dv and uma_hora == esp_h:
            ctx.bom("ondas_dias", cam, n)
        else:
            ctx.ruim("ondas_dias", cam, n, lin, f"dias {dv}{' +1h antes' if uma_hora else ''}",
                     f"dias {esp_dv}{' +1h antes' if esp_h else ''}")
    R.append(("ondas_codigo", rx_cod, onda_linha))

    # dias das ondas em dados de simulação (script de análise)
    esperados_sim = [x.get("abre_dias") for x in o["lista"]]

    def ondas_simulacao(ctx, cam, n, lin, m):
        v = [int(x) for x in m.group(1).replace(" ", "").split(",")]
        if v == esperados_sim:
            ctx.bom("ondas_simulacao", cam, n)
        else:
            ctx.ruim("ondas_simulacao", cam, n, lin, v, esperados_sim, classe="aviso",
                     nota="parece dado de simulação; conferir se deve seguir o calendário real")
    R.append(("ondas_simulacao", re.compile(r"ondas\[o-1\].*\[(-?\d+(?:,\s*-?\d+){5})\]"), ondas_simulacao))
    return R


# ---------------------------------------------------------------- verificações que não são linha a linha
def verificar_yaml(ctx, P):
    texto = ARQ_YAML.read_text(encoding="utf-8").split("\n")
    com = sem = 0
    citadas = 0
    for n, l in enumerate(texto, 1):
        s = l.strip()
        if not s or s.startswith("#"):
            continue
        tem_valor = s.startswith("- ") or (":" in s and s.split(":", 1)[1].split("#")[0].strip() != "")
        if tem_valor:
            if "# fonte:" in l:
                com += 1
            else:
                sem += 1
                ctx.ruim("yaml", "parametros.yaml", n, l, "valor sem '# fonte:'", "com fonte", classe="ATIVO")
        if "# fonte:" in l:
            for spec in l.split("# fonte:", 1)[1].split(";"):
                m = re.match(r"^(.*?):(\d+)(?:-(\d+))?$", spec.strip())
                citadas += 1
                if not m:
                    ctx.ruim("yaml", "parametros.yaml", n, l, f"fonte ilegível: {spec.strip()}", "arquivo:linha", classe="ATIVO")
                    continue
                linhas = ler_linhas(m.group(1))
                a, b = int(m.group(2)), int(m.group(3) or m.group(2))
                if linhas is None or b > len(linhas):
                    ctx.ruim("yaml", "parametros.yaml", n, l, f"fonte inexistente: {spec.strip()}", "arquivo:linha existente",
                             classe="ATIVO")
                else:
                    ctx.bom("yaml_fontes", "parametros.yaml", n)
    ctx.bons.setdefault("yaml", []).append(f"{com} valores com fonte")
    ctx.fontes_citadas = citadas
    ctx.valores = (com, sem)

    # exceções registradas: ocorrências que não contam como divergência (cada uma precisa conferir com o arquivo)
    for i, ex in enumerate(P.get("excecoes") or [], 1):
        faltam = [k for k in ("arquivo", "linha", "valor", "motivo") if k not in ex]
        if faltam:
            ctx.ruim("yaml", "parametros.yaml", 0, "", f"exceção {i} sem os campos {faltam}", "campos completos", classe="ATIVO")
            continue
        linhas_ex = ler_linhas(ex["arquivo"])
        n_ex = int(ex["linha"])
        if linhas_ex is None or n_ex > len(linhas_ex) or str(ex["valor"]) not in linhas_ex[n_ex - 1]:
            ctx.ruim("yaml", "parametros.yaml", 0, "", f"exceção {i} não confere com {ex['arquivo']}:{n_ex}",
                     "valor presente na linha citada", classe="ATIVO")
            continue
        ctx.excecoes[(ex["arquivo"], n_ex)] = ex
        ctx.bons.setdefault("yaml_excecoes", []).append(f"{ex['arquivo']}:{n_ex}")

    # coerência interna
    t, o, pz, e, c = P["programa"], P["ondas"], P["prazos"], P["encontro"], P["ciclo"]
    if t["principais"] + t["eletivos"] + t["complementares"] != t["total_temas"]:
        ctx.ruim("yaml", "parametros.yaml", 0, "", "principais+eletivos+complementares",
                 str(t["total_temas"]), classe="ATIVO")
    if len(o["lista"]) != o["por_tema"]:
        ctx.ruim("yaml", "parametros.yaml", 0, "", f"lista de ondas com {len(o['lista'])}", str(o["por_tema"]), classe="ATIVO")
    pre = [x for x in o["lista"] if x["codigo"].startswith("PRE")]
    if any(-x["abre_dias"] != pz["pretest1_dias_antes"] for x in pre):
        ctx.ruim("yaml", "parametros.yaml", 0, "", "abre_dias das ondas PRE diferente de prazos.pretest1_dias_antes", "iguais", classe="ATIVO")
    if any(x.get("fecha_dias", pz["testes_fecham_dias_depois"]) != pz["testes_fecham_dias_depois"] for x in o["lista"]):
        ctx.ruim("yaml", "parametros.yaml", 0, "", "fecha_dias das ondas diferente de prazos.testes_fecham_dias_depois", "iguais",
                 classe="ATIVO")
    dia = DIAS.get(e["dia"])
    for rot in ("inicio", "fim"):
        if dt.date.fromisoformat(c[rot]).weekday() != dia:
            ctx.ruim("yaml", "parametros.yaml", 0, "", f"ciclo.{rot} não cai em {e['dia']}", "mesmo dia da semana", classe="ATIVO")
    soma = sum(e["formato_min"].values())
    folga = e["folga_atrasos_min"]
    ctx.soma = (soma, folga, e["duracao_min"])
    if soma + folga != e["duracao_min"]:
        ctx.ruim("yaml", "parametros.yaml", 0, "", f"blocos {soma} + folga {folga} = {soma + folga} min",
                 f"duração {e['duracao_min']} min", classe="ATIVO")


def verificar_sql53(ctx, P):
    linhas = ler_linhas("53_temas_programa_v1.0.sql")
    if linhas is None:
        ctx.ruim("sql53", "53_temas_programa_v1.0.sql", 0, "", "arquivo não encontrado", "arquivo", classe="ATIVO")
        return
    linhas_tema = []
    for n, l in enumerate(linhas, 1):
        m = re.match(r"^\('T-(\d+)','(.*?)','([^']*)',(\d+),'([^']*)'", l)
        if m:
            linhas_tema.append((n, m.group(3), m.group(5)))
    t = P["programa"]
    tipos = Counter(x[2] for x in linhas_tema)
    obs = {"total_temas": len(linhas_tema), "modulos": len({x[1] for x in linhas_tema}), "principais": tipos["nuclear"],
           "eletivos": tipos["eletivo"], "complementares": tipos["complementar"]}
    faixa = f"linhas {linhas_tema[0][0]} a {linhas_tema[-1][0]}" if linhas_tema else "sem linhas"
    for k, v in obs.items():
        if v == t[k]:
            ctx.bom("sql53", "53_temas_programa_v1.0.sql", f"{k}={v}")
        else:
            ctx.ruim("sql53", "53_temas_programa_v1.0.sql", 0, "", f"{k}={v}", t[k], classe="ATIVO")
    ctx.faixa53 = faixa


def verificar_calendario(ctx, P):
    e, c = P["encontro"], P["ciclo"]
    ini, fim = dt.date.fromisoformat(c["inicio"]), dt.date.fromisoformat(c["fim"])
    ri, rf = dt.date.fromisoformat(c["recesso"]["inicio"]), dt.date.fromisoformat(c["recesso"]["fim"])
    l48 = ler_linhas("48_agenda_aulas_v1.0.sql") or []
    feriados = {}
    for l in l48:
        for m in re.finditer(r"\('(\d{4}-\d{2}-\d{2})','([^']*)','([^']*)'\)", l):
            feriados[dt.date.fromisoformat(m.group(1))] = m.group(2)
    um = dt.timedelta(days=1)
    aulas, sem = [], {}
    d = ini
    while d <= fim:
        if ri <= d <= rf:
            sem[d] = "recesso"
        elif d in feriados:
            sem[d] = "feriado: " + feriados[d]
        elif d + um in feriados:
            sem[d] = "véspera de feriado: " + feriados[d + um]
        elif d - um in feriados:
            sem[d] = "quinta após feriado na quarta: " + feriados[d - um]
        else:
            aulas.append(d)
        d += dt.timedelta(days=7)
    # SQL 92 e documento
    a92 = {}
    for l in ler_linhas("92_prazos_producao_v1.0.sql") or []:
        m = re.match(r"^\s*\((\d+),\s*'T-(\d+)',\s*DATE '(\d{4}-\d{2}-\d{2})'\)", l)
        if m:
            a92[int(m.group(1))] = dt.date.fromisoformat(m.group(3))
    adoc, sdoc, na_secao = {}, {}, False
    for l in ler_linhas("docs/calendario_aulas_2027_2028.md") or []:
        m = re.match(r"^\|\s*(\d+)\s*\|\s*(\d{2})/(\d{2})/(\d{4})\s*\|\s*T-\d+", l)
        if m:
            adoc[int(m.group(1))] = dt.date(int(m.group(4)), int(m.group(3)), int(m.group(2)))
        if l.startswith("## Quintas sem aula"):
            na_secao = True
        m = re.match(r"^- (\d{2})/(\d{2})/(\d{4}): (.*)$", l)
        if na_secao and m:
            sdoc[dt.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))] = m.group(4).strip()
    esperado_n = P["programa"]["principais"]
    ctx.cal = (len(aulas), len(a92), len(adoc), esperado_n)
    for nome, dic, arq in (("SQL 92", a92, "92_prazos_producao_v1.0.sql"), ("documento", adoc, "docs/calendario_aulas_2027_2028.md")):
        if len(dic) != len(aulas):
            ctx.ruim("calendario", arq, 0, "", f"{len(dic)} aulas", f"{len(aulas)} calculadas", classe="ATIVO")
        for i, dia in enumerate(aulas, 1):
            if dic.get(i) != dia:
                ctx.ruim("calendario", arq, 0, "", f"aula {i}: {dic.get(i)}", f"{dia} (calculado)", classe="ATIVO")
    if len(aulas) != esperado_n:
        ctx.ruim("calendario", "parametros.yaml", 0, "", f"{len(aulas)} aulas calculadas", f"{esperado_n} principais", classe="ATIVO")
    sem_extra = {k: v for k, v in sem.items() if v != "recesso"}
    if sem_extra != sdoc:
        ctx.ruim("calendario", "docs/calendario_aulas_2027_2028.md", 0, "", f"quintas sem aula: {sorted(sdoc)}",
                 f"{sorted(sem_extra)} (calculado)", classe="ATIVO")
    else:
        ctx.bom("calendario", "docs/calendario_aulas_2027_2028.md", f"{len(sdoc)} quintas sem aula conferem")
    # argumentos literais da chamada em 48
    esperado = [c["inicio"], c["fim"], e["hora"], c["recesso"]["inicio"], c["recesso"]["fim"]]
    achou = False
    for n, l in enumerate(l48, 1):
        m = re.search(r"DATE '(\d{4}-\d{2}-\d{2})', DATE '(\d{4}-\d{2}-\d{2})', TIME '(\d{2}:\d{2})', DATE '(\d{4}-\d{2}-\d{2})', DATE '(\d{4}-\d{2}-\d{2})'", l)
        if m:
            achou = True
            if list(m.groups()) == esperado:
                ctx.bom("calendario", "48_agenda_aulas_v1.0.sql", n)
            else:
                ctx.ruim("calendario", "48_agenda_aulas_v1.0.sql", n, l, list(m.groups()), esperado, classe="ATIVO")
    if not achou:
        ctx.ruim("calendario", "48_agenda_aulas_v1.0.sql", 0, "", "chamada com as datas não encontrada", "chamada", classe="aviso")


def verificar_codigos_das_ondas(ctx, P, vistos):
    esperado = {x["codigo"] for x in P["ondas"]["lista"]}
    for cam, cods in sorted(vistos.items()):
        if cod_base(cam) and cods != esperado:
            ctx.ruim("ondas_codigo", cam, 0, "", "códigos " + "/".join(sorted(cods)), "/".join(sorted(esperado)), classe="ATIVO")


def cod_base(cam):
    return Path(cam).name.startswith(("43_", "54_", "90_"))


# ---------------------------------------------------------------- relatório
SECOES = [
    ("yaml", "O próprio parametros.yaml"),
    ("sql53", "Contagens que o SQL 53 realmente contém"),
    ("total_temas", "Total de temas"),
    ("modulos", "Número de módulos"),
    ("principais", "Temas principais (nucleares / quintas)"),
    ("duracao", "Duração do encontro"),
    ("formato", "Formato do encontro (aula/caso/votação/síntese/fechamento)"),
    ("ondas_n", "Número de ondas de teste por tema"),
    ("ondas_codigo", "Códigos das ondas"),
    ("ondas_dias", "Dias de abertura e fechamento das ondas (SQL 43, 54 e 90)"),
    ("ondas_simulacao", "Dias das ondas em dados de simulação"),
    ("hora", "Hora e dia dos encontros"),
    ("fuso", "Fuso horário"),
    ("calendario", "Calendário das aulas (calculado x SQL 92 x documento)"),
    ("nome", "Nome do curso"),
    ("nome_regra", "Regras que trocam nomes antigos"),
    ("prazos", "Prazos (produção, revisão, pré-teste, dúvida)"),
    ("prazos_sql92", "Prazos no SQL 92"),
    ("presenca", "Presença e horas por tema"),
]


def imprimir(ctx, P, total_lidos):
    print("=== parametros.py --verificar (somente leitura) ===")
    print(f"Repositório: {REPO.name} | arquivos rastreados lidos: {total_lidos}")
    print("Fora da busca: programa-cut/ (regenerado), conteudo/, fontes/, cargas de dados e arquivos que não são texto.")
    print()
    for chave, titulo in SECOES:
        bons = sorted(set(ctx.bons.get(chave, [])))
        ruins = sorted((r for r in ctx.ruins if r[0] == chave), key=lambda r: (ORDEM_CLASSE[r[1]], r[2], r[3], r[4]))
        if not bons and not ruins:
            continue
        print(f"[{titulo}]")
        if chave == "yaml":
            com, sem = ctx.valores
            print(f"  OK  {com + sem} valores, {com} com fonte; {ctx.fontes_citadas} fontes citadas, "
                  f"{len(ctx.bons.get('yaml_fontes', []))} conferidas (arquivo e linha existem)")
            print(f"  OK  {len(ctx.excecoes)} exceção(ões) registrada(s) conferem com o arquivo citado")
            s, f, d = ctx.soma
            if s + f == d:
                print(f"  OK  soma do encontro: blocos {s} + folga para atrasos {f} = {d} min")
        elif chave == "sql53":
            print(f"  OK  {len(bons)} contagens batem com o YAML ({ctx.faixa53}): " + ", ".join(x.split(':', 1)[1] for x in bons))
        elif chave == "calendario":
            a, b, c, d = ctx.cal
            print(f"  Calculado: {a} aulas | SQL 92: {b} | documento: {c} | principais no YAML: {d}")
            for x in bons:
                print(f"  OK  {x}")
        elif bons:
            ex = ", ".join(bons[:3])
            print(f"  OK  {len(bons)} lugares conferem (ex.: {ex})")
        for (_, classe, cam, n, achado, esperado, trecho, nota) in ruins:
            loc = f"{cam}:{n}" if n else cam
            extra = f" | {nota}" if nota else ""
            texto = f' | "{trecho}"' if trecho else ""
            if classe == "exceção registrada":
                print(f"  EXCEÇÃO REGISTRADA {loc}: achado {achado} (não conta como divergência){extra}{texto}")
            else:
                print(f"  DIVERGE [{classe}] {loc}: achado {achado}, esperado {esperado}{extra}{texto}")
        print()
    cont = Counter(r[1] for r in ctx.ruins)
    print("=== RESUMO ===")
    print(f"Divergências ATIVAS: {cont['ATIVO']} | em documentos históricos: {cont['histórico']} | avisos: {cont['aviso']} "
          f"| exceções registradas: {cont['exceção registrada']}")
    print("ATIVO = vale conferir/corrigir; histórico = documento ou comentário datado (não se reescreve); aviso = informativo;")
    print("exceção registrada = ocorrência justificada em parametros.yaml (seção excecoes), que não conta como divergência.")
    return 1 if cont["ATIVO"] else 0


def verificar():
    P = carregar_yaml()
    ctx = Ctx()
    verificar_yaml(ctx, P)
    verificar_sql53(ctx, P)
    verificar_calendario(ctx, P)
    R = regras(P)
    vistos = {}
    for cam in arquivos_rastreados():
        if not procurar(cam):
            continue
        linhas = ler_linhas(cam)
        if linhas is None:
            continue
        ctx.lidos += 1
        ctx.data_bloco = None
        for n, lin in enumerate(linhas, 1):
            if not lin.strip():
                continue
            corte = lin.lstrip()
            if corte.startswith(("--", "#", "//")):
                md = re.match(r"^(?:--|#|//)\s*(\d{2})/(\d{2})/(\d{4})", corte)
                if md:
                    ctx.data_bloco = (int(md.group(3)), int(md.group(2)), int(md.group(1)))
                elif not re.match(r"^(?:--|#|//)\s{2,}", corte):
                    ctx.data_bloco = None
            else:
                ctx.data_bloco = None
            mv = re.search(r"v_ini\s*:=\s*greatest\(now\(\),\s*\(v_dia\s*([+-])\s*(\d+)\)", lin)
            if mv:
                ctx.v_ini[cam] = -int(mv.group(2)) if mv.group(1) == "-" else int(mv.group(2))
            for chave, rx, fun in R:
                for m in rx.finditer(lin):
                    fun(ctx, cam, n, lin, m)
                    if chave == "ondas_codigo":
                        vistos.setdefault(cam, set()).add(m.group(1))
    verificar_codigos_das_ondas(ctx, P, vistos)
    for chave_ex, ex in sorted(ctx.excecoes.items()):
        if chave_ex not in ctx.excecoes_usadas:
            ctx.ruim("yaml", ex["arquivo"], int(ex["linha"]), "", "exceção registrada sem ocorrência correspondente",
                     "ocorrência a justificar", classe="ATIVO")
    return imprimir(ctx, P, ctx.lidos)


# ---------------------------------------------------------------- gerar arquivos (somente fora do repositório)
def achatar(prefixo, v, saida):
    if isinstance(v, dict):
        for k, x in v.items():
            achatar(prefixo + "_" + re.sub(r"[^A-Z0-9]+", "_", str(k).upper()).strip("_"), x, saida)
    elif isinstance(v, list):
        if all(not isinstance(x, (dict, list)) for x in v):
            saida.append((prefixo, "|".join(str(x) for x in v)))
        else:
            for i, x in enumerate(v, 1):
                achatar(f"{prefixo}_{i}", x, saida)
    else:
        saida.append((prefixo, v))


def sem_meta(P):
    """Parâmetros que vão para os arquivos gerados: tudo, menos a seção de exceções (que é só do verificador)."""
    return {k: v for k, v in P.items() if k != "excecoes"}


def texto_env(P):
    linhas = ["# " + CABECALHO,
              "# Uso em scripts:  . ./parametros.env"]
    pares = []
    achatar("CUT", sem_meta(P), pares)
    for k, v in pares:
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            linhas.append(f"{k}={v}")
        else:
            linhas.append(f"{k}='" + str(v).replace("'", "'\\''") + "'")
    return "\n".join(linhas) + "\n"


def texto_ts(P):
    cab = ["// " + CABECALHO,
           "// Os textos e números do aplicativo que dependem do curso devem vir daqui."]
    return "\n".join(cab) + "\nexport const PARAMETROS = " + json.dumps(sem_meta(P), ensure_ascii=False, indent=2) + " as const;\n"


def texto_sql(P):
    """Script de atualização dos 3 valores de app.config_curso. Não é executado por nenhuma ferramenta do projeto."""
    dur, horas, pct = P["encontro"]["duracao_min"], P["presenca"]["horas_por_tema"], P["presenca"]["minima_pct"]
    minimo = dur * pct / 100
    chaves = "('duracao_aula_min', 'horas_por_tema', 'presenca_minima_pct')"
    ver = f"SELECT chave, valor FROM app.config_curso WHERE chave IN {chaves} ORDER BY chave;"
    linhas = [
        "-- " + CABECALHO,
        "-- NÃO EXECUTADO pelo Claude. O José roda depois do backup.",
        "--",
        "-- O que faz: acerta, na tabela app.config_curso, os três valores que vêm de parametros.yaml:",
        f"--   duracao_aula_min     = {dur}   (bancos já criados guardam 90; com {dur} min a presença mínima de {pct}% "
        f"passa de 45 para {minimo:g} minutos)",
        f"--   horas_por_tema       = {horas}",
        f"--   presenca_minima_pct  = {pct}",
        "-- Só muda valores que já existem: cada comando de atualização deve afetar 1 linha (confira a contagem mostrada).",
        "-- Não mexe em estruturas, não apaga linhas e não toca no link do Meet.",
        "-- Antes de rodar: faça o backup do banco e leia o primeiro SELECT. Para só ensaiar, troque COMMIT por ROLLBACK.",
        "",
        "BEGIN;",
        "",
        ver,
        "",
        f"UPDATE app.config_curso SET valor = '{dur}' WHERE chave = 'duracao_aula_min';",
        f"UPDATE app.config_curso SET valor = '{horas}' WHERE chave = 'horas_por_tema';",
        f"UPDATE app.config_curso SET valor = '{pct}' WHERE chave = 'presenca_minima_pct';",
        "",
        ver,
        "",
        "COMMIT;",
    ]
    return "\n".join(linhas) + "\n"


def gerar(pasta):
    P = carregar_yaml()
    destino = Path(pasta).expanduser().resolve()
    if destino == REPO or REPO in destino.parents:
        sys.exit("ERRO: a pasta de destino fica dentro do repositório; recusado (use uma pasta temporária fora dele).")
    destino.mkdir(parents=True, exist_ok=True)
    (destino / "parametros.env").write_text(texto_env(P), encoding="utf-8")
    (destino / "parametros.ts").write_text(texto_ts(P), encoding="utf-8")
    (destino / "parametros_banco.sql").write_text(texto_sql(P), encoding="utf-8")
    print(f"gerados em {destino}: parametros.env, parametros.ts, parametros_banco.sql")
    return 0


def main(argv):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    if len(argv) == 1 and argv[0] == "--verificar":
        return verificar()
    if len(argv) == 2 and argv[0] == "--gerar":
        return gerar(argv[1])
    print(__doc__)
    return 0 if argv and argv[0] == "--ajuda" else 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
