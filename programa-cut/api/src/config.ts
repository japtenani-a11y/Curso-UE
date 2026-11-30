const producao = process.env.NODE_ENV === 'production';

function exigir(nome: string): string {
  const v = process.env[nome];
  if (!v || v.startsWith('trocar') || v === 'preencher') {
    throw new Error(`Variavel de ambiente ausente ou com valor de exemplo: ${nome}`);
  }
  return v;
}

export const config = {
  producao,
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  corsOrigens: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean),
  permitirLoginTeste: !producao && process.env.ALLOW_TEST_LOGIN === '1',
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? 'http://localhost:3000/auth/callback',
  },
};

export function validarConfig(): void {
  const url = process.env.DATABASE_URL ?? '';
  if (/^postgres(ql)?:\/\/postgres[:@]/.test(url)) {
    throw new Error('DATABASE_URL usa o superusuario postgres. Use api_rw: superusuario ignora a RLS.');
  }
  if (producao) {
    exigir('DATABASE_URL');
    exigir('GOOGLE_CLIENT_ID');
    exigir('GOOGLE_CLIENT_SECRET');
    exigir('GOOGLE_REDIRECT_URI');
    if (config.corsOrigens.some((o) => o === '*' || o.startsWith('http://'))) {
      throw new Error('CORS_ORIGINS em producao deve listar so origens https.');
    }
  }
}
