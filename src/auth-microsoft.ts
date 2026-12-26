import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

// Página de retorno do login da Microsoft (janela pop-up): repassa o resultado para a janela do Giro.
broadcastResponseToMainFrame().catch(() => {
  document.body.textContent = 'Não foi possível concluir o login. Feche esta janela e tente de novo.';
});
