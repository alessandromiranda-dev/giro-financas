import { useEffect, useRef, useState } from 'react';
import { exportarBackup, importarBackup } from '../db/db';
import { Download, FileInput, KeyRound, RefreshCw, ShieldCheck, ShieldAlert, Upload } from 'lucide-react';
import { Campo, Interruptor, Secao } from '../components/ui';
import { abrirBackup, ehBackupProtegido, protegerBackup } from '../domain/cripto';
import { pedirArmazenamentoPersistente } from '../components/Pwa';
import { plataforma, RECURSOS, salvarArquivo } from '../plataforma';
import { ponte } from '../desktop';
import { arquivoLigado, desligarArquivo, lerArquivoLigado, ligarArquivo, podeLigarArquivo, receberTexto } from '../entrada';

export const nomeBackup = () => `giro-backup-${new Date().toISOString().slice(0, 10)}.json`;

/** Exporta o backup do jeito de cada plataforma e devolve a mensagem para mostrar. */
export async function fazerBackup(senha?: string): Promise<string> {
  const dados = await exportarBackup();
  const r = await salvarArquivo(nomeBackup(), senha ? await protegerBackup(dados, senha) : dados);
  if (r === 'cancelado') return 'Backup cancelado.';
  return r === 'baixado' ? 'Backup baixado. Guarde o arquivo em um lugar seguro.' : 'Backup pronto. Guarde o arquivo em um lugar seguro.';
}

export default function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [protegido, setProtegido] = useState<boolean | null>(null);
  const recursos = RECURSOS[plataforma()];
  useEffect(() => {
    if (recursos.armazenamentoPersistente) pedirArmazenamentoPersistente().then(setProtegido);
  }, [recursos]);

  const [comSenha, setComSenha] = useState(false);
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  // backup protegido escolhido para importar, esperando a senha
  const [pendente, setPendente] = useState<string | null>(null);
  const [senhaAbrir, setSenhaAbrir] = useState('');

  async function exportar() {
    if (comSenha) {
      if (senha.length < 8) return setMsg('A senha do backup precisa ter pelo menos 8 caracteres.');
      if (senha !== senha2) return setMsg('As duas senhas não são iguais.');
    }
    try {
      setMsg(await fazerBackup(comSenha ? senha : undefined));
    } catch (e) {
      setMsg('Erro ao exportar: ' + (e as Error).message);
    }
  }

  async function substituir(texto: string) {
    if (!confirm('Importar vai SUBSTITUIR todos os dados atuais. Continuar?')) return;
    await importarBackup(texto);
    setPendente(null);
    setSenhaAbrir('');
    setMsg('Backup importado com sucesso.');
  }

  async function escolher(f: File) {
    try {
      const texto = await f.text();
      if (ehBackupProtegido(texto)) {
        setPendente(texto);
        setMsg('Este backup está protegido. Digite a senha para abrir.');
        return;
      }
      await substituir(texto);
    } catch (e) {
      setMsg('Erro: ' + (e as Error).message);
    }
  }

  async function abrirPendente() {
    if (!pendente) return;
    try {
      await substituir(await abrirBackup(pendente, senhaAbrir));
    } catch (e) {
      setMsg('Erro: ' + (e as Error).message);
    }
  }

  return (
    <div className="space-y-4 md:space-y-6">
    <Secao titulo="Backup dos seus dados" icone={ShieldCheck}>
      <p className="text-sm text-slate-600">
        Seus dados ficam {recursos.ondeFicamOsDados} Fora a sincronização na nuvem (se você ligar em Ajustes), nada é enviado para a internet. Se você trocar de aparelho ou apagar os dados, perde tudo. Exporte um backup com frequência.
      </p>
      <Interruptor ligado={comSenha} onMudar={setComSenha}>Proteger o backup com senha (recomendado se for guardar no Drive ou mandar por mensagem)</Interruptor>
      {comSenha && (
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label="Senha do backup (mínimo 8 caracteres)">
              <input className="input" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            </Campo>
            <Campo label="Repita a senha">
              <input className="input" type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
            </Campo>
          </div>
          <p className="text-xs text-slate-500">Sem a senha, ninguém abre o arquivo, nem você. Ela não fica guardada em lugar nenhum.</p>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button className="btn" onClick={exportar}><Download size={16} /> Exportar backup</button>
        <button className="btn-sec" onClick={() => input.current?.click()}><Upload size={16} /> Importar backup</button>
        <input ref={input} type="file" accept="application/json,.json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) escolher(f); }} />
      </div>
      {pendente && (
        <form className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); abrirPendente(); }}>
          <div className="flex-1">
            <Campo label="Senha do backup">
              <input className="input" type="password" autoComplete="current-password" autoFocus value={senhaAbrir} onChange={(e) => setSenhaAbrir(e.target.value)} />
            </Campo>
          </div>
          <button type="submit" className="btn"><KeyRound size={16} /> Abrir e importar</button>
        </form>
      )}
      {msg && <p className="rounded-xl bg-slate-50 p-3 text-sm" role="status">{msg}</p>}
      {recursos.armazenamentoPersistente && <p className={`flex gap-2 rounded-xl p-3 text-xs ${protegido ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
        {protegido ? <ShieldCheck size={16} className="shrink-0" /> : <ShieldAlert size={16} className="shrink-0" />}
        <span>
          {protegido === true && 'Armazenamento protegido: o navegador não vai apagar seus dados sozinho.'}
          {protegido === false && 'O navegador não garantiu o armazenamento. Instale o app (botão no topo) para aumentar a proteção e mantenha backups.'}
          {protegido === null && 'Este navegador não informa se o armazenamento é protegido. Mantenha backups.'}
        </span>
      </p>}
    </Secao>
    <ReceberDados />
    </div>
  );
}

const RESPOSTA = {
  'sem-arquivo': 'Nenhum arquivo ligado.',
  'sem-permissao': 'O navegador não liberou a leitura do arquivo.',
  igual: 'Já estava tudo atualizado.',
  atualizado: 'Dados recebidos. O que você lançou no app continua aqui.',
} as const;

/** Junta ao app os lançamentos preparados fora dele, sem apagar nada. */
function ReceberDados() {
  const input = useRef<HTMLInputElement>(null);
  const [ligado, setLigado] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const conferir = () => arquivoLigado().then((a) => setLigado(a?.name ?? null));
  useEffect(() => { conferir(); }, []);

  const tentar = async (f: () => Promise<string>) => {
    try { setMsg(await f()); } catch (e) { setMsg('Erro: ' + (e as Error).message); }
    conferir();
  };

  return (
    <Secao titulo="Receber dados de um arquivo" icone={FileInput}>
      <p className="text-sm text-slate-600">
        Junta ao app os lançamentos, dívidas e metas de um arquivo <strong>dados.json</strong>. Diferente do backup, não apaga nada do que você já tem.
        {ponte()
          ? ' O arquivo fica ligado: o Giro lê quando ele muda e grava nele, sem criptografia, o que você muda no app ou recebe da nuvem.'
          : podeLigarArquivo() && ' No computador, o arquivo fica ligado e o Giro lê de novo sempre que você abre o app.'}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {ligado ? (
          <>
            <button className="btn" onClick={() => tentar(async () => RESPOSTA[await lerArquivoLigado(true)])}><RefreshCw size={16} /> Ler {ligado} agora</button>
            <button className="btn-sec" onClick={() => tentar(async () => { await desligarArquivo(); return 'Arquivo desligado. Seus dados continuam no app.'; })}>Desligar</button>
          </>
        ) : (
          <button className="btn" onClick={() => podeLigarArquivo()
            ? tentar(async () => ((await ligarArquivo()) ? RESPOSTA.atualizado : ''))
            : input.current?.click()}
          >
            <FileInput size={16} /> Escolher arquivo
          </button>
        )}
        <input ref={input} type="file" accept="application/json,.json" className="hidden" data-testid="arquivo-dados"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) tentar(async () => RESPOSTA[(await receberTexto(await f.text())) ? 'atualizado' : 'igual']);
          }} />
      </div>
      {msg && <p className="rounded-xl bg-slate-50 p-3 text-sm" role="status" data-testid="msg-dados">{msg}</p>}
    </Secao>
  );
}
