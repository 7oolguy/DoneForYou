/**
 * Portuguese text for the catalog in tools.ts, by slug. Only words live here: versions, files,
 * checksums, code and links stay in tools.ts, so a release updates one place. Lists follow the
 * English order (install[i] translates install[i].title); anything missing falls back to English.
 */
import type { Tool } from './tools';

export interface ToolText extends Partial<Pick<Tool, 'summary' | 'description' | 'details' | 'touches' | 'data' | 'highlights'>> {
  install?: string[];
  changelog?: Record<string, string>; // version → notes
  platforms?: string[];               // labels, same order as tools.ts
  screenshotAlt?: string;
}

export const ptBR: Record<string, ToolText> = {
  'copy-full-path': {
    summary: 'Coloca “Copy Full Path” direto no menu de clique direito do Finder.',
    description: 'Adiciona “Copy Full Path” ao menu de clique direito do Finder. Clique com o botão direito em arquivos, pastas ou num espaço vazio, e os caminhos vão para a área de transferência.',
    details: 'Pegar o caminho de um arquivo no Mac significa lembrar de ⌥⌘C, ou segurar Option na hora certa, ou cavar nas Ações Rápidas. O Copy Full Path adiciona um item simples no primeiro nível do menu de clique direito do Finder. Clique com o botão direito em arquivos ou pastas e os caminhos completos vão para a área de transferência, um por linha. Clique num espaço vazio da janela e você recebe o caminho daquela pasta. Funciona em qualquer disco, incluindo drives externos e compartilhamentos de rede. É uma pequena extensão Finder Sync (cerca de 41 KB, universal) que só acorda quando o Finder monta o menu.',
    touches: [
      'Caminhos do que você clica, só quando escolhe o item.',
      'Sua área de transferência: substituída por esses caminhos.',
      'Finder: um item de menu. Em sandbox, sem rede.',
    ],
    data: 'Nada.',
    install: [
      'Precisa do macOS 13 ou mais novo (Apple Silicon ou Intel). Baixe o zip, descompacte e arraste o CopyFullPath.app para a pasta Aplicativos.',
      'Dê dois cliques no app. O macOS bloqueia na primeira vez porque ele ainda não é notarizado: clique em OK.',
      'Abra Ajustes do Sistema → Privacidade e Segurança, role para baixo e clique em Abrir Mesmo Assim ao lado de CopyFullPath. Confirme com sua senha ou Touch ID.',
      'O app abre os ajustes da extensão para você. Ative o Copy Full Path. (Para achar sozinho: no macOS 15 ou mais novo, Ajustes do Sistema → Geral → Itens de Início e Extensões → Extensões; no macOS 13–14, Privacidade e Segurança → Extensões → Extensões Adicionadas.)',
      'Pronto. O app não tem janela: ele mora no Finder. Clique com o botão direito em arquivos ou pastas e escolha Copy Full Path para copiar os caminhos, um por linha. Clique num espaço vazio da janela para copiar o caminho daquela pasta.',
      'Se o item não aparecer, reinicie o Finder pelo Terminal:',
      'Ou compile a partir do código-fonte (precisa do Xcode):',
    ],
    changelog: {
      '1.0.1': 'Build universal: roda nativo em Macs Apple Silicon e Intel.',
      '1.0.0': 'Primeira versão: Copy Full Path no menu principal de clique direito do Finder, para itens selecionados ou a pasta atual.',
    },
    platforms: ['macOS (Apple Silicon + Intel)', 'Código-fonte (GitHub)'],
    highlights: ['Item no primeiro nível do menu', 'Arquivos ou pasta atual', 'Apple Silicon + Intel', '41 KB'],
    screenshotAlt: 'Menu de clique direito do Finder com Copy Full Path no primeiro nível, logo abaixo de Ações Rápidas.',
  },
  wallup: {
    summary: 'Deixa imagens pixeladas do Pinterest nítidas o bastante para um papel de parede 4K.',
    description: 'Amplia uma imagem pequena 4× com IA na sua GPU, depois recorta e ajusta às suas telas. O original é sempre mantido.',
    details: 'Achou um papel de parede lindo no Pinterest e ele é um borrão de 736 px na sua tela 4K? O WallUp amplia 4× com IA (Real-ESRGAN, na sua GPU) e enquadra para as suas telas exatas: recorte, arraste para reenquadrar, preencher ou ajustar, girar, exposição, contraste, temperatura. Cada imagem escolhe o próprio modelo e redução de ruído, a partir do quanto o JPEG está comprimido, e blocos pesados de JPEG são limpos antes da IA para não virarem detalhe falso. Um slider de antes/depois mostra o que a IA fez. Teste como papel de parede de verdade com Manter / Reverter, salve numa biblioteca que é só uma pasta, ou aplique em uma ou todas as telas. A imagem original é sempre mantida, então dá para recortar de novo depois com qualidade total.',
    touches: [
      'Imagens que você abre, cola ou solta (só leitura).',
      'Links de imagem que você cola: baixados uma vez (Pinterest: tamanho original primeiro).',
      'Modelo de IA (~12 MB): baixado uma vez da release oficial do Real-ESRGAN, com hash verificado.',
      'Salva em ~/Pictures/WallUp, uma pasta comum.',
      'Seu papel de parede: só em Pré-visualizar ou Aplicar; Reverter desfaz.',
    ],
    data: 'Nada. As imagens ficam no seu computador.',
    install: [
      'macOS (Apple Silicon): baixe, descompacte e mova o WallUp.app para Aplicativos. Ele ainda não é assinado: abra uma vez, depois Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim.',
      'Windows (experimental, ainda não testado): baixe, descompacte e rode WallUp\\WallUp.exe. Se o SmartScreen avisar, escolha Mais informações → Executar assim mesmo.',
      'Abra uma imagem, solte uma ou cole (⌘V / Ctrl+V funciona com links do Pinterest também). Escolha sua tela, ajuste, depois Pré-visualizar ou Salvar.',
      'Ou rode a partir do código-fonte em qualquer sistema, com Python 3.10–3.14.',
      'Instale e rode:',
    ],
    changelog: {
      '0.1.2': 'Modelo e redução de ruído escolhidos por imagem (o ruído parte da qualidade estimada do JPEG); limpeza automática de JPEG antes da IA; primeira build para Windows (experimental). As releases agora são geradas pelo GitHub.',
      '0.1.1': 'Ícone novo.',
      '0.1.0': 'Primeira versão: ampliação com IA e redução de ruído, presets de tela, recorte não destrutivo, antes/depois, pré-visualização na área de trabalho, biblioteca. Suporte a Windows escrito mas ainda não testado.',
    },
    platforms: ['macOS (Apple Silicon)', 'Windows x64 (experimental)', 'Código-fonte (GitHub)'],
    highlights: ['Ampliação 4× com IA', 'Roda na sua GPU', 'Cabe em qualquer tela', 'Nada é enviado'],
  },
  pip: {
    summary: 'O Pip, o robô deste site, te faz companhia em toda página que você visita.',
    description: 'Uma extensão de navegador que deixa o Pip sair deste site e morar no seu navegador. Ele voa para a aba em que você estiver, pousa em títulos, pega carona em imagens enquanto você rola, faz as mesmas esquetes daqui e, de vez em quando, prega uma peça inofensiva na página, que sempre é desfeita. Ele assiste vídeos com você (pipoca opcional), junta moedas para o guarda-roupa e pode ser trocado por outro personagem, até um que você desenhe com um chat de IA. O Ask Pip, num painel lateral, lê a página, encontra coisas (de quepe de polícia e lanterna) e clica ou digita por você, sempre perguntando antes. As ferramentas de página salvam o artigo em Markdown, um PDF, uma captura da página inteira ou o arquivo do vídeo. Está em construção: ainda sem versão na loja, você compila do código-fonte e carrega sem empacotar.',
    touches: [
      'Toda página http(s): o Pip vive numa shadow root fechada no fim da página. Ele olha onde as coisas estão (para pousar e brincar), não o que elas dizem.',
      'Texto da página: só quando você usa uma ferramenta de página (Markdown) ou o Ask Pip lê/procura, localmente, no seu clique.',
      'Cliques e digitação: só pelo Ask Pip, cada um confirmado por você antes; nunca em campos de senha, cartão ou código de uso único.',
      'storage: ajustes, a carteira e o guarda-roupa dele, seus personagens, em qual aba ele está. activeTab + scripting: só na aba em que você clica no botão da barra. sidePanel: Ask Pip. downloads (opcional, pedido antes): salvar um vídeo.',
    ],
    data: 'Nada. Sem contas, analytics ou uploads; tudo fica no seu navegador. A única requisição que ela faz é um download de vídeo que você pediu.',
    install: [
      'Em construção: ainda não há versão na Chrome Web Store. Compile a partir do código-fonte (precisa do Node 22+):',
      'Abra chrome://extensions, ative o Modo do desenvolvedor, clique em Carregar sem compactação e escolha a pasta extension/dist.',
      'Clique no ícone do Pip na barra de ferramentas: Chamar o Pip, Ask Pip, ferramentas de página, personagens e o bolso dele estão todos lá.',
    ],
    changelog: {
      '0.1.0': 'Em construção: Pip em toda página, esquetes e pegadinhas, sessão de cinema, moedas e guarda-roupa, personagens (prontos, importados ou feitos com IA), ferramentas de página e Ask Pip com comandos (um provedor de IA vem depois).',
    },
    platforms: ['Código-fonte (GitHub)'],
    highlights: ['Pip em toda página', 'Sessão de cinema', 'Ask Pip', 'Em construção'],
  },
};
