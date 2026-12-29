# Bardo de Aluguel

[Visite o Bardo de Aluguel](https://ghostnomzer.github.io/bardo-de-aluguel/). Para usar uma cópia local, abra [index.html](index.html) no navegador ou sirva a raiz em uma hospedagem estática. A aplicação dispensa instalação, banco de dados e chaves de API.

## O que está incluído

- Entrada com mapa e panoramas próprios de dia ou ao crepúsculo. Os desenhos para celular usam outra composição.
- Taverna com mural pessoal, contato pelo Instagram e d20 em 3D com histórico das rolagens.
- Sete aventuras originais acessíveis pelas cartas e pelo [mapa do reino](https://ghostnomzer.github.io/bardo-de-aluguel/#mapa). Cada destino tem roteiro do mestre, exportação de texto, link próprio e duração sugerida na agenda.
- Grimório com guia em quatro passos, dado interativo na travessia de Lia, [ficha de personagem em PDF](https://ghostnomzer.github.io/bardo-de-aluguel/#ficha), oficina com planta interativa da Mina dos Sinos e [sete gravuras do bestiário](https://ghostnomzer.github.io/bardo-de-aluguel/#bestiario/mar).
- Calendário pessoal com convite para copiar, exportação iCalendar, cinco benefícios e formatos para consultar.
- Linha do tempo com as 38 referências de 2020 a 2024. A busca combina termos do título e da data, ignora acentos e aceita um filtro de ano.

As aventuras, as durações e os tamanhos de grupo são sugestões editoriais. O portal não indica disponibilidade real nem vende sessões. O perfil [@bardodealuguel](https://www.instagram.com/bardodealuguel/) é o canal de contato indicado no material de referência. A consulta aos posts externos depende do Instagram.

## Imagens e movimento

Use **Ver paisagem** em uma aventura, a lupa de uma gravura ou **Ampliar planta** na oficina para explorar a arte. Clique ou toque na imagem para ampliar. Arraste para percorrer os detalhes. Com o foco na imagem, use Enter ou a barra de espaço para mudar o zoom. As setas percorrem a coleção ou deslocam a imagem ampliada. Esc fecha a janela e devolve o foco ao controle anterior.

No celular, deslize para os lados sobre a paisagem ou na galeria para trocar de imagem. Quando a lupa está ligada, arrastar move a imagem. As setas também estão disponíveis.

A pausa vale para o portal inteiro. Ela fica no cabeçalho do celular e na entrada e nas aventuras do computador. A opção fica salva neste navegador. A preferência do sistema por menos movimento desativa as animações e mostra o resultado do dado imediatamente.

Em telas estreitas e dispositivos de toque, só os detalhes visíveis se movem. O cenário descansa após 30 segundos de inatividade e volta com um toque, uma tecla ou a rolagem. Essa retomada respeita a pausa manual. Se o navegador comunicar que a economia de dados está ligada, os efeitos contínuos ficam desativados no celular.

## Som ambiente

Toque no alto-falante ao lado do d20 para ouvir o cenário. O botão dourado indica som ligado. Use o mesmo controle para silenciar, inclusive em janelas abertas. Com o foco no botão, Enter ou a barra de espaço também funcionam.

A página começa em silêncio a cada visita. A luz da entrada, a seção visível, o destino do mapa e a paisagem na galeria determinam o ambiente. O som acompanha a aventura sem recomeçar quando se abre o destino selecionado no mapa. A reprodução para em segundo plano e funciona de forma independente da pausa das animações.

As 14 faixas originais ficam em [assets/audio](assets/audio). Cada arquivo MP3 mono tem cerca de 132 KiB. Nenhum é solicitado antes da ativação. Durante a navegação, o portal espera 320 ms para evitar downloads de seções atravessadas rapidamente. O Web Audio mistura a saída de uma faixa com a entrada da próxima. Ao abrir os arquivos diretamente ou em navegadores sem essa API, o reprodutor nativo troca a faixa sem sobreposição.

## Ficha de personagem

Na [ficha](https://ghostnomzer.github.io/bardo-de-aluguel/#ficha), informe o nome e os detalhes do personagem. Em **Campanha**, escolha uma das sete aventuras ou escreva um título. A identificação de quem joga, a sessão e a data são opcionais.

Escolha a cor da tinta e abra **Ver ficha** para conferir o papel A4. É possível ampliar e percorrer as páginas. As anotações extensas continuam em folhas numeradas do diário, com a identificação da campanha. **Baixar PDF** usa o conteúdo atual do formulário, mesmo antes de salvar.

Para escrever à mão ou digitar em um leitor de PDF compatível, baixe o [modelo preenchível com dez campos](assets/ficha/ficha-de-personagem.pdf). Na prévia de uma ficha já preenchida, **Em branco** oferece o mesmo modelo na cor escolhida e mantém os dados do formulário. O arquivo personalizado tem texto selecionável e disposição fixa. Use a ficha do navegador para fazer alterações e gerar outra cópia.

## Uso e privacidade

A ficha, os encontros e a preferência de pausa usam `localStorage` no navegador em que foram salvos. Trocar de dispositivo, domínio ou navegador não transfere os dados. Limpar o armazenamento local apaga os registros. Use **Baixar PDF**, **Baixar TXT** e **Baixar .ics** para guardar cópias. A opção **Imprimir** também funciona com a ficha em branco. O dispositivo monta os arquivos localmente. Dados de personagens e da mesa ficam no navegador ou nas cópias que você decidir guardar.

O arquivo de calendário usa o horário local informado e contém as anotações. **Ver convite** mostra apenas o título, a data, o horário, a duração e o link da aventura reconhecida. O visitante decide se quer copiar esse texto e enviar por outro aplicativo. A agenda não faz reservas nem envia mensagens. O portal carrega as artes e fontes localmente e dispensa rastreadores.

Os links copiados, a URL canônica e a imagem de compartilhamento apontam para o GitHub Pages deste projeto. Ao mudar de domínio, atualize os metadados de [index.html](index.html) e os testes correspondentes.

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
| [scripts/dice.js](scripts/dice.js) | Geometria, iluminação e movimento do d20 |
| [scripts/viewer.js](scripts/viewer.js) | Ampliação de paisagens, gravuras e planta |
| [styles/scenes.css](styles/scenes.css) | Efeitos de luz e movimentos específicos de cada cenário |
| [scripts/adventures.js](scripts/adventures.js) | Galeria e leitura de aventuras |
| [scripts/atlas.js](scripts/atlas.js) | Marcadores e caminhos da taverna até cada destino |
| [scripts/library.js](scripts/library.js) | Capítulos do grimório, dados da ficha e prévia |
| [scripts/ficha.js](scripts/ficha.js) | Medidas em pontos, paletas, quebra de linhas e paginação da folha A4 |
| [scripts/ficha-pdf.js](scripts/ficha-pdf.js) | Exportação local do documento, fontes e formulário PDF |
| [assets/ficha](assets/ficha) | Modelo A4, elmo, dragão, selo e fontes de impressão |
| [scripts/events.js](scripts/events.js) | Mural, agenda, benefícios e planos |
| [styles/base.css](styles/base.css) | Cores, fontes, molduras, botões e papel |
| [styles/motion.css](styles/motion.css) | Animações por toque, efeitos leves no celular e alternativas estáticas |

As ilustrações em [assets/art](assets/art) são originais, geradas para este portal e exportadas em WebP sem texto. A prévia de compartilhamento usa JPEG. O selo da lira e a divisória do castelo são vetores originais. O uso das referências visuais é detalhado em [Direção de arte](DIRECAO-DE-ARTE.md).

As gravuras e os tipos da ficha são carregados na abertura do capítulo. Os arquivos JS contêm as gravuras JPEG e os tipos TrueType em base64 para que o portal também funcione ao abrir o HTML localmente. Os tipos de impressão são instâncias estáticas de Cinzel e Alegreya com os nomes internos BardoTitulos e BardoTexto. As licenças acompanham as fontes em [assets/fonts](assets/fonts). O exportador só é solicitado quando o visitante baixa um PDF.

Ao modificar o desenho, confira a prévia e a impressão, depois gere a ficha sem preencher nenhum campo, com tinta Vinho. Atualize [o modelo em branco](assets/ficha/ficha-de-personagem.pdf) com o resultado de **Baixar PDF**. Se mudar a arte, os tipos ou o exportador, atualize as versões nos caminhos em [scripts/ficha.js](scripts/ficha.js).

## Publicação e verificação

O GitHub Pages usa a raiz da branch `main`. Ao publicar alterações nos estilos ou scripts, atualize a versão nas URLs de [index.html](index.html) para evitar misturar arquivos em cache de edições diferentes.

Com as dependências instaladas, execute os testes da versão pública no PowerShell com `$env:TEST_URL='https://ghostnomzer.github.io/bardo-de-aluguel/'` e `pnpm test`. O teste exclusivo de abertura local fica de fora dessa execução. Remova a variável com `Remove-Item Env:TEST_URL` para usar o servidor de teste local na próxima vez.

As fontes variáveis [Cinzel](https://fontsource.org/fonts/cinzel) e [Alegreya](https://fontsource.org/fonts/alegreya) são hospedadas localmente. Suas licenças estão em [OFL-cinzel.txt](assets/fonts/OFL-cinzel.txt) e [OFL-alegreya.txt](assets/fonts/OFL-alegreya.txt).
