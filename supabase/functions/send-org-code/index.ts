import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization") || "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("BRIEFREADY_FROM_EMAIL");
  if (!supabaseUrl || !anonKey || !resendKey || !from) {
    return json({ error: "Organization email delivery is not configured. The owner must set RESEND_API_KEY and BRIEFREADY_FROM_EMAIL." }, 503);
  }
  if (!authorization.startsWith("Bearer ")) return json({ error: "Sign in before sending an organization code." }, 401);

  const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization },
  });
  if (!userResponse.ok) return json({ error: "Your sign-in has expired. Sign in again." }, 401);
  const user = await userResponse.json();
  const body = await req.json().catch(() => null);
  const code = String(body?.code || "").toUpperCase();
  const organizationName = String(body?.organization_name || "BriefReady organization").slice(0, 80);
  if (!user?.email || !/^[A-Z2-9]{6}$/.test(code)) return json({ error: "A valid admin email and six-character code are required." }, 400);

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [user.email],
      subject: `Your ${organizationName} organization join code`,
      text: `Your BriefReady organization “${organizationName}” is ready.\n\nJoin code: ${code}\n\nShare this six-character code only with colleagues you want to invite. Organizations have a maximum of 25 members.`,
    }),
  });
  if (!sent.ok) return json({ error: "The email provider could not send your organization code. Check the verified sender and email API settings." }, 502);
  return json({ sent: true });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

