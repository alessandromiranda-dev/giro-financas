import {
  Briefcase, Car, CircleDollarSign, CreditCard, GraduationCap, HeartPulse, House, Laptop, PartyPopper,
  ShoppingBag, ShoppingCart, Store, TrendingUp, Tv, Zap, type LucideIcon,
} from 'lucide-react';

interface Visual { icone: LucideIcon; cor: string }

/** Ícone e cor de cada categoria, usados na lista, no formulário e no resumo. */
const VISUAL: Record<string, Visual> = {
  Moradia: { icone: House, cor: '#6366f1' },
  'Alimentação': { icone: ShoppingCart, cor: '#f59e0b' },
  Transporte: { icone: Car, cor: '#0ea5e9' },
  'Saúde': { icone: HeartPulse, cor: '#ef4444' },
  'Educação': { icone: GraduationCap, cor: '#8b5cf6' },
  Lazer: { icone: PartyPopper, cor: '#ec4899' },
  'Contas (luz/água/internet)': { icone: Zap, cor: '#eab308' },
  Assinaturas: { icone: Tv, cor: '#14b8a6' },
  Compras: { icone: ShoppingBag, cor: '#f97316' },
  'Dívidas': { icone: CreditCard, cor: '#dc2626' },
  'Salário': { icone: Briefcase, cor: '#059669' },
  Freelance: { icone: Laptop, cor: '#10b981' },
  Vendas: { icone: Store, cor: '#16a34a' },
  Rendimentos: { icone: TrendingUp, cor: '#0d9488' },
};

const PADRAO: Visual = { icone: CircleDollarSign, cor: '#64748b' };

export const visualCategoria = (categoria: string): Visual => VISUAL[categoria] ?? PADRAO;

/** Nome curto para caber em botões e listas. */
export const nomeCurto = (categoria: string) => categoria.replace(' (luz/água/internet)', '');

const TAMANHOS = { p: ['h-8 w-8', 16], m: ['h-10 w-10', 18] } as const;

export function IconeCategoria({ categoria, tamanho = 'm' }: { categoria: string; tamanho?: keyof typeof TAMANHOS }) {
  const { icone: Icone, cor } = visualCategoria(categoria);
  const [classe, px] = TAMANHOS[tamanho];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${classe}`} style={{ backgroundColor: `${cor}1f`, color: cor }}>
      <Icone size={px} strokeWidth={2.2} />
    </span>
  );
}
