export type Grau = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'preceptor' | 'docente';
export type StatusArtefato = 'rascunho' | 'revisao' | 'aprovado' | 'publicado' | 'arquivado';
export type StatusOnda = 'planejada' | 'aberta' | 'fechada' | 'cancelada';
export type StatusJob = 'pendente' | 'executando' | 'concluido' | 'falhou' | 'cancelado';
export type Severidade = 'info' | 'atencao' | 'critica';

export interface Pessoa {
  pessoa_id: number;
  nome_completo: string;
  email_primario: string;
}

export interface Tema {
  tema_id: number;
  ciclo_id: number;
  codigo: string;
  titulo: string;
  grau: Grau;
  carga_horaria: number;
  dificuldade: number;
}
