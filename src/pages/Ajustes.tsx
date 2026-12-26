import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Cloud, CloudOff, DatabaseBackup, Download, ExternalLink, Info, Lock, Palette, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { Campo, Interruptor, Secao, Segmentado } from '../components/ui';
import { SeletorTema } from '../components/Tema';
import { biometriaDisponivel, confirmarBiometria, LINK_APK, LINK_SITE, LINK_WINDOWS, NOME_PLATAFORMA, plataforma, RECURSOS, VERSAO } from '../plataforma';
import { atualizarSeguranca, definirPin, removerPin, travarAgora, tentarPin, useDiscreto, useSeguranca } from '../seguranca';
import { SenhaNuvemErrada, validarPin } from '../domain/cripto';
import { CONECTORES, definirSenha, desligar, entrar, sincronizar, useNuvem } from '../nuvem/motor';
import type { IdConector } from '../nuvem/conector';
import { fazerBackup } from './Backup';

export default function Ajustes() {
  const atual = plataforma();
  const recursos = RECURSOS[atual];
  const [msg, setMsg] = useState('');
  const noAndroid = atual === 'android';
  const nuvem = useNuvem();
  const naNuvem = nuvem.fase !== 'desligada';

  return (
    <div className="space-y-4 md:space-y-6">
      <Secao titulo="Aparência" icone={Palette}>
        <p className="text-sm text-slate-600">Escolha o tema. Em "Automático", o Giro segue o modo claro ou escuro do aparelho.</p>
        <div className="max-w-sm"><SeletorTema /></div>
      </Secao>

      <SecaoSeguranca />

      <SecaoNuvem />

      <Secao titulo="Seus dados" icone={DatabaseBackup}>
        <p className="text-sm text-slate-600">
          Seus dados ficam {recursos.ondeFicamOsDados}{' '}
          {naNuvem ? 'Com a sincronização ligada, uma cópia criptografada fica também na sua nuvem.' : 'Nada é enviado para a internet.'}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            className="btn"
            onClick={async () => {
              try { setMsg(await fazerBackup()); } catch (e) { setMsg('Erro ao exportar: ' + (e as Error).message); }
            }}
          >
            <Download size={16} /> Fazer backup agora
          </button>
          <Link to="/backup" className="btn-sec">Importar e mais opções <ChevronRight size={16} /></Link>
        </div>
        {msg && <p className="rounded-xl bg-slate-50 p-3 text-sm">{msg}</p>}
      </Secao>

      <Secao titulo="Usar em outro aparelho" icone={Smartphone}>
        <p className="text-sm text-slate-600">
          O Giro funciona como programa para Windows, como app Android e no navegador. Cada um guarda os
          dados separados: para usar os mesmos dados, ligue a <strong>Sincronização na nuvem</strong> nos dois, ou faça o backup aqui e
          use <strong>Importar backup</strong> no outro.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href={LINK_WINDOWS} target="_blank" rel="noreferrer" className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-800">Programa para Windows</div>
              <div className="text-xs text-slate-500">Baixe, abra o instalador e pronto. Atualiza sozinho.</div>
            </div>
            <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400" />
          </a>
          <a href={LINK_SITE} target="_blank" rel="noreferrer" className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-800">Site (computador e celular)</div>
              <div className="text-xs text-slate-500">Abra no navegador e toque em Instalar para virar app.</div>
            </div>
            <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400" />
          </a>
          <a href={LINK_APK} target="_blank" rel="noreferrer" className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-800">{noAndroid ? 'Baixar a versão mais nova do APK' : 'App Android (APK)'}</div>
              <div className="text-xs text-slate-500">Só para celular Android. Instala por cima da versão anterior.</div>
            </div>
            <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400" />
          </a>
        </div>
      </Secao>

      <Secao titulo="Sobre o app" icone={Info}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Você está usando</dt>
            <dd className="font-semibold text-slate-800" data-testid="plataforma">{NOME_PLATAFORMA[atual]}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Versão</dt>
            <dd className="font-semibold tabular-nums text-slate-800">{VERSAO}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">Como atualiza</dt>
            <dd className="text-slate-700">{recursos.comoAtualiza.charAt(0).toUpperCase() + recursos.comoAtualiza.slice(1)}</dd>
          </div>
        </dl>
      </Secao>
    </div>
  );
}

type Modo = null | 'criar' | 'trocar' | 'remover';

function SecaoSeguranca() {
  const cfg = useSeguranca();
  const [discreto, setDiscreto] = useDiscreto();
  const [modo, setModo] = useState<Modo>(null);
  const [atual, setAtual] = useState('');
  const [novo, setNovo] = useState('');
  const [confirma, setConfirma] = useState('');
  const [msg, setMsg] = useState('');
  const [temBio, setTemBio] = useState(false);
  useEffect(() => { biometriaDisponivel().then(setTemBio); }, []);

  const abrir = (m: Modo) => { setModo(m); setAtual(''); setNovo(''); setConfirma(''); setMsg(''); };

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (modo !== 'criar') {
      const r = await tentarPin(atual);
      if (r !== 'certo') return setMsg(r === 'aguarde' ? 'Muitas tentativas erradas. Aguarde um pouco.' : 'PIN atual errado.');
    }
    if (modo === 'remover') {
      removerPin();
      abrir(null);
      return setMsg('Trava removida.');
    }
    const problema = validarPin(novo);
    if (problema) return setMsg(problema);
    if (novo !== confirma) return setMsg('Os dois PINs não são iguais.');
    await definirPin(novo);
    abrir(null);
    setMsg(modo === 'criar' ? 'PIN criado. O Giro vai pedir o PIN ao abrir.' : 'PIN trocado.');
  }

  const campoPin = (rotulo: string, valor: string, mudar: (v: string) => void) => (
    <Campo label={rotulo}>
      <input className="input tracking-[.4em]" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={valor}
        onChange={(e) => mudar(e.target.value.replace(/\D/g, ''))} />
    </Campo>
  );

  return (
    <Secao titulo="Segurança e privacidade" icone={ShieldCheck}>
      <p className="text-sm text-slate-600">
        Com um PIN, ninguém abre o Giro no seu aparelho sem você. Para proteger o arquivo de backup, use a opção de senha em Backup.
      </p>

      {!modo && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {!cfg.pin ? (
            <button className="btn" onClick={() => abrir('criar')}><Lock size={16} /> Criar PIN</button>
          ) : (
            <>
              <button className="btn-sec" onClick={() => abrir('trocar')}>Trocar PIN</button>
              <button className="btn-sec" onClick={travarAgora}><Lock size={16} /> Travar agora</button>
              <button className="btn-perigo" onClick={() => abrir('remover')}>Remover trava</button>
            </>
          )}
        </div>
      )}

      {modo && (
        <form onSubmit={salvar} className="space-y-3 rounded-xl border border-slate-200 p-3">
          {modo !== 'criar' && campoPin('PIN atual', atual, setAtual)}
          {modo !== 'remover' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {campoPin(modo === 'criar' ? 'Novo PIN (4 a 8 números)' : 'Novo PIN', novo, setNovo)}
              {campoPin('Repita o PIN', confirma, setConfirma)}
            </div>
          )}
          {modo === 'criar' && (
            <p className="text-xs text-slate-500">Guarde bem o PIN: se esquecer, a única saída é apagar os dados deste aparelho (por isso, mantenha um backup).</p>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn-sec" onClick={() => abrir(null)}>Cancelar</button>
            <button type="submit" className={modo === 'remover' ? 'btn-perigo' : 'btn'}>
              {modo === 'criar' ? 'Criar PIN' : modo === 'trocar' ? 'Trocar PIN' : 'Remover trava'}
            </button>
          </div>
        </form>
      )}
      {msg && <p className="rounded-xl bg-slate-50 p-3 text-sm" role="status">{msg}</p>}

      {cfg.pin && (
        <div className="space-y-3">
          <div>
            <div className="label">Travar quando o app ficar em segundo plano por</div>
            <Segmentado
              cheio
              valor={String(cfg.bloquearApos)}
              onMudar={(v) => atualizarSeguranca({ bloquearApos: Number(v) })}
              opcoes={[{ valor: '0', rotulo: 'Na hora' }, { valor: '60', rotulo: '1 min' }, { valor: '300', rotulo: '5 min' }]}
            />
          </div>
          {temBio && (
            <Interruptor
              ligado={cfg.biometria}
              onMudar={async (v) => {
                // confirma a digital antes de ligar, para saber que funciona
                if (v && !(await confirmarBiometria('Confirme para usar a digital no Giro'))) return;
                atualizarSeguranca({ biometria: v });
              }}
            >
              Abrir com digital ou rosto
            </Interruptor>
          )}
        </div>
      )}

      <Interruptor ligado={discreto} onMudar={setDiscreto}>
        Modo discreto: esconder os valores em reais (também pelo ícone de olho no topo)
      </Interruptor>
    </Secao>
  );
}

function SecaoNuvem() {
  const { fase, estado, mensagem, arquivoExiste } = useNuvem();
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const google = CONECTORES.google!;
  const microsoft = CONECTORES.microsoft!;
  const nomeServico = estado.conector ? CONECTORES[estado.conector]?.nome : '';

  const tentar = async (f: () => Promise<void>) => {
    setAviso('');
    setOcupado(true);
    try { await f(); } catch (e) { setAviso(e instanceof SenhaNuvemErrada ? 'Senha da nuvem errada.' : (e as Error).message); }
    setOcupado(false);
  };

  const conectar = (id: IdConector) => tentar(() => entrar(id));
  const confirmarSenha = (e: FormEvent) => {
    e.preventDefault();
    if (!arquivoExiste) {
      if (senha.length < 8) return setAviso('A senha da nuvem precisa ter pelo menos 8 caracteres.');
      if (senha !== senha2) return setAviso('As duas senhas não são iguais.');
    }
    tentar(async () => { await definirSenha(senha); setSenha(''); setSenha2(''); });
  };

  return (
    <Secao titulo="Sincronização na nuvem" icone={Cloud}>
      {fase === 'desligada' && (
        <>
          <p className="text-sm text-slate-600">
            Use os mesmos dados no celular e no computador. O Giro guarda um arquivo <strong>criptografado</strong> numa pasta escondida da
            sua própria nuvem, que só o app enxerga. Sem internet, tudo continua salvo no aparelho e sobe quando a conexão voltar.
          </p>
          {!google.disponivelAqui() && !microsoft.disponivelAqui() && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Neste aparelho a sincronização ainda não está disponível. Ela funciona pelo site no navegador e no app Android.
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            {[google, microsoft].map((c) => {
              const pronto = c.disponivelAqui() && c.configurado();
              return (
                <button key={c.id} className={c.id === 'google' ? 'btn' : 'btn-sec'} disabled={ocupado || !pronto} onClick={() => conectar(c.id)}
                  title={!c.disponivelAqui() ? 'Ainda não funciona neste aparelho' : !c.configurado() ? 'Em breve' : undefined}>
                  <Cloud size={16} /> Entrar com {c.id === 'google' ? 'Google' : 'Microsoft (OneDrive)'}
                  {!pronto && <span className="text-xs opacity-70">{c.disponivelAqui() ? '(em breve)' : '(pelo site)'}</span>}
                </button>
              );
            })}
          </div>
        </>
      )}

      {fase === 'precisa-senha' && (
        <form onSubmit={confirmarSenha} className="space-y-3">
          <p className="text-sm text-slate-600">
            {arquivoExiste
              ? <>Encontramos dados do Giro no seu {nomeServico}{estado.conta ? ` (${estado.conta})` : ''}. Digite a <strong>senha da nuvem</strong> para abrir.</>
              : <>Crie uma <strong>senha da nuvem</strong>. Ela criptografa seus dados antes de sair do aparelho: nem o {nomeServico} nem nós conseguimos ler.
                  Use a mesma senha nos outros aparelhos.</>}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo label={arquivoExiste ? 'Senha da nuvem' : 'Senha da nuvem (mínimo 8 caracteres)'}>
              <input className="input" type="password" autoComplete={arquivoExiste ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} />
            </Campo>
            {!arquivoExiste && (
              <Campo label="Repita a senha">
                <input className="input" type="password" autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} />
              </Campo>
            )}
          </div>
          {!arquivoExiste && (
            <p className="text-xs text-slate-500">Guarde bem essa senha: se esquecer, os dados da nuvem não podem ser abertos (os deste aparelho continuam).</p>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn-sec" onClick={() => tentar(desligar)}>Cancelar</button>
            <button type="submit" className="btn" disabled={ocupado}>{ocupado ? 'Abrindo...' : 'Continuar'}</button>
          </div>
        </form>
      )}

      {(fase === 'ociosa' || fase === 'sincronizando' || fase === 'erro' || fase === 'precisa-entrar') && (
        <>
          <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
            {fase === 'erro' || fase === 'precisa-entrar' ? <CloudOff size={18} className="mt-0.5 shrink-0" /> : <Cloud size={18} className="mt-0.5 shrink-0" />}
            <div>
              <div className="font-semibold">Conectado ao {nomeServico}{estado.conta ? ` (${estado.conta})` : ''}</div>
              <div data-testid="ultima-sync">
                {fase === 'sincronizando' ? 'Sincronizando...' : estado.ultima
                  ? `Última sincronização: ${new Date(estado.ultima).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`
                  : 'Ainda não sincronizou.'}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button className="btn" disabled={fase === 'sincronizando'} onClick={() => tentar(() => sincronizar(true))}>
              <RefreshCw size={16} className={fase === 'sincronizando' ? 'animate-spin' : ''} /> Sincronizar agora
            </button>
            <button className="btn-sec" onClick={() => tentar(desligar)}>Desconectar</button>
          </div>
          <p className="text-xs text-slate-500">Desconectar não apaga nada: os dados continuam neste aparelho e na sua nuvem.</p>
        </>
      )}

      {(mensagem || aviso) && <p className="rounded-xl bg-slate-50 p-3 text-sm" role="status">{aviso || mensagem}</p>}
    </Secao>
  );
}
