import { sendEmailNotification } from '../../../../utils/mailer';

interface ContactResult {
  name?: string;
  email?: string;
  message?: string;
}

export default {
  afterCreate(event: { result: ContactResult }) {
    if (process.env.DISABLE_CONTACT_EMAIL === 'true') {
      strapi.log.info('DISABLE_CONTACT_EMAIL=true — skipping contact email notification.');
      return;
    }

    const name = event.result?.name || 'Unknown';
    const email = event.result?.email || 'unknown@example.com';
    const message = event.result?.message || '';

    void sendEmailNotification(strapi.log, {
      subject: `New Portfolio Contact from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    });
  },
};
