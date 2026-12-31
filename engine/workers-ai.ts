import type { AskModel, Prompt } from './types';

export const MODEL = '@cf/google/gemma-4-26b-a4b-it';

/** What goes over the wire. The same body works with the binding on Cloudflare and with the REST API. */
export const requestBody = ({ name, system, user, schema, temperature }: Prompt): object => ({
  messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  temperature,
  max_tokens: 900,
  chat_template_kwargs: { enable_thinking: false },
  response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
});

export function answerFrom(reply: unknown): unknown {
  const content = (reply as { choices?: { message?: { content?: string } }[] } | null)?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('The model returned no text.');
  return JSON.parse(content);
}

export const workersAi = (send: (model: string, body: object) => Promise<unknown>): AskModel => async (prompt) => answerFrom(await send(MODEL, requestBody(prompt)));
