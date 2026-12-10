// ARQUIVO GERADO por 110_regenerar_parametros_v1.0.sh a partir de parametros.yaml. Não edite à mão.
// Os textos e números do aplicativo que dependem do curso devem vir daqui.
export const PARAMETROS = {
  "curso": {
    "nome": "CUT · Curso de Cirurgia Geral, Urgência e Trauma",
    "nome_sem_acento": "Curso de Cirurgia Geral, Urgencia e Trauma",
    "sigla": "CUT",
    "nomes_antigos": [
      "Programa de Cirurgia de Urgência e Trauma",
      "UE TRAUMA"
    ]
  },
  "programa": {
    "total_temas": 150,
    "modulos": 32,
    "principais": 39,
    "eletivos": 70,
    "complementares": 41
  },
  "encontro": {
    "dia": "quinta",
    "hora": "20:00",
    "fuso": "America/Sao_Paulo",
    "plataforma": "Google Meet",
    "duracao_min": 60,
    "formato_min": {
      "aula": 20,
      "caso": 15,
      "votacao": 10,
      "sintese": 5,
      "fechamento": 5
    },
    "folga_atrasos_min": 5
  },
  "ciclo": {
    "inicio": "2027-03-04",
    "fim": "2028-02-24",
    "recesso": {
      "inicio": "2027-11-17",
      "fim": "2028-01-07"
    }
  },
  "ondas": {
    "por_tema": 6,
    "lista": [
      {
        "n": 1,
        "codigo": "PRE1",
        "abre_dias": -15,
        "fecha_dias": 180
      },
      {
        "n": 2,
        "codigo": "PRE2",
        "abre_dias": -15,
        "fecha_horas_antes_da_aula": 1
      },
      {
        "n": 3,
        "codigo": "POS-D0",
        "abre_dias": 0,
        "fecha_dias": 180
      },
      {
        "n": 4,
        "codigo": "POS-D15",
        "abre_dias": 15,
        "fecha_dias": 180
      },
      {
        "n": 5,
        "codigo": "POS-D45",
        "abre_dias": 45,
        "fecha_dias": 180
      },
      {
        "n": 6,
        "codigo": "POS-D90",
        "abre_dias": 90,
        "fecha_dias": 180
      }
    ]
  },
  "prazos": {
    "producao_semanas_antes": 6,
    "revisao_semanas_antes": 3,
    "pretest1_dias_antes": 15,
    "duvida_horas": 24,
    "testes_fecham_dias_depois": 180
  },
  "presenca": {
    "minima_pct": 50,
    "horas_por_tema": 4
  }
} as const;
