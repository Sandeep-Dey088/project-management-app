import nodemailer from 'nodemailer';

const getTransporter = () => {
  const isSmtpConfigured = 
    process.env.SMTP_HOST && 
    process.env.SMTP_USER && 
    process.env.SMTP_PASS;

  if (isSmtpConfigured) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: parseInt(process.env.SMTP_PORT || '587') === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return null;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const transporter = getTransporter();
  const from = process.env.EMAIL_FROM || '"Zenith Team" <noreply@zenithapp.com>';

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text,
        html,
      });
      console.log(`Email sent successfully to ${to}: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error(`Error sending email to ${to}:`, error);
      throw new Error(`Failed to send email: ${error.message}`);
    }
  } else {
    // Console log logger fallback
    console.log('\n==================================================');
    console.log(`✉️  [SIMULATED EMAIL LOG]`);
    console.log(`To:      ${to}`);
    console.log(`From:    ${from}`);
    console.log(`Subject: ${subject}`);
    console.log(`Body (Text Version):\n${text || 'HTML content only (see below)'}`);
    if (html) {
      console.log(`--------------------------------------------------`);
      console.log(`Body (HTML Snippet/Links Extraction):`);
      // Find and log any links in the HTML
      const links = [];
      const linkRegex = /href="([^"]+)"/g;
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        links.push(match[1]);
      }
      if (links.length > 0) {
        console.log('Detected Actionable Links:');
        links.forEach(link => console.log(`👉 Link: ${link}`));
      } else {
        console.log('(No links found in HTML)');
      }
    }
    console.log('==================================================\n');
    return { messageId: 'simulated-id-' + Date.now() };
  }
};
