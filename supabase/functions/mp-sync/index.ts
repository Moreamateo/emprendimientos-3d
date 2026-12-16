// Trae lo que entra y sale de tu cuenta de Mercado Pago y lo guarda en public.mp_movements.
// El Access Token vive solo en los secretos de Supabase (MP_ACCESS_TOKEN), nunca en la web.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Solo estados en los que la plata llegó (o llegó y se devolvió).
const KEEP = new Set(["approved", "refunded", "charged_back", "in_mediation"]);
const PAGE = 100, MAX_ROWS = 2000;

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default ?? ""; } catch { return ""; }
}

async function mp(path: string, token: string) {
  const res = await fetch("https://api.mercadopago.com" + path, { headers: { Authorization: "Bearer " + token } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(`Mercado Pago respondió ${res.status}: ${body.message ?? "error"}`);
  return body;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = Deno.env.get("MP_ACCESS_TOKEN"), owner = Deno.env.get("MP_OWNER_USER_ID");
    if (!token || !owner) return json({ error: "Falta configurar MP_ACCESS_TOKEN o MP_OWNER_USER_ID en Supabase." }, 500);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });

    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user || user.id !== owner) return json({ error: "Esta cuenta no tiene permiso para sincronizar Mercado Pago." }, 403);

    // Desde: lo pedido, o 3 días antes del último cobro guardado, o 90 días atrás.
    const body = await req.json().catch(() => ({}));
    let since = typeof body.since === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.since) ? new Date(body.since + "T00:00:00-03:00") : null;
    if (!since) {
      const { data: last } = await admin.from("mp_movements").select("date_created").eq("user_id", owner)
        .order("date_created", { ascending: false }).limit(1).maybeSingle();
      since = last?.date_created ? new Date(Date.parse(last.date_created) - 3 * 864e5) : new Date(Date.now() - 90 * 864e5);
    }

    const me = await mp("/users/me", token);
    const rows: Record<string, unknown>[] = [];
    // Resumen sin datos personales: cuántos devolvió MP y por qué se descartaron.
    const seen = { total: 0, otherCollector: 0, status: {} as Record<string, number>, type: {} as Record<string, number> };
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
      const q = new URLSearchParams({
        sort: "date_created", criteria: "asc", range: "date_created",
        begin_date: since.toISOString(), end_date: new Date().toISOString(),
        limit: String(PAGE), offset: String(offset),
      });
      const page = await mp("/v1/payments/search?" + q, token);
      for (const p of page.results ?? []) {
        seen.total++;
        seen.status[p.status] = (seen.status[p.status] ?? 0) + 1;
        seen.type[p.operation_type] = (seen.type[p.operation_type] ?? 0) + 1;
        // in: vos recibís la plata · out: vos pagaste o transferiste.
        const incoming = String(p.collector_id) === String(me.id);
        // La búsqueda solo devuelve pagos de tu cuenta. Cuando pagás vos, MP manda el pagador vacío;
        // si viene otro pagador identificado, no es tuyo y se descarta.
        if (!incoming && p.payer?.id != null && String(p.payer.id) !== String(me.id)) { seen.otherCollector++; continue; }
        if (!KEEP.has(p.status)) continue;
        // La comisión la paga quien cobra: en un pago tuyo no es tu gasto.
        const fee = incoming ? (p.fee_details ?? []).reduce((n: number, f: { amount?: number }) => n + (Number(f.amount) || 0), 0) : 0;
        const payer = incoming ? ([p.payer?.first_name, p.payer?.last_name].filter(Boolean).join(" ") || p.payer?.email || "") : "";
        rows.push({
          user_id: owner, mp_id: String(p.id), direction: incoming ? "in" : "out",
          date_created: p.date_created, date_approved: p.date_approved,
          status: p.status, operation_type: p.operation_type,
          payment_method: p.payment_method_id ?? p.payment_type_id ?? null,
          description: p.description ?? "", payer,
          amount: p.transaction_amount, refunded: p.transaction_amount_refunded ?? 0,
          fee: Math.round(fee * 100) / 100,
          net_amount: p.transaction_details?.net_received_amount ?? null,
          synced_at: new Date().toISOString(),
        });
      }
      if ((page.results ?? []).length < PAGE) break;
    }

    if (rows.length) {
      const { error } = await admin.from("mp_movements").upsert(rows, { onConflict: "user_id,mp_id" });
      if (error) throw error;
    }
    const account = { testToken: token.startsWith("TEST-"), testUser: (me.tags ?? []).includes("test_user"), site: me.site_id };
    return json({ saved: rows.length, since: since.toISOString(), seen, account });
  } catch (e) {
    return json({ error: (e as Error).message ?? String(e) }, 500);
  }
});
