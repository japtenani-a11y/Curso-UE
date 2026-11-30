export interface Job {
  job_id: number;
  tema_id: number | null;
  fase: string;
  skill_codigo: string;
  estado: 'pendente' | 'executando' | 'concluido' | 'falhou' | 'cancelado';
  prioridade: number;
  payload: unknown;
}

export interface GateResultado {
  gate_codigo: string;
  estado: 'aprovado' | 'reprovado' | 'ignorado';
  detalhe: string | null;
}
