# Sugiro remover

Arquivos tirados do uso pela faxina de código. Nada foi apagado: revise e decida.

| Arquivo | Origem | Por que saiu |
|---|---|---|
| programa-cut/executor/src/maestro/backoff.ts | 22b_patch_executor_v1.1.sh | Nenhum arquivo usava a função de espera crescente; a nova tentativa de um trabalho acontece no ciclo seguinte do executor. O 22b não gera mais o arquivo. |
