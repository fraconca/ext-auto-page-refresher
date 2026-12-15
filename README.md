# Auto Page Refresher

![Capa do Auto Page Refresher](./capa.png)

Extensão para Google Chrome (Manifest V3) para atualização automática de páginas em intervalos personalizados.

## O que a extensão faz

- **Refresh automático por aba:** permite configurar intervalos personalizados ou usar presets rápidos (`5s`, `10s`, `15s`, `30s`, `60s`) para recarregar páginas automaticamente.
- **Monitoramento em segundo plano:** utiliza `chrome.alarms` no service worker para manter os timers funcionando mesmo com o popup fechado.
- **Detecção de erros (ex.: 404):** monitora falhas de carregamento via `webRequest`, interrompe o refresh da aba com erro e emite alerta visual e sonoro.
- **Persistência de tarefas:** salva a lista de URLs/abas monitoradas e suas configurações no `storage` para manter tudo ao reabrir o navegador.

## Atenção ao uso de memória (RAM)

> **Nota:** Rodar várias páginas com refresh simultâneo consome bastante memória RAM, pois cada aba ativa mantém seu próprio processo no navegador e recarrega todo o conteúdo da página a cada ciclo. Recomenda-se limitar a quantidade de abas monitoradas ao mesmo tempo ou usar intervalos maiores quando houver muitas páginas abertas.

## Como rodar e compilar localmente

**Pré-requisitos:** Node.js

1. Instale as dependências:
   ```bash
   npm install
   ```

2. (Opcional) Modo de desenvolvimento:
   ```bash
   npm run dev
   ```

3. Gere o build da extensão:
   ```bash
   npm run build
   ```
   Para empacotar em `.zip`:
   ```bash
   cd dist && zip -r ../auto-page-refresher.zip *
   ```

4. Carregue no Chrome:
   - Abra `chrome://extensions`
   - Ative o **Modo do desenvolvedor**
   - Clique em **Carregar sem compactação** e selecione a pasta `dist`
   - Clique no ícone da extensão na barra de ferramentas
