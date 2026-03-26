// =============================================
//  Multi-Provider LLM Adapter
//  Supports: Claude, Kimi CN, Free Token Router
//  All use OpenAI-compatible /v1/chat/completions
// =============================================

const PROVIDERS = {
  ftr: {
    name: 'Free Token Router',
    baseUrl: 'http://localhost:18000/v1',
    apiKey: 'ftr-63e756b41b3642b9965c3e0168b81503',
    defaultModel: 'auto',
  },
  kimi: {
    name: 'Kimi CN',
    baseUrl: 'https://api.moonshot.cn/v1',
    apiKey: process.env.KIMI_API_KEY || '',
    defaultModel: 'moonshot-v1-8k',
  },
  claude: {
    name: 'Claude',
    baseUrl: process.env.CLAUDE_BASE_URL || 'https://api.anthropic.com/v1',
    apiKey: process.env.CLAUDE_API_KEY || '',
    defaultModel: process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514',
  },
};

/**
 * Stream a chat completion from the selected provider.
 * Yields content chunks as strings.
 *
 * @param {string} providerId - 'ftr' | 'kimi' | 'claude'
 * @param {Array} messages - OpenAI-format messages [{role, content}]
 * @param {object} options - { temperature, maxTokens }
 * @returns {AsyncGenerator<string>}
 */
export async function* streamChat(providerId, messages, options = {}) {
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error(`Unknown provider: ${providerId}`);

  const { temperature = 0.7, maxTokens = 4096 } = options;

  const url = `${provider.baseUrl}/chat/completions`;
  const body = {
    model: provider.defaultModel,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true,
  };

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${provider.apiKey}`,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API error (${provider.name}): ${response.status} — ${errorText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (!trimmed.startsWith('data: ')) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const content = json.choices?.[0]?.delta?.content;
        if (content) {
          yield content;
        }
      } catch {
        // Skip malformed chunks
      }
    }
  }
}

/**
 * Non-streaming chat completion.
 */
export async function chat(providerId, messages, options = {}) {
  let result = '';
  for await (const chunk of streamChat(providerId, messages, options)) {
    result += chunk;
  }
  return result;
}

/**
 * Get available providers and their status.
 */
export function getProviders() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id,
    name: p.name,
    hasKey: !!p.apiKey,
    baseUrl: p.baseUrl,
    model: p.defaultModel,
  }));
}
