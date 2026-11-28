# GNOME Shell Enhanced

## 1. Matriz de Paridade e Otimização

A referência é o GNOME Shell Extended 2.2.1, commit `fb41241af27e38cb64dd7272311f8e26bdc22793`. A tabela mapeia o comportamento e as preferências da versão de referência. [Upstream 2.2.1](https://github.com/mcdalbu/gnome-shell-extended/tree/fb41241af27e38cb64dd7272311f8e26bdc22793)

| Recurso no Extended | Chaves no Enhanced | Implementação e custo |
| --- | --- | --- |
| Calendário e notificações na barra, configurações rápidas | `blur-enabled`, `blur-calendar`, `blur-quick-settings` | Acompanha os dois menus conhecidos diretamente. Cria a superfície ao mapear o menu e a libera após o fade nativo. |
| Outros menus, banners, diálogos, pastas, Alt+Tab com miniaturas, OSD de brilho/volume e captura de tela | `blur-menus`, `blur-notifications`, `blur-dialogs`, `blur-folders`, `blur-alt-tab`, `blur-osd`, `blur-screenshot` | Descoberta por inserção de atores nos grupos necessários e por mapeamento dos candidatos. Desligar um alvo libera suas associações. A captura de tela mantém a amostragem acima da textura congelada e abaixo dos controles. |
| Papel de parede no Overview e no bloqueio | `blur-overview`, `blur-lock-screen` | Escopo de sinais por destino e efeito no papel de parede. Overview reutiliza a saída filtrada e segue a animação nativa. No bloqueio, somente o módulo de blur pode permanecer ativo e só o papel de parede é alterado. |
| Box, Fast Gaussian e Kawase | `blur-filter-enabled`, `blur-method`, `blur-radius`, `blur-samples`, `blur-iterations`, `blur-kawase-iterations`, `blur-brightness`, `surface-opacity` | Preserva kernels, brilho e opacidade do upstream. Gaussian tem 5/9/13 taps e 1–8 iterações, Kawase tem 1–8 passadas de quatro amostras. Textos e ícones ficam fora da captura. |
| Vidro Contorno/Liquid, realce e textura fosca | `refraction-enabled`, `refraction-style`, `refraction-strength`, `refraction-highlight`, `frosted-glass-enabled` | Preserva a refração isolada ou combinada com blur. Para textura fosca isolada, usa textura estática compartilhada e dispensa captura do framebuffer. O fundo da barra mantém a restrição de refração do upstream. |
| Resolução, taxa, redraw e agrupamento | `blur-resolution`, `blur-refresh-rate`, `blur-render-area`, `resize-debounce-ms` | Auto, ½ ou ¼ por eixo. A taxa de fundo é 100%, 50% ou 25% da view do monitor. O modo Monitor é o padrão. Elementos é experimental e pede uma atualização regional quando a margem precisa de pixels novos. O observador de arraste só existe enquanto há consumidores regionais. |
| Barra superior, cores e sombra de texto e ícones | `panel-enabled`, `panel-style`, `panel-foreground-shadow`, `panel-blur`, `panel-static-blur` | Tema, claro ou escuro. Blur dinâmico ou wallpaper estático em cache. No Overview, devolve o estilo à animação nativa do Shell e reaplica o efeito após a saída. A animação do fundo evita tocar nas cores dos botões a cada frame. |
| Opacidade da barra por estado de janela e lacuna junto à janela maximizada | `panel-auto-opacity`, `panel-opacity`, `panel-maximized-opacity`, `panel-fullscreen-opacity`, `panel-remove-gap` | Usa sinais de janelas, monitor e workspace. Avalia uma vez a lista do monitor da barra no workspace atual, com tela cheia precedendo maximização. A lacuna usa uma reserva de área reversível, com observadores de geometria criados apenas ao ativá-la. |
| Dash to Dock e Ubuntu Dock | `docks-enabled`, `dock-opacity`, `dock-blur`, `dock-invisible-overview` | Detecta os atores do dock por eventos, sem importar a extensão de terceiros. Aplica efeitos ao fundo e faz fade de 250 ms no Overview, preservando ícones e interação. |
| Sombras na grade, pastas, dock e Alt+Tab | `shadows-enabled`, `shadow-app-grid`, `shadow-dock`, `shadow-alt-tab`, `shadow-opacity`, `shadow-radius`, `shadow-offset-x`, `shadow-offset-y` | Folha St com seletores dos alvos escolhidos. Agrupa mudanças e escreve o arquivo temporário assincronamente. Sem alvos selecionados, dispensa o observador de tema e a criação da folha. |
| Transparência em Arquivos, Configurações, menus GTK4 e perfis Ptyxis | `opacity-enabled`, `opacity-gtk-files-sidebar`, `opacity-gtk-settings-sidebar`, `opacity-gtk-menus`, `opacity-ptyxis`, `gtk-background-opacity` | Worker GJS por lote, com fila de aplicação/restauração. Usa um bloco CSS delimitado, um overlay reversível para o Configurações e valores nativos dos perfis Ptyxis. Cria observadores de perfil enquanto Ptyxis estiver selecionado. |
| Blur por trás de janelas com fundos transparentes | `windows-blur` | Importa por demanda somente com integração selecionada, opacidade menor que 1 e efeito aplicável. Mantém recorte, oclusão, fade ao restaurar/trazer à frente e captura por view. As áreas opacas continuam sendo pintadas normalmente pelo aplicativo. |
| Preferências, restauração e diagnóstico | `debug-logging` e ação Restaurar | Seis páginas Libadwaita, 59 controles do esquema, sliders com valores, limites e sensibilidade conforme o módulo ou efeito selecionado. Cinco chaves adicionais preservam leitura de configurações históricas. |

O upstream usa janelas e workspaces como entradas para decidir estilos e efeitos. O inventário da versão 2.2.1 não contém gerenciamento de tiling, navegação de workspaces ou alterações de atalhos. [Código de referência](https://github.com/mcdalbu/gnome-shell-extended/tree/fb41241af27e38cb64dd7272311f8e26bdc22793)

## 2. Arquitetura de diretórios

```text
extension.js                  Entrada do Shell e ciclo de vida
prefs.js                      GTK4/Libadwaita em processo separado
metadata.json                 UUID, versões-alvo, esquema e modos de sessão
stylesheet.css                Classes de estilo da extensão
schemas/                      Esquema GSettings
modules/
  blur.js                     Superfícies do Shell e papéis de parede
  panel.js                    Barra, opacidade adaptativa e integração com Overview
  docks.js                    Fundo dos docks externos
  shadows.js                  Folha de estilo das sombras dos ícones
  opacity.js                  Integrações GTK/Ptyxis e blur de janelas
core/
  config.js                   Registro de imports por chave
  moduleManager.js            Ativação, cancelamento e restauração por módulo
  utils.js                    Escopo de recursos e debounce de disparo único
  actors.js, style.js         Associação a atores e restauração do estilo
  integrationJobs.js          Fila assíncrona de integração
  integrationWorker.js        I/O, subprocessos e D-Bus das integrações
  render/                     Captura, shaders, sinais e cache de renderização
```

## 3. Núcleo e ciclo de vida

- `extension.js` cria um gerenciador por ativação. O gerenciador observa GSettings e o modo de sessão. Uma entrada por import em curso invalida o resultado se o módulo for desligado, mesmo se outro import do mesmo módulo já tiver começado. Um erro de inicialização desmonta os recursos já adquiridos pelo módulo.
- `ResourceScope` desmonta em ordem inversa e cancela os idles e timeouts de debounce. `Signals` acompanha o descarte de atores e desconecta seus handlers. `SurfaceBinding` cancela ativações assíncronas e restaura estilos. As transições, reservas de área, fontes de redraw e atores próprios saem ao desmontar seus donos.
- Os efeitos dinâmicos trabalham nos frames existentes, com um sinal GObject por fase compartilhada. A lista de callbacks é recalculada quando muda a assinatura da fase. Eventos de layout podem pedir um redraw coalescido. Há fontes de disparo único para expiração de cache e atualização final de uma captura limitada por taxa. A expiração libera memória sem pedir um frame. O bloqueio e a desmontagem cancelam a captura das superfícies de primeiro plano. Quando Mutter expõe a mudança do modo de energia, um sinal temporário compartilhado cancela capturas finais pendentes. O compositor retoma a amostragem no próximo frame disponível. O caminho de renderização dispensa polling de energia e D-Bus.
- O cache curto de fundos ocultos preserva a reabertura fluida e usa o orçamento compartilhado de até 128 MiB para estimativas de texturas ocultas. Esse orçamento não cobre superfícies visíveis nem toda a memória do driver. O registro de módulos carregados do GJS pode manter código de um ESM já importado até o fim do processo. Desligar libera instâncias, sinais, atores, fontes e recursos gerenciados.
- O worker de integração pode terminar uma transação já iniciada antes da restauração pendente. A sequência preserva o estado em toggles rápidos. Chamadas bloqueantes de integração ficam nesse processo. O carregamento da folha St acontece pela API síncrona do Shell e só ocorre quando as regras ou o tema mudam.

## 4. Preferências e pacote

O UUID é `gnome-shell-enhanced@mcda`. O esquema é
`org.gnome.shell.extensions.gnome-shell-enhanced` e o caminho é
`/org/gnome/shell/extensions/gnome-shell-enhanced/`. Os defaults acompanham a
referência. Blur do calendário, blur das configurações rápidas e barra
adaptativa começam ligados. Opacidades e brilho usam 0–1, e raios e
deslocamentos usam pixels lógicos. O modo regional, a menor resolução e a
redução da frequência são escolhas explícitas. Escolha o mesmo perfil visual
nos dois projetos ao comparar performance.

`blur-mode`, `blur-glass-method`, `blur-backend`, `update-frequency` e
`appearance-controls-version` são chaves legadas reservadas no XML.
`migrateAppearance()` converte preferências de aparência antigas quando
identifica valores legados explícitos. A taxa atual é `blur-refresh-rate`.

```sh
make check
make pack
gnome-extensions install dist/gnome-shell-enhanced@mcda.shell-extension.zip
gnome-extensions disable gnome-shell-extended@mcda
gnome-extensions enable gnome-shell-enhanced@mcda
gnome-extensions prefs gnome-shell-enhanced@mcda
```

Se o Shell ainda não listar o UUID após a instalação, encerre a sessão e entre novamente. Use uma única extensão por sessão. Ambas podem alterar os mesmos atores do
Shell, a ativação D-Bus do Configurações e os perfis do Ptyxis. Aguarde a
restauração do Extended antes de ativar o Enhanced. A configuração é
independente. Para copiar preferências deliberadamente para um perfil Enhanced
sem ajustes próprios:

```sh
dconf dump /org/gnome/shell/extensions/gnome-shell-extended/ > extended-settings.ini
dconf load /org/gnome/shell/extensions/gnome-shell-enhanced/ < extended-settings.ini
```

O worker guarda o estado do Configurações e do Ptyxis em
`$XDG_CONFIG_HOME/gnome-shell-enhanced/`, com padrão `~/.config`.
Depois de uma saída abrupta, reative a integração afetada e desative-a
para processar a restauração. Use versões nativas dos aplicativos nos ensaios
de integração. Reinicie-os após aplicar ou restaurar GTK. Flatpaks podem usar outro CSS. O Configurações requer `gresource` e ativação pelo lançador D-Bus
compatível. [Implementação de referência das integrações](https://github.com/mcdalbu/gnome-shell-extended/blob/fb41241af27e38cb64dd7272311f8e26bdc22793/README.md#integra%C3%A7%C3%B5es-com-aplicativos)

## 5. Validação de performance e estabilidade

### Comparação no mesmo host

1. Compare quatro estados em sessões equivalentes, com as mesmas janelas, GPU, driver, monitores, escala, taxa de atualização, tema e opções. Use Shell sem extensão, Enhanced com os cinco módulos desligados, Extended em 2.2.1 e Enhanced com os mesmos efeitos do Extended. Faça pelo menos cinco repetições de 60 s em repouso e cinco do roteiro interativo, alternando a ordem. Meça a primeira abertura em uma sessão nova e as reaberturas em separado.
2. Meça CPU com `pidstat -u -p "$pid" 1 60` e PSS/RSS com `/proc/$pid/smaps_rollup` antes/depois do cenário, incluindo o repouso após a expiração de caches. Use `pidstat -d -p "$pid" 1 60` e deltas em `/proc/$pid/io` para I/O, e capture os workers GJS no Sysprof, pois CPU e I/O deles pertencem a outros PIDs.
3. Conte wakeups de threads do Shell com tracepoints `sched:sched_wakeup` e `sched:sched_wakeup_new` no Sysprof/perf, agrupando por TID de destino. Use `pidstat -w` como contexto de trocas de execução. Em repouso, confirme ausência de ciclos de fontes do Enhanced e de redraws induzidos pelos efeitos.
4. Use Sysprof com marcas de Mutter/DRM por monitor. Registre p50, p95 e p99 de intervalos de apresentação e a proporção de frames que perdem o prazo de refresh. Para latência de interação, meça do evento de entrada até a primeira apresentação do resultado, com marcas correlacionáveis ou vídeo de alta velocidade. Use cenas fixas para calendário, configurações rápidas, Overview, alternador, drag/resize próximo ao dock e dois monitores com Hz distintos. [Marcas de frame no Sysprof](https://release.gnome.org/49/developers/#sysprof)
5. Para aceitar a comparação, exija os mesmos comportamentos e aparência no mesmo perfil, redução de trabalho acima da variação entre repetições para alegar ganho, e ausência de regressão reproduzível de latência, frames perdidos ou memória a cada ciclo. Um monitor headless serve para detectar regressões funcionais. Use hardware de exibição real para a conclusão de frame pacing e consumo.

### Roteiro funcional

- [ ] Em uma conta de teste, rode 100 ciclos de `gnome-extensions enable` e `disable`. Repita com cada toggle individual, inclusive alternando rapidamente enquanto o ESM ou o worker começa. Confira `journalctl -f /usr/bin/gnome-shell`, a lista de atores e a volta da área reservada do painel.
- [ ] Abra/feche cada alvo Shell da matriz, inclusive miniaturas tardias no Alt+Tab e controles de screenshot. Capture antes/durante/depois com os mesmos presets de blur, vidro e tema. Teste combinar refração, blur e fosco.
- [ ] Alterne workspace, monitor, fullscreen, maximização e minimização. Teste dock ausente, adicionado e removido. Teste o modo regional ao mover e redimensionar janelas, vários efeitos sobre a mesma view, escala fracionária e taxa mista. Compare o retorno do Overview e a lacuna do painel com o upstream.
- [ ] Bloqueie/desbloqueie com e sem wallpaper customizado, desligue/religue a tela e faça hotplug. Confira restauração do efeito de bloqueio e ausência de redraws contínuos ou fontes retidas.
- [ ] Teste cada integração de aplicativos, alternando presets e preservando um ajuste manual do GTK/Ptyxis. Confirme aplicação, recuperação após interrupção e restauração após o worker terminar.
- [ ] Rode o roteiro em Wayland no GNOME 45–51 e na sessão GNOME sobre Xorg em uma distribuição que a ofereça, por exemplo GNOME 48. Teste também aplicativos XWayland sob Wayland. A sessão dedicada X11 passou a ficar desativada por padrão no GNOME 49. [Notas do GNOME 49](https://release.gnome.org/49/developers/#disabled-x11-session)

### Validação executada

Em 28/11/2026, GNOME Shell 51.1 e GJS 1.90.1 passaram em uma sessão Wayland
headless com HOME, XDG e D-Bus isolados. O ensaio abriu as preferências e
verificou os cinco módulos, configurações rápidas, OSD, diálogos, banners,
papel de parede do Overview, reserva do painel, carregamento regional,
sombras e aplicação/restauração de CSS GTK. Passaram 12 ciclos na mesma
instância e uma desativação pelo CLI. `make check` verifica sintaxe, XML
estrito e a invalidação de imports, desconexão de sinais e cancelamento de
fontes. A comparação de esquema confirmou as mesmas 64 chaves, tipos,
defaults e limites do Extended.

Os ensaios em sessão Xorg, bloqueio físico, monitores reais, docks externos
e integrações completas com Configurações/Ptyxis seguem no roteiro. A
comparação quantitativa de CPU, PSS, wakeups, I/O e frame pacing também está
pendente.
