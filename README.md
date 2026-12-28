# Bardo de Aluguel

Portal de RPG de mesa em português. Abra [index.html](index.html) no navegador ou sirva a raiz em qualquer hospedagem estática. Os caminhos são relativos e funcionam em subdiretórios como `/bardo-de-aluguel/`. A aplicação dispensa instalação, banco de dados e chaves de API.

## O que está incluído

- Entrada com mapa e panoramas próprios de dia ou ao crepúsculo. Os desenhos para celular usam outra composição.
- Taverna com mural pessoal, contato pelo Instagram e d20 interativo.
- Sete aventuras originais com links compartilháveis, roteiro do mestre, exportação de texto e conexão com a agenda. Por exemplo, `#aventura/floresta` abre **O Cervo de Vidro**.
- Grimório com guia em quatro passos, ficha preenchível, oficina de masmorras e bestiário.
- Calendário pessoal com exportação iCalendar, cinco benefícios e formatos para consultar.
- Linha do tempo com as 38 referências de 2020 a 2024 organizadas por ano.

As aventuras, as durações e os tamanhos de grupo são sugestões editoriais. O portal não indica disponibilidade real nem vende sessões. O perfil [@bardodealuguel](https://www.instagram.com/bardodealuguel/) é o canal de contato indicado no material de referência. A consulta aos posts externos depende do Instagram.

## Uso e privacidade

A ficha, os encontros e a preferência de pausa usam `localStorage` no navegador em que foram salvos. Trocar de dispositivo, de domínio ou de navegador não transfere os dados. A limpeza do armazenamento local os apaga. Use **Baixar ficha** e **Baixar .ics** para guardar cópias. O arquivo de calendário usa a hora local informada. A agenda não envia convites nem faz reservas. Não há rastreadores ou requisições a serviços externos durante o uso do portal.

## Desenvolvimento

Use Node.js 20 ou superior. Para visualizar em HTTP, execute `node tests/server.cjs` e abra [localhost](http://127.0.0.1:4173/). O servidor é destinado somente a desenvolvimento local.

Os testes usam Playwright e axe-core. Com pnpm instalado, execute os comandos a seguir.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test
```

Também é possível testar em Chrome ou Edge instalados, definindo `BROWSER_CHANNEL` como `chrome` ou `msedge`. Por exemplo, no PowerShell, execute `$env:BROWSER_CHANNEL = 'chrome'` antes de `pnpm test`. Para outros motores, instale-os com `pnpm exec playwright install firefox webkit`, deixe `BROWSER_CHANNEL` vazio e defina `BROWSER` como `firefox` ou `webkit`.

## Como editar

| Arquivo | Conteúdo |
| --- | --- |
| [index.html](index.html) | Estrutura, navegação, símbolo dos ícones e textos principais |
| [scripts/data.js](scripts/data.js) | Aventuras, textos da linha do tempo e referências públicas |
| [scripts/portal.js](scripts/portal.js) | Navegação por fragmento, luz, pausa, d20 e acervo |
| [scripts/adventures.js](scripts/adventures.js) | Galeria e leitura de aventuras |
| [scripts/library.js](scripts/library.js) | Capítulos do grimório e ficha |
| [scripts/events.js](scripts/events.js) | Mural, agenda, benefícios e planos |
| [styles/base.css](styles/base.css) | Cores, fontes, molduras, botões e papel |
| [styles/motion.css](styles/motion.css) | Efeitos por região e alternativas estáticas |

As ilustrações em [assets/art](assets/art) são originais, geradas para este portal e exportadas em WebP sem texto. O selo vetorial da lira é uma proposta própria. Não foram importadas artes de jogos nem fotos de publicações. O uso das referências visuais é detalhado em [Direção de arte](DIRECAO-DE-ARTE.md).

As fontes variáveis [Cinzel](https://fontsource.org/fonts/cinzel) e [Alegreya](https://fontsource.org/fonts/alegreya) são hospedadas localmente. Suas licenças estão em [OFL-cinzel.txt](assets/fonts/OFL-cinzel.txt) e [OFL-alegreya.txt](assets/fonts/OFL-alegreya.txt).
