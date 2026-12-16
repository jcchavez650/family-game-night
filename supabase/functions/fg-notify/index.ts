// Family Game Night: sends Web Push to players in a room.
// Body: { room: 'ABCD', to: [playerId...], title, body, tag? }
// Guard: every target must be a player in that room (stops random spam).
// VAPID keys are read from the private fg_config table (never committed).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
let ready = false;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { room, to, title, body, tag } = await req.json();
    if (!/^[A-Z]{4}$/.test(room || '') || !Array.isArray(to) || !to.length) return new Response('bad request', { status: 400, headers: cors });
    if (!ready) {
      const { data: cfg } = await sb.from('fg_config').select('key,value');
      const m = Object.fromEntries((cfg || []).map((r: any) => [r.key, r.value]));
      webpush.setVapidDetails('mailto:familygamenight@example.com', m.vapid_public, m.vapid_private);
      ready = true;
    }
    const { data: r } = await sb.from('fg_rooms').select('players').eq('code', room).maybeSingle();
    if (!r) return new Response('no room', { status: 404, headers: cors });
    const ids = new Set((r.players || []).map((p: any) => p.id));
    const targets = to.filter((id: string) => ids.has(id)).slice(0, 4);
    if (!targets.length) return new Response(JSON.stringify({ sent: 0 }), { headers: { ...cors, 'Content-Type': 'application/json' } });
    const { data: subs } = await sb.from('fg_push_subs').select('endpoint,sub').in('player_id', targets);
    const payload = JSON.stringify({ title: String(title || 'Family Game Night').slice(0, 80), body: String(body || '').slice(0, 160), code: room, tag: String(tag || room).slice(0, 40) });
    let sent = 0;
    await Promise.all((subs || []).map(async (s: any) => {
      try { await webpush.sendNotification(s.sub, payload, { TTL: 3600, urgency: 'high' }); sent++; }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('fg_push_subs').delete().eq('endpoint', s.endpoint); else console.error('push fail', e?.statusCode, e?.body); }
    }));
    return new Response(JSON.stringify({ sent }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('error', { status: 500, headers: cors });
  }
});
