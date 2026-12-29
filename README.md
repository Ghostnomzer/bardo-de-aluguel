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

Escolha a cor da tinta e abra **Ver ficha** para conferir o papel A4. É possível ampliar e percorrer as páginas. **Baixar PDF** usa o conteúdo atual do formulário, mesmo antes de salvar.

As anotações ficam na ficha salva neste navegador. Marque **Incluir anotações no PDF, no TXT e na impressão** para que apareçam também na prévia e nesses documentos. Alterar as notas ou reabrir a ficha desmarca essa opção. As anotações extensas continuam em folhas numeradas do diário, com a identificação da campanha.

Para escrever à mão ou digitar em um leitor de PDF compatível, baixe o [modelo preenchível com dez campos](assets/ficha/ficha-de-personagem.pdf). Na prévia de uma ficha já preenchida, **Em branco** oferece o mesmo modelo na cor escolhida e mantém os dados do formulário. O arquivo personalizado tem texto selecionável e disposição fixa. Use a ficha do navegador para fazer alterações e gerar outra cópia.

## Backup e restauração

Na ficha ou na agenda, abra **Backup e restauração**. Escolha a ficha, a agenda ou as duas e use **Baixar JSON**. A cópia da ficha inclui os dados que estão no formulário, mesmo antes de salvar. Para conservar também as notas, marque **Incluir anotações privadas**. Essa opção começa desligada e volta a ficar desligada quando a seleção muda. Quem receber o arquivo poderá ler os campos incluídos.

Para transferir os dados, abra a mesma janela no outro aparelho e use **Escolher arquivo JSON**. Confira o personagem e as sessões, selecione o que quer restaurar e confirme a substituição, se houver. A agenda selecionada é substituída por inteiro, inclusive se a lista importada estiver vazia. Uma cópia sem notas traz os respectivos campos vazios. Cancelar mantém a versão anterior.

Antes de aplicar a seleção, o navegador protege os registros anteriores, inclusive as anotações. A **Última cópia de segurança** permite recuperar separadamente os dados salvos e eventuais rascunhos da aba. Uma nova substituição ocupa o lugar dessa cópia. **Apagar cópia de segurança** tem confirmação própria e preserva os dados atuais. Guarde também um arquivo fora do navegador, pois limpar o armazenamento local apaga a cópia de segurança.

### Formato do arquivo

O JSON é lido em UTF-8 no próprio aparelho. O limite é de 4 MiB por arquivo e 2.000 encontros por agenda. Os campos da versão 2 incluem `format`, `version`, `exportedAt` em UTC com milissegundos, `includesNotes` e pelo menos um dos dois blocos, `hero` ou `agenda`. Exemplo de um arquivo com ambos os blocos.

```json
{
  "format": "bardo-de-aluguel",
  "version": 2,
  "exportedAt": "2031-05-23T12:00:00.000Z",
  "includesNotes": false,
  "hero": {
    "name": "Lia", "trade": "Vigia", "player": "", "campaign": "O Cervo de Vidro",
    "skill": "Ler rastros", "motive": "Atravessar o rio", "items": "Lanterna",
    "session": "2", "playedOn": "2031-05-23", "notes": "", "ink": "musgo"
  },
  "agenda": [
    {
      "id": "mesa-um", "title": "O Cervo de Vidro", "date": "2031-05-23",
      "time": "19:00", "timeZone": "America/Sao_Paulo", "hours": "3", "notes": ""
    }
  ]
}
```

A versão 1 aceita a ficha com os seis campos originais, encontros sem fuso e a duração como número inteiro. A data de exportação e a indicação de notas são opcionais nessa versão. Campos desconhecidos, tipos incorretos, versões incompatíveis, datas inexistentes e identificadores repetidos impedem a importação inteira. O portal mantém os registros em `bardo.hero` e `bardo.agenda`, a cópia anterior em `bardo.safety` e os valores da operação em andamento em `bardo.restoring`. Se uma gravação for interrompida, a próxima abertura tenta repor os valores originais antes de ler a ficha e a agenda.

## Fusos e convites

**Hora local, sem conversão** conserva o horário informado em qualquer calendário. Para uma mesa remota, escolha o fuso de quem organiza. O portal mostra a hora equivalente neste aparelho e grava o instante em UTC no arquivo .ics, conforme a [seção 3.3.5 da RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.3.5). O encontro permanece no dia indicado pelo organizador na agenda do portal. A ordenação do mural considera o instante do encontro.

As regras do fuso usam a data da sessão. O portal pede outra hora quando a mudança de horário torna aquela hora inexistente. Se houver duas ocorrências, o formulário avisa que usará a primeira. Os fusos disponíveis dependem dos dados de horário instalados no navegador.

O convite de texto e o arquivo .ics omitem as anotações por padrão. A opção para incluí-las vale apenas naquela edição e se desmarca ao modificar as notas. Confira a prévia antes de copiar o convite para o grupo.

## Uso e privacidade

A ficha, os encontros e a preferência de pausa usam `localStorage` no navegador em que foram salvos. Trocar de dispositivo, domínio ou navegador não transfere os dados. Limpar o armazenamento local apaga os registros. Use **Baixar PDF**, **Baixar TXT** e **Baixar .ics** para guardar cópias. A opção **Imprimir** também funciona com a ficha em branco. O dispositivo monta os arquivos localmente. Dados de personagens e da mesa ficam no navegador ou nas cópias que você decidir guardar.

O visitante escolhe quando salvar uma cópia ou enviar o convite por outro aplicativo. A agenda não faz reservas nem envia mensagens. O portal carrega as artes e fontes localmente e dispensa rastreadores.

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
| [scripts/events.js](scripts/events.js) | Mural, agenda, benefícios, planos e privacidade dos convites |
| [scripts/time.js](scripts/time.js) | Fusos, mudanças de horário e conversão para UTC |
| [scripts/core.js](scripts/core.js) | Funções comuns, gravação e recuperação após falhas |
| [scripts/backup.js](scripts/backup.js) | Validação do JSON, prévia e restauração seletiva |
| [styles/backup.css](styles/backup.css) | Controles da cópia e do fuso nos pergaminhos |
| [styles/base.css](styles/base.css) | Cores, fontes, molduras, botões e papel |
| [styles/motion.css](styles/motion.css) | Animações por toque, efeitos leves no celular e alternativas estáticas |

As ilustrações em [assets/art](assets/art) são originais, geradas para este portal e exportadas em WebP sem texto. A prévia de compartilhamento usa JPEG. O selo da lira e a divisória do castelo são vetores originais. O uso das referências visuais é detalhado em [Direção de arte](DIRECAO-DE-ARTE.md).

As gravuras e os tipos da ficha são carregados na abertura do capítulo. Os arquivos JS contêm as gravuras JPEG e os tipos TrueType em base64 para que o portal também funcione ao abrir o HTML localmente. Os tipos de impressão são instâncias estáticas de Cinzel e Alegreya com os nomes internos BardoTitulos e BardoTexto. As licenças acompanham as fontes em [assets/fonts](assets/fonts). O exportador só é solicitado quando o visitante baixa um PDF.

Ao modificar o desenho, confira a prévia e a impressão, depois gere a ficha sem preencher nenhum campo, com tinta Vinho. Atualize [o modelo em branco](assets/ficha/ficha-de-personagem.pdf) com o resultado de **Baixar PDF**. Se mudar a arte, os tipos ou o exportador, atualize as versões nos caminhos em [scripts/ficha.js](scripts/ficha.js).

## Publicação e verificação

O GitHub Pages usa a raiz da branch `main`. Ao publicar alterações nos estilos ou scripts, atualize a versão nas URLs de [index.html](index.html) para evitar misturar arquivos em cache de edições diferentes.

Com as dependências instaladas, execute os testes da versão pública no PowerShell com `$env:TEST_URL='https://ghostnomzer.github.io/bardo-de-aluguel/'` e `pnpm test`. O teste exclusivo de abertura local fica de fora dessa execução. Remova a variável com `Remove-Item Env:TEST_URL` para usar o servidor de teste local na próxima vez.

As fontes variáveis [Cinzel](https://fontsource.org/fonts/cinzel) e [Alegreya](https://fontsource.org/fonts/alegreya) são hospedadas localmente. Suas licenças estão em [OFL-cinzel.txt](assets/fonts/OFL-cinzel.txt) e [OFL-alegreya.txt](assets/fonts/OFL-alegreya.txt).
