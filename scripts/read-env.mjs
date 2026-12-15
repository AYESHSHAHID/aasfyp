import fs from "node:fs";
const content = fs.readFileSync(".env.local", "utf-8");
for (const line of content.split(/\r?\n/)) {
  if (line.includes("DATABASE_APP_ROLE_URL")) {
    const parts = line.split("=");
    console.log("Key:", parts[0]);
    const val = parts.slice(1).join("=").replace(/^["']|["']$/g, "");
    try {
      const u = new URL(val);
      console.log("Host:", u.hostname);
      console.log("Port:", u.port);
      console.log("User:", u.username);
    } catch (e) {
      console.log("Parse err:", e.message);
    }
  }
}
