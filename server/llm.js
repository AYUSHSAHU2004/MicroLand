const OpenAI = require('openai');
const { isDemoBadAIOutput } = require('./request-context');

// server/.env is loaded by index.js before this file is used.
const TIMEOUT_MS = 60_000;
const MAX_TRIES = 3; // first try + 2 retries

// Errors carry status 502, so routes can do: res.status(error.status || 500)
function aiError(message) {
  return Object.assign(new Error(message), { status: 502 });
}

function getProvider(prefix) {
  const baseURL = process.env[`${prefix}_BASE_URL`];
  const apiKey = process.env[`${prefix}_API_KEY`];
  const model = process.env[`${prefix}_MODEL`];
  if (!apiKey || !model) return null;
  const client = new OpenAI({ apiKey, baseURL: baseURL || undefined, timeout: TIMEOUT_MS, maxRetries: 0 });
  return { client, model };
}

// Asks the main provider, then the backup if the main one fails.
async function requestText(prompt) {
  if (isDemoBadAIOutput()) return '{ this is intentionally broken JSON';

  const providers = [getProvider('LLM'), getProvider('LLM_BACKUP')].filter(Boolean);
  if (providers.length === 0) {
    throw aiError('AI is not configured. Add an LLM API key and model to server/.env.');
  }
  for (const { client, model } of providers) {
    try {
      const response = await client.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: 'Reply with valid JSON only. No extra text.' },
          { role: 'user', content: prompt },
        ],
      });
      return response.choices[0].message.content || '';
    } catch (error) {
      console.error(`LLM provider failed (${model}):`, error.message);
    }
  }
  throw aiError('The AI service is not available right now. Please try again.');
}

function stripFences(text) {
  return text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
}

async function askJSON(prompt, validate) {
  let currentPrompt = prompt;
  for (let i = 0; i < MAX_TRIES; i += 1) {
    const text = await requestText(currentPrompt);
    try {
      const data = JSON.parse(stripFences(text));
      validate(data);
      return data;
    } catch (error) {
      console.warn(`Bad AI output (try ${i + 1} of ${MAX_TRIES}):`, error.message);
      currentPrompt = `${prompt}\n\nYour last reply was:\n${text}\n\nIt was wrong: ${error.message}\nReturn corrected JSON only.`;
    }
  }
  throw aiError('The AI gave an unusable answer. Please try again.');
}

module.exports = { askJSON };
