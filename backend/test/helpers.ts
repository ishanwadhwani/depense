import request from "supertest";
import app from "../src/app";

let ipCounter = 0;

/**
 * A logged-in "browser": keeps cookies between requests. Each one gets its own
 * client IP (via X-Forwarded-For) so per-IP rate limits do not leak between
 * tests.
 */
export type Client = ReturnType<typeof request.agent> & {
  user: { id: string; name: string; email: string };
  ip: string;
};

export function newAgent(ip = nextIp()) {
  const agent = request.agent(app);
  agent.set("X-Forwarded-For", ip);
  return Object.assign(agent, { ip });
}

export function nextIp() {
  ipCounter++;
  return `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter % 250) + 1}`;
}

let userCounter = 0;

export async function signup(
  name = "User",
  password = "Password123!"
): Promise<Client> {
  userCounter++;
  const agent = newAgent();
  const email = `${name.toLowerCase().replace(/\s+/g, "")}${userCounter}@example.test`;
  const res = await agent.post("/auth/signup").send({ name, email, password });
  if (res.status !== 201) {
    throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return Object.assign(agent, { user: res.body.user }) as Client;
}

/** Creates a group owned by `owner` with the given other members. */
export async function makeGroup(owner: Client, others: Client[] = [], name = "Trip") {
  const res = await owner
    .post("/groups")
    .send({ name, members: others.map((o) => o.user.id) });
  if (res.status !== 201) throw new Error(`group failed: ${res.status}`);
  return res.body.id as string;
}

export { app, request };
