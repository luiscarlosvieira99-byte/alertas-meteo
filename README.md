# Alertas meteorológicos

App web que mostra a previsão a 10 dias e gera alertas de **geada**, **chuva forte** e **seca**.
Cliente React + servidor Node.js + API pública Open-Meteo.

## Pôr a app a correr

Requer Node.js

```bash
npm install
npm run build
npm start
```

Abrir http://localhost:3000

## Testes

```bash
npm test
```

## Comando de verificação (exemplo.json)

```bash
npm run alertas
```

Lê `exemplo.json` e imprime os alertas.

## Estrutura

- `server/alerts.js`: regras dos alertas.
- `server/forecast.js`: chamada à Open-Meteo, cache e tratamento de falhas.
- `server/index.js`: servidor HTTP e ficheiros estáticos.
- `server/cli.js`: comando de verificação.
- `src/`: cliente React.

## Decisões principais

- **Cache:** a chave é a latitude/longitude **arredondadas a 2 casas decimais** (~1,1 km). A previsão da Open-Meteo tem resolução de vários km, por isso pontos tão próximos dão praticamente a mesma resposta. TTL de 1 hora, em memória.
- **Falhas da API:** timeout de 8 s. Se a Open-Meteo falhar e existirem dados antigos, são devolvidos marcados como `stale` e a app avisa. Sem dados guardados, o servidor responde 502 com uma mensagem e a app continua a funcionar.
- **Alertas no servidor:** a resposta da API já inclui os alertas; o cliente só os apresenta. Valores `null` nunca geram alertas, interrompem a seca e aparecem como "—" na tabela.
- **Fuso horário:** `timezone=auto`, para que os dias correspondam ao local escolhido (e não sempre a Lisboa).
- **Validação:** coordenadas validadas no servidor (400) e no cliente.
- **Atribuição:** rodapé com "Dados meteorológicos: Open-Meteo.com".

## O que faria a seguir

- Cache partilhada se houvesse várias instâncias do servidor.
- Pesquisa de localidades por nome (geocoding) em vez de só coordenadas.
- Limites de alerta configuráveis e mais alertas (ex: vento).
- Dockerfile e CI a correr os testes.

## Nota sobre uso de IA

> Usei Claude para estrutura do projeto, codigo e testes. O npm test falhou com a versão do Node instalada e foi corrigido para listar os ficheiros de teste.
