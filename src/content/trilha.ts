// Conteúdo da trilha de investimentos: níveis, mini-quizzes e ativos de exemplo.
// Tudo aqui é educativo. Os ativos são exemplos conhecidos para estudar, não recomendação de compra.

export type IdNivel = 1 | 2 | 3 | 4;

export interface Pergunta {
  pergunta: string;
  opcoes: string[];
  correta: number;
  explicacao: string;
}

export interface Produto {
  nome: string;
  risco: 'baixo' | 'médio' | 'alto';
  texto: string;
}

export interface Ativo {
  ticker: string;
  nome: string;
  segmento: string;
  texto: string;
}

export interface Nivel {
  id: IdNivel;
  titulo: string;
  resumo: string;
  risco: string;
  /** o que estudar/fazer neste nível */
  pontos: string[];
  produtos?: Produto[];
  ativos?: Ativo[];
  quiz: Pergunta[];
}

export const PERFIS = {
  clt: { nome: 'CLT (carteira assinada)', meses: 6, texto: 'Tem FGTS e seguro-desemprego, que ajudam numa demissão. 6 meses de custo de vida costumam bastar.' },
  autonomo: { nome: 'Autônomo, PJ ou MEI', meses: 12, texto: 'A renda varia e não há seguro-desemprego. O recomendado é de 9 a 12 meses de custo de vida.' },
  servidor: { nome: 'Servidor público', meses: 3, texto: 'Com estabilidade, a chance de perder a renda é menor. De 3 a 6 meses de custo de vida.' },
} as const;

export type Perfil = keyof typeof PERFIS;

export const NIVEIS: Nivel[] = [
  {
    id: 1,
    titulo: 'Reserva de emergência',
    resumo: 'Antes de investir para ganhar, proteja-se: dinheiro guardado para imprevistos, que você pode sacar no mesmo dia.',
    risco: 'Risco muito baixo',
    pontos: [
      'Conte a reserva em meses de custo de vida (o que você gasta), não de salário.',
      'Deixe em aplicação segura e com liquidez diária: Tesouro Selic ou CDB de banco grande que rende 100% do CDI ou mais.',
      'Poupança é segura, mas costuma render menos que essas opções.',
      'Use só para emergências de verdade e reponha depois.',
    ],
    produtos: [
      { nome: 'Tesouro Selic', risco: 'baixo', texto: 'Título do governo que acompanha a Selic. Pode resgatar a qualquer dia útil. Ótimo para reserva.' },
      { nome: 'CDB com liquidez diária', risco: 'baixo', texto: 'Empréstimo a um banco, protegido pelo FGC até R$ 250 mil. Procure 100% do CDI ou mais.' },
      { nome: 'Poupança', risco: 'baixo', texto: 'Sem imposto, mas com Selic alta rende menos que o Tesouro Selic e o CDB.' },
    ],
    quiz: [
      {
        pergunta: 'Para que serve a reserva de emergência?',
        opcoes: ['Comprar algo que entrou em promoção', 'Cobrir imprevistos, como perder a renda ou um conserto urgente', 'Investir em ações quando a bolsa cai'],
        correta: 1,
        explicacao: 'A reserva existe para você não precisar se endividar (cartão, cheque especial) quando algo inesperado acontece.',
      },
      {
        pergunta: 'Onde é melhor guardar a reserva?',
        opcoes: ['Em ações de empresas grandes', 'Em um imóvel', 'No Tesouro Selic ou em CDB com liquidez diária'],
        correta: 2,
        explicacao: 'A reserva precisa ser segura e estar disponível na hora. Ações oscilam e imóvel demora para vender.',
      },
      {
        pergunta: 'Quem é autônomo deve ter uma reserva…',
        opcoes: ['Maior: de 9 a 12 meses de custo de vida', 'Menor que a de quem é CLT', 'Não precisa ter reserva'],
        correta: 0,
        explicacao: 'Sem salário fixo nem seguro-desemprego, o autônomo fica mais exposto e precisa de um colchão maior.',
      },
    ],
  },
  {
    id: 2,
    titulo: 'Renda fixa para objetivos',
    resumo: 'Com a reserva pronta, faça o dinheiro trabalhar para objetivos de médio e longo prazo, ainda com baixo risco.',
    risco: 'Risco baixo a médio',
    pontos: [
      'Escolha o investimento pelo prazo do objetivo: quanto mais longe, mais dá para buscar taxas maiores.',
      'Tesouro IPCA+ protege da inflação no longo prazo; se vender antes do vencimento, o preço pode ter caído.',
      'LCI e LCA não pagam Imposto de Renda, então compare com CDB descontando o imposto.',
      'Desconfie de taxas muito acima do mercado: retorno alto sempre vem com risco alto.',
    ],
    produtos: [
      { nome: 'Tesouro IPCA+', risco: 'médio', texto: 'Rende a inflação mais uma taxa fixa. Bom para aposentadoria e objetivos longos, levando até o vencimento.' },
      { nome: 'Tesouro Prefixado', risco: 'médio', texto: 'Você sabe quanto vai receber no vencimento. Se a Selic subir, o preço cai antes do vencimento.' },
      { nome: 'CDB, LCI e LCA com prazo', risco: 'baixo', texto: 'Pagam mais que os de liquidez diária em troca de deixar o dinheiro parado. Protegidos pelo FGC.' },
      { nome: 'Fundos DI e de renda fixa', risco: 'baixo', texto: 'Práticos, mas olhe a taxa de administração: acima de 0,5% ao ano costuma não valer a pena.' },
    ],
    quiz: [
      {
        pergunta: 'Até quanto o FGC garante em CDB, LCI e LCA, por CPF e por instituição?',
        opcoes: ['R$ 50 mil', 'R$ 250 mil', 'Não garante nada'],
        correta: 1,
        explicacao: 'O Fundo Garantidor de Créditos cobre até R$ 250 mil por CPF em cada instituição (com teto total de R$ 1 milhão a cada 4 anos).',
      },
      {
        pergunta: 'Para que serve principalmente o Tesouro IPCA+?',
        opcoes: ['Proteger da inflação um objetivo de longo prazo', 'Guardar a reserva de emergência', 'Ganhar com a alta do dólar'],
        correta: 0,
        explicacao: 'Ele paga a inflação mais uma taxa. Antes do vencimento o preço oscila, por isso não serve como reserva.',
      },
      {
        pergunta: 'Um investimento promete render o dobro do CDI "sem risco". Isso é…',
        opcoes: ['Uma oportunidade rara', 'Comum em bancos digitais', 'Sinal de golpe ou de risco alto escondido'],
        correta: 2,
        explicacao: 'Não existe retorno alto sem risco. Promessas assim são o sinal clássico de pirâmide e golpe.',
      },
    ],
  },
  {
    id: 3,
    titulo: 'Fundos imobiliários (FIIs)',
    resumo: 'Primeiro passo na bolsa: fundos que investem em imóveis ou em títulos imobiliários e distribuem rendimentos todo mês.',
    risco: 'Risco médio',
    pontos: [
      'A cota é negociada na bolsa e o preço sobe e desce, mesmo que o fundo pague rendimentos.',
      'Diversifique entre tipos: tijolo (galpões, shoppings, escritórios) e papel (títulos de crédito imobiliário).',
      'Rendimento muito alto (dividend yield) pode indicar que a cota caiu por algum problema.',
      'Antes de comprar, leia o relatório mensal do fundo: vacância, inquilinos e dívidas.',
    ],
    ativos: [
      { ticker: 'MXRF11', nome: 'Maxi Renda', segmento: 'Papel (CRI)', texto: 'Investe em títulos de crédito imobiliário. Cota de valor baixo, muito negociada.' },
      { ticker: 'KNCR11', nome: 'Kinea Rendimentos', segmento: 'Papel (CRI ligados ao CDI)', texto: 'Títulos imobiliários que acompanham o CDI. Oscila menos que os de tijolo.' },
      { ticker: 'HGLG11', nome: 'CSHG Logística', segmento: 'Tijolo: galpões logísticos', texto: 'Galpões alugados para empresas de logística e varejo em vários estados.' },
      { ticker: 'BTLG11', nome: 'BTG Logística', segmento: 'Tijolo: galpões logísticos', texto: 'Galpões logísticos, com boa parte perto de grandes capitais.' },
      { ticker: 'KNRI11', nome: 'Kinea Renda Imobiliária', segmento: 'Híbrido: escritórios e galpões', texto: 'Mistura lajes corporativas e galpões, o que divide o risco entre setores.' },
      { ticker: 'XPML11', nome: 'XP Malls', segmento: 'Tijolo: shoppings', texto: 'Participação em vários shoppings. A renda depende do movimento no varejo.' },
    ],
    quiz: [
      {
        pergunta: 'O que é um FII?',
        opcoes: ['Um imóvel que você compra sozinho', 'Um fundo negociado na bolsa que investe em imóveis ou títulos imobiliários', 'Um tipo de poupança'],
        correta: 1,
        explicacao: 'Você compra cotas na bolsa e vira dono de um pedaço do fundo, que recebe aluguéis ou juros e repassa aos cotistas.',
      },
      {
        pergunta: 'A cota de um FII…',
        opcoes: ['Nunca cai de preço', 'É garantida pelo FGC', 'Pode cair de preço na bolsa, mesmo pagando rendimentos'],
        correta: 2,
        explicacao: 'FII é renda variável: o preço da cota oscila e não há garantia do FGC.',
      },
      {
        pergunta: 'Um FII com rendimento muito acima dos outros pode indicar…',
        opcoes: ['Que a cota caiu por algum problema, ou um rendimento que não vai se repetir', 'Que é sempre o melhor fundo', 'Lucro garantido'],
        correta: 0,
        explicacao: 'O rendimento percentual sobe quando o preço da cota cai. Investigue o motivo antes de comprar.',
      },
    ],
  },
  {
    id: 4,
    titulo: 'Ações',
    resumo: 'Virar sócio de empresas. É onde está o maior potencial de ganho no longo prazo e também o maior risco.',
    risco: 'Risco alto',
    pontos: [
      'Só invista em ações dinheiro que pode ficar parado por 5 anos ou mais.',
      'Comece com pouco e diversifique. Um ETF como o BOVA11 compra de uma vez as maiores empresas da bolsa.',
      'Estude o negócio: como a empresa ganha dinheiro, se tem dívida alta e se o lucro cresce com o tempo.',
      'Não tente adivinhar o sobe e desce do dia: quem compra e vende toda hora costuma perder para quem espera.',
    ],
    ativos: [
      { ticker: 'BOVA11', nome: 'ETF Ibovespa', segmento: 'ETF (cesta de ações)', texto: 'Uma cota compra um pedaço das maiores empresas do Ibovespa. Diversificação imediata.' },
      { ticker: 'ITUB4', nome: 'Itaú Unibanco', segmento: 'Banco', texto: 'Maior banco privado do país. Lucro grande e constante, paga dividendos.' },
      { ticker: 'BBAS3', nome: 'Banco do Brasil', segmento: 'Banco', texto: 'Banco controlado pelo governo, forte no agronegócio. Paga bons dividendos.' },
      { ticker: 'WEGE3', nome: 'WEG', segmento: 'Indústria', texto: 'Motores e equipamentos elétricos, vende para o mundo todo. Histórico longo de crescimento.' },
      { ticker: 'TAEE11', nome: 'Taesa', segmento: 'Energia (transmissão)', texto: 'Linhas de transmissão com receita definida em contrato. Conhecida por pagar dividendos.' },
      { ticker: 'VALE3', nome: 'Vale', segmento: 'Mineração', texto: 'Uma das maiores mineradoras do mundo. O lucro depende do preço do minério e da China.' },
      { ticker: 'PETR4', nome: 'Petrobras', segmento: 'Petróleo', texto: 'Muito lucrativa, mas sujeita ao preço do petróleo e a decisões do governo, que é o controlador.' },
    ],
    quiz: [
      {
        pergunta: 'Comprar uma ação é…',
        opcoes: ['Emprestar dinheiro para a empresa', 'Virar sócio de uma empresa, com chance de ganho e de perda', 'Um investimento garantido pelo FGC'],
        correta: 1,
        explicacao: 'Como sócio, você participa dos lucros e também das perdas. Não há garantia.',
      },
      {
        pergunta: 'Para quem está começando em ações, um caminho mais prudente é…',
        opcoes: ['Começar com pouco e diversificar, por exemplo com um ETF', 'Colocar tudo na ação que mais subiu no mês', 'Usar o dinheiro da reserva de emergência'],
        correta: 0,
        explicacao: 'Diversificar reduz o estrago se uma empresa for mal. E a reserva nunca deve ir para a bolsa.',
      },
      {
        pergunta: 'Dinheiro que você vai precisar daqui a 1 ano deve ir para ações?',
        opcoes: ['Sim, se a empresa pagar dividendos', 'Sim, porque rende mais', 'Não: ações são para prazos longos, de 5 anos ou mais'],
        correta: 2,
        explicacao: 'Em prazos curtos a bolsa pode estar em queda justamente quando você precisar do dinheiro.',
      },
    ],
  },
];

/** Papéis que a brapi.dev mostra sem chave (para testes). */
export const TICKERS_SEM_CHAVE = ['PETR4', 'VALE3', 'ITUB4', 'MGLU3'];
