import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

const serviceVersion = "visionaid-ai-guidance-v2";
const systemPrompt = "You are VisionAid, a careful, concise assistive vision assistant. Describe only what is reasonably visible; never invent objects, text, distances, or certainty. Prioritize immediate hazards, but clearly state uncertainty. You can read visible text and signs. You are not a replacement for a cane, mobility training, or emergency services.";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);

    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return json({ error: "Authentication required." }, 401);

    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) return json({ error: "AI is not configured. Set the OPENAI_API_KEY secret for this Supabase project." }, 503);

    const payload = await request.json();
    const mode = payload?.mode === "analyze" ? "analyze" : "ask";
    const question = typeof payload?.question === "string" ? payload.question.trim().slice(0, 2000) : "";
    const imageData = typeof payload?.imageData === "string" ? payload.imageData : null;
    if (!question && !imageData) return json({ error: "A question or camera frame is required." }, 400);
    if (mode === "analyze" && !imageData) return json({ error: "A camera frame is required for scene analysis." }, 400);
    if (imageData && (!/^data:image\/(jpeg|png|webp);base64,/i.test(imageData) || imageData.length > 5_000_000)) {
      return json({ error: "Camera frame is invalid or too large." }, 400);
    }

    if (mode === "analyze") {
      const prompt = "Analyze this camera frame for an assistive vision user. Return JSON only with: summary (one concise spoken description), objects (array of up to 8 objects, each {label, confidence number 0-1, position left|center|right|unknown, color, shape, hazard boolean}), text (exact legible text such as signs or labels, or empty string), signs (array of short sign/traffic-symbol descriptions). Only include visible items. Do not estimate physical distance. Mark hazard true only for clearly visible immediate hazards; be conservative.";
      const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          max_tokens: 500,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: `${systemPrompt} ${prompt}` },
            { role: "user", content: [{ type: "text", text: "Analyze the current camera view." }, { type: "image_url", image_url: { url: imageData } }] },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!upstream.ok) return json({ error: "The vision AI service could not analyze the image. Check API quota and configuration." }, 502);
      const result = await upstream.json();
      const raw = result?.choices?.[0]?.message?.content;
      if (typeof raw !== "string") return json({ error: "The vision AI returned no analysis." }, 502);
      let analysis;
      try { analysis = JSON.parse(raw); } catch { return json({ error: "The vision AI returned an invalid scene result." }, 502); }
      return json({
        summary: typeof analysis.summary === "string" ? analysis.summary.slice(0, 500) : "Scene analyzed.",
        objects: Array.isArray(analysis.objects) ? analysis.objects.slice(0, 8) : [],
        text: typeof analysis.text === "string" ? analysis.text.slice(0, 1500) : "",
        signs: Array.isArray(analysis.signs) ? analysis.signs.slice(0, 8) : [],
        serviceVersion,
      });
    }

    const inputContent: Array<Record<string, unknown>> = [];
    if (question) inputContent.push({ type: "input_text", text: question });
    if (imageData) inputContent.push({ type: "input_image", image_url: imageData, detail: "low" });
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        instructions: `${systemPrompt} Answer spoken questions clearly and briefly. For requests to search the web or questions needing current information, use the web_search tool and distinguish sourced facts from uncertainty. Never claim to have searched if you did not.`,
        input: [{ role: "user", content: inputContent }],
        tools: [{ type: "web_search" }],
        max_output_tokens: 500,
      }),
      signal: AbortSignal.timeout(35_000),
    });
    if (!upstream.ok) return json({ error: "The AI assistant could not answer. Check API quota and web-search availability." }, 502);
    const result = await upstream.json();
    const answer = typeof result?.output_text === "string" ? result.output_text.trim() : "";
    if (!answer) return json({ error: "The AI returned no answer." }, 502);
    return json({ answer, serviceVersion });
  } catch (error) {
    console.error("ai-guidance failed", error);
    return json({ error: error instanceof Error && error.name === "TimeoutError" ? "AI request timed out. Please try again." : "AI guidance is temporarily unavailable." }, 500);
  }
});
