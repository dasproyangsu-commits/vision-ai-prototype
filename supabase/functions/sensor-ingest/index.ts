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

const serviceVersion = "visionaid-sensor-v1";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return json({ error: "Authentication required." }, 401);

    const payload = await request.json();
    const values = [payload.leftCm, payload.centerCm, payload.rightCm];
    if (!values.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000)) {
      return json({ error: "Sensor readings are invalid." }, 400);
    }
    const sessionId = typeof payload.sessionId === "string" ? payload.sessionId : null;
    const incomingAlert = payload.incomingAlert === true;
    const { error } = await supabase.from("sensor_readings").insert({
      session_id: sessionId,
      left_cm: payload.leftCm,
      center_cm: payload.centerCm,
      right_cm: payload.rightCm,
      incoming_alert: incomingAlert,
    });
    if (error) return json({ error: "Sensor reading could not be saved." }, 500);
    return json({ saved: true, serviceVersion });
  } catch {
    return json({ error: "Sensor service is temporarily unavailable." }, 500);
  }
});
