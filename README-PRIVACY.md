# Política de Privacidade - Auto Page Refresher

Esta Política de Privacidade descreve como a extensão **Auto Page Refresher** lida com suas informações. Nossa prioridade é garantir a sua privacidade e a segurança dos seus dados.

## 1. Coleta de Informações
A extensão **Auto Page Refresher** NÃO coleta, armazena ou transmite quaisquer dados pessoais, informações de identificação ou histórico de navegação para servidores externos. 

As únicas informações processadas são as URLs que você escolhe adicionar manualmente para atualização automática e as configurações de timer associadas.

## 2. Armazenamento de Dados
Todos os dados de configuração (URLs monitoradas, intervalos de tempo e presets) são armazenados localmente no seu navegador através da API `chrome.storage.local`. 
- Estes dados permanecem exclusivamente no seu dispositivo.
- Nós não temos acesso a essas informações.
- Os dados são apagados se você desinstalar a extensão.

## 3. Uso de Permissões
A extensão solicita permissões específicas apenas para o seu funcionamento principal:
- **Storage:** Para salvar suas tarefas de atualização.
- **Tabs:** Para identificar a página aberta e realizar o reload.
- **WebNavigation/WebRequest:** Para detectar erros de carregamento (como 404) e alertar o usuário.
- **Alarms:** Para gerenciar os ciclos de atualização em segundo plano.

## 4. Serviços de Terceiros
A extensão pode utilizar a API do **Google Gemini** para funcionalidades opcionais de análise de conteúdo. 
- Caso você utilize estas funcionalidades, apenas o conteúdo da página ou o prompt enviado será encaminhado aos servidores da Google para processamento. 
- Recomendamos a leitura da [Política de Privacidade da Google](https://policies.google.com/privacy) para entender como eles processam dados de IA.

## 5. Segurança
Como a extensão opera localmente no seu navegador e não possui um servidor backend próprio, o risco de vazamento de dados é minimizado. Todo o tráfego de rede (atualização de páginas) ocorre diretamente entre o seu navegador e os sites que você visita.

## 6. Alterações nesta Política
Podemos atualizar esta política ocasionalmente para refletir mudanças nas funcionalidades ou requisitos legais. Recomendamos que você revise este documento periodicamente.

## 7. Contato
Se você tiver dúvidas sobre esta política de privacidade, entre em contato através do canal de suporte na Chrome Web Store.

---
*Última atualização: Maio de 2026*
