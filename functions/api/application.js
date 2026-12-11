function reply(message, status) {
  return Response.json({ success: status === 200, message }, { status });
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return reply('Submit the application from this site.', 403);
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return reply('Application delivery has not been configured yet.', 503);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return reply('The application could not be read.', 400);
  }

  const name = form.get('name');
  const type = form.get('type');
  if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
      !['name', 'resume', 'cv'].includes(type)) {
    return reply('Enter a full name and select a submission type.', 400);
  }

  const document = type === 'name' ? null : form.get(type);
  if (type !== 'name' && (!(document instanceof File) || !document.size ||
      document.size > 4_000_000 || !/\.(pdf|docx?)$/i.test(document.name))) {
    return reply('Choose a PDF, DOC, or DOCX file up to 4 MB.', 400);
  }

  const message = new FormData();
  message.set('chat_id', env.TELEGRAM_CHAT_ID);
  const label = { name: 'Name submission', resume: 'Résumé submission', cv: 'CV submission' }[type];
  message.set(document ? 'caption' : 'text', label + '\nName: ' + name.trim());
  if (document) message.set('document', document);

  const method = document ? 'sendDocument' : 'sendMessage';
  try {
    const response = await fetch('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/' + method, {
      method: 'POST',
      body: message,
      signal: AbortSignal.timeout(30_000),
    });
    const result = await response.json();
    if (response.ok && result.ok === true) {
      return reply('Your submission was received.', 200);
    }
  } catch {
    return reply('Delivery could not be confirmed.', 502);
  }
  return reply('The application could not be delivered.', 502);
}
