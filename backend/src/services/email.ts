import nodemailer from 'nodemailer';
import logger from '../utils/logger';
import { escapeHtml } from '../utils/html';
import { publicUrl } from '../utils/publicUrl';
import { getSystemSettings } from './systemSettings';

/**
 * Email Service
 * SMTP-based email notifications
 * Gracefully degrades when SMTP is not configured
 */

/**
 * Check if SMTP environment variables are configured
 */
export function isSmtpConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/**
 * Create nodemailer transporter from environment variables
 */
function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const DEFAULT_INSTANCE_NAME = 'Arcanasheet';

/**
 * The instance's name, as emails show it: the name set in the setup wizard
 * or Admin → Settings. While that is empty or still the default, the
 * INSTANCE_NAME environment variable, which emails read before the stored
 * name was used, so an instance that set it keeps its name. Settings that
 * cannot be read do not stop an email.
 */
async function getInstanceName(): Promise<string> {
  let stored = '';
  try {
    stored = (await getSystemSettings()).instanceName.trim();
  } catch (err) {
    logger.warn('Could not read the instance name for an email; using the default', { err });
  }
  if (stored && stored !== DEFAULT_INSTANCE_NAME) return stored;
  return process.env.INSTANCE_NAME?.trim() || stored || DEFAULT_INSTANCE_NAME;
}

// ============================================
// Shared HTML email layout
// ============================================

/**
 * Wrap content in a styled CozyVTT email shell.
 * All styles are inlined for broad email client compatibility.
 */
function emailLayout(name: string, content: string, previewText?: string): string {
  const instanceName = escapeHtml(name);
  const preview = previewText
    ? `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#FDFAF4;">${escapeHtml(previewText)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${instanceName}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5EDD8;font-family:Georgia,'Times New Roman',serif;-webkit-font-smoothing:antialiased;">
${preview}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F5EDD8;padding:40px 16px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">

        <!-- Header -->
        <tr>
          <td style="background-color:#3D6B4F;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
            <div style="font-size:26px;font-weight:bold;color:#FDFAF4;letter-spacing:1px;">&#x2726; ${instanceName}</div>
            ${name !== DEFAULT_INSTANCE_NAME ? `<div style="font-size:11px;color:#A8C8B0;margin-top:6px;letter-spacing:2px;text-transform:uppercase;">Arcanasheet</div>` : ''}
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="background-color:#FDFAF4;border-left:1px solid #D4C5A9;border-right:1px solid #D4C5A9;padding:36px 40px;">
            ${content}
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background-color:#EDE5D5;border:1px solid #D4C5A9;border-top:none;border-radius:0 0 12px 12px;padding:20px 40px;text-align:center;">
            <p style="margin:0 0 6px;font-size:12px;color:#8B7355;font-family:Georgia,'Times New Roman',serif;">
              ${instanceName} - Mesa Virtual de RPG (VTT)
            </p>
            <p style="margin:0;font-size:11px;color:#A09070;">
              Se você não esperava este e-mail, pode ignorá-lo com segurança ou entrar em contato com o administrador.
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** Render a primary CTA button */
function ctaButton(text: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
    <tr>
      <td style="border-radius:8px;background-color:#B45309;">
        <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"
           style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:bold;color:#FDFAF4;text-decoration:none;border-radius:8px;font-family:Georgia,'Times New Roman',serif;letter-spacing:0.3px;">
          ${text}
        </a>
      </td>
    </tr>
  </table>`;
}

/** A highlighted info box (green accent) */
function infoBox(content: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;">
    <tr>
      <td style="background-color:#F0EAD8;border:1px solid #C9B99A;border-left:4px solid #3D6B4F;border-radius:6px;padding:16px 20px;font-size:14px;color:#5C4A2A;font-family:Georgia,'Times New Roman',serif;line-height:1.6;">
        ${content}
      </td>
    </tr>
  </table>`;
}

/** A warning/caution box (amber accent) */
function warningBox(content: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;">
    <tr>
      <td style="background-color:#FFF8EB;border:1px solid #F5C76E;border-left:4px solid #D97706;border-radius:6px;padding:16px 20px;font-size:13px;color:#7C5A1A;font-family:Georgia,'Times New Roman',serif;line-height:1.6;">
        ${content}
      </td>
    </tr>
  </table>`;
}

const divider =
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">` +
  `<tr><td style="border-top:1px solid #D4C5A9;font-size:0;line-height:0;">&nbsp;</td></tr></table>`;

const p = (text: string) =>
  `<p style="margin:0 0 16px;font-size:15px;color:#3C3028;line-height:1.7;font-family:Georgia,'Times New Roman',serif;">${text}</p>`;

const h2 = (text: string) =>
  `<h2 style="margin:0 0 20px;font-size:22px;font-weight:bold;color:#3D6B4F;font-family:Georgia,'Times New Roman',serif;">${text}</h2>`;

// ============================================
// Email senders
// ============================================

/**
 * Send a test email to verify SMTP configuration
 */
export async function sendTestEmail(toEmail: string, toName: string): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const instanceName = await getInstanceName();

  const content =
    h2('Teste de SMTP concluído') +
    p(`Olá <strong>${escapeHtml(toName)}</strong>,`) +
    p(`Este é um e-mail de teste do ${escapeHtml(instanceName)}. Se você recebeu esta mensagem, sua configuração SMTP está funcionando corretamente.`) +
    divider +
    p('<em style="color:#8B7355;font-size:13px;">Nenhuma ação é necessária. Este e-mail foi disparado pelo Painel Administrativo.</em>');

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `${instanceName} - Teste de SMTP`,
    html: emailLayout(instanceName, content, 'Sua configuração SMTP está funcionando corretamente.'),
  });
  logger.info('Email sent', { type: 'smtp_test', to: toEmail });
}

/**
 * Send a welcome email when an admin creates a new user account
 */
export async function sendWelcomeEmail(
  toEmail: string,
  displayName: string,
  temporaryPassword: string
): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const appUrl = publicUrl();
  const instanceName = await getInstanceName();

  const content =
    h2(`Boas-vindas ao ${escapeHtml(instanceName)}!`) +
    p(`Olá <strong>${escapeHtml(displayName)}</strong>,`) +
    p(`Um administrador criou uma conta para você no ${escapeHtml(instanceName)}. Você pode entrar usando as credenciais abaixo.`) +
    infoBox(
      `<strong>Seus dados de acesso</strong><br>` +
      `<span style="display:block;margin-top:8px;">E-mail: <code style="font-family:monospace;background:#E8DFCE;padding:1px 6px;border-radius:3px;">${escapeHtml(toEmail)}</code></span>` +
      `<span style="display:block;margin-top:4px;">Senha temporária: <code style="font-family:monospace;background:#E8DFCE;padding:1px 6px;border-radius:3px;">${escapeHtml(temporaryPassword)}</code></span>`
    ) +
    warningBox('Você precisará escolher uma nova senha no primeiro acesso. Não compartilhe esta senha temporária com ninguém.') +
    ctaButton('Entrar agora', `${appUrl}/auth/login`) +
    divider +
    p('<em style="color:#8B7355;font-size:13px;">Se você não esperava esta conta, entre em contato com o administrador imediatamente.</em>');

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `Boas-vindas ao ${instanceName} - Sua conta está pronta`,
    html: emailLayout(instanceName, content, `Sua conta no ${instanceName} foi criada.`),
  });
  logger.info('Email sent', { type: 'welcome', to: toEmail });
}

/**
 * Send an account invitation with a link to choose a password.
 *
 * Unlike the welcome email, no password exists yet — the account is created
 * without a usable one, and this link is the only way in. The admin who sent
 * the invitation never sees a credential.
 */
export async function sendInvitationEmail(
  toEmail: string,
  token: string,
  displayName: string,
  invitedByName: string,
  expiryDays: number
): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const appUrl = publicUrl();
  const instanceName = await getInstanceName();
  const inviteLink = `${appUrl}/accept-invite?token=${token}`;

  const content =
    h2(`Você recebeu um convite para o ${escapeHtml(instanceName)}`) +
    p(`Olá <strong>${escapeHtml(displayName)}</strong>,`) +
    p(`<strong>${escapeHtml(invitedByName)}</strong> convidou você para participar do ${escapeHtml(instanceName)}, uma mesa virtual para campanhas de RPG de mesa online. Clique abaixo para escolher sua senha e concluir o cadastro.`) +
    ctaButton('Aceitar convite', inviteLink) +
    infoBox(
      `Ou copie e cole este link no navegador:<br>` +
      `<span style="word-break:break-all;font-family:monospace;font-size:12px;color:#5C4A2A;">${escapeHtml(inviteLink)}</span>`
    ) +
    warningBox(
      `<strong>Este convite expira em ${expiryDays} dias.</strong> Se expirar, peça para ${escapeHtml(invitedByName)} enviar um novo. ` +
      'Se você não esperava este convite, pode ignorar este e-mail com segurança — nenhuma conta pode ser usada até que uma senha seja definida por este link.'
    );

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `${invitedByName} convidou você para o ${instanceName}`,
    html: emailLayout(instanceName, content, `Entre no ${instanceName} — defina sua senha para começar.`),
  });
  logger.info('Email sent', { type: 'invitation', to: toEmail });
}

/**
 * Send a password reset email with a token link.
 * Used by both the self-service forgot-password flow and admin-initiated resets.
 */
export async function sendPasswordResetEmail(
  email: string,
  token: string,
  displayName: string
): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const appUrl = publicUrl();
  const instanceName = await getInstanceName();
  const resetLink = `${appUrl}/reset-password?token=${token}`;

  const content =
    h2('Solicitação de redefinição de senha') +
    p(`Olá <strong>${escapeHtml(displayName)}</strong>,`) +
    p(`Recebemos uma solicitação para redefinir a senha da sua conta no ${escapeHtml(instanceName)}. Clique no botão abaixo para escolher uma nova senha.`) +
    ctaButton('Redefinir minha senha', resetLink) +
    infoBox(
      `Ou copie e cole este link no navegador:<br>` +
      `<span style="word-break:break-all;font-family:monospace;font-size:12px;color:#5C4A2A;">${escapeHtml(resetLink)}</span>`
    ) +
    warningBox('<strong>Este link expira em 1 hora.</strong> Se você não solicitou a redefinição de senha, ignore este e-mail — sua senha continuará a mesma.');

  await transporter.sendMail({
    from: fromAddress,
    to: email,
    subject: `${instanceName} - Redefinição de senha`,
    html: emailLayout(instanceName, content, `Redefina sua senha do ${instanceName}.`),
  });
  logger.info('Email sent', { type: 'password_reset', to: email });
}

/**
 * Tell an account's previous address that its email was changed.
 *
 * Reset links go to the account's address, so whoever changes it can reset the
 * password from then on. The old address is the one the owner still reads if
 * the change was not theirs, and this is what lets them know. The caller
 * decides whether SMTP is configured and must not fail the change if this
 * throws.
 */
export async function sendEmailChangedNotice(
  oldEmail: string,
  newEmail: string,
  displayName: string
): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const instanceName = await getInstanceName();

  const content =
    h2('Seu endereço de e-mail foi alterado') +
    p(`Olá <strong>${escapeHtml(displayName)}</strong>,`) +
    p(
      `O endereço de e-mail da sua conta no ${escapeHtml(instanceName)} foi alterado de ` +
      `<strong>${escapeHtml(oldEmail)}</strong> para <strong>${escapeHtml(newEmail)}</strong>. ` +
      'Os e-mails de acesso e redefinição de senha agora serão enviados para o novo endereço.'
    ) +
    warningBox(
      '<strong>Se você não fez esta alteração, entre em contato com o administrador imediatamente.</strong> ' +
      'Quem fez a alteração poderá redefinir a senha pelo novo endereço.'
    );

  await transporter.sendMail({
    from: fromAddress,
    to: oldEmail,
    subject: `Seu e-mail no ${instanceName} foi alterado`,
    html: emailLayout(instanceName, content, `O e-mail da sua conta no ${instanceName} foi alterado.`),
  });
  logger.info('Email sent', { type: 'email_changed', to: oldEmail });
}

/**
 * Send a campaign invitation email when a GM invites a player. `gmName` is
 * null when the GM's account could not be read; the email then names no one
 * as its sender.
 */
export async function sendCampaignInvitationEmail(
  toEmail: string,
  displayName: string,
  campaignName: string,
  gmName: string | null,
  campaignDescription: string | null
): Promise<void> {
  const transporter = createTransporter();
  const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER;
  const appUrl = publicUrl();
  const instanceName = await getInstanceName();

  const descriptionBlock = campaignDescription
    ? infoBox(`<strong>Sobre esta campanha:</strong><br><em style="color:#6B5035;">${escapeHtml(campaignDescription)}</em>`)
    : '';

  const content =
    h2('Você recebeu um convite!') +
    p(`Olá <strong>${escapeHtml(displayName)}</strong>,`) +
    p(gmName === null
      ? `Você foi convidado(a) para participar de uma campanha no ${escapeHtml(instanceName)}:`
      : `<strong>${escapeHtml(gmName)}</strong> convidou você para participar de uma campanha no ${escapeHtml(instanceName)}:`) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
      <tr>
        <td style="background-color:#F0EAD8;border:1px solid #C9B99A;border-radius:8px;padding:20px 24px;text-align:center;">
          <div style="font-size:20px;font-weight:bold;color:#3D6B4F;font-family:Georgia,'Times New Roman',serif;">${escapeHtml(campaignName)}</div>
          ${gmName === null ? '' : `<div style="font-size:13px;color:#8B7355;margin-top:4px;font-family:Georgia,'Times New Roman',serif;">Mestre: ${escapeHtml(gmName)}</div>`}
        </td>
      </tr>
    </table>` +
    descriptionBlock +
    p('Entre na sua conta para ver e responder a este convite pelo seu Painel.') +
    ctaButton('Ver convite', `${appUrl}/dashboard`) +
    divider +
    p('<em style="color:#8B7355;font-size:13px;">Você pode aceitar ou recusar este convite pelo Painel. Convites podem expirar se não forem respondidos.</em>');

  // The subject and the inbox preview carry no text the GM chose. The
  // campaign name and the GM's display name are anyone's to set, and in a
  // subject line from the instance's own address they read as the instance
  // speaking. They appear in the body, escaped, beside who sent them.
  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `Você tem um novo convite de campanha no ${instanceName}`,
    html: emailLayout(instanceName, content, `Um Mestre no ${instanceName} convidou você para uma campanha.`),
  });
  logger.info('Email sent', { type: 'campaign_invitation', to: toEmail, campaign: campaignName });
}
