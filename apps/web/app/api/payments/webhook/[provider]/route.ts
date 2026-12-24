import { receiveWebhook } from '@/lib/payments';
import { ApiError } from '@/lib/api';
import { log } from '@/lib/log';
import { hit } from '@/lib/rate-limit';

const LIMIT = 64 * 1024;
/** Called by payment companies, so there is no session and no Origin header: the signature is the only proof. */
export const POST = async (request: Request, { params }: { params: Promise<{ provider: string }> }) => {
  const { provider } = await params;
  if (!(await hit(`webhook:${provider}`, 600, 60)).ok) return new Response(null, { status: 429 });
  if (Number(request.headers.get('content-length') ?? 0) > LIMIT) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > LIMIT) return new Response(null, { status: 413 });
  try {
    const outcome = await receiveWebhook(provider, request.headers, body);
    return outcome ? Response.json({ outcome }) : new Response(null, { status: 401 });
  } catch (error) {
    if (error instanceof ApiError) return new Response(null, { status: 404 });
    if (error instanceof SyntaxError) return new Response(null, { status: 400 });
    log.error('Payment webhook failed', { provider, error });
    return new Response(null, { status: 500 });
  }
};
