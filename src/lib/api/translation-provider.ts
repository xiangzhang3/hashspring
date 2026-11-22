/** Send existing translation prompts through the configured OpenAI model. */
export async function requestTranslation(options: RequestInit): Promise<Response> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');
  const input = JSON.parse(String(options.body));
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: options.signal || AbortSignal.timeout(30000),
    body: JSON.stringify({
      model: process.env.OPENAI_TRANSLATION_MODEL || 'gpt-4.1-mini',
      messages: [
        ...(input.system ? [{ role: 'system', content: input.system }] : []),
        ...input.messages,
      ],
      max_completion_tokens: input.max_tokens,
    }),
  });
  if (!response.ok) return response;
  const data = await response.json();
  const message = data.choices?.[0];
  if (message?.finish_reason !== 'stop' || !message.message?.content) {
    throw new Error('OpenAI translation was incomplete or empty');
  }
  // Preserve the response shape used by the existing translation parsers.
  return Response.json({ content: [{ type: 'text', text: message.message.content }] });
}
