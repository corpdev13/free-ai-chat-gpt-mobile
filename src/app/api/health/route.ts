import { NextResponse } from 'next/server';

export async function GET() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return NextResponse.json({ status: configured ? 'ok' : 'degraded', supabaseConfigured: configured, nvidiaConfigured: Boolean(process.env.NVIDIA_API_KEY) }, { status: configured ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
