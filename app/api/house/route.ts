import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { sample, Dish } from "../../menu";
export const dynamic = "force-dynamic";
const reply = (v: unknown, status = 200) =>
  Response.json(v, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (message: string, status = 400) => reply({ message }, status);
const unavailable = () =>
  reply(
    {
      message:
        "Cloudflare D1/R2 bindings are unavailable on this deployment.",
    },
    503,
  );
async function who() {
  const user = await getChatGPTUser();
  const id =
    user?.userId ||
    (process.env.NODE_ENV === "development" ? "local-preview" : "");
  const owner = await env
    .DB!.prepare("SELECT v FROM settings WHERE k='owner'")
    .first<string>("v");
  return { id, admin: !!id && id === owner, setup: !!id && !owner };
}
export async function GET(req: Request) {
  if (!env.DB) return unavailable();
  const db = env.DB!,
    query = new URL(req.url).searchParams,
    file = query.get("photo");
  if (file) {
    if (!/^[0-9a-f-]{36}$/.test(file)) return fail("Missing photo", 404);
    const item = await env.BUCKET!.get(file);
    if (!item) return fail("Missing photo", 404);
    return new Response(item.body, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private,max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const { admin, setup } = await who();
  if (query.has("bookings")) {
    if (!admin) return fail("Sign in as manager", 403);
    const rows = await db
      .prepare("SELECT * FROM bookings ORDER BY rowid DESC LIMIT 200")
      .all<{ id: string; details: string }>();
    return reply(
      rows.results.map((r) => ({ id: r.id, ...JSON.parse(r.details) })),
    );
  }
  const rows = (
    await db.prepare("SELECT * FROM dishes ORDER BY rowid DESC").all<Dish>()
  ).results;
  return reply({
    admin,
    setup,
    menu: rows
      .filter((d) => d.price > 0)
      .concat(sample.filter((d) => !rows.some((r) => r.id === d.id))),
  });
}
const valid = (s: any, n: number) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= n;
export async function POST(req: Request) {
  if (!env.DB || !env.BUCKET) return unavailable();
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Not allowed", 403);
  const body = await req.text();
  if (body.length > 2250000) return fail("Use a smaller image.");
  let d;
  try {
    d = JSON.parse(body);
  } catch {
    return fail("Invalid form");
  }
  if (!d) return fail("Invalid form");
  const db = env.DB!;
  if (d.action === "request") {
    const { name, phone, date, time, guests, area } = d;
    if (
      !valid(name, 60) ||
      !/^\+?\d{7,15}$/.test(String(phone).replaceAll(" ", "")) ||
      !valid(phone, 20) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^((1[2-5])|(1[89])|(2[01])):[03]0$/.test(time) ||
      !/^[1-8]$/.test(guests) ||
      !valid(area, 25)
    )
      return fail("Check your details and phone number.");
    const when = Date.parse(date + "T" + time + ":00+05:30");
    if (!Number.isFinite(when) || when < Date.now())
      return fail("Choose an upcoming date and time.");
    await db
      .prepare("INSERT INTO bookings VALUES(?,?)")
      .bind(
        crypto.randomUUID(),
        JSON.stringify({ name, phone, date, time, guests, area }),
      )
      .run();
    return reply({ ok: true });
  }
  const whoami = await who();
  if (d.action === "claim" && whoami.setup) {
    const r = await db
      .prepare("INSERT OR IGNORE INTO settings VALUES('owner',?)")
      .bind(whoami.id)
      .run();
    return r.meta.changes
      ? reply({ ok: true })
      : fail("Manager already linked.", 409);
  }
  if (!whoami.admin) return fail("Sign in as manager", 403);
  if (d.action === "archive") {
    await db.prepare("DELETE FROM bookings WHERE id=?").bind(d.id).run();
    return reply({ ok: true });
  }
  const id = d.id || crypto.randomUUID(),
    remove = d.action === "remove";
  const original =
    (await db
      .prepare("SELECT * FROM dishes WHERE id=?")
      .bind(id)
      .first<Dish>()) || sample.find((s) => s.id === id);
  if ((d.id && !original) || (original && original.rev !== d.rev))
    return fail("Menu changed. Reopen this dish.", 409);
  if (
    (!remove && d.action !== "save") ||
    !valid(d.name, 55) ||
    !valid(d.details, 150) ||
    !Number.isInteger(d.price) ||
    d.price < 1 ||
    d.price > 99999
  )
    return fail("Check the dish details and price.");
  let photo = original?.photo;
  const upload = !remove && d.upload;
  if (upload) {
    if (
      typeof upload !== "string" ||
      !upload.startsWith("data:image/jpeg;base64,/9j/")
    )
      return fail("Invalid photo.");
    photo = crypto.randomUUID();
    await env.BUCKET!.put(
      photo,
      Uint8Array.from(atob(upload.split(",")[1]), (c) => c.charCodeAt(0)),
    );
  }
  if (!photo) return fail("Please select a photo.");
  const r = await db
    .prepare(
      "INSERT INTO dishes VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, details=excluded.details,price=excluded.price,photo=excluded.photo,rev=excluded.rev WHERE dishes.rev=?",
    )
    .bind(
      id,
      d.name.trim(),
      d.details.trim(),
      remove ? 0 : d.price,
      remove ? "" : photo,
      (original?.rev || 0) + 1,
      original?.rev || 0,
    )
    .run();
  if (!r.meta.changes) return fail("Reopen this item and try again.", 409);
  if ((upload || remove) && original?.photo && original.photo.length === 36)
    await env.BUCKET!.delete(original.photo).catch(() => {});
  return reply({ ok: true });
}
