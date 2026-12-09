import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const requestSchema = z.object({
  messages: z.array(z.object({ role: z.enum(['system', 'user', 'assistant']), content: z.string().min(1).max(20_000) })).min(1).max(60),
  model: z.string().min(1).max(160).optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(1).max(4096).optional(),
});

export async function POST(request: Request) {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'AI is not configured. Add NVIDIA_API_KEY on the server.' }, { status: 503 });
  let supabase;
  try { supabase = await createClient(); } catch { return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 }); }
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: 'Sign in to use chat.' }, { status: 401 });

  let input: z.infer<typeof requestSchema>;
  try { input = requestSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: 'Invalid request. Check message format and size.' }, { status: 400 }); }
  const configuredModel = process.env.NVIDIA_MODEL;
  const model = input.model ?? configuredModel;
  if (!model) return NextResponse.json({ error: 'Set NVIDIA_MODEL to an enabled model ID from your NVIDIA NIM catalog.' }, { status: 503 });
  if (input.messages.at(-1)?.role !== 'user') return NextResponse.json({ error: 'The final message must be from the user.' }, { status: 400 });

  const baseUrl = (process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  let upstream: Response;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ model, messages: input.messages, stream: true, temperature: input.temperature ?? 0.7, max_tokens: input.max_tokens ?? 2048 }),
      cache: 'no-store', signal: AbortSignal.timeout(120_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError';
    return NextResponse.json({ error: timedOut ? 'The inference provider timed out. Please retry.' : 'The inference provider is temporarily unreachable.' }, { status: 502 });
  }
  if (!upstream.ok) {
    // Provider response may contain account details; return a safe message and status only.
    const status = upstream.status === 429 ? 429 : upstream.status >= 500 ? 502 : 400;
    return NextResponse.json({ error: upstream.status === 429 ? 'NVIDIA NIM rate limit reached. Try again later.' : 'NVIDIA NIM rejected the request. Check your configured model and provider settings.', providerStatus: upstream.status }, { status });
  }
  if (!upstream.body) return NextResponse.json({ error: 'The provider returned an empty stream.' }, { status: 502 });
  return new Response(upstream.body, { status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
}
