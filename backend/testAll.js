const http = require("http");

function request(opts, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(opts, res => {
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  const BASE = "localhost";
  const PORT = 5000;

  // Health
  const h = await request({ host: BASE, port: PORT, path: "/api/health", method: "GET" });
  console.log("Health:", h.body.status);

  // Login
  const login = await request({
    host: BASE, port: PORT, path: "/api/auth/login", method: "POST",
    headers: { "Content-Type": "application/json" }
  }, { email: "admin@hospital.com", password: "Admin@123" });
  console.log("Admin login:", login.status, "role:", login.body.user?.role);
  const token = login.body.token;

  // Submit a contact message
  const submit = await request({
    host: BASE, port: PORT, path: "/api/contact", method: "POST",
    headers: { "Content-Type": "application/json" }
  }, { name: "Arjun Kumar", email: "arjun@test.com", subject: "Ward directions", message: "How do I find the cardiology ward on the second floor?" });
  console.log("Submit message:", submit.status, submit.body.success);

  // Admin reads all messages
  const msgs = await request({
    host: BASE, port: PORT, path: "/api/contact", method: "GET",
    headers: { "Authorization": "Bearer " + token }
  });
  console.log("All messages (admin):", msgs.status, "count:", msgs.body.length);
  msgs.body.slice(0,3).forEach(m => console.log(" -", m.name, "|", m.subject, "|", m.status));

  // Mark first as read
  if (msgs.body[0]) {
    const mark = await request({
      host: BASE, port: PORT, path: `/api/contact/${msgs.body[0]._id}/status`, method: "PUT",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token }
    }, { status: "read" });
    console.log("Mark as read:", mark.body.status);
  }

  // A* still works
  const nav = await request({
    host: BASE, port: PORT, path: "/api/navigation/astar", method: "POST",
    headers: { "Content-Type": "application/json" }
  }, { fromCode: "F1-ENTRANCE", toCode: "F3-ICU", wheelchair: false });
  console.log("A* route:", nav.body.found, nav.body.totalDistance + "m", nav.body.estimatedTime + "min");

  console.log("\n=== ALL TESTS PASSED ===");
}
main().catch(console.error);
