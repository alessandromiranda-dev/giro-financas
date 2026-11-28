import { useEffect, useRef, useState } from 'react';
import { exportarBackup, importarBackup } from '../db/db';
import { Secao } from '../components/ui';
import { pedirArmazenamentoPersistente } from '../components/Pwa';

export default function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [protegido, setProtegido] = useState<boolean | null>(null);
  useEffect(() => { pedirArmazenamentoPersistente().then(setProtegido); }, []);

  async function exportar() {
    const blob = new Blob([await exportarBackup()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `giro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importar(f: File) {
    if (!confirm('Importar vai SUBSTITUIR todos os dados atuais. Continuar?')) return;
    try {
      await importarBackup(await f.text());
      setMsg('Backup importado com sucesso.');
    } catch (e) {
      setMsg('Erro: ' + (e as Error).message);
    }
  }

  return (
    <Secao titulo="Backup dos seus dados">
      <p className="text-sm text-slate-600">
        Seus dados ficam salvos <strong>somente neste navegador</strong>, e nada é enviado para a internet. Se você limpar os dados do navegador ou trocar de aparelho, perde tudo. Exporte um backup com frequência.
      </p>
      <div className="flex gap-2">
        <button className="btn" onClick={exportar}>Exportar backup (.json)</button>
        <button className="btn-sec" onClick={() => input.current?.click()}>Importar backup</button>
        <input ref={input} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />
      </div>
      {msg && <p className="text-sm">{msg}</p>}
      <p className="text-xs text-slate-500">
        {protegido === true && '🔒 Armazenamento protegido: o navegador não vai apagar seus dados sozinho.'}
        {protegido === false && '⚠️ O navegador não garantiu o armazenamento. Instale o app (botão no topo) para aumentar a proteção e mantenha backups.'}
        {protegido === null && 'Este navegador não informa se o armazenamento é protegido. Mantenha backups.'}
      </p>
    </Secao>
  );
}
