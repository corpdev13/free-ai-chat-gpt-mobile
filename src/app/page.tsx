import { redirect } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';
import Chat from '@/components/chat';

export default async function HomePage() {
  if (!isSupabaseConfigured()) return <main className="setup-screen"><section className="setup-card"><div className="brand-mark">✦</div><p className="eyebrow">ORBIT AI WORKSPACE</p><h1>Connect your backend to get started</h1><p>Set the Supabase project URL and anon key in your deployment environment. Configure NVIDIA credentials on the server to enable AI responses.</p><code>NEXT_PUBLIC_SUPABASE_URL<br />NEXT_PUBLIC_SUPABASE_ANON_KEY</code><a href="https://github.com/corpdev13/free-ai-chat-gpt-mobile#deployment">Read setup instructions</a></section></main>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return <Chat email={user.email ?? 'Account'} />;
}
