-- 53_temas_programa_v1.0.sql
-- Carrega os temas do programa (147 desde 18/11/2026) (lista: BUSCAS_PUBMED_150_temas, 32 modulos) com o grau de dificuldade.
-- T136, T137 e T138 entraram em 13/11/2026 (temas opcionais, aprovados pela coordenacao).
-- 18/11/2026 (decisao da coordenacao: fundir antes de ampliar): T078 -> T077, T144 -> T143, T145 -> T135,
--   T146 -> T081 e T147 -> T009 (o SQL 100 move fontes e interesses e apaga os temas fundidos); 10 temas tiveram o
--   escopo ampliado; entraram T151 a T158 (153 temas).
-- 19/11/2026, renumeracao de 19/11/2026: 5 fusoes (T126, T125, T129, T132, T150), 8 temas novos e todos os
--   codigos renumerados de T001 a T150 na ordem dos modulos (101_reestruturacao_temas_v1.0.sql faz a troca no banco;
--   docs/renumeracao_temas_2026-11-19.csv tem a correspondencia). Total: 150 temas.
-- 18/11/2026, segunda revisao: T092 -> T056, T057 -> T089 e T090, T080 -> T079, T120 -> T119, T124 -> T123,
--   T128 -> T127 (SQL 100); 15 temas com escopo ampliado. Total: 147 temas.
-- 19/11/2026, revisao dos 39 temas ao vivo (docs/revisao_39_temas_2026-11-19.md): entram T029, T007, T069 e T050;
--   T017, T041, T010 e T030 passam a complementares.
-- 03/12/2026, cruzamento com as matrizes CNRM, CBC e SBAIT (aprovado pela coordenacao): entram T080 (aula 39) e T111
--   (aula 12); T094 e T014 passam a complementares (T014 vira secao de T013). T089 vira tema de pelve e perineo e vai
--   para o modulo de extremidade, pelve e vascular. 19 titulos com escopo ampliado; 8 eletivos passam a complementares
--   (T021 T022 T027 T043 T076 T079 T119 T121). Ver docs/reorganizacao_matrizes_2026-12-03.md.
--  nuclear      = 39 temas principais, dados nas 39 quintas do ciclo, em ordem de dificuldade (ordem_principal)
--                 (essenciais menos trauma do idoso/perioperatorio do idoso e abdome agudo na gestante)
--  complementar = os demais temas essenciais: opcionais, recomendados
--  eletivo      = temas opcionais
-- Temas complementares e eletivos: o residente escolhe o D0 e o sistema agenda os testes a partir dele (54).
-- Pode ser rodado mais de uma vez; nao mexe em conteudo nem em ondas ja criadas.
\set ON_ERROR_STOP on
BEGIN;
ALTER TABLE app.tema ADD COLUMN IF NOT EXISTS modulo TEXT;
ALTER TABLE app.tema ADD COLUMN IF NOT EXISTS ordem_principal SMALLINT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_tema_ordem_principal ON app.tema (ciclo_id, ordem_principal) WHERE ordem_principal IS NOT NULL;
UPDATE app.tema SET ordem_principal = NULL;

INSERT INTO app.tema (ciclo_id, codigo, titulo, modulo, dificuldade, papel_curricular, ordem_principal, grau, carga_horaria)
SELECT (SELECT ciclo_id FROM app.tema WHERE replace(codigo,'-','') = 'T001'), v.codigo, v.titulo, v.modulo, v.grau, v.papel, v.ordem, 'R1', 8
  FROM (VALUES
('T-001','Avaliação inicial do traumatizado: o que mudou no xABCDE, populações especiais e acionamento e liderança da equipe de trauma','Reanimação e via aérea no trauma',1,'nuclear',1),
('T-002','Via aérea no trauma: falha, cricotireoidostomia e via aérea cirúrgica','Reanimação e via aérea no trauma',2,'nuclear',2),
('T-003','Exames adjuntos ao trauma: laboratório, TC e FAST','Reanimação e via aérea no trauma',2,'nuclear',3),
('T-004','Choque hemorrágico e resposta endócrino-metabólica ao trauma: fisiologia e metas de ressuscitação','Reanimação e via aérea no trauma',3,'nuclear',7),
('T-005','Coagulopatia do trauma, diamante letal, TXA e transfusão: sangue total, ROTEM/TEG e fibrinogênio','Reanimação e via aérea no trauma',3,'nuclear',8),
('T-006','Tromboembolismo venoso no trauma e no paciente cirúrgico: profilaxia, diagnóstico e tratamento do TEP','Reanimação e via aérea no trauma',2,'eletivo',NULL),
('T-007','Trauma no idoso e no paciente anticoagulado: queda da própria altura, reversão e limites de investimento','Reanimação e via aérea no trauma',3,'nuclear',9),
('T-008','Lesões ambientais: hipotermia acidental, afogamento e lesão por frio','Reanimação e via aérea no trauma',3,'eletivo',NULL),
('T-009','Cirurgia de controle de danos no trauma e na cirurgia de urgência não traumática: indicação, timing de reoperação e síndrome compartimental abdominal','Controle de danos e abdome aberto',3,'nuclear',10),
('T-010','Síndrome compartimental abdominal','Controle de danos e abdome aberto',3,'complementar',NULL),
('T-011','Peritoneostomia: instalação, cuidados, fechamento mediado por tela, abdome aberto prolongado e retirada','Controle de danos e abdome aberto',3,'eletivo',NULL),
('T-012','Fístula enteroatmosférica e hipertensão intra-abdominal','Controle de danos e abdome aberto',3,'eletivo',NULL),
('T-013','Trauma torácico fechado: contusão pulmonar, fratura de arcos costais e insuficiência respiratória','Trauma de parede torácica e pleural',3,'nuclear',11),
('T-014','Fratura de arcos costais: analgesia, ventilação e fixação','Trauma de parede torácica e pleural',3,'complementar',NULL),
('T-015','Pneumotórax traumático e espontâneo e drenagem torácica: técnica, manejo do dreno e fuga aérea persistente','Trauma de parede torácica e pleural',2,'nuclear',4),
('T-016','Hemotórax retido: VATS, fibrinólise e timing','Trauma de parede torácica e pleural',3,'eletivo',NULL),
('T-017','Lesão em transição toracoabdominal e lesão de diafragma','Trauma de parede torácica e pleural',3,'complementar',NULL),
('T-018','Empiema, decorticação pulmonar e hemoptise maciça: indicação cirúrgica e pleurostomia','Trauma de parede torácica e pleural',3,'eletivo',NULL),
('T-019','Toracotomia de reanimação: indicação, técnica e desfechos','Trauma cardíaco e de grandes vasos',5,'nuclear',34),
('T-020','Trauma cardíaco e de grandes vasos torácicos: janela pericárdica, sutura, tamponamento e controle inicial','Trauma cardíaco e de grandes vasos',4,'nuclear',23),
('T-021','Trauma de grandes vasos torácicos','Trauma cardíaco e de grandes vasos',4,'complementar',NULL),
('T-022','Trauma esofágico e traqueobrônquico: cervical, torácico e abdominal','Trauma cardíaco e de grandes vasos',4,'complementar',NULL),
('T-023','Trauma abdominal fechado: laparotomia versus manejo não operatório, inclusive do rim','Trauma abdominal',4,'nuclear',24),
('T-024','Trauma hepático e de via biliar: graus, packing e complicações','Trauma abdominal',4,'nuclear',26),
('T-025','Trauma esplênico: preservação, embolização seletiva, seguimento e esplenectomia','Trauma abdominal',4,'nuclear',27),
('T-026','Trauma de víscera oca e do complexo duodenopancreático: rafia, ressecção, anastomose e ostomia','Trauma abdominal',3,'nuclear',13),
('T-027','Trauma de pâncreas e duodeno: exposição retroperitoneal, diagnóstico e reconstrução','Trauma abdominal',4,'complementar',NULL),
('T-028','Trauma vascular abdominal: zonas retroperitoneais I, II e III, REBOA e endovascular','Trauma abdominal',5,'nuclear',35),
('T-029','Mecanismo de trauma e trauma penetrante: cinemática do trauma fechado, balística, arma branca, explosão, lesão de diafragma, laparoscopia diagnóstica e manejo não operatório seletivo','Trauma abdominal',4,'nuclear',25),
('T-030','Trauma vascular cervical','Interfaces, urgência vascular e isquemia visceral',4,'complementar',NULL),
('T-031','Interface com radiologia intervencionista: quando embolização, drenagem e stent são primeira escolha','Interfaces, urgência vascular e isquemia visceral',4,'complementar',NULL),
('T-032','Cirurgia endócrina na urgência','Interfaces, urgência vascular e isquemia visceral',4,'eletivo',NULL),
('T-033','Epistaxe grave, hematoma de septo e obstrução de via aérea alta','Interfaces, urgência vascular e isquemia visceral',2,'eletivo',NULL),
('T-034','Toxicologia e exposições especiais com interface cirúrgica','Interfaces, urgência vascular e isquemia visceral',3,'eletivo',NULL),
('T-035','Isquemia mesentérica aguda: diagnóstico precoce e decisão de ressecção','Interfaces, urgência vascular e isquemia visceral',5,'nuclear',36),
('T-036','Emergências vasculares não traumáticas: aneurisma de aorta abdominal roto, dissecção aguda de aorta e isquemia aguda de membro','Interfaces, urgência vascular e isquemia visceral',4,'complementar',NULL),
('T-037','Trauma vascular periférico: salvageability, síndrome compartimental, síndrome do esmagamento e amputação primária','Trauma de extremidade, pelve e vascular',4,'nuclear',28),
('T-038','Fratura exposta, MESS, amputação primária e Morel-Lavallée','Trauma de extremidade, pelve e vascular',3,'nuclear',14),
('T-039','Trauma ortopédico e controle de danos ortopédico','Trauma de extremidade, pelve e vascular',3,'eletivo',NULL),
('T-040','TCE grave: metas de PIC, PPC e manejo de primeira e segunda linha','Neurotrauma',4,'nuclear',29),
('T-041','Trauma raquimedular: estabilização, timing e prognóstico','Neurotrauma',4,'complementar',NULL),
('T-042','Neurocirurgia de urgência para o cirurgião geral','Neurotrauma',4,'eletivo',NULL),
('T-043','Trauma de face, ocular e otorrinolaringológico: prioridades e quando não operar','Cabeça e pescoço',3,'complementar',NULL),
('T-044','Trauma cervical penetrante: lesões vasculares e de estruturas aerodigestivas','Cabeça e pescoço',4,'nuclear',30),
('T-045','Infecção cervical profunda e mediastinite descendente','Cabeça e pescoço',4,'eletivo',NULL),
('T-046','Apendicite aguda: antibiótico versus cirurgia','Abdome agudo inflamatório e obstrutivo',2,'nuclear',5),
('T-047','Colecistite aguda: timing e via de acesso','Abdome agudo inflamatório e obstrutivo',2,'nuclear',6),
('T-048','Pancreatite aguda grave: estratificação e momento da intervenção','Abdome agudo inflamatório e obstrutivo',4,'nuclear',31),
('T-049','Icterícia obstrutiva e colangite: drenagem e timing','Abdome agudo inflamatório e obstrutivo',3,'nuclear',15),
('T-050','Diverticulite complicada: abscesso, peritonite e cirurgia','Abdome agudo inflamatório e obstrutivo',3,'nuclear',18),
('T-051','Abdome agudo obstrutivo: aderência, hérnia, volvo e critérios de cirurgia','Abdome agudo inflamatório e obstrutivo',3,'nuclear',16),
('T-052','Abdome agudo perfurativo: úlcera, lavado e fechamento','Abdome agudo inflamatório e obstrutivo',3,'nuclear',17),
('T-053','Hérnia inguinal e femoral encarcerada e estrangulada: via e momento','Hérnias e parede abdominal',3,'nuclear',19),
('T-054','Hérnia incisional na urgência: estrangulamento, tela e decisão','Hérnias e parede abdominal',4,'complementar',NULL),
('T-055','Técnicas de fechamento de parede, prevenção de hérnia incisional, evisceração e deiscência de parede','Hérnias e parede abdominal',3,'complementar',NULL),
('T-056','Hérnia traumática de parede abdominal: diagnóstico e quando reparar','Hérnias e parede abdominal',3,'complementar',NULL),
('T-057','Hemorragia digestiva alta não varicosa: risco, endoscopia e timing','Hemorragia digestiva e colorretal',3,'nuclear',20),
('T-058','Hemorragia varicosa: controle do sangramento e prevenção da recidiva','Hemorragia digestiva e colorretal',4,'eletivo',NULL),
('T-059','Hemorragia digestiva baixa: localização e decisão cirúrgica','Hemorragia digestiva e colorretal',3,'nuclear',21),
('T-060','Sangramento digestivo em uso de anticoagulante e antiagregante','Hemorragia digestiva e colorretal',4,'complementar',NULL),
('T-061','Coloproctologia urgente: doença hemorroidária, abscesso, fissura e corpo estranho retal','Hemorragia digestiva e colorretal',2,'eletivo',NULL),
('T-062','Síndrome de Fournier e urgências orifiais','Hemorragia digestiva e colorretal',4,'complementar',NULL),
('T-063','Urgências oncológicas e abdome agudo no imunossuprimido (neutropenia e transplante)','Hemorragia digestiva e colorretal',3,'eletivo',NULL),
('T-064','Neoplasia colorretal na urgência e estomas: confecção e complicações','Hemorragia digestiva e colorretal',3,'eletivo',NULL),
('T-065','Colite grave: C. difficile fulminante, colite ulcerativa grave e megacólon tóxico','Hemorragia digestiva e colorretal',4,'complementar',NULL),
('T-066','Sepse e choque séptico no paciente cirúrgico: foco abdominal, controle do foco e ressuscitação','Infecção e sepse cirúrgica',3,'nuclear',22),
('T-067','Infecções de pele e partes moles: fasceíte necrotizante','Infecção e sepse cirúrgica',4,'nuclear',32),
('T-068','Peritonite terciária e falência de controle do foco','Infecção e sepse cirúrgica',4,'eletivo',NULL),
('T-069','Deiscência de anastomose e fístula digestiva pós-operatória: diagnóstico, drenagem, desvio e reoperação','Infecção e sepse cirúrgica',4,'nuclear',33),
('T-070','Hemorragia pós-operatória e reoperação não planejada: reconhecimento, imagem, embolização ou reoperação','Infecção e sepse cirúrgica',3,'complementar',NULL),
('T-071','Ventilação mecânica no pós-operatório','Intensivismo cirúrgico',3,'eletivo',NULL),
('T-072','SDRA no paciente cirúrgico e ECMO','Intensivismo cirúrgico',3,'eletivo',NULL),
('T-073','Suporte hemodinâmico: vasopressor e responsividade','Intensivismo cirúrgico',3,'eletivo',NULL),
('T-074','Lesão renal aguda perioperatória: nefroproteção, terapia substitutiva e diálise de urgência','Intensivismo cirúrgico',3,'eletivo',NULL),
('T-075','Delirium, sedação e analgesia e bases de anestesia local, locorregional e geral, inclusive sedação para procedimento e bloqueios regionais','Intensivismo cirúrgico',3,'complementar',NULL),
('T-076','Reposição volêmica, internação e escarotomia','Queimaduras',3,'complementar',NULL),
('T-077','Queimadura de via aérea e lesão inalatória','Queimaduras',4,'eletivo',NULL),
('T-078','Ferimentos de partes moles e cicatrização, queimadura elétrica e mordeduras: fechamento e profilaxia de tétano e raiva','Queimaduras',3,'eletivo',NULL),
('T-079','Trauma renal','Urologia e geniturinário',2,'complementar',NULL),
('T-080','Trauma geniturinário: bexiga, uretra, ureter, pênis e testículo','Urologia e geniturinário',3,'nuclear',39),
('T-081','Escroto agudo','Urologia e geniturinário',1,'eletivo',NULL),
('T-082','Urolitíase na urgência','Urologia e geniturinário',2,'eletivo',NULL),
('T-083','Psiquiatria e cirurgia de urgência e trauma','Fim de vida e decisão compartilhada',4,'eletivo',NULL),
('T-084','Cuidados paliativos na cirurgia de urgência e trauma: comunicação de más notícias e conversa com a família','Fim de vida e decisão compartilhada',4,'eletivo',NULL),
('T-085','Morte encefálica e doação de órgãos','Fim de vida e decisão compartilhada',5,'eletivo',NULL),
('T-086','Violência interpessoal: maus-tratos à criança, violência doméstica e ao idoso, violência sexual e notificação compulsória','Fim de vida e decisão compartilhada',3,'eletivo',NULL),
('T-087','Consentimento e aspectos médico-legais na urgência: paciente incapaz, menor, recusa de transfusão e documentação','Fim de vida e decisão compartilhada',3,'eletivo',NULL),
('T-088','Politrauma com TCE, trauma raquimedular e hemorragia: o conflito de metas','Casos integradores e fechamento',5,'nuclear',37),
('T-089','Trauma pélvico e perineal: fratura instável, tamponamento pré-peritoneal, angioembolização, REBOA, lesão de bexiga e uretra e ferida perineal','Trauma de extremidade, pelve e vascular',5,'nuclear',38),
('T-090','Abdome agudo em anticoagulado','Casos integradores e fechamento',4,'complementar',NULL),
('T-091','Hérnia encarcerada com isquemia','Casos integradores e fechamento',4,'complementar',NULL),
('T-092','Trauma de face com via aérea ameaçada','Casos integradores e fechamento',4,'eletivo',NULL),
('T-093','Grande queimado com trauma associado','Casos integradores e fechamento',5,'eletivo',NULL),
('T-094','Caso integrador transversal: consolidação do bloco de trauma e fechamento do ciclo clínico','Casos integradores e fechamento',5,'complementar',NULL),
('T-095','Ultrassom point-of-care do cirurgião: pulmonar, cardíaco focado, vascular, eFAST seriado, RUSH, volemia e decisão cirúrgica','Imagem pelo cirurgião',3,'complementar',NULL),
('T-096','Radiologia de urgência interpretada pelo cirurgião: leitura sistemática','Imagem pelo cirurgião',3,'eletivo',NULL),
('T-097','Procedimentos à beira-leito com métrica de aquisição: toracostomia, cricotireoidostomia, acessos, drenagens, toracocentese, paracentese e retirada de dreno','Procedimentos à beira-leito',2,'complementar',NULL),
('T-098','Acesso vascular difícil: intraósseo, ecoguiado e dissecção','Procedimentos à beira-leito',3,'complementar',NULL),
('T-099','Traqueostomia percutânea e manejo da via aérea definitiva','Procedimentos à beira-leito',3,'eletivo',NULL),
('T-100','Segurança do paciente no centro cirúrgico de urgência: checklist, comunicação e transição de cuidado','Segurança do paciente e qualidade',3,'complementar',NULL),
('T-101','Infecção relacionada à assistência e sítio cirúrgico: prevenção, bundles e germe multirresistente','Segurança do paciente e qualidade',3,'complementar',NULL),
('T-102','Evento adverso, segunda vítima e cultura de segurança: revelação, apoio e aprendizado','Segurança do paciente e qualidade',4,'eletivo',NULL),
('T-103','Liderança da equipe de trauma e comunicação em crise: briefing, debriefing, CRM, TeamSTEPPS e simulação realística','Segurança do paciente e qualidade',3,'eletivo',NULL),
('T-104','Melhoria da qualidade e implementação de diretrizes: PDSA, lean, auditoria e retroalimentação, barreiras e ciência da implementação','Segurança do paciente e qualidade',3,'complementar',NULL),
('T-105','Raciocínio clínico e erro diagnóstico na urgência: vieses cognitivos, tempo de decisão e checagem','Segurança do paciente e qualidade',3,'complementar',NULL),
('T-106','Avaliação perioperatória, estratificação de risco e recuperação acelerada (ERAS) na cirurgia de urgência','Avaliação de risco perioperatório',3,'complementar',NULL),
('T-107','Cuidados perioperatórios no paciente idoso: fragilidade, polifarmácia e delirium','Avaliação de risco perioperatório',3,'complementar',NULL),
('T-108','Cuidados perioperatórios no paciente pediátrico','Avaliação de risco perioperatório',3,'eletivo',NULL),
('T-109','Cardiopatia no paciente cirúrgico de urgência','Avaliação de risco perioperatório',4,'complementar',NULL),
('T-110','Paciente cirrótico na cirurgia de urgência: estratificação (Child, MELD), coagulopatia, ascite e quando não operar','Avaliação de risco perioperatório',4,'complementar',NULL),
('T-111','Fluidoterapia, eletrólitos, equilíbrio ácido-base e distúrbios metabólicos no perioperatório','Suporte perioperatório e farmacologia',3,'nuclear',12),
('T-112','Nutrição enteral e parenteral no paciente cirúrgico e síndrome de realimentação','Suporte perioperatório e farmacologia',3,'eletivo',NULL),
('T-113','Antibioticoterapia racional e stewardship em cirurgia de urgência','Suporte perioperatório e farmacologia',3,'complementar',NULL),
('T-114','Farmacologia do paciente cirúrgico de urgência: anticoagulação, antiagregação, reversão e distúrbios da hemostasia','Suporte perioperatório e farmacologia',4,'complementar',NULL),
('T-115','Abdome agudo na gestante: diagnóstico diferencial, imagem e preservação do binômio','Ginecologia e obstetrícia na urgência',4,'complementar',NULL),
('T-116','Emergências obstétricas hemorrágicas: reconhecimento do choque e ativação da obstetrícia','Ginecologia e obstetrícia na urgência',4,'eletivo',NULL),
('T-117','Ectópica rota e hemoperitônio: diagnóstico e preservação reprodutiva','Ginecologia e obstetrícia na urgência',3,'eletivo',NULL),
('T-118','Emergências ginecológicas não obstétricas: torção anexial e abscesso tubo-ovariano','Ginecologia e obstetrícia na urgência',3,'eletivo',NULL),
('T-119','Trauma na gestante: prioridades maternas, avaliação fetal e cesárea perimortem','Ginecologia e obstetrícia na urgência',4,'complementar',NULL),
('T-120','Abdome agudo no lactente e na criança: apendicite, intussuscepção, Meckel e hérnia encarcerada','Cirurgia pediátrica de urgência',3,'eletivo',NULL),
('T-121','Trauma na criança: particularidades anatômicas e manejo não operatório','Cirurgia pediátrica de urgência',4,'complementar',NULL),
('T-122','Endoscopia digestiva alta diagnóstica e terapêutica na urgência','Endoscopia digestiva na urgência',3,'complementar',NULL),
('T-123','Colonoscopia diagnóstica e terapêutica na urgência','Endoscopia digestiva na urgência',3,'eletivo',NULL),
('T-124','Complicações de procedimentos endoscópicos','Endoscopia digestiva na urgência',4,'eletivo',NULL),
('T-125','Emergências esofágicas não traumáticas: síndrome de Boerhaave, corpo estranho e ingestão cáustica','Endoscopia digestiva na urgência',4,'complementar',NULL),
('T-126','Cirurgia bariátrica e metabólica na urgência','MIS e cirurgia especializada na urgência',4,'complementar',NULL),
('T-127','Complicações de cirurgia videolaparoscópica e robótica','MIS e cirurgia especializada na urgência',4,'complementar',NULL),
('T-128','Laparoscopia no abdome agudo não traumático e videolaparoscopia no trauma','MIS e cirurgia especializada na urgência',3,'eletivo',NULL),
('T-129','Sistemas de trauma, triagem, incidente com múltiplas vítimas e incidente químico, biológico, radiológico e nuclear','Auditoria, governança e sistemas',3,'complementar',NULL),
('T-130','Auditoria de protocolos, indicadores de qualidade das diretrizes e escores de trauma e de cirurgia de urgência (RTS, ISS, TRISS, AAST)','Auditoria, governança e sistemas',3,'complementar',NULL),
('T-131','Revisão de mortalidade e morbidade: método, condução e aprendizado institucional','Auditoria, governança e sistemas',3,'complementar',NULL),
('T-132','Pré-hospitalar, imobilização e transporte, telemedicina, regulação e transferência inter-hospitalar em trauma','Auditoria, governança e sistemas',4,'complementar',NULL),
('T-133','Registro de trauma, vigilância e painéis de desempenho do serviço: da ficha ao indicador','Auditoria, governança e sistemas',3,'complementar',NULL),
('T-134','SUS e economia em saúde na urgência: financiamento, regulação, assistência farmacêutica, custos e custo-efetividade de protocolos','Auditoria, governança e sistemas',3,'eletivo',NULL),
('T-135','A pergunta clínica estruturada: PICO, PECO e a construção da pergunta que a literatura pode responder','Medicina baseada em evidências — ler e entender',2,'eletivo',NULL),
('T-136','Desenhos de estudo em cirurgia: ensaio clínico, coorte, caso-controle, série de casos e registro','Medicina baseada em evidências — ler e entender',2,'eletivo',NULL),
('T-137','Medidas de efeito e de erro: risco relativo, razão de chances, hazard ratio, NNT, intervalo de confiança, poder, valor de p e vieses da literatura cirúrgica','Medicina baseada em evidências — ler e entender',3,'eletivo',NULL),
('T-138','Revisão sistemática, metanálise e qualidade do relato: forest plot, risco de viés, PRISMA, CONSORT, STROBE e IDEAL','Medicina baseada em evidências — julgar e aplicar',4,'eletivo',NULL),
('T-139','Da evidência à decisão: GRADE, força da recomendação e aplicabilidade ao meu paciente','Medicina baseada em evidências — julgar e aplicar',4,'eletivo',NULL),
('T-140','Diretrizes clínicas: leitura crítica, adaptação e elaboração (AGREE II, ADAPTE, GRADE), conflito de interesse e sociedades que discordam','Medicina baseada em evidências — julgar e aplicar',4,'eletivo',NULL),
('T-141','Do tema ao projeto de pesquisa: pergunta, protocolo, CEP e Plataforma Brasil, LGPD, registro de dados e publicação','Medicina baseada em evidências — julgar e aplicar',3,'eletivo',NULL),
('T-142','Aprendizagem do adulto e estratégias instrucionais na residência: aula expositiva, aprendizagem baseada em problemas, team-based learning e aula invertida','Ensino, preceptoria e avaliação',2,'eletivo',NULL),
('T-143','Preceptoria à beira do leito: autonomia supervisionada, prática deliberada e feedback que muda desempenho','Ensino, preceptoria e avaliação',4,'eletivo',NULL),
('T-144','Avaliação do residente: instrumentos, validade, construção de questões e rubricas e análise psicométrica','Ensino, preceptoria e avaliação',4,'eletivo',NULL),
('T-145','Currículo por competências: marcos de progressão, entrustable professional activities e avaliação por observação direta','Ensino, preceptoria e avaliação',5,'eletivo',NULL),
('T-146','Ensino e certificação de procedimentos: laboratório, simulação, transferência para o ambiente real e medida da habilidade','Ensino, preceptoria e avaliação',3,'eletivo',NULL),
('T-147','Desenvolvimento docente, mentoria, burnout e apoio institucional ao preceptor e ao residente','Ensino, preceptoria e avaliação',4,'eletivo',NULL),
('T-148','Pesquisa em educação médica: como avaliar o próprio curso (Kirkpatrick, desenho, instrumentos e ética)','Ensino, preceptoria e avaliação',4,'eletivo',NULL),
('T-149','Governança compartilhada na sala de emergência, limites de escopo e transferência de cuidado','Governança compartilhada e saúde do profissional',4,'eletivo',NULL),
('T-150','Organização do serviço de cirurgia de urgência (acute care surgery): escala, sala dedicada, fluxo do paciente e superlotação','Governança compartilhada e saúde do profissional',3,'complementar',NULL)  ) v(codigo, titulo, modulo, grau, papel, ordem)
ON CONFLICT (ciclo_id, codigo) DO UPDATE
   SET titulo = EXCLUDED.titulo, modulo = EXCLUDED.modulo, dificuldade = EXCLUDED.dificuldade,
       papel_curricular = EXCLUDED.papel_curricular, ordem_principal = EXCLUDED.ordem_principal;

SELECT papel_curricular, count(*) FROM app.tema GROUP BY 1 ORDER BY 1;
COMMIT;
\echo 'temas do programa: carregados'
