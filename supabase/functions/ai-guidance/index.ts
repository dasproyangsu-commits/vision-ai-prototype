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

const serviceVersion = "visionaid-ai-guidance-v1";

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

    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) return json({ error: "AI guidance is not configured yet." }, 503);

    const payload = await request.json();
    const question = typeof payload.question === "string" ? payload.question.trim().slice(0, 2000) : "";
    const imageData = typeof payload.imageData === "string" ? payload.imageData : null;
    if (!question && !imageData) return json({ error: "A question or camera frame is required." }, 400);
    if (imageData && (!imageData.startsWith("data:image/") || imageData.length > 6_000_000)) {
      return json({ error: "Camera frame is invalid or too large." }, 400);
    }

    const content: Array<Record<string, string>> = [];
    if (question) content.push({ type: "text", text: question });
    if (imageData) content.push({ type: "image_url", image_url: imageData });

    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          {
            role: "system",
            content: "You are VISIONAID-AI, a concise safety assistant for a blind user. Describe visible objects, hazards, relative position, color, shape, approximate size, and useful next action. Never claim certainty when the image is unclear. Speak in short sentences suitable for text-to-speech.",
          },
          { role: "user", content },
        ],
      }),
    });

    if (!upstream.ok) return json({ error: "The AI guidance service could not answer right now." }, 502);
    const result = await upstream.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return json({ error: "The AI returned no guidance." }, 502);
    return json({ answer: answer.trim(), serviceVersion });
  } catch {
    return json({ error: "AI guidance is temporarily unavailable." }, 500);
  }
});
