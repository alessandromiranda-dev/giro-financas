// Ponte entre a tela do app e o programa de Windows. A tela só enxerga estas funções.
const { contextBridge, ipcRenderer } = require('electron');

const pedir = (nome) => (...dados) => ipcRenderer.invoke(nome, ...dados);

contextBridge.exposeInMainWorld('giroDesktop', {
  google: {
    situacao: ipcRenderer.sendSync('google:situacao'),
    entrar: pedir('google:entrar'),
    sair: pedir('google:sair'),
    conta: pedir('google:conta'),
    baixar: pedir('google:baixar'),
    enviar: pedir('google:enviar'),
  },
  arquivo: {
    nome: pedir('arquivo:nome'),
    escolher: pedir('arquivo:escolher'),
    ler: pedir('arquivo:ler'),
    gravar: pedir('arquivo:gravar'),
    desligar: pedir('arquivo:desligar'),
    aoMudar: (f) => { ipcRenderer.on('arquivo:mudou', () => f()); },
  },
});
