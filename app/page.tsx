"use client";
import { useState, useEffect, useRef } from "react";
import { Dish, sample } from "./menu";
const places = ["Dining Room", "Bar", "Terrace", "Window Seats"];
const symbols: Record<string, string> = {
  menu: "M4 3v6a3 3 0 006 0V3M7 3v18M19 21V3q-5 4-5 11h5",
  book: "M3 6h18v15H3zM7 3v5m10-5v5M3 11h18M8 15h1m5 0h1m-7 3h1",
  help: "M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 116 0c0 3-3 2-3 5m0 3v.3",
  full: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  close: "M5 5l14 14m0-14L5 19",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0116 0M15 10a3 3 0 11-6 0 3 3 0 016 0",
  room: "M2 16h20M4 16a8 8 0 0116 0M10 5h4m-2 0v3M4 19h16",
  bar: "M3 4h18l-9 10zM12 14v6m-5 0h10M7 8h10",
  terrace: "M5 17a7 7 0 0114 0M2 17h20M5 20h14M12 3v3M2 8l2 2M22 8l-2 2",
  window: "M4 21V10a8 8 0 0116 0v11zM4 12h16M12 2v19",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 5v1",
  walk: "M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4M12 3v18m-4-4 4 4 4-4M8 7l4-4 4 4",
};
function Icon({ n }: { n: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden
    >
      <path d={symbols[n]} />
    </svg>
  );
}
function Logo() {
  return (
    <div className="logo">
      <svg
        viewBox="0 0 68 43"
        width="54"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
      >
        {Array.from({ length: 19 }, (_, i) => (
          <path
            key={i}
            d="M34 1v17"
            transform={"rotate(" + (i * 10 - 90) + " 34 33)"}
          />
        ))}
        <path d="M1 33h66M9 38h50M20 42h28M23 33a11 11 0 0122 0" />
      </svg>
      <div>
        AMBRA<small>RISTORANTE</small>
      </div>
    </div>
  );
}
function Photo({ photo }: { photo: string }) {
  return (
    <div
      className="photo"
      style={
        photo.length === 1
          ? {
              backgroundImage: "url(/plates.png)",
              backgroundSize: "200% 200%",
              backgroundPosition:
                (+photo % 2) * 100 + "% " + Math.floor(+photo / 2) * 100 + "%",
            }
          : {
              backgroundImage:
                "url(" +
                (photo.startsWith("data:")
                  ? photo
                  : "/api/house?photo=" + photo) +
                ")",
            }
      }
    />
  );
}
type Engine = {
  go: (i: number) => void;
  move: (a: number, b: number) => void;
  pause: (p: boolean) => void;
  destroy: () => void;
};
const blank = { id: "", price: 0, name: "", details: "", photo: "", rev: 0 };
const api = "/api/house";
const titles: Record<string, string> = {
  menu: "Our menu",
  book: "Reserve a table",
  guide: "Take a walk",
  owner: "Link your account",
  admin: "Restaurant menu",
  requests: "Table requests",
  sent: "Request received",
  remove: "Remove dish?",
};
export default function Page() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<Engine | null>(null),
    dialog = useRef<HTMLDialogElement>(null),
    counter = useRef(0);
  const [place, setPlace] = useState(0),
    [panel, P] = useState(""),
    [err, E] = useState(""),
    [busy, L] = useState(false),
    [loaded, Ready] = useState(false),
    [failed, Fail] = useState(false),
    [offline, O] = useState(false),
    [admin, A] = useState(false),
    [setup, U] = useState(false),
    [menu, M] = useState(sample),
    [edit, D] = useState<Dish>(blank),
    [requests, B] = useState<any[]>([]),
    [upload, F] = useState(""),
    [full, H] = useState(false);
  function open(p: string) {
    E("");
    P(p);
  }
  async function refresh() {
    const n = ++counter.current;
    try {
      const r = await fetch(api, { cache: "no-store" });
      if (!r.ok) throw Error();
      const data: any = await r.json();
      if (n !== counter.current) return;
      M(data.menu);
      A(data.admin);
      U(data.setup);
      O(false);
    } catch {
      O(true);
    }
  }
  async function bookings() {
    try {
      const r = await fetch(api + "?bookings");
      if (!r.ok) throw Error();
      B(await r.json());
    } catch {
      E("Could not load requests.");
    }
  }
  useEffect(() => {
    let cancelled = false;

    import("./tour.js")
      .then((mod) => {
        if (cancelled) return;
        engine.current = mod.tour(canvas.current, setPlace, open);
        engine.current?.pause(!!dialog.current?.open);
        Ready(true);
      })
      .catch((e) => {
        console.error(e);
        Fail(true);
      });
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 5000);
    const resized = () => H(!!document.fullscreenElement);
    window.addEventListener("focus", refresh);
    document.addEventListener("fullscreenchange", resized);
    return () => {
      cancelled = true;
      engine.current?.destroy();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("fullscreenchange", resized);
    };
  }, []);
  useEffect(() => {
    engine.current?.pause(!!panel);
    if (panel) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
    if (panel === "requests") bookings();
  }, [panel]);
  async function send(action: string, data: any, next: string) {
    if (busy) return;
    L(true);
    E("");
    try {
      const r = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, action }),
      });
      if (!r.ok) {
        const v: any = await r.json();
        E(v.message || "Please try again.");
        return;
      }
      if (action === "archive") await bookings();
      await refresh();
      open(next);
    } catch {
      E("Connection interrupted. Please check before retrying.");
    } finally {
      L(false);
    }
  }
  async function image(file?: File) {
    if (!file) return;
    L(true);
    E("");
    try {
      if (file.size > 16000000) throw Error();
      const pic = await createImageBitmap(file),
        c = document.createElement("canvas"),
        s = Math.min(1, 1080 / Math.max(pic.width, pic.height));
      c.width = pic.width * s;
      c.height = pic.height * s;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#f9edda";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(pic, 0, 0, c.width, c.height);
      pic.close();
      F(c.toDataURL("image/jpeg", 0.82));
    } catch {
      E("Choose a JPG, PNG or WebP under 16 MB.");
    } finally {
      L(false);
    }
  }
  function manage(d: Dish) {
    D(d);
    F("");
    open("edit");
  }
  const adminPanel = ["admin", "edit", "requests", "owner", "remove"].includes(
    panel,
  );
  return (
    <main>
      <canvas
        ref={canvas}
        aria-label="3D restaurant. Drag to look around. Click the floor or use WASD to walk."
      />
      {!loaded && (
        <div className="load">
          <Logo />
          {failed ? (
            <p>
              3D needs WebGL 2. Enable hardware acceleration and reload, or
              browse the menu and request a table here.
            </p>
          ) : (
            <span>Opening the dining room…</span>
          )}
        </div>
      )}
      <header>
        <Logo />
        <div className="actions">
          <button className="frost" onClick={() => open("menu")}>
            <Icon n="menu" />
            Menu
          </button>
          <button className="gold" onClick={() => open("book")}>
            <Icon n="book" />
            Reserve a table
          </button>
        </div>
      </header>
      {loaded && (
        <>
          <div
            className="pad"
            aria-label="Walk"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              steer(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) steer(e);
            }}
            onLostPointerCapture={(e) => {
              engine.current?.move(0, 0);
              e.currentTarget.style.removeProperty("--pos");
            }}
          >
            <i>
              <Icon n="walk" />
            </i>
          </div>
          <footer>
            <div className="location">
              <small>
                <Icon n="pin" />
                Now exploring
              </small>
              <h1 key={place}>{places[place]}</h1>
            </div>
            <div className="dock">
              <p>
                Drag to look around <span>·</span> Tap the floor to walk
              </p>
              <nav className="frost">
                {places.map((s, i) => (
                  <button
                    key={s}
                    aria-pressed={place === i}
                    onClick={() => engine.current?.go(i)}
                  >
                    <Icon n={["room", "bar", "terrace", "window"][i]} />
                    {s}
                  </button>
                ))}
              </nav>
            </div>
            <div className="tools">
              <button
                aria-label="Tour guide"
                title="Tour guide"
                className="frost"
                onClick={() => open("guide")}
              >
                <Icon n="help" />
              </button>
              <button
                aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                title="Fullscreen"
                className="frost expand"
                onClick={async () => {
                  try {
                    if (document.fullscreenElement)
                      await document.exitFullscreen();
                    else await document.documentElement.requestFullscreen();
                  } catch {
                    open("guide");
                    E("Fullscreen is unavailable in this browser.");
                  }
                }}
              >
                <Icon n="full" />
              </button>
            </div>
          </footer>
        </>
      )}
      {(setup || admin) && (
        <button
          className="manager"
          onClick={() => open(admin ? "admin" : "owner")}
        >
          <Icon n="lock" />
          Admin
        </button>
      )}
      <dialog
        ref={dialog}
        className={panel}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) open("");
        }}
      >
        <section>
          <button
            className="exit"
            aria-label="Close"
            disabled={busy}
            onClick={() => open("")}
          >
            <Icon n="close" />
          </button>
          <small>
            Ambra &nbsp; / &nbsp; {adminPanel ? "Management" : "Ristorante"}
          </small>
          <h2>
            {panel === "edit"
              ? edit.id
                ? "Edit dish"
                : "New dish"
              : titles[panel]}
          </h2>
          {offline && <p>Live menu unavailable. Reconnecting…</p>}
          {panel === "guide" && (
            <>
              <p>
                Drag across the room to look in any direction. Tap a spot on the
                floor to walk there, or choose an area below.
              </p>
              <p>
                On a keyboard, use W A S D to move and the left and right arrow
                keys to turn. On touchscreens, use the round walking control.
              </p>
              <button
                className="primary"
                onClick={() => {
                  engine.current?.go(0);
                  open("");
                }}
              >
                Return to the entrance
              </button>
            </>
          )}
          {panel === "menu" && (
            <>
              <div className="grid">
                {menu.map((d) => (
                  <article key={d.id}>
                    <Photo photo={d.photo} />
                    <h3>
                      {d.name}
                      <b>₹{d.price}</b>
                    </h3>
                    <p>{d.details}</p>
                  </article>
                ))}
              </div>
              <button className="primary" onClick={() => open("book")}>
                Reserve a table
              </button>
            </>
          )}
          {panel === "book" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(
                  "request",
                  Object.fromEntries(new FormData(e.currentTarget)),
                  "sent",
                );
              }}
            >
              <label>
                Name
                <input
                  name="name"
                  required
                  maxLength={60}
                  autoComplete="name"
                />
              </label>
              <label>
                Phone
                <input
                  type="tel"
                  name="phone"
                  required
                  maxLength={20}
                  pattern="[+]?[0-9 ]{7,19}"
                  autoComplete="tel"
                />
              </label>
              <div className="pair">
                <label>
                  Date
                  <input
                    required
                    type="date"
                    name="date"
                    min={new Date(Date.now() + 19800000)
                      .toISOString()
                      .slice(0, 10)}
                  />
                </label>
                <label>
                  Time (IST)
                  <select name="time" defaultValue="19:30">
                    {[12, 13, 14, 15, 18, 19, 20, 21].flatMap((h) =>
                      ["00", "30"].map((m) => (
                        <option key={h + m}>
                          {h}:{m}
                        </option>
                      )),
                    )}
                  </select>
                </label>
              </div>
              <div className="pair">
                <label>
                  Guests
                  <select name="guests" defaultValue="2">
                    {Array.from({ length: 8 }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Preferred area
                  <select name="area" defaultValue={places[place]}>
                    {places.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </label>
              </div>
              <p>Requests are subject to confirmation by the restaurant.</p>
              <button disabled={busy} className="primary">
                Request a table
              </button>
            </form>
          )}
          {panel === "sent" && (
            <p>
              Your table request has been saved. The restaurant still needs to
              confirm availability.
            </p>
          )}
          {panel === "owner" && (
            <>
              <p>
                Link your signed-in account to manage the menu and view
                reservation requests. Complete this step before sharing the
                site.
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={() => send("claim", {}, "admin")}
              >
                Link my account
              </button>
            </>
          )}
          {["admin", "requests"].includes(panel) && (
            <div className="tabs">
              <button onClick={() => open("admin")}>Dishes</button>
              <button onClick={() => open("requests")}>Requests</button>
              <button className="gold" onClick={() => manage(blank)}>
                + Add dish
              </button>
            </div>
          )}
          {panel === "admin" &&
            menu.map((d) => (
              <div className="row" key={d.id}>
                <Photo photo={d.photo} />
                <div>
                  {d.name}
                  <br />₹{d.price}
                </div>
                <button onClick={() => manage(d)}>Edit</button>
                <button
                  onClick={() => {
                    D(d);
                    open("remove");
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          {panel === "requests" &&
            (requests.length ? (
              requests.map((d) => (
                <div className="row" key={d.id}>
                  <div>
                    {d.name} · {d.phone}
                    <br />
                    {d.date} · {d.time} IST
                    <br />
                    {d.area} · Party of {d.guests}
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Delete this request?"))
                        send("archive", { id: d.id }, "requests");
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))
            ) : (
              <p>No table requests.</p>
            ))}
          {["admin", "menu"].includes(panel) && !menu.length && (
            <p>The menu is currently empty.</p>
          )}
          {panel === "remove" && (
            <>
              <p>Remove {edit.name} from the guest menu?</p>
              <button onClick={() => open("admin")}>Cancel</button>
              <button
                disabled={busy}
                className="gold"
                onClick={() => send("remove", edit, "admin")}
              >
                Remove dish
              </button>
            </>
          )}
          {panel === "edit" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send("save", { ...edit, upload }, "admin");
              }}
            >
              <label>
                Dish name
                <input
                  required
                  maxLength={55}
                  value={edit.name}
                  onChange={(e) => D({ ...edit, name: e.target.value })}
                />
              </label>
              <label>
                Price in ₹
                <input
                  type="number"
                  required
                  min="1"
                  max="99999"
                  value={edit.price || ""}
                  onChange={(e) => D({ ...edit, price: +e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  required
                  maxLength={150}
                  value={edit.details}
                  onChange={(e) => D({ ...edit, details: e.target.value })}
                />
              </label>
              {(upload || edit.photo) && <Photo photo={upload || edit.photo} />}
              <label>
                Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => image(e.target.files?.[0])}
                />
              </label>
              <button
                disabled={busy || (!upload && !edit.photo)}
                className="primary"
              >
                Save to menu
              </button>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </section>
      </dialog>
    </main>
  );
  function steer(e: React.PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - b.left - b.width / 2) / 30,
      y = (e.clientY - b.top - b.height / 2) / 30,
      s = Math.max(1, Math.hypot(x, y));
    engine.current?.move(x / s, -y / s);
    e.currentTarget.style.setProperty(
      "--pos",
      "translate(" + (21 * x) / s + "px," + (21 * y) / s + "px)",
    );
  }
}
