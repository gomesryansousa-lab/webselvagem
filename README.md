# DIETA SELVAGEM — Alimente sua força. Desperte seu instinto.

Aplicativo web responsivo e instalável (PWA) em português do Brasil focado em alimentação natural masculina, organização prática de hábitos, atividade física adaptável, hidratação e educação nutricional com apoio do Mentor Selvagem IA.

## Recursos Principais

- **Autenticação Sem Senha (Passwordless)**: Acesso via código OTP de 6 dígitos ou Magic Link (Supabase Authentication + fallback seguro em servidor com verificação obrigatória da compra).
- **Integração Oficial Cakto**: Endpoint `/api/webhooks/cakto` com validação de `secret`, idempotência por `event + data.id`, suporte a oferta principal (Essencial R$27,90 / Plus R$49,90), `order_bump` (Os 10 Pós Selvagens R$9,90, Elixires Ancestrais R$9,90, Treinamento Selvagem R$12,90), reembolso e chargeback com recálculo automático de permissões no backend.
- **Conteúdo Completo**: Guia Definitivo (8 capítulos), Jornada de 30 Dias (5 fases), 120 Receitas Naturais (30 café, 30 almoço, 30 lanche, 30 jantar), Lista de Compras Inteligente por corredor de supermercado, Hidratação diária, Os 10 Pós Selvagens, Código da Vitalidade Masculina (13 nutrientes + 6 capítulos), Elixires Ancestrais (30 bebidas), Treinamento Selvagem, Empório Selvagem (incluindo rota pública `/emporio`) e Certificado Simbólico de 30 Dias.
- **Mentor Selvagem IA**: Baseado em `@google/genai` (server-side), com RAG filtrado estritamente pelas permissões do plano do usuário, análise educativa de fotografias de refeições (Plus), controle de créditos no backend e relatórios semanais baseados exclusivamente em dados registrados.
- **Painel Administrativo Protegido (`/admin`)**: Gestão de usuários/permissões, simulador de webhook Cakto, configuração de preços/links de checkout/créditos de IA, gestão de links de afiliado e cliques no Empório, métricas de uso de IA e chamados de suporte.

## Variáveis de Ambiente

Configure no painel de segredos ou arquivo `.env`:

- `GEMINI_API_KEY`: Chave da API Gemini usada exclusivamente no servidor (`/api/ai/*`).
- `CAKTO_WEBHOOK_SECRET`: Segredo oficial do webhook configurado no painel da Cakto.
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Credenciais do projeto Supabase (banco PostgreSQL + OTP/Magic Link). A migração SQL completa está em `supabase/migrations/001_initial_schema.sql`.
- `SESSION_SECRET`: Segredo para assinatura HMAC dos cookies de sessão `HttpOnly`.
- `ADMIN_EMAIL` e `ADMIN_PASSCODE`: Credenciais do administrador (opcional se configuradas via tela inicial `/admin`).
- `SANDBOX_OTP_PREVIEW`: Defina `true` apenas em ambiente de homologação/testes se desejar pré-visualizar o código OTP na tela sem SMTP configurado.

## Comandos Úteis

```bash
npm install
npm run dev      # Inicia Express + Vite em http://localhost:3000
npm test         # Executa testes unitários em node:test
npm run build    # Compila o bundle de produção
npm run lint     # Checagem TypeScript (tsc --noEmit)
```
