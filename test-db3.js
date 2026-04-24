const { createClient } = require("@supabase/supabase-js");
const s = createClient("https://ykgbfrpkumlnogjdgqgb.supabase.co", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlrZ2JmcnBrdW1sbm9namRncWdiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM1MzM2MzgsImV4cCI6MjA3OTEwOTYzOH0.0RUq2i39uuwmeGcQ8ySwzz9NZOAUmmt7H51TE411F2M");
async function run() {
  const i = await s.from("Indian_zodiac_match_scores").select("*").limit(1);
  const w = await s.from("western_zodiac_compatibility").select("*").limit(1);
  console.log(JSON.stringify({i, w}, null, 2));
}
run();
