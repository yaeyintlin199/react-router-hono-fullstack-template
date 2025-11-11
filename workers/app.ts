import { Hono } from "hono";
import { createRequestHandler } from "react-router";

const app = new Hono();

// Import API routes
import api from "../apps/api/src/index";
app.route("/api", api);

// Forward all other requests to React Router
app.get("*", (c) => {
  const requestHandler = createRequestHandler(
    () => import("virtual:react-router/server-build"),
    import.meta.env.MODE,
  );

  return requestHandler(c.req.raw, {
    cloudflare: { env: c.env, ctx: c.executionCtx },
  });
});

export default app;