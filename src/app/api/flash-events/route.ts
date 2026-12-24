import {supabaseSelect} from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function latestStamp() {
  const result = await supabaseSelect<Array<{content_hash: string; created_at?: string; pub_date?: string}>>(
    'flash_news?select=content_hash,created_at,pub_date&order=created_at.desc&limit=1',
    { timeoutMs: 3000, retries: 0 },
  );
  const row = result.ok && Array.isArray(result.data) ? result.data[0] : null;
  return row ? `${row.created_at || ''}|${row.pub_date || ''}|${row.content_hash}` : '';
}

export async function GET() {
  const encoder = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (chunk: string) => {
        if (!closed) controller.enqueue(encoder.encode(chunk));
      };
      let last = '';
      try {
        for (let i = 0; i < 25 && !closed; i += 1) {
          const stamp = await latestStamp();
          if (stamp && stamp !== last) {
            last = stamp;
            send(`data: ${JSON.stringify({ stamp })}\n\n`);
          } else {
            send(': ping\n\n');
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      } catch {
        send('event: error\ndata: {}\n\n');
      } finally {
        closed = true;
        controller.close();
      }
    },
    cancel() {
      closed = true;
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
