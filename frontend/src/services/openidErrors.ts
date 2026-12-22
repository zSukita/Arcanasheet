/**
 * Why a sign-in through the provider did not finish. The server sends a code in
 * the address (`?openid_error=`) and only these sentences are ever shown, since
 * anyone can make such a link.
 */

const SENTENCES = new Map(Object.entries({
  cancelled: 'O login foi cancelado ou recusado no seu provedor de login.',
  connected_elsewhere: 'Essa conta no seu provedor de login já está conectada a outra conta aqui.',
  email_taken: 'Uma conta aqui já usa seu endereço de e-mail. Se for sua, entre com sua senha e conecte seu provedor de login no seu perfil.',
  expired: 'Esse login demorou demais ou foi iniciado em outro navegador. Tente novamente.',
  no_account: 'Seu provedor de login não está conectado a uma conta aqui. Se você tiver uma, entre com sua senha e conecte o provedor no seu perfil. Caso contrário, peça uma conta a um administrador.',
  no_email: 'Seu provedor de login não informou um endereço de e-mail verificado, necessário para uma nova conta aqui.',
  no_group: 'Sua conta no provedor de login não faz parte de um grupo autorizado a entrar aqui.',
  no_permissions: 'Seu provedor de login não informou o que você pode fazer aqui. Fale com um administrador.',
  not_confirmed: 'Seu provedor de login não confirmou sua identidade. Saia do provedor e tente novamente, ou fale com um administrador se isso continuar acontecendo.',
  off: 'O login por provedor externo não está configurado neste servidor.',
  pending: 'Sua conta está aguardando aprovação de um administrador.',
  provider: 'Não foi possível usar seu provedor de login. Tente novamente ou peça a um administrador para verificar o log do servidor.',
}));

/** The sentence for the code in `search` (a location's query string), or null when it has none. */
export function openidErrorFrom(search: string): string | null {
  const code = new URLSearchParams(search).get('openid_error');
  return code === null ? null : (SENTENCES.get(code) ?? 'O login não foi concluído. Tente novamente.');
}
