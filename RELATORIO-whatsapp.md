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
