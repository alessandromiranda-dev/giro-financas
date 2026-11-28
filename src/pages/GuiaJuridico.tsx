import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDados } from '../hooks';
import { analisarPendencia, canalJudicial } from '../domain/pendencias';
import { brl } from '../domain/fluxo';
import { SITUACOES, modeloReclamacao } from '../content/juridico';
import { AvisoLegal, Campo, Secao } from '../components/ui';

/** Salário mínimo usado como referência. Atualize todo ano. */
const SALARIO_MINIMO_PADRAO = 1518;

const CANAIS = [
  { nome: '1. Credor (SAC/ouvidoria)', texto: 'Peça a solução por escrito e anote o número de protocolo.' },
  { nome: '2. consumidor.gov.br', texto: 'Gratuito e online. A empresa tem 10 dias para responder.' },
  { nome: '3. Procon da sua cidade', texto: 'Pode notificar e multar a empresa.' },
  { nome: '4. Defensoria Pública', texto: 'Advogado gratuito para quem não pode pagar.' },
  { nome: '5. Juizado Especial Cível', texto: 'Ações de até 20 salários mínimos sem advogado; de 20 a 40 com advogado.' },
];

export default function GuiaJuridico() {
  const { pendencias } = useDados();
  const [params] = useSearchParams();
  const [pendId, setPendId] = useState<number | undefined>(params.get('p') ? Number(params.get('p')) : undefined);
  const [sitId, setSitId] = useState<string>('');
  const [nome, setNome] = useState('');
  const [salMin, setSalMin] = useState(SALARIO_MINIMO_PADRAO);
  const [copiado, setCopiado] = useState(false);

  const pend = pendencias.find((p) => p.id === pendId);

  // Sugere a situação automaticamente a partir da pendência escolhida
  useEffect(() => {
    if (!pend) return;
    if (!pend.reconhece) setSitId('desconhecida');
    else if (analisarPendencia(pend).prazoVencido) setSitId('prescrita');
  }, [pend]);

  const sit = SITUACOES.find((s) => s.id === sitId);
  const texto = pend && sit ? modeloReclamacao(pend, sit, nome) : '';

  return (
    <div className="space-y-4">
      <AvisoLegal />

      <Secao titulo="Qual é a sua situação?">
        <div className="grid gap-2 md:grid-cols-2">
          {SITUACOES.map((s) => (
            <button key={s.id} onClick={() => setSitId(s.id)}
              className={`rounded-lg border p-3 text-left ${sitId === s.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-400'}`}>
              <div className="font-medium">{s.titulo}</div>
              <div className="text-xs text-slate-600">{s.pergunta}</div>
            </button>
          ))}
        </div>
      </Secao>

      {sit && (
        <div className="grid gap-4 md:grid-cols-2">
          <Secao titulo="Seus direitos">
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">{sit.direitos.map((d) => <li key={d}>{d}</li>)}</ul>
          </Secao>
          <Secao titulo="Passo a passo">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">{sit.passos.map((d) => <li key={d}>{d}</li>)}</ol>
          </Secao>
        </div>
      )}

      <Secao titulo="Onde reclamar (em ordem)">
        <div className="grid gap-2 md:grid-cols-5">
          {CANAIS.map((c) => (
            <div key={c.nome} className="rounded-lg bg-slate-50 p-3">
              <div className="text-sm font-medium">{c.nome}</div>
              <div className="text-xs text-slate-600">{c.texto}</div>
            </div>
          ))}
        </div>
        {pend && (
          <p className="text-sm text-slate-700">
            Para esta pendência ({brl(pend.valor)}), se for à Justiça, o caminho indicado é: <strong>{canalJudicial(pend.valor, salMin)}</strong>.
          </p>
        )}
      </Secao>

      <Secao titulo="Gerar modelo de reclamação">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Campo label="Pendência">
            <select className="input" value={pendId ?? ''} onChange={(e) => setPendId(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">Selecione…</option>
              {pendencias.map((p) => <option key={p.id} value={p.id}>{p.credor} ({p.orgao}) · {brl(p.valor)}</option>)}
            </select>
          </Campo>
          <Campo label="Seu nome (não é salvo)"><input className="input" value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
          <Campo label="Salário mínimo vigente (R$)"><input className="input" type="number" value={salMin} onChange={(e) => setSalMin(Number(e.target.value))} /></Campo>
        </div>
        {!pend && <p className="text-sm text-slate-500">Escolha uma pendência (cadastre em Pendências) e uma situação acima.</p>}
        {pend && !sit && <p className="text-sm text-slate-500">Escolha a situação acima.</p>}
        {texto && (
          <>
            <textarea className="input h-72 font-mono text-xs" readOnly value={texto} />
            <button className="btn" onClick={async () => { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>
              {copiado ? 'Copiado!' : 'Copiar texto'}
            </button>
            <p className="text-xs text-slate-500">Preencha o CPF somente na hora de enviar. O app não guarda seu CPF.</p>
          </>
        )}
      </Secao>
    </div>
  );
}
