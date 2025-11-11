import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
  ],
  optimizeDeps: {
    exclude: ["drizzle-orm", "jose"],
  },
  build: {
    rollupOptions: {
      external: [
        "drizzle-orm",
        "drizzle-orm/d1",
        "drizzle-orm/sqlite-core",
        "drizzle-orm/sqlite-core",
        "drizzle-zod",
        "jose",
        "hono",
        "zod",
        "nanoid",
        "bcryptjs",
        "jsonwebtoken",
        "date-fns",
        "csv-parse",
        "csv-stringify",
        "ulidx"
      ],
    },
  },
});
