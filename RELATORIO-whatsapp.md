# WhatsApp de atendimento e cobrança — relatório (26/11/2026)

## O que foi feito
- **Rota única** `api/wa.js` (limite de funções do Vercel), com rewrites:
  - `/api/whatsapp/webhook` — Meta: GET de verificação; POST com assinatura `X-Hub-Signature-256` conferida.
  - `/api/asaas/webhook` — Asaas, com o header `asaas-access-token`.
  - `/api/cron/regua` — cron diário do Vercel às 12:05 UTC (9:05 em Brasília), protegido pelo `CRON_SECRET`.
  - `/api/admin/wa` — painel, exige a sessão do admin.
  - `/api/clicksign/webhook` — Clicksign (contrato finalizado), com HMAC SHA256 do corpo (`CLICKSIGN_WEBHOOK_SECRET`).
- **Módulos**:
  - `_wa.js`: envio, modo simulação e templates.
  - `_atendimento.js`: identificação, menu, IA e handoff.
  - `_waia.js`: Claude Haiku, com limite mensal e fallback para o menu.
  - `_asaas.js`: só leitura.
  - `_regua.js`: régua de cobrança.
  - `_wadb.js`: banco.
  - `_watextos.js`: textos, templates e o manual da IA.
- **Banco**:
  - `db/2026-11-26_whatsapp.sql`: só adições, com tabelas `wa_*` e `onboarding_senhas`, e funções `wa_*` protegidas pelo `EMAIL_SECRET`.
  - Reversão em `db/2026-11-26_whatsapp_REVERSAO.sql`.
- **Admin**: aba nova "WhatsApp", com Conversas e alertas, Clientes e números, Cobrança, Senhas do onboarding e Ajustes (variáveis, modelos da Meta, manual da IA, feriados, números de alerta). Nada das abas antigas mudou além do botão no menu.
- **Atualização (26/11, Studio OS)**: a aba "WhatsApp" virou **Atendimento** (lista + conversa, assumir/devolver/resolver, comentário interno, respostas rápidas, janela de 24h) e existe também como app instalável em `/atendimento.html`. "Clientes e números" virou a tela **Clientes** (com ficha); "Cobrança" virou **Financeiro**; "Senhas do onboarding" e os Ajustes do WhatsApp ficam em **Ajustes**. Notificações no celular (Web Push) e o usuário **ju**. Detalhes em `RELATORIO-studio-os.md`.

- **Atualização (03/12, Clicksign + planos)**: o bot passou a responder pelo **plano do cliente** (ver seção abaixo).

## Clicksign e regras dos planos (03/12/2026)
- **Matriz dos planos** (fonte única): tabela `planos_regras` (`v1`, `p1`, `p2`, `p3`) com diárias/mês, horas por diária, posts no feed por semana, stories (nenhum/repost/ilimitados), design, artes temáticas, drone, análise semanal, reunião mensal, revisões por material, listas de inclusos/não inclusos e a lista do que está "a confirmar". Editável em Ajustes → **Regras dos planos**, com registro de quem alterou. Valores iniciais tirados dos padrões do admin (PL_FAB), do Cardápio (Plano de entrada = V1), do site da equipe e das regras passadas pelo Isaque; o que não deu para confirmar ficou marcado "a confirmar".
- **Regras comuns** (horário, recesso, prazos de arte, aprovação, Drive no fim do contrato): chave `regras_comuns` em `wa_config`, editável na mesma tela.
- **Webhook** `/api/clicksign/webhook` (dentro de `api/wa.js?r=clicksign`, sem função nova):
  - sem `CLICKSIGN_WEBHOOK_SECRET` → 503 e não processa nada; assinatura ausente/errada → 401 (aceita `Content-Hmac: sha256=<hex>` e `x-clicksign-signature`, hex ou base64);
  - processa só `auto_close`, `close` e `document_closed`; evento repetido é ignorado (`wa_eventos`, id `cs:<documento>`); falha temporária → 500 para a Clicksign tentar de novo;
  - baixa o PDF assinado só de hosts da Clicksign/S3, até 15 MB, e extrai o texto **no próprio servidor** (`unpdf`, sem serviço externo). Sem link no aviso, pega o arquivo pela API 3.0 (`/envelopes/{id}/documents`).
- **Leitura do contrato** (`api/_clicksign.js`): CNPJ do contratante (ignora o CNPJ da Studio), plano ("Plano 01/02/03", "Plano Completo", "Plano V1"), valor mensal, data de assinatura, vigência e dia de vencimento. Grava em `wa_clientes` (`plano`, `plano_status`, `contrato_assinado_em`, `vigencia_ate`, `valor_mensal`, `clicksign_id`, `contrato_info`) casando pelo CNPJ.
  - CNPJ não cadastrado → cria o cliente como **rascunho** (`rascunho = true`) + alerta; o bot não atende rascunho.
  - Plano incerto (nenhum ou vários citados sem "plano contratado") → `plano = null`, "a confirmar" + alerta "Confirme o plano de X" no Início.
  - Plano escolhido à mão diferente do contrato novo → alerta.
- **Ficha do cliente**: bloco **Plano e contrato**, escolha manual do plano (registra quem alterou + anotação), **Buscar contrato na Clicksign** (contratos já assinados, por nome/e-mail do signatário, confere o CNPJ) e **Confirmar cadastro** para tirar do rascunho. Só o Isaque altera; valor mensal só aparece para ele.
- **Bot**: depois da verificação (CNPJ + código), carrega só o plano **daquele** cliente (`planoDoCliente`), só com os campos confirmados.
  - Plano desconhecido ou "a confirmar": responde só as regras comuns; para o resto diz que vai confirmar com a equipe (ação `confirmar_com_equipe` → alerta `duvida_plano`).
  - Pedido fora do plano: explica que é serviço à parte e oferece orçamento (ação `orcamento` → alerta `fora_do_plano` + push para o Isaque). Nunca dá preço.
- **Banco**: `db/2026-12-03_clicksign_planos.sql` (só adições; RLS na tabela nova; `wa_del` passa a aceitar `wa_eventos`) e reversão em `db/2026-12-03_clicksign_planos_REVERSAO.sql`.
- **Variáveis**: `CLICKSIGN_TOKEN` (já existe), `CLICKSIGN_WEBHOOK_SECRET` (criar com o segredo que a Clicksign mostra ao cadastrar o webhook).
- **Testes**: contratos de exemplo com dados fictícios (fora do repositório); webhook com assinatura válida, inválida, ausente, sem segredo, evento repetido, host não permitido, cliente novo/rascunho, plano ambíguo e sem CNPJ; chamadas à API da Clicksign simuladas.

## Base de respostas + IA (03/12/2026, fase A)
- **Base oficial** `kb_respostas` (tema, pergunta-exemplo, resposta, cláusula, planos em que vale, palavras-chave, "sempre passar para a equipe", ativo). Conteúdo inicial com as 21 regras passadas pelo Isaque (recesso 21/12/2026–03/01/2027, feriados, horário, diária, remarcação, diária adicional, raio, prazos, revisões, artes, stories, drone, post extra, aprovação, envio de material, brutos, tráfego, atraso, cancelamento, resultados, login no Instagram). Editável em Ajustes → **Base de respostas**; nada fixo no código.
- **Menu do cliente**: + **Recesso e feriados** e **Como trabalhamos** (link de `/como-trabalhar.html`, fase B); **Enviar material** mostra o passo a passo como documento (iPhone e Android) + os 4 dados. Os textos vêm da base (chaves `enviar_material`, `recesso`, `feriados`).
- **Fora do horário e recesso**: aviso automático uma vez por período, dizendo quando o atendimento volta (pula fins de semana e dias de aviso "fechado"); quem escreve **URGENTE** gera alerta `urgencia` (push + WhatsApp/e-mail de alerta). O recesso entrou em `wa_config.avisos` (só se não havia avisos).
- **Exceções combinadas** na ficha (`wa_clientes.excecoes` + `excecoes_marcadores`: "stories sem aprovação", "não marcar @ de arquitetos, só menção oculta"). A Smart Touch recebe as duas pelo SQL, se já estiver cadastrada. A IA considera as exceções antes da regra geral.
- **IA (Claude)**: só com `IA_ATIVA=true` + `ANTHROPIC_API_KEY`; sem isso o bot fica no menu. Mensagem livre de cliente verificado vai para a IA com a base ativa (planos dele), regras do plano, exceções e histórico recente. Regras fixas: só o material, sem número de cláusula (salvo se perguntarem), negociação/cancelamento/valor/reclamação séria → equipe com alerta, nunca inventar preço/data/promessa, nunca falar de outro cliente, até 3 frases. Modelo (padrão Haiku 5.5; Sonnet 5.5 opcional), tokens por resposta (padrão 300) e respostas por conversa por dia (padrão 20) em Ajustes.
- **Assumir** pausa a IA sem prazo até **Resolver** ou **Devolver p/ IA** (responder numa conversa assumida não recoloca prazo). Respostas da IA aparecem com a etiqueta **IA** no app e no admin.
- **Banco**: `db/2026-12-03_kb_respostas.sql` (rodar depois do SQL da Clicksign; só adições, RLS) + reversão `..._REVERSAO.sql`.
- **Testes**: 15 perguntas reais em simulação (IA desligada → menu; IA ligada com resposta da Anthropic simulada), menus, cancelamento, boleto (responsável e equipe), limite diário, Assumir/Resolver, fora do horário/URGENTE/recesso, admin (Ju 403) — 66/66; telas 50/50.

## Drive, Sugerir resposta e página "Como trabalhar" (03/12/2026, fase B)
- **Material → Drive**: foto, vídeo ou documento de contato **verificado** entra na fila `wa_midias` e vai para `<pasta do cliente>/Stories/AAAA-MM-DD/AAAA-MM-DD_HHMM_<cliente>_<n>.<ext>` (qualidade original). Download pela Cloud API e upload *resumable* para o Drive **em stream** (nada inteiro na memória; tamanho fixo, testado com o fetch real do Node). Vale também com a conversa assumida (aí o bot fica quieto).
  - Conta de serviço do Google (`GOOGLE_SERVICE_ACCOUNT_JSON`, Sensitive): login JWT próprio, escopo `drive` que só alcança pastas compartilhadas com o e-mail da conta; sem delegação de domínio. Chamadas com `supportsAllDrives=true`.
  - **Atenção**: contas de serviço criadas depois de 15/04/2025 não podem ser donas de arquivos no "Meu Drive" (erro `storageQuotaExceeded`). As pastas dos clientes precisam estar num **Drive compartilhado** (Google Workspace). O sistema mostra esse motivo no alerta se acontecer.
  - Pasta do Drive = campo **Pasta do Drive (link)** da ficha (`drive_url`); o ID é extraído do link. Sem pasta: fila (`sem_pasta`) + alerta "Cadastre a pasta do Drive de X"; ao salvar a pasta, a fila do cliente sobe na hora.
  - Falhou ou passou do tempo (arquivo grande): `falhou`, e a rotina diária (`/api/cron/regua`) tenta de novo; 3 tentativas → `desistiu` + alerta `drive_falhou` para a equipe. Pasta não compartilhada/sem permissão: alerta com o motivo.
  - O bot agradece e pergunta só o que faltar dos 4 dados (onde, o que foi feito, quem/@, se pode marcar), lendo legenda e respostas; rajada de arquivos = uma resposta; pergunta no máximo 2 vezes. Legendas e respostas vão para o **CONTEXTO.txt** da pasta do dia (`wa_drive_dias`).
  - **Aviso automático** na conversa (app e admin): "X enviou 3 vídeos — já no Drive" com link da pasta, atualizado a cada arquivo.
  - Número **não verificado**: nada é salvo; o bot pede a verificação por CNPJ.
- **Sugerir resposta** (Isaque e Ju): no topo do Atendimento, dentro da conversa e na ficha. Cola a pergunta do grupo, escolhe o cliente: com `IA_ATIVA=true`, a IA sugere com a base, o plano e as exceções **desse** cliente; sem IA (ou se a IA falhar), mostra a resposta padrão mais próxima da base (busca por palavra-chave). Botão **Copiar**; nada é enviado. Ação `sugerir` em `/api/admin/wa`.
- **Página** `/como-trabalhar.html` (terracota e creme, celular primeiro): Diária, Raio, Prazos, Revisões, Aprovação, Como enviar material, Recesso e feriados, Horário, O que muda por plano (tabela gerada de `planos_regras`; o que está "a confirmar" aparece como "consulte") e Contato do suporte ((13) 97420-1484). Conteúdo de `GET /api/como-trabalhar` (rewrite para `wa.js?r=como`, cache de 5 min; só as seções da página, sem notas internas). O bot manda o link no menu (**Como trabalhamos**) e nas boas-vindas depois da verificação.
- **Banco**: `db/2026-12-03_drive_midias.sql` (rodar depois do SQL da base; só adições, RLS) + reversão `..._REVERSAO.sql`.
- **Testes**: foto, vídeo e documento de número verificado e não verificado, com e sem pasta, rajada, CONTEXTO.txt, falha + rotina diária, 3 falhas, pasta não compartilhada, tempo esgotado, conversa assumida, Sugerir resposta (IA ligada/desligada, Ju), página e verificação → boas-vindas: 58/58 com Meta e Google simulados; antes dos SQLs 8/8; telas 113/113.

## Segurança
- Financeiro só para número **verificado** com perfil **responsável** (checado no código, não só no prompt).
- Verificação:
  - CNPJ, seguido de um código de 6 dígitos enviado ao **e-mail do responsável**.
  - O código não vai pelo WhatsApp e no banco só fica o hash.
  - A resposta é igual exista ou não o CNPJ.
  - 3 erros bloqueiam o número por 24h; no máximo 3 códigos por dia.
  - Revalidação a cada 90 dias, ou quando o e-mail do responsável muda.
- Número novo entra como **equipe**. A promoção a responsável é só no admin.
- A IA não escreve links: o servidor remove o que ela escrever e manda só os links do cadastro e do Asaas.
- Teto de gasto mensal da IA, no máximo 30 respostas de IA por hora por número e timeout de 15 s. Em qualquer falha, a conversa cai no menu.
- Idempotência:
  - mensagens e eventos repetidos são ignorados;
  - cada etapa da régua é única por cobrança;
  - no máximo 1 envio por cobrança por dia.

## Variáveis (Vercel → studio-pulga-proposta)
| Variável | Situação |
|---|---|
| WHATSAPP_TOKEN, ANTHROPIC_API_KEY, CRON_SECRET, EMAIL_SECRET, RESEND_API_KEY, EMAIL_RESUMO | já existem |
| WHATSAPP_PHONE_NUMBER_ID | criar (teste: ID do número de teste; depois o do chip novo) |
| WHATSAPP_WABA_ID | criar |
| WHATSAPP_APP_SECRET | criar (Meta → app → Configurações → Básico → Chave secreta) |
| WHATSAPP_VERIFY_TOKEN | criar (texto aleatório; o mesmo vai no cadastro do webhook na Meta) |
| TESTE_WHATSAPP | criar (número do Isaque, 55 + DDD + número) |
| ASAAS_API_KEY | criar (produção) |
| ASAAS_WEBHOOK_TOKEN | criar (texto aleatório; o mesmo vai no webhook do Asaas) |
| IA_ATIVA=true | ligar depois de colocar créditos na Anthropic |
| IA_LIMITE_MENSAL_USD | opcional (padrão 15) |
| WHATSAPP_ATIVO=true | só quando tudo estiver testado (libera o envio real) |
| ATENDIMENTO_SENHA_JU, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | criar (Studio OS: senha da Ju e notificações — ver `RELATORIO-studio-os.md`) |
| CLICKSIGN_TOKEN | já existe (API 3.0, só leitura de envelopes/documentos) |
| CLICKSIGN_WEBHOOK_SECRET | criar (segredo HMAC do webhook cadastrado na Clicksign) |
| GOOGLE_SERVICE_ACCOUNT_JSON | criar (Sensitive): JSON da chave da conta de serviço do Google, para salvar o material no Drive |

## Para ligar
1. Rodar `db/2026-11-26_whatsapp.sql` no Supabase (SQL editor).
2. Criar as variáveis acima e fazer redeploy.
3. Meta:
   - webhook `https://proposta.studiopulga.com.br/api/whatsapp/webhook` com o verify token;
   - assinar os campos `messages` e `smb_message_echoes`.
4. Asaas:
   - webhook `https://proposta.studiopulga.com.br/api/asaas/webhook` com o token e os eventos de cobrança;
   - **desligar as notificações de WhatsApp** do Asaas (manter as de e-mail).
5. Admin → WhatsApp → Ajustes:
   - "Criar modelos que faltam na Meta" e aguardar aprovação;
   - preencher os números de alerta.
6. Cadastrar os clientes (CNPJ, e-mail do responsável, ID do Asaas, vencimento, links) e os números.
7. Testar com o número de teste, depois trocar para o chip novo e ligar `WHATSAPP_ATIVO`.

## Fora desta entrega
- Disparo automático da proposta pelo WhatsApp: o modelo `proposta_studio` já está pronto, mas a ligação com a aba Nova fica para depois, para não mexer no fluxo aprovado.
