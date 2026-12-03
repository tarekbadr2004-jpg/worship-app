import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  const { record } = await req.json();
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!, Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);
  const { data: from } = await sb.from("profiles").select("name").eq("id", record.from_user).single();
  const { data: subs } = await sb.from("push_subs").select("endpoint,sub").eq("user_id", record.to_user);
  const payload = JSON.stringify({ title: "تذكير بالعبادة", body: `${from?.name || "شريكك"} بتفكّرك: ${record.item}` });
  await Promise.all((subs || []).map(async (s) => {
    try { await webpush.sendNotification(s.sub, payload); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); }
  }));
  return new Response("ok");
});
