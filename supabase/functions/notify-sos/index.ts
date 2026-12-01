import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const serviceVersion = "visionaid-sos-v1";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);
    const tokenClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: { user } } = await tokenClient.auth.getUser();
    if (!user) return json({ error: "Authentication required." }, 401);

    const payload = await request.json();
    const eventId = typeof payload.sosEventId === "string" ? payload.sosEventId : "";
    if (!eventId) return json({ error: "SOS event is required." }, 400);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const [{ data: event }, { data: contacts }] = await Promise.all([
      admin.from("sos_events").select("id, latitude, longitude, user_id").eq("id", eventId).eq("user_id", user.id).maybeSingle(),
      admin.from("emergency_contacts").select("contact_email, display_name").eq("user_id", user.id),
    ]);
    if (!event) return json({ error: "SOS event was not found." }, 404);
    if (!contacts?.length) return json({ sent: 0, queued: 0, message: "No emergency contacts are configured." });

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL");
    let sent = 0;
    let queued = 0;

    for (const contact of contacts) {
      let status = "provider_not_configured";
      let providerMessage = "Notification provider is not configured.";
      let sentAt: string | null = null;
      if (resendKey && fromEmail) {
        const location = event.latitude == null ? "Location unavailable" : `${event.latitude}, ${event.longitude}`;
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromEmail,
            to: [contact.contact_email],
            subject: "VISIONAID-AI SOS alert",
            text: `VISIONAID-AI detected an SOS event. Triggered by the user's device. Location: ${location}.`,
          }),
        });
        status = response.ok ? "sent" : "failed";
        providerMessage = response.ok ? "Emergency email sent." : "Emergency email provider rejected the request.";
        sentAt = response.ok ? new Date().toISOString() : null;
      }
      if (status === "sent") sent += 1;
      else queued += 1;
      await admin.from("sos_notifications").insert({
        sos_event_id: event.id,
        user_id: user.id,
        contact_email: contact.contact_email,
        status,
        provider_message: providerMessage,
        sent_at: sentAt,
      });
    }
    return json({ sent, queued, serviceVersion });
  } catch {
    return json({ error: "SOS notification service is temporarily unavailable." }, 500);
  }
});
