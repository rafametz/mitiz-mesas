# Cardápio online e delivery próprio

- **Status**: aprovado em 2026-12-07. Etapa 1 implementada e publicada, com
  a migration `20261207120000_cardapio_online_produto` aplicada. Etapa 2
  publicada, com a migration
  `20261207180000_cardapio_online_pedidos` aplicada. O recebimento de pedidos
  nasce desligado e é ligado em Administração, Cardápio online, Configurar
  pedidos.
- **Etapa 3**: publicada, com a migration
  `20261207210000_pedidos_online_aceite` aplicada. O agente de impressão
  precisa rodar a versão nova para o papel mostrar ENTREGA, endereço e
  observação.
  - Aceitar cria, numa transação, um atendimento de retirada (com endereço
    quando for entrega), lança o pedido com os preços que o cliente viu e
    imprime. Pagamento e fechamento continuam na comanda.
  - `total = subtotal - desconto + taxa de serviço + taxa de entrega`.
    Pagamento por item não cobre a taxa: o restante é pago por valor.
  - Quem aceita ou recusa precisa de `orders.create` (garçom e
    administrador). O perfil Caixa não vê a tela.
  - Cancelar depois de aceito se faz na comanda; o status do pedido online
    não é alterado junto.
- **Falta validar** em uso real: impressão do pedido aceito, alerta em tempo
  real e fechamento da comanda com a taxa. O aceite foi conferido contra o
  banco dentro de uma transação desfeita (total igual ao visto pelo cliente).
- **Ordem das categorias**: a mesma do cadastro (Administração, Categorias,
  Ordem de exibição), compartilhada com as telas de novo pedido e o PDV.
- **Inspirado em cardápios de mercado** (2026-12-07): lista de categorias em
  um toque, categoria ativa acompanhando a rolagem, carrossel de novidades e
  botão de compartilhar. Ficaram de fora: aviso automático de horário, aba
  "Pedidos" (cabe na etapa 4) e tema escuro.
- **Pendência**: o cardápio ainda herda o `manifest.webmanifest` do app
  interno (o Service Worker já não é registrado ali).
- **Escopo**: o `CLAUDE.md` §4 deixa delivery e autoatendimento fora do MVP.
  Este documento registra o pedido explícito do usuário para entrar nessa
  frente.

## 1. Objetivo

Um link público (Instagram, WhatsApp) onde o cliente vê o cardápio, monta o
pedido, informa os dados e envia para o WhatsApp da MITIZ. A equipe
acompanha os pedidos no sistema e o cliente acompanha o status.

## 2. O que já existe e será reaproveitado

| Já existe | Uso no cardápio online |
|---|---|
| `Product`, `Category`, adicionais | Fonte única de itens e preços |
| `ServiceSession` tipo `PICKUP`, `createOrderInTx` | Aceitar o pedido sem redigitar |
| Fila de impressão por setor | Pedido aceito imprime na cozinha |
| Realtime (broadcast sem dado de negócio) | Aviso de pedido novo e de status |
| `PaymentMethod` | Forma de pagamento informada pelo cliente |

Falta: foto no produto, marcação do que aparece online, dados de entrega,
taxa de entrega no cálculo do total e qualquer rota pública.

Retrato do cardápio em 2026-12-07: 58 produtos ativos nas categorias
visíveis em pedidos, nenhum com descrição. Há itens que não devem ir para o
público (ex.: "Chopp Pilsen - Happy Hour", "RASPINHA FACA"), por isso a
publicação é opt-in, produto a produto.

## 3. Rotas

| Rota | Acesso | Conteúdo |
|---|---|---|
| `/cardapio` | Público | Vitrine, novidades, categorias, busca, sacola |
| `/cardapio/finalizar` | Público | Dados, entrega ou retirada, pagamento |
| `/cardapio/pedido/[token]` | Público com token aleatório | Acompanhamento |
| `/pedidos-online` | Equipe | Caixa de entrada e status |
| `/admin/cardapio` | Administrador | Publicação, fotos, configurações |

## 4. Segurança

1. O middleware libera só `/cardapio` e `/cardapio/...` (comparação por
   segmento, não por prefixo solto). Todo o resto continua exigindo login.
2. Server Actions podem ser chamadas a partir de qualquer rota, então a
   proteção delas é o guard de cada uma. Conferido em 2026-12-07: todas as
   ações da equipe têm guard. Adicionar teste que impeça regressão.
3. Consultas públicas usam `select` explícito. Custo, estoque, fornecedor e
   dados fiscais nunca saem do servidor.
4. O navegador envia só ids e quantidades. Preço, disponibilidade,
   adicionais e taxa são calculados no servidor.
5. Envio com chave de idempotência, limite por telefone e IP, e campo
   armadilha contra robô.
6. Pedido público grava em tabelas próprias (`OnlineOrder`). Nada chega à
   cozinha ou ao caixa sem aceite da equipe.
7. Headers de segurança (pendência 3 da varredura de 2026-10-06).
8. Tabelas novas com RLS ligado e sem política pública.
9. Layout público próprio: sem menus da equipe e sem oferecer a instalação
   do app "Mitiz Gestão".
10. Dados pessoais: coletar o mínimo e avisar o cliente do uso (LGPD).

## 5. Dados

- `Product`: `onlineVisible` (padrão `false`), `imageUrl`, `highlight`
  (novidade ou destaque). A descrição usa o campo `description` que já
  existe. Preço é o `price` do cadastro.
- Fotos no Supabase Storage (leitura pública, escrita só pelo servidor),
  reduzidas no navegador antes do envio.
- `OnlineStoreSettings`: aberto ou fechado, WhatsApp, taxa de entrega,
  pedido mínimo, aviso.
- `OnlineOrder`, itens e adicionais: nomes e preços congelados, cliente,
  endereço, forma de pagamento, troco, status e token de acompanhamento.

Status: `RECEIVED` → `ACCEPTED` → `IN_PREPARATION` → `READY` →
`OUT_FOR_DELIVERY` → `COMPLETED`, com `REJECTED` e `CANCELLED`.

Dev e produção usam o mesmo banco: toda migration desta frente é aditiva.

## 6. Cliente sem senha

Nome e telefone obrigatórios, endereço quando for entrega, e-mail opcional.
Os dados ficam salvos no aparelho do cliente para o próximo pedido. Conta
com login só se surgir necessidade (histórico, fidelidade).

## 7. Etapas

1. **Vitrine**: rota pública, publicação, foto, descrição, categorias,
   busca e destaques.
2. **Pedido por WhatsApp**: sacola, adicionais, checkout, registro do
   pedido e mensagem pronta (`wa.me`). O cliente ainda precisa tocar em
   enviar no WhatsApp.
3. **Painel da equipe**: pedidos em tempo real com alerta, aceitar ou
   recusar. Aceitar cria o atendimento e o pedido e imprime na cozinha.
   Inclui a taxa de entrega no total, recibo e relatórios, com testes de
   valores exatos.
4. **Acompanhamento**: página do cliente com status.
5. **Evoluções**: horário automático, taxa por bairro, cupom, PIX online,
   aceite automático.

## 8. Decisões em aberto (padrão proposto)

| Decisão | Padrão proposto |
|---|---|
| Taxa de entrega | Valor único configurável |
| Aberto ou fechado | Chave manual no admin |
| Bebida alcoólica | Aparece se publicada, com aviso de maiores de 18 |
| E-mail | Opcional |
| Número do WhatsApp | Configurável no admin, necessário na etapa 2 |
