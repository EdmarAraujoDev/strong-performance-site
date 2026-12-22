export type TabId =
  | 'inicio'
  | 'motor'
  | 'suspensao'
  | 'eletrica'
  | 'oficina'
  | 'contato';

export interface NavTab {
  id: TabId;
  path: string;
  label: string;
  shortLabel: string;
  indexLabel: string;
  seoTitle: string;
  seoDescription: string;
}

export const SITE_ORIGIN = 'https://www.strongperformance.com.br';

export const WHATSAPP_URL =
  'https://wa.me/5521979985459?text=Ol%C3%A1%2C%20gostaria%20de%20agendar%20uma%20revis%C3%A3o%20na%20Strong%20Performance.';

export const NAV_TABS: NavTab[] = [
  {
    id: 'inicio',
    path: '/',
    label: 'INÍCIO',
    shortLabel: 'INÍCIO',
    indexLabel: '01',
    seoTitle:
      'Strong Performance Centro Automotivo | Mecânica Especializada na Ilha do Governador, RJ',
    seoDescription:
      'Oficina mecânica especializada em motor, suspensão, elétrica automotiva, diagnóstico scanner e revisão preventiva nos Bancários, Ilha do Governador — RJ. Agende pelo WhatsApp.',
  },
  {
    id: 'motor',
    path: '/motor',
    label: 'MOTOR',
    shortLabel: 'MOTOR',
    indexLabel: '02',
    seoTitle:
      'Retífica e Manutenção de Motor na Ilha do Governador | Strong Performance',
    seoDescription:
      'Retífica completa, cabeçote, válvulas, injeção eletrônica, troca de correia e revisão de motor na Ilha do Governador, RJ. Precisão de fábrica na Strong Performance.',
  },
  {
    id: 'suspensao',
    path: '/suspensao',
    label: 'SUSPENSÃO',
    shortLabel: 'SUSPENSÃO',
    indexLabel: '03',
    seoTitle:
      'Suspensão, Amortecedores e Alinhamento 3D na Ilha do Governador | Strong Performance',
    seoDescription:
      'Manutenção de suspensão automotiva, amortecedores, molas, braço de controle, barra estabilizadora e alinhamento 3D nos Bancários, Ilha do Governador — RJ.',
  },
  {
    id: 'eletrica',
    path: '/eletrica',
    label: 'ELÉTRICA',
    shortLabel: 'ELÉTRICA',
    indexLabel: '04',
    seoTitle:
      'Elétrica Automotiva e Diagnóstico Scanner na Ilha do Governador | Strong Performance',
    seoDescription:
      'Diagnóstico computadorizado por scanner, módulos ECU e BCM, rede CAN-BUS, painel digital, bateria AGM e iluminação LED na Ilha do Governador, RJ.',
  },
  {
    id: 'oficina',
    path: '/oficina',
    label: 'OFICINA',
    shortLabel: 'OFICINA',
    indexLabel: '05',
    seoTitle:
      'Estrutura da Oficina Mecânica na Ilha do Governador | Strong Performance',
    seoDescription:
      'Conheça a estrutura da Strong Performance Centro Automotivo nos Bancários, Ilha do Governador: boxes equipados, elevadores e diagnóstico computadorizado.',
  },
  {
    id: 'contato',
    path: '/contato',
    label: 'CONTATO',
    shortLabel: 'CONTATO',
    indexLabel: '06',
    seoTitle:
      'Contato e Agendamento na Ilha do Governador, RJ | Strong Performance',
    seoDescription:
      'Agende sua revisão na Strong Performance: Rua Costa Dória, 43 — Bancários, Ilha do Governador, RJ. Telefone e WhatsApp (21) 97998-5459.',
  },
];

export interface HotspotItem {
  id: string;
  title: string;
  description: string;
  /** Percentage coordinates on the image (0-100) */
  x: number;
  y: number;
  /** Preferred desktop card placement relative to dot */
  cardSide?: 'left' | 'right' | 'top' | 'bottom';
}

export interface ServiceViewData {
  id: 'motor' | 'suspensao' | 'eletrica';
  eyebrow: string;
  title: string;
  subtitle: string;
  tags: string[];
  imageSrc: string;
  imageAlt: string;
  /** Whether the image sits in a rounded framed card (used in Elétrica) */
  framedImage?: boolean;
  statusLabel: string;
  statusValue: string;
  hotspots: HotspotItem[];
}

export const SERVICE_VIEWS: Record<'motor' | 'suspensao' | 'eletrica', ServiceViewData> = {
  motor: {
    id: 'motor',
    eyebrow: 'SERVIÇOS ESPECIALIZADOS',
    title: 'MOTOR & TRANSMISSÃO',
    subtitle:
      'Retífica, preparação, manutenção preventiva e performance com precisão de fábrica.',
    tags: [
      'Retífica Completa',
      'Injeção Eletrônica',
      'Troca de Correia',
      'Cabeçote & Válvulas',
      'Troca de Óleo & Filtros',
    ],
    imageSrc: '/assets/motor.jpg',
    imageAlt: 'Motor BMW TwinPower Turbo em estúdio automotivo',
    statusLabel: 'PRECISÃO DE FÁBRICA',
    statusValue: '100% CALIBRADO',
    hotspots: [
      {
        id: 'cabecote',
        title: 'CABEÇOTE / VÁLVULAS',
        description: 'Retífica e ajuste de fluxo',
        x: 64,
        y: 26,
        cardSide: 'right',
      },
      {
        id: 'injecao',
        title: 'INJEÇÃO / ADMISSÃO',
        description: 'Calibração e bicos injetores',
        x: 42,
        y: 44,
        cardSide: 'left',
      },
      {
        id: 'bloco',
        title: 'BLOCO / PISTÕES',
        description: 'Brunimento, bielas e torque de fábrica',
        x: 56,
        y: 62,
        cardSide: 'right',
      },
      {
        id: 'correias',
        title: 'CORREIAS / POLIAS',
        description: 'Sincronismo e substituição preventiva',
        x: 34,
        y: 68,
        cardSide: 'left',
      },
    ],
  },
  suspensao: {
    id: 'suspensao',
    eyebrow: 'SERVIÇOS ESPECIALIZADOS',
    title: 'SUSPENSÃO',
    subtitle:
      'Tecnologia e precisão para estabilidade, segurança e dirigibilidade.',
    tags: [
      'Amortecedores',
      'Molas Helicoidais',
      'Bucha e Pivô',
      'Braço de Controle',
      'Alinhamento 3D',
    ],
    imageSrc: '/assets/suspensao.jpg',
    imageAlt: 'Conjunto de suspensão coilover, braço de controle e disco de freio',
    statusLabel: 'GEOMETRIA & ESTABILIDADE',
    statusValue: 'ALINHAMENTO 3D',
    hotspots: [
      {
        id: 'amortecedor',
        title: 'AMORTECEDOR & MOLA',
        description: 'Absorção de impactos e estabilidade',
        x: 46,
        y: 28,
        cardSide: 'right',
      },
      {
        id: 'braco',
        title: 'BRAÇO DE CONTROLE',
        description: 'Alinhamento e cambagem precisos',
        x: 60,
        y: 43,
        cardSide: 'right',
      },
      {
        id: 'barra',
        title: 'BARRA ESTABILIZADORA',
        description: 'Redução de inclinação em curvas',
        x: 35,
        y: 58,
        cardSide: 'left',
      },
      {
        id: 'cubo',
        title: 'CUBO & DISCO DE FREIO',
        description: 'Segurança e resposta de frenagem',
        x: 72,
        y: 74,
        cardSide: 'right',
      },
    ],
  },
  eletrica: {
    id: 'eletrica',
    eyebrow: 'SISTEMAS ELÉTRICOS • DIAGNÓSTICO AVANÇADO',
    title: 'ELÉTRICA & ELETRÔNICA',
    subtitle:
      'Diagnóstico avançado, módulos, fiação, painel de instrumentos e injeção eletrônica.',
    tags: [
      'Diagnóstico Scanner',
      'Painel & Multimídia',
      'Módulos & ECU',
      'Fiação & Sensores',
      'Bateria & Alternador',
      'Iluminação LED',
    ],
    imageSrc: '/assets/eletrica.jpg',
    imageAlt: 'Interior automotivo BMW com painel digital e multimídia',
    framedImage: true,
    statusLabel: 'DIAGNÓSTICO ELETRÔNICO',
    statusValue: '100% OK',
    hotspots: [
      {
        id: 'painel',
        title: 'PAINEL & MULTIMÍDIA',
        description: 'Diagnóstico, reparo e codificação',
        x: 36,
        y: 46,
        cardSide: 'top',
      },
      {
        id: 'ecu',
        title: 'MÓDULO CENTRAL (ECU & BCM)',
        description: 'Reprogramação e leitura de falhas',
        x: 64,
        y: 48,
        cardSide: 'right',
      },
      {
        id: 'canbus',
        title: 'REDE CAN-BUS & SENSORES',
        description: 'Inspeção de comunicação e chicotes',
        x: 34,
        y: 76,
        cardSide: 'bottom',
      },
      {
        id: 'bateria',
        title: 'CARGA & BATERIA AGM',
        description: 'Alternador e controle de energia',
        x: 67,
        y: 74,
        cardSide: 'bottom',
      },
      {
        id: 'led',
        title: 'ILUMINAÇÃO ADAPTATIVA LED',
        description: 'Calibração de faróis e módulos',
        x: 16,
        y: 52,
        cardSide: 'left',
      },
    ],
  },
};

export interface WorkshopPhoto {
  id: string;
  title: string;
  subtitle: string;
  src: string;
}

export const WORKSHOP_PHOTOS: WorkshopPhoto[] = [
  {
    id: 'box-elevadores',
    title: 'Boxes de Manutenção & Elevadores',
    subtitle: 'Área ampla com iluminação LED e elevadores automotivos.',
    src: '/assets/oficina-2.jpg',
  },
  {
    id: 'diagnostico',
    title: 'Diagnóstico Computadorizado',
    subtitle: 'Leitura eletrônica avançada com scanner e osciloscópio automotivo.',
    src: '/assets/oficina-diagnostico.jpg',
  },
  {
    id: 'cabine-pintura',
    title: 'Área de Motor & Transmissão',
    subtitle: 'Bancada técnica equipada para montagem, retífica e torque controlado.',
    src: '/assets/oficina-4.jpg',
  },
  {
    id: 'estrutura',
    title: 'Estrutura Strong Performance',
    subtitle: 'Instalações preparadas para veículos nacionais e importados.',
    src: '/assets/oficina-3.jpg',
  },
  {
    id: 'lavagem-detalhamento',
    title: 'Box de Inspeção & Acabamento',
    subtitle: 'Organização padrão concessionária e conferência final de entrega.',
    src: '/assets/oficina-1.jpg',
  },
];

export const CONTACT_INFO = {
  phoneDisplay: '(21) 97998-5459',
  phoneHref: 'tel:+5521979985459',
  whatsappNumber: '5521979985459',
  email: 'atendimento@strongperformance.com.br',
  instagramHandle: '@strongperformance.rj',
  instagramUrl: 'https://www.instagram.com/strongperformance.rj/',
  address:
    'Rua Costa Dória, 43 — Bancários, Ilha do Governador — Rio de Janeiro, RJ — CEP: 21910-170',
  hoursSummary: 'Segunda a Sexta: 08:00 às 18:00 | Sábado: 08:00 às 13:00',
  wazeUrl:
    'https://waze.com/ul?q=Rua%20Costa%20D%C3%B3ria%2C%2043%20-%20Banc%C3%A1rios%2C%20Ilha%20do%20Governador%2C%20Rio%20de%20Janeiro%20-%20RJ%2C%2021910-170&navigate=yes',
  googleMapsUrl:
    'https://www.google.com/maps/dir/?api=1&destination=Rua+Costa+D%C3%B3ria,+43+-+Banc%C3%A1rios,+Ilha+do+Governador,+Rio+de+Janeiro+-+RJ,+21910-170',
};

export interface OpenStatus {
  isOpen: boolean;
  label: string;
  detail: string;
}

export function getWorkshopOpenStatus(now = new Date()): OpenStatus {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const totalMinutes = hour * 60 + minute;

  const isWeekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(weekday);
  const isSaturday = weekday === 'Sat';

  if (isWeekday && totalMinutes >= 8 * 60 && totalMinutes < 18 * 60) {
    return {
      isOpen: true,
      label: 'Aberto Agora',
      detail: 'Atendimento hoje até 18:00',
    };
  }

  if (isSaturday && totalMinutes >= 8 * 60 && totalMinutes < 13 * 60) {
    return {
      isOpen: true,
      label: 'Aberto Agora',
      detail: 'Atendimento hoje até 13:00',
    };
  }

  if (isWeekday && totalMinutes < 8 * 60) {
    return {
      isOpen: false,
      label: 'Fechado no momento',
      detail: 'Abre hoje às 08:00',
    };
  }

  if (weekday === 'Fri' && totalMinutes >= 18 * 60) {
    return {
      isOpen: false,
      label: 'Fechado no momento',
      detail: 'Abre sábado às 08:00',
    };
  }

  if (isSaturday && totalMinutes < 8 * 60) {
    return {
      isOpen: false,
      label: 'Fechado no momento',
      detail: 'Abre hoje às 08:00',
    };
  }

  if ((isSaturday && totalMinutes >= 13 * 60) || weekday === 'Sun') {
    return {
      isOpen: false,
      label: 'Fechado no momento',
      detail: 'Abre segunda às 08:00',
    };
  }

  return {
    isOpen: false,
    label: 'Fechado no momento',
    detail: 'Abre amanhã às 08:00',
  };
}

export interface MileageChecklistItem {
  km: string;
  title: string;
  items: string[];
}

export const MOTOR_MILEAGE_CHECKLIST: MileageChecklistItem[] = [
  {
    km: '10.000 km',
    title: 'Revisão Essencial',
    items: ['Troca de óleo sintético e filtro', 'Inspeção de filtros de ar e combustível', 'Verificação de fluidos e vazamentos'],
  },
  {
    km: '20.000 km',
    title: 'Preventiva Completa',
    items: ['Óleo, filtros e limpeza de TBI/admissão', 'Inspeção de velas e bobinas de ignição', 'Teste de pressão do arrefecimento'],
  },
  {
    km: '40.000 km',
    title: 'Manutenção Intermediária',
    items: ['Substituição de velas e fluido de freio', 'Checagem de correia auxiliar e polias', 'Limpeza e equalização de bicos injetores'],
  },
  {
    km: '60.000 km+',
    title: 'Revisão Geral & Sincronismo',
    items: ['Troca do kit de correia dentada/corrente', 'Bomba d’água, tensores e junta de tampa', 'Diagnóstico completo de compressão e scanner'],
  },
];

export interface SuspensionProfile {
  id: 'urbano' | 'estrada' | 'performance';
  label: string;
  summary: string;
  metrics: {
    conforto: number;
    estabilidade: number;
    alinhamento3d: number;
  };
}

export const SUSPENSION_PROFILES: SuspensionProfile[] = [
  {
    id: 'urbano',
    label: 'Uso Urbano',
    summary: 'Foco em absorção de irregularidades, silêncio de rodagem e proteção de buchas e pivôs.',
    metrics: { conforto: 95, estabilidade: 78, alinhamento3d: 88 },
  },
  {
    id: 'estrada',
    label: 'Estrada',
    summary: 'Equilíbrio ideal para viagens, estabilidade direcional em alta velocidade e desgaste uniforme dos pneus.',
    metrics: { conforto: 82, estabilidade: 90, alinhamento3d: 96 },
  },
  {
    id: 'performance',
    label: 'Performance',
    summary: 'Resposta imediata de direção, menor rolagem em curvas e cambagem calibrada para máxima aderência.',
    metrics: { conforto: 66, estabilidade: 98, alinhamento3d: 100 },
  },
];

export const ELECTRIC_TELEMETRY_ITEMS = [
  { label: 'ECU', value: 'OK', detail: 'Sem falhas na memória' },
  { label: 'CAN-BUS', value: 'OK', detail: 'Comunicação nominal' },
  { label: 'Bateria AGM', value: '12.6V', detail: 'Carga e alternador estáveis' },
  { label: 'Iluminação LED', value: 'OK', detail: 'Módulos calibrados' },
];

export const WORKSHOP_TIMELINE = [
  {
    step: '01',
    title: 'Recepção & Scanner',
    description: 'Leitura eletrônica e inspeção visual detalhada.',
  },
  {
    step: '02',
    title: 'Orçamento Transparente',
    description: 'Diagnóstico claro antes de qualquer execução.',
  },
  {
    step: '03',
    title: 'Execução Padrão de Fábrica',
    description: 'Peças de qualidade e torque especificado.',
  },
  {
    step: '04',
    title: 'Teste Final & Entrega',
    description: 'Conferência completa e veículo pronto para rodar.',
  },
];

export const BOOKING_SERVICE_OPTIONS = [
  { id: 'revisao', label: 'Revisão Preventiva', estimate: 'Atendimento em média no mesmo dia' },
  { id: 'motor', label: 'Motor & Transmissão', estimate: 'Avaliação técnica inicial em até 1h' },
  { id: 'suspensao', label: 'Suspensão / Alinhamento', estimate: 'Inspeção de elevador + alinhamento 3D' },
  { id: 'eletrica', label: 'Elétrica / Scanner', estimate: 'Diagnóstico computadorizado imediato' },
  { id: 'injecao', label: 'Luz da injeção acesa', estimate: 'Leitura de código de falha por scanner' },
  { id: 'barulho', label: 'Barulho ou vibração', estimate: 'Teste de rodagem e inspeção em elevador' },
];

export interface QuickSearchItem {
  id: string;
  title: string;
  category: string;
  keywords: string[];
  tab: TabId;
  hotspotId?: string;
}

export const QUICK_SEARCH_ITEMS: QuickSearchItem[] = [
  {
    id: 'search-injecao',
    title: 'Injeção Eletrônica & Bicos Injetores',
    category: 'Motor',
    keywords: ['injecao', 'injeção', 'bico', 'luz da injecao', 'falhando', 'combustivel'],
    tab: 'motor',
    hotspotId: 'injecao',
  },
  {
    id: 'search-cabecote',
    title: 'Cabeçote, Válvulas & Retífica',
    category: 'Motor',
    keywords: ['retifica', 'retífica', 'cabecote', 'cabeçote', 'valvulas', 'válvulas', 'motor'],
    tab: 'motor',
    hotspotId: 'cabecote',
  },
  {
    id: 'search-correia',
    title: 'Correias, Polias & Sincronismo',
    category: 'Motor',
    keywords: ['correia', 'polia', 'oleo', 'óleo', 'filtro', 'revisao', 'revisão'],
    tab: 'motor',
    hotspotId: 'correias',
  },
  {
    id: 'search-bloco',
    title: 'Bloco, Pistões & Torque de Fábrica',
    category: 'Motor',
    keywords: ['pistao', 'pistão', 'bloco', 'biela', 'compressao'],
    tab: 'motor',
    hotspotId: 'bloco',
  },
  {
    id: 'search-amortecedor',
    title: 'Amortecedores & Molas Helicoidais',
    category: 'Suspensão',
    keywords: ['amortecedor', 'mola', 'batida', 'suspensao', 'suspensão'],
    tab: 'suspensao',
    hotspotId: 'amortecedor',
  },
  {
    id: 'search-bucha',
    title: 'Braço de Controle, Bucha & Pivô',
    category: 'Suspensão',
    keywords: ['bucha', 'pivo', 'pivô', 'braco', 'braço', 'alinhamento', 'cambagem', 'alinhamento 3d'],
    tab: 'suspensao',
    hotspotId: 'braco',
  },
  {
    id: 'search-barra',
    title: 'Barra Estabilizadora & Bieletas',
    category: 'Suspensão',
    keywords: ['barra', 'estabilizadora', 'bieleta', 'curva', 'barulho'],
    tab: 'suspensao',
    hotspotId: 'barra',
  },
  {
    id: 'search-freio',
    title: 'Cubo, Disco & Pastilha de Freio',
    category: 'Suspensão',
    keywords: ['freio', 'disco', 'cubo', 'vibracao', 'vibração', 'pastilha'],
    tab: 'suspensao',
    hotspotId: 'cubo',
  },
  {
    id: 'search-bateria',
    title: 'Bateria AGM & Alternador',
    category: 'Elétrica',
    keywords: ['bateria', 'alternador', 'carga', 'partida', 'eletrica', 'elétrica'],
    tab: 'eletrica',
    hotspotId: 'bateria',
  },
  {
    id: 'search-ecu',
    title: 'Scanner Automotivo, ECU & BCM',
    category: 'Elétrica',
    keywords: ['scanner', 'ecu', 'bcm', 'modulo', 'módulo', 'diagnostico', 'diagnóstico'],
    tab: 'eletrica',
    hotspotId: 'ecu',
  },
  {
    id: 'search-painel',
    title: 'Painel Digital & Multimídia',
    category: 'Elétrica',
    keywords: ['painel', 'multimidia', 'multimídia', 'codificacao', 'codificação'],
    tab: 'eletrica',
    hotspotId: 'painel',
  },
  {
    id: 'search-canbus',
    title: 'Rede CAN-BUS, Chicotes & Sensores',
    category: 'Elétrica',
    keywords: ['can-bus', 'sensor', 'chicote', 'fiacao', 'fiação'],
    tab: 'eletrica',
    hotspotId: 'canbus',
  },
  {
    id: 'search-led',
    title: 'Iluminação Adaptativa LED & Faróis',
    category: 'Elétrica',
    keywords: ['led', 'farol', 'farois', 'faróis', 'lanterna', 'iluminacao'],
    tab: 'eletrica',
    hotspotId: 'led',
  },
  {
    id: 'search-oficina',
    title: 'Estrutura da Oficina & Elevadores',
    category: 'Oficina',
    keywords: ['oficina', 'estrutura', 'elevador', 'box', 'fotos'],
    tab: 'oficina',
  },
  {
    id: 'search-horario',
    title: 'Horário de Funcionamento & Endereço',
    category: 'Contato',
    keywords: ['horario', 'horário', 'endereco', 'endereço', 'ilha do governador', 'bancarios', 'telefone', 'whatsapp', 'waze', 'mapa'],
    tab: 'contato',
  },
];
