import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Automatically locate and load root .env in monorepo
let dir = process.cwd();
while (dir !== '/' && !fs.existsSync(path.join(dir, 'pnpm-workspace.yaml'))) {
  dir = path.dirname(dir);
}
const rootEnvPath = path.join(dir, '.env');
dotenv.config({ path: rootEnvPath, override: true });

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_EMBEDDINGS_URL = 'https://openrouter.ai/api/v1/embeddings';

export function getOpenRouterKey(): string {
  return process.env.OPENROUTER_API_KEY || '';
}

export function getOpenRouterModels(): string[] {
  const envVal = process.env.OPENROUTER_MODELS || process.env.OPENROUTER_MODEL || '';
  const parsed = envVal
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : ['inclusionai/ling-3.0-flash-vl:free'];
}

export function getOpenRouterModel(): string {
  return getOpenRouterModels()[0];
}

export function getOpenRouterFallbackModels(): string[] {
  const envVal = process.env.OPENROUTER_FALLBACK_MODELS || '';
  if (envVal.trim()) {
    return envVal
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
  }
  return getOpenRouterModels().slice(1);
}

export function getOpenRouterEmbeddingModel(): string {
  return process.env.OPENROUTER_EMBEDDING_MODEL || 'liquid/lfm-2.5-embedding-350m:free';
}

export function getOpenRouterVisionModels(): string[] {
  const envVal = process.env.OPENROUTER_VISION_MODELS || process.env.OPENROUTER_VISION_MODEL || '';
  const parsed = envVal
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : getOpenRouterModels();
}

export function getOpenRouterVisionModel(): string {
  return getOpenRouterVisionModels()[0];
}


const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string | any[];
  tool_calls?: any[];
  tool_call_id?: string;
}

/**
 * Call OpenRouter Chat Completions API with native models fallback & exponential backoff.
 */
export async function callOpenRouter(
  messages: ChatMessage[],
  options?: { model?: string; jsonMode?: boolean; maxRetries?: number; maxTokens?: number }
): Promise<string | null> {
  const apiKey = getOpenRouterKey();
  if (!apiKey) {
    console.warn('[OpenRouter Warning] OPENROUTER_API_KEY is not set');
    return null;
  }

  const maxRetries = options?.maxRetries ?? 3;
  const jsonMode = options?.jsonMode ?? false;

  const formattedMessages = [...messages];
  if (jsonMode) {
    const hasJsonSystem = formattedMessages.some(
      (m) => m.role === 'system' && (m.content || '').includes('JSON')
    );
    if (!hasJsonSystem) {
      formattedMessages.unshift({
        role: 'system',
        content: 'You are a JSON-only API. Respond strictly with raw valid JSON. Do not include markdown or explanations.',
      });
    }
  }

  // Check if messages contain images to determine vision context
  const isVision =
    formattedMessages.some(
      (m) => Array.isArray(m.content) && m.content.some((c: any) => c?.type === 'image_url')
    ) || (options?.model && getOpenRouterVisionModels().includes(options.model));

  const baseCandidates = isVision ? getOpenRouterVisionModels() : getOpenRouterModels();
  const targetModel = options?.model || baseCandidates[0] || (isVision ? getOpenRouterVisionModel() : getOpenRouterModel());

  // Strictly preserve left-to-right priority order, up to OpenRouter's 3-model limit
  const modelsList: string[] = [targetModel];
  for (const m of baseCandidates) {
    if (!modelsList.includes(m) && modelsList.length < 3) {
      modelsList.push(m);
    }
  }

  const body: any = {
    models: modelsList,
    messages: formattedMessages,
  };

  if (options?.maxTokens) {
    body.max_tokens = options.maxTokens;
  }

  if (jsonMode && !targetModel.toLowerCase().includes('ling')) {
    body.response_format = { type: 'json_object' };
  }

  // Disable thinking/reasoning to eliminate latency (e.g. for Qwen 3.7 Flash) unless model requires mandatory reasoning
  const hasMandatoryReasoning = modelsList.some((m) => m.toLowerCase().includes('stealth'));
  const disableReasoning = process.env.OPENROUTER_DISABLE_REASONING !== 'false';
  if (disableReasoning && !hasMandatoryReasoning) {
    body.reasoning = { effort: 'none' };
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'http://localhost:3000',
    'X-Title': 'GeoEstate AI Core Service',
  };

  console.log(`[OpenRouter Routing] Candidates (Priority L->R): ${JSON.stringify(modelsList)} | isVision=${Boolean(isVision)} | reasoningEffort=${body.reasoning?.effort ?? 'default'}`);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const resolvedModel = data?.model || 'unknown';
        const reasoningToks = data?.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
        console.log(`[OpenRouter Resolved] Model: ${resolvedModel} (Prompt: ${data?.usage?.prompt_tokens ?? '?'}, Completion: ${data?.usage?.completion_tokens ?? '?'}, Reasoning: ${reasoningToks})`);
        let content = data?.choices?.[0]?.message?.content || null;
        if (content && typeof content === 'string') {
          content = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        }
        return content;
      }

      if ([400, 401, 403].includes(response.status)) {
        const errText = await response.text();
        console.error(`[OpenRouter Fail-Fast] HTTP ${response.status}: ${errText}`);
        return null;
      }

      if (TRANSIENT_STATUS_CODES.has(response.status)) {
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
          console.warn(`[OpenRouter Retry ${attempt}/${maxRetries}] HTTP ${response.status}. Retrying in ${delay}ms...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        } else {
          console.error(`[OpenRouter Exhausted] HTTP ${response.status} after ${maxRetries} attempts`);
          return null;
        }
      }

      const unexpected = await response.text();
      console.error(`[OpenRouter Unexpected Status] ${response.status}: ${unexpected}`);
      return null;
    } catch (err: any) {
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
        console.warn(`[OpenRouter Network Retry ${attempt}/${maxRetries}] ${err.message}. Retrying...`);
        await new Promise((r) => setTimeout(r, delay));
      } else {
        console.error(`[OpenRouter Fatal Exception]: ${err.message}`);
        return null;
      }
    }
  }

  return null;
}

/**
 * Call OpenRouter Chat Completions API with Tool Calling (Function Calling) support.
 */
export async function callOpenRouterAgent(
  messages: any[],
  tools?: any[],
  options?: { model?: string; maxRetries?: number; timeoutMs?: number }
): Promise<any | null> {
  const apiKey = getOpenRouterKey();
  if (!apiKey) {
    console.warn('[OpenRouter Warning] OPENROUTER_API_KEY is not set');
    return null;
  }

  const maxRetries = options?.maxRetries ?? 1;
  const timeoutMs = options?.timeoutMs ?? 15000;

  const baseCandidates = getOpenRouterModels();
  const targetModel = options?.model || baseCandidates[0] || getOpenRouterModel();

  // Strictly preserve left-to-right priority order, up to OpenRouter's 3-model limit
  const modelsList: string[] = [targetModel];
  for (const m of baseCandidates) {
    if (!modelsList.includes(m) && modelsList.length < 3) {
      modelsList.push(m);
    }
  }

  const body: any = {
    models: modelsList,
    messages,
  };
  if (tools && tools.length > 0) {
    body.tools = tools;
  }

  // Disable thinking/reasoning to eliminate latency (e.g. for Qwen 3.7 Flash) unless model requires mandatory reasoning
  const hasMandatoryReasoning = modelsList.some((m) => m.toLowerCase().includes('stealth'));
  const disableReasoning = process.env.OPENROUTER_DISABLE_REASONING !== 'false';
  if (disableReasoning && !hasMandatoryReasoning) {
    body.reasoning = { effort: 'none' };
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'http://localhost:3000',
    'X-Title': 'GeoEstate AI Discovery Agent',
  };

  console.log(`[OpenRouter Agent Routing] Candidates (Priority L->R): ${JSON.stringify(modelsList)} | reasoningEffort=${body.reasoning?.effort ?? 'default'}`);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const resolvedModel = data?.model || 'unknown';
        console.log(`[OpenRouter Agent Resolved] Model: ${resolvedModel} (from candidates: ${JSON.stringify(modelsList)})`);
        return data?.choices?.[0]?.message || null;
      }

      if ([400, 401, 403].includes(response.status)) {
        const errText = await response.text();
        console.error(`[OpenRouter Agent Fail-Fast] HTTP ${response.status}: ${errText}`);
        return null;
      }

      if (TRANSIENT_STATUS_CODES.has(response.status)) {
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
    } catch (err: any) {
      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
        await new Promise((r) => setTimeout(r, delay));
      } else {
        console.error(`[OpenRouter Agent Fatal Exception]: ${err.message}`);
        return null;
      }
    }
  }

  return null;
}

/**
 * Generate 1024-dim text embedding vector via OpenRouter.
 */
export async function getEmbedding(text: string, model?: string): Promise<number[] | null> {
  const apiKey = getOpenRouterKey();
  if (!apiKey) {
    console.warn('[OpenRouter Warning] OPENROUTER_API_KEY is not set');
    return null;
  }

  const targetModel = model || getOpenRouterEmbeddingModel();
  const cleanText = (text || 'Bất động sản TP.HCM').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 500);

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'http://localhost:3000',
    'X-Title': 'GeoEstate Vector Embeddings',
  };

  const body = {
    model: targetModel,
    input: cleanText,
  };

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      const response = await fetch(OPENROUTER_EMBEDDINGS_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        return data?.data?.[0]?.embedding || null;
      }

      if (TRANSIENT_STATUS_CODES.has(response.status)) {
        if (attempt < 3) {
          const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
      return null;
    } catch (err: any) {
      if (attempt < 3) {
        const delay = Math.pow(2, attempt - 1) * 1000 + Math.random() * 500;
        await new Promise((r) => setTimeout(r, delay));
      } else {
        console.error(`[OpenRouter Embedding Exception]: ${err.message}`);
        return null;
      }
    }
  }

  return null;
}
