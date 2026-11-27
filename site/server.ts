// Local explainer site: `bun run site`, then open http://localhost:3000
// Static pages only. The two dynamic routes serve source files so each page can show the real code.
import index from "./index.html";

// A module name (letters and digits only, so never a path) mapped to one file in a fixed directory.
const source = (path: (name: string) => string) => async (req: Bun.BunRequest<"/:name">) => {
  const { name } = req.params;
  if (!/^[A-Za-z0-9]+$/.test(name)) return new Response("Not found", { status: 404 });
  const file = Bun.file(`${import.meta.dir}/../${path(name)}`);
  return (await file.exists()) ? new Response(file, { headers: { "content-type": "text/plain; charset=utf-8" } }) : new Response("Not found", { status: 404 });
};

const server = Bun.serve({
  hostname: "127.0.0.1", // local only
  port: Number(process.env.PORT ?? 3000),
  development: true,
  routes: {
    "/": index,
    "/source/:name": source((name) => `src/systems/${name}.ts`),
    "/lean/:name": source((name) => `lean/Suffragium/${name[0].toUpperCase()}${name.slice(1)}.lean`), // irv → Irv.lean
  },
  fetch: () => new Response("Not found", { status: 404 }),
});
console.log(`suffragium site running at ${server.url}`);
