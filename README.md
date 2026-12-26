# Finanças

App de controle financeiro da casa: contas, cartões, contas a pagar, projeção e histórico completo de
cada carro e moto. Abre no celular e no computador, funciona sem internet e guarda tudo numa planilha
do Google que é sua. Este repositório **não tem dados pessoais nem senhas**.

```
App (GitHub Pages)  ──►  Apps Script da planilha  ──►  Planilha no seu Drive
                              ▲
        Meu Pluggy (Open Finance), duas vezes por dia
```

## O que ele faz

- **Início:** quanto há em conta, quanto falta pagar neste mês e no próximo, o que sobra, e uma lista do que
  resolver: conta sem saldo para os próximos pagamentos, fatura vencendo, revisão do carro, limite estourado,
  lançamento do banco para conferir.
- **Lançar:** gasto à vista, parcelado ou de todo mês, entrada, transferência, pagamento de fatura e conta
  que ainda vai ser paga.
- **Bancos:** busca os lançamentos pelo Meu Pluggy às 6h e às 18h, reconhece o que já está no app, sugere nome
  e categoria pelo seu histórico, percebe transferência entre as suas contas, pagamento de fatura e estorno.
  Também importa extrato em OFX ou CSV.
- **Veículos:** abastecimento com posto, bandeira, combustível, litros, preço e km; óleo, pneus, manutenção,
  IPVA, seguro, multa e pedágio. Calcula km/L, custo por km, qual bandeira e qual combustível rendem mais, e
  avisa a próxima revisão por km ou por tempo. Pedágio com a placa na descrição entra no veículo sozinho.
- **Painel:** o mês por categoria, a projeção dos próximos 6 meses e o histórico.
- **Sozinho, todo dia:** backup da planilha, busca nos bancos, renovação das contas fixas e e-mail com o que
  está para vencer (se você ligar).

## Atualizar da versão 1 para a 2

Faça nesta ordem e sem intervalo entre os passos 2 e 3. Até terminar, não lance nada pelo app.

1. **Colar o código.** Na planilha, *Extensões › Apps Script*. Abra `Code.gs`, apague tudo, cole o conteúdo de
   [`apps-script/Code.gs`](apps-script/Code.gs) e salve.
2. **Preparar a planilha.** Volte à planilha, recarregue a página e use o menu **Finanças › Preparar / atualizar a
   planilha**. O Google pede autorização: *Avançado › Acessar (não seguro) › Permitir*. O aviso aparece porque o
   código é seu e não foi verificado pelo Google. Se depois disso nada acontecer, clique no menu de novo. Ele faz um
   backup, cria as abas e colunas que faltam e liga a rotina diária. Nenhum lançamento é apagado.
3. **Publicar.** No Apps Script, *Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar*.
   O endereço continua o mesmo.
4. **Conferir.** Abra no navegador o endereço que termina em `/exec`: precisa aparecer `"api":3`.
5. **Publicar o app** (enviar este código para a branch `main`). Os aparelhos já conectados passam para a versão
   nova sozinhos e ganham uma chave própria.
6. Em **Mais › Segurança**, crie o PIN de cada aparelho. Quando todos aparecerem na lista, toque em **Desativar o
   código antigo**.
7. No Apps Script, apague o arquivo `Dados.gs`, se ainda existir: ele guarda a chave antiga e os dados iniciais.

O iPhone costuma manter o ícone antigo na tela de início. Para trocar, antes de desativar o código antigo, remova o app
da tela de início, abra o endereço no Safari, adicione de novo e conecte com o código. Os dados estão na planilha; só
confira antes se não há lançamento esperando envio.

## Instalar do zero

1. Crie uma planilha no Google Drive e, em *Extensões › Apps Script*, cole `apps-script/Code.gs` e salve.
2. Recarregue a planilha e use **Finanças › Preparar / atualizar a planilha**.
3. No Apps Script, *Implantar › Nova implantação › App da Web*. Executar como: *eu*. Acesso: *qualquer pessoa*.
4. Recarregue a planilha, use **Finanças › Mostrar código para conectar o app** e copie o código.
5. Abra o app, cole o código e crie o PIN. No iPhone, *Compartilhar › Adicionar à Tela de Início*.
6. Os outros aparelhos entram por convite: **Mais › Segurança › Conectar outro aparelho**.

## Ligar os bancos (Open Finance pelo Meu Pluggy)

Cada pessoa faz isso com o próprio CPF.

1. No [Meu Pluggy](https://meu.pluggy.ai), conecte os bancos.
2. Em [Acesso via API](https://passport.pluggy.ai/acesso-api), confirme o CPF, escolha as conexões e clique em
   **Criar acesso**. Aparecem o *Client ID* e o *Client Secret* (o secret só aparece uma vez).
3. Na mesma página, em *Conexões na API*, copie o `itemId` de cada banco.
4. Na planilha, **Finanças › Conectar bancos (Pluggy)…**: cole os três e clique em *Testar e salvar*.
5. No app, **Mais › Bancos › Conexões**: diga a qual conta ou cartão do app cada uma corresponde e o que fazer
   com o que chegar:

| Modo | O que acontece |
| --- | --- |
| Perguntar antes | tudo espera em *Conferir*; dá para confirmar os reconhecidos de uma vez |
| Lançar sozinho | o que o app reconhece entra direto; só o que for novidade espera você |
| Somar no Ajuste do mês | as saídas viram um lançamento só por mês, com a lista na observação; combustível, gastos de veículo, entradas, transferências e faturas continuam separados |

O *Client Secret* vale 180 dias. O app avisa quando estiver perto de vencer.

## Segurança

- O endereço do app é público, mas não mostra nada: a planilha só responde a quem tem chave, e só por `POST`.
- Cada aparelho tem a própria chave de 244 bits. A planilha guarda só o resumo dela (SHA-256) e você desliga um
  aparelho em **Mais › Segurança**. O convite vale 30 minutos e serve uma vez.
- Com o PIN, a chave e a cópia dos dados no aparelho ficam cifradas (AES-GCM, PBKDF2 com 600 mil voltas) e o app
  tranca sozinho. O PIN tem 6 números: segura quem pega o celular desbloqueado, não um especialista com uma cópia do
  armazenamento. Mantenha também a senha do aparelho.
- As chaves do Pluggy ficam nas Propriedades do Script, nunca no app nem aqui. Quem **edita** a planilha consegue
  chegar até elas: não compartilhe a planilha com edição. O acesso do Pluggy é só de leitura.
- A página só conversa com o próprio endereço e com o Google (Content-Security-Policy), não carrega nada de fora
  e não pode ser embutida em outro site.
- Toda alteração fica na aba `Historico`, com o valor de antes; o que é excluído vai para a `Lixeira`; e há 30 dias
  de backup na pasta *Backups Finanças* do Drive.
- **Perdeu o celular?** Em outro aparelho, *Mais › Segurança › Desligar*. Sem outro por perto, na planilha,
  *Finanças › Trocar o código de acesso*: desconecta todos.

## Planilha

| Aba | Conteúdo |
| --- | --- |
| `Contas`, `Categorias` | contas, cartões e categorias, com limites |
| `Lancamentos` | uma linha por lançamento; compra parcelada tem uma linha por parcela |
| `Veiculos`, `VeiculosRegistros`, `VeiculosRevisoes` | cadastro, histórico e plano de revisões |
| `Bancos`, `BancosNovos`, `BancosRegras` | contas do Pluggy, o que chegou e as regras que você ensinou |
| `Ajustes`, `Historico`, `Lixeira` | lembretes, alterações e excluídos |

Tipos de lançamento: `despesa`, `entrada`, `pagamento` (de fatura), `transferencia` e `plano` (entrada esperada, só
para a projeção). No cartão, `fatura` (AAAA-MM) é o mês de vencimento, e é nele que o gasto conta. O saldo de uma
conta é o último saldo informado mais o que aconteceu depois dele, até hoje.

Dá para mexer direto na planilha. Uma linha digitada à mão aparece no app (a data pode ser 25/12/2026) e fica editável
nele depois da rotina das 6h. Anotações à direita da última coluna não são lidas nem apagadas.

## Para quem mexe no código

Sem framework e sem etapa de build: `index.html`, `styles.css`, `js/` e `sw.js` vão como estão para o GitHub Pages.

```bash
deno test --allow-read testes/
```

```bash
deno run --allow-read --allow-net testes/servidor.js
```

O primeiro roda os testes. O segundo abre o app completo no computador, com planilha, bancos e família inventados.

Ao publicar uma versão do app, mude `VERSAO` em `sw.js` **e** em `js/estado.js`: é isso que faz os aparelhos oferecerem
a atualização. Ao mudar `Code.gs`, publique de novo em *Gerenciar implantações › lápis › Nova versão*.

`privado/` fica fora do git: dados reais, chaves e scripts de uso próprio.
