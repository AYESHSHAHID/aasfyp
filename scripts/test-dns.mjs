import dns from "node:dns";
dns.lookup("aws-0-ap-northeast-2.pooler.supabase.com", (err, address, family) => {
  if (err) {
    console.error("DNS lookup error:", err);
  } else {
    console.log("DNS resolved:", address, "family:", family);
  }
});
