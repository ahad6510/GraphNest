async function draftSelectionMessage({ attempt, assessment }) {
  const solvedCount = (attempt.solvedSlugs || []).length;
  const totalQuestions = (assessment.questionSlugs || []).length;

  const subject = `Cleared OA: ${assessment.title} (${assessment.code})`;
  const textContent = [
    `Hi ${attempt.candidateName},`,
    ``,
    `Congratulations! You have cleared the Online Assessment (OA) for ${assessment.title} (${assessment.code}).`,
    `Score: ${solvedCount} / ${totalQuestions} problems solved (Passing threshold: ${assessment.passingCount}).`,
    ``,
    `Our HR / hiring team will contact you shortly via Gmail with the next steps.`,
    ``,
    `Best regards,`,
    `GraphNest Hiring Team`
  ].join('\n');

  return { subject, textContent };
}

async function runSelectionEmailAgent({ attempt, assessment }) {
  if (!process.env.BREVO_API_KEY) {
    throw new Error('BREVO_API_KEY is not configured');
  }
  if (!process.env.BREVO_SENDER_EMAIL) {
    throw new Error('BREVO_SENDER_EMAIL is not configured');
  }

  const recipient = attempt.candidateEmail;
  if (!recipient) {
    throw new Error('Missing candidateEmail on attempt');
  }

  const { subject, textContent } = await draftSelectionMessage({ attempt, assessment });

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || 'GraphNest Hiring',
        email: process.env.BREVO_SENDER_EMAIL
      },
      to: [
        {
          email: recipient,
          name: attempt.candidateName || recipient
        }
      ],
      subject,
      textContent
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.message || `Brevo API error (${response.status})`);
  }

  return { messageId: data.messageId };
}

module.exports = { runSelectionEmailAgent };