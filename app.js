"use strict";
const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  num = (v, d = 0) => (Number.isFinite(+v) ? +v : d),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  fmt = (v, d = 2) =>
    Number.isFinite(v)
      ? v.toLocaleString(undefined, { maximumFractionDigits: d })
      : "—",
  uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    Math.random().toString(36).slice(2) + Date.now();
const TYPES = {
  control: "#8fa9c8",
  operator: "#ffbd72",
  motion: "#79aaff",
  process: "#46d3b0",
  vision: "#b5a0ff",
  io: "#69cddd",
  wait: "#ed9ca7",
  logic: "#c9cbdf",
  custom: "#a8bbcf",
};
const groups = [
  [
    "Control / startup",
    "control",
    [
      "Power on",
      "Application / PLC start",
      "Initialize hardware",
      "Initialize software",
      "Standby / ready",
      "Load recipe",
      "Shutdown",
    ],
  ],
  [
    "Operator",
    "operator",
    [
      "Load material",
      "Unload material",
      "Press start",
      "Acknowledge message",
      "Enter data",
      "Scan barcode",
      "Manual alignment",
      "Visual inspection",
      "Clean fixture",
      "Replace consumables",
      "Walk / transfer",
      "Clear fault",
    ],
  ],
  [
    "Motion",
    "motion",
    [
      "Home axis",
      "Absolute move",
      "Relative move",
      "Coordinated move",
      "Process motion",
      "Wait for motion",
      "Settling time",
    ],
  ],
  [
    "Process",
    "process",
    [
      "Laser process",
      "Machine / cut",
      "Dispense",
      "Assemble",
      "Clamp / unclamp",
      "Custom process",
    ],
  ],
  [
    "Vision / quality",
    "vision",
    [
      "Acquire image",
      "Process image",
      "Measure / inspect",
      "Pass / fail review",
    ],
  ],
  [
    "Communication / I/O",
    "io",
    [
      "PLC handshake",
      "MES request",
      "Database operation",
      "Device communication",
      "Set / read I/O",
    ],
  ],
  [
    "Timing / logic",
    "wait",
    [
      "Fixed delay",
      "Wait for operator",
      "Wait for equipment",
      "Fault recovery",
      "Maintenance",
    ],
  ],
  [
    "Synchronization",
    "logic",
    [
      "Start parallel work",
      "Signal event",
      "Wait for event",
      "Join / synchronize",
    ],
  ],
  ["Other", "custom", ["Custom action"]],
];
const phases = [
  ["startup", "Startup"],
  ["setup", "Preparation"],
  ["cycle", "Production cycle"],
  ["changeover", "Changeover"],
  ["shutdown", "Shutdown"],
];
const laneTypes = [
  "Control / software",
  "Operator",
  "Motion / hardware",
  "Process / hardware",
  "Vision / inspection",
  "Communication",
  "Custom",
];
const laneColor = (t) =>
  t === "Operator"
    ? TYPES.operator
    : t.includes("Motion")
      ? TYPES.motion
      : t.includes("Vision")
        ? TYPES.vision
        : t.includes("Process")
          ? TYPES.process
          : t === "Communication"
            ? TYPES.io
            : TYPES.control;
const W = 206,
  NW = 172,
  NH = 70;
let phase = null,
  showSettings = false,
  view = "design",
  selected = null,
  pending = null,
  drag = null,
  result = null,
  baseline = null,
  dirty = true,
  filter = "",
  timelineScope = "cycle";
function blank() {
  return {
    version: 1,
    name: "Untitled machine",
    lanes: [{ id: "main", name: "Main control", type: "Control / software" }],
    resources: [],
    stages: [],
    nodes: [],
    edges: [],
    settings: {
      cycles: 100,
      parts: 1,
      hours: 16,
      days: 250,
      availability: 100,
      yield: 100,
      margin: 0,
      changeEvery: 0,
    },
    baseline: null,
  };
}
function makeNode(id, name, kind, lane, phase, y, d, resources = []) {
  return {
    id,
    name,
    kind,
    lane,
    phase,
    y,
    duration: d,
    frequency: 1,
    offset: 0,
    resources,
    mode: "measured",
    distance: 100,
    velocity: 100,
    accel: 500,
    decel: 500,
    settle: 0,
    notes: "",
  };
}
function example() {
  let m = blank();
  m.name = "Example · Laser processing cell";
  m.lanes = [
    { id: "op", name: "Operator 1", type: "Operator" },
    { id: "main", name: "Main control", type: "Control / software" },
    { id: "motion", name: "Motion thread", type: "Motion / hardware" },
    { id: "vision", name: "Vision thread", type: "Vision / inspection" },
  ];
  m.resources = [
    { id: "fixture", name: "Fixture A" },
    { id: "xy", name: "XY axes" },
    { id: "laser", name: "Laser" },
    { id: "cam", name: "Camera" },
  ];
  let add = (...a) => m.nodes.push(makeNode(...a));
  add("pwr", "Power on", "control", "main", "startup", 82, 2);
  add("app", "Application start", "control", "main", "startup", 178, 5);
  add("hw", "Initialize hardware", "control", "motion", "startup", 278, 12, [
    "xy",
  ]);
  add("sw", "Initialize software", "control", "main", "startup", 278, 4);
  add("ready", "Standby / ready", "control", "main", "startup", 390, 0);
  add("recipe", "Load recipe", "control", "main", "setup", 82, 4);
  add("load", "Load material", "operator", "op", "cycle", 84, 5, ["fixture"]);
  add("start", "Press start", "operator", "op", "cycle", 186, 1);
  add("check", "Validate inputs", "control", "main", "cycle", 285, 0.2);
  add(
    "move",
    "Move to process position",
    "motion",
    "motion",
    "cycle",
    385,
    1.5,
    ["xy"],
  );
  add("image", "Acquire image", "vision", "vision", "cycle", 385, 0.5, ["cam"]);
  add("inspect", "Process image", "vision", "vision", "cycle", 485, 1.5);
  add("join", "Join / synchronize", "logic", "main", "cycle", 585, 0);
  add("cut", "Laser process", "process", "motion", "cycle", 685, 8, [
    "xy",
    "laser",
    "fixture",
  ]);
  add("done", "Cycle complete", "control", "main", "cycle", 785, 0.1);
  add("unload", "Unload material", "operator", "op", "cycle", 885, 4, [
    "fixture",
  ]);
  add("clean", "Clean fixture", "operator", "op", "cycle", 985, 15, [
    "fixture",
  ]);
  m.nodes.find((n) => n.id === "clean").frequency = 10;
  add("change", "Change tooling", "operator", "op", "changeover", 82, 60, [
    "fixture",
  ]);
  add("stop", "Shutdown", "control", "main", "shutdown", 82, 3);
  m.edges = [
    ["pwr", "app"],
    ["app", "hw"],
    ["app", "sw"],
    ["hw", "ready"],
    ["sw", "ready"],
    ["load", "start"],
    ["start", "check"],
    ["check", "move"],
    ["check", "image"],
    ["image", "inspect"],
    ["inspect", "join"],
    ["move", "join"],
    ["join", "cut"],
    ["cut", "done"],
    ["done", "unload"],
    ["unload", "clean"],
  ].map(([from, to]) => ({ from, to }));
  let defs = [
    ["power", "Power on", "startup", ["pwr"]],
    ["init", "Initialize machine", "startup", ["app", "hw", "sw", "ready"]],
    ["recipeStage", "Prepare production", "setup", ["recipe"]],
    ["loadStage", "Load & start", "cycle", ["load", "start", "check"]],
    [
      "processStage",
      "Process & inspect",
      "cycle",
      ["move", "image", "inspect", "join", "cut", "done"],
    ],
    ["unloadStage", "Unload & clean", "cycle", ["unload", "clean"]],
    ["changeStage", "Change tooling", "changeover", ["change"]],
    ["stopStage", "Shutdown", "shutdown", ["stop"]],
  ];
  m.stages = defs.map(([id, name, category]) => ({
    id,
    name,
    category,
    duration: 0,
    notes: "",
  }));
  for (let [id, name, category, ids] of defs) {
    let ns = m.nodes.filter((n) => ids.includes(n.id)),
      minY = Math.min(...ns.map((n) => n.y));
    ns.forEach((n) => {
      n.stage = id;
      n.y = n.y - minY + 82;
    });
  }
  m.edges = m.edges.filter(
    (e) =>
      m.nodes.find((n) => n.id === e.from).stage ===
      m.nodes.find((n) => n.id === e.to).stage,
  );
  return m;
}
function normalize(raw) {
  if (
    !raw ||
    raw.version !== 1 ||
    !Array.isArray(raw.lanes) ||
    !Array.isArray(raw.nodes) ||
    !Array.isArray(raw.edges) ||
    !Array.isArray(raw.resources) ||
    !raw.lanes.length
  )
    throw Error("Invalid OFFTAIL project format");
  if (
    raw.nodes.length > 500 ||
    raw.lanes.length > 40 ||
    raw.resources.length > 200
  )
    throw Error(
      "Project exceeds prototype limits (500 operations, 40 lanes, 200 resources).",
    );
  let m = blank();
  m.name = String(raw.name || m.name);
  m.lanes = raw.lanes.map((l) => ({
    id: String(l.id),
    name: String(l.name || "Lane"),
    type: laneTypes.includes(l.type) ? l.type : "Custom",
  }));
  m.resources = raw.resources.map((r) => ({
    id: String(r.id),
    name: String(r.name || "Resource"),
  }));
  let ls = new Set(m.lanes.map((l) => l.id)),
    rs = new Set(m.resources.map((r) => r.id));
  m.nodes = raw.nodes.map((n) => {
    if (!ls.has(n.lane) || !phases.some((p) => p[0] === n.phase))
      throw Error("Operation has an invalid lane or phase");
    let d = makeNode(
      String(n.id),
      String(n.name || "Action"),
      TYPES[n.kind] ? n.kind : "custom",
      n.lane,
      n.phase,
      clamp(num(n.y, 80), 65, 50000),
      Math.max(0, num(n.duration)),
    );
    for (let k of [
      "duration",
      "distance",
      "velocity",
      "accel",
      "decel",
      "settle",
    ])
      d[k] = clamp(num(n[k], d[k]), 0, 1e9);
    d.frequency = clamp(Math.floor(num(n.frequency, 1)), 1, 100000);
    d.offset = clamp(Math.floor(num(n.offset)), 0, d.frequency - 1);
    d.resources = Array.isArray(n.resources)
      ? n.resources.filter((r) => rs.has(r))
      : [];
    d.stage = String(n.stage || n.phase);
    d.notes = String(n.notes || "");
    d.mode = n.mode === "calculated" ? "calculated" : "measured";
    return d;
  });
  let ids = new Set(m.nodes.map((n) => n.id));
  if (
    ids.size !== m.nodes.length ||
    ls.size !== m.lanes.length ||
    rs.size !== m.resources.length
  )
    throw Error("Duplicate IDs");
  m.edges = raw.edges
    .filter(
      (e) =>
        ids.has(e.from) &&
        ids.has(e.to) &&
        e.from !== e.to &&
        m.nodes.find((n) => n.id === e.from).phase ===
          m.nodes.find((n) => n.id === e.to).phase,
    )
    .map((e) => ({ from: e.from, to: e.to }));
  m.settings = { ...m.settings, ...raw.settings };
  for (let k of [
    "cycles",
    "parts",
    "hours",
    "days",
    "availability",
    "yield",
    "margin",
    "changeEvery",
  ])
    m.settings[k] = num(m.settings[k], blank().settings[k]);
  m.settings.cycles = clamp(Math.round(m.settings.cycles), 1, 2000);
  m.settings.parts = clamp(Math.round(m.settings.parts), 1, 100000);
  m.settings.hours = clamp(m.settings.hours, 0, 24);
  m.settings.days = clamp(m.settings.days, 0, 366);
  m.settings.availability = clamp(m.settings.availability, 0, 100);
  m.settings.yield = clamp(m.settings.yield, 0, 100);
  m.settings.margin = Math.max(0, m.settings.margin);
  m.settings.changeEvery = clamp(Math.round(m.settings.changeEvery), 0, 2000);
  delete m.settings.timing;
  delete m.settings.seed;
  m.baseline =
    raw.baseline && Number.isFinite(raw.baseline.avg) ? raw.baseline : null;
  let rawStages = Array.isArray(raw.stages)
    ? raw.stages
    : phases
        .filter(([id]) => m.nodes.some((n) => n.phase === id))
        .map(([id, name]) => ({ id, name, category: id, duration: 0 }));
  m.stages = rawStages.map((t) => ({
    id: String(t.id),
    name: String(t.name || "Step"),
    category: phases.some(([p]) => p === t.category) ? t.category : "cycle",
    duration: clamp(num(t.duration), 0, 1e9),
    notes: String(t.notes || ""),
  }));
  if (
    new Set(m.stages.map((t) => t.id)).size !== m.stages.length ||
    m.stages.length > 100
  )
    throw Error("Invalid major steps");
  for (let n of m.nodes) {
    let t = m.stages.find((t) => t.id === n.stage);
    if (!t) throw Error("Operation has no valid major step");
    n.phase = t.category;
  }
  m.edges = m.edges.filter(
    (e) =>
      m.nodes.find((n) => n.id === e.from).stage ===
      m.nodes.find((n) => n.id === e.to).stage,
  );
  return m;
}
let model;
try {
  model = normalize(
    JSON.parse(
      localStorage.getItem("offtail-machine-v3") ||
        localStorage.getItem("offtail-machine-v2"),
    ),
  );
} catch {
  model = example();
}
baseline = model.baseline;
function save() {
  try {
    model.baseline = baseline;
    localStorage.setItem("offtail-machine-v3", JSON.stringify(model));
    $("saveStatus").textContent = "Saved in this browser";
  } catch {
    $("saveStatus").textContent = "Local storage unavailable";
  }
}
function changed() {
  dirty = true;
  result = null;
  save();
  renderMetrics();
  if (view === "timeline" || view === "analysis") renderView();
}
function toast(t) {
  $("toast").textContent = t;
  $("toast").hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("toast").hidden = true), 3000);
}
function moveTime(n) {
  const d = n.distance,
    v = n.velocity,
    a = n.accel,
    b = n.decel;
  if (d === 0) return n.settle;
  if (v <= 0 || a <= 0 || b <= 0) return NaN;
  let peak = Math.min(v, Math.sqrt((2 * d) / (1 / a + 1 / b))),
    r = peak / a + peak / b,
    cruise = Math.max(0, d - 0.5 * peak * peak * (1 / a + 1 / b)) / peak;
  return r + cruise + n.settle;
}
function duration(n) {
  return n.mode === "calculated" ? moveTime(n) : Math.max(0, n.duration);
}
function nodesIn(p = phase) {
  return model.nodes.filter((n) => n.stage === p);
}
const stageBy = (id) => model.stages.find((t) => t.id === id),
  stageCategory = () => stageBy(phase)?.category;
function orderedStages() {
  return phases.flatMap(([category]) =>
    model.stages.filter((t) => t.category === category),
  );
}
function topology(p) {
  let ns = [],
    links = [],
    prev = [];
  for (let t of model.stages.filter((t) => t.category === p)) {
    let part = nodesIn(t.id);
    if (!part.length) {
      let n = makeNode(
        "summary:" + t.id,
        t.name,
        "custom",
        model.lanes[0].id,
        p,
        80,
        t.duration,
      );
      n.stage = t.id;
      n.summary = true;
      part = [n];
    }
    let ids = new Set(part.map((n) => n.id));
    links.push(...model.edges.filter((e) => ids.has(e.from) && ids.has(e.to)));
    for (let a of prev)
      for (let b of part) links.push({ from: a.id, to: b.id });
    ns.push(...part);
    prev = part;
  }
  let deps = new Map(ns.map((n) => [n.id, []])),
    outs = new Map(ns.map((n) => [n.id, []]));
  for (let e of links)
    if (!deps.get(e.to).includes(e.from)) {
      deps.get(e.to).push(e.from);
      outs.get(e.from).push(e.to);
    }
  return { ns, deps, outs };
}
// Deterministic resource-constrained list scheduling. Each lane is a unit-capacity executor.
function schedule(p, cycleIndex = 1) {
  let { ns, deps, outs } = topology(p),
    left = new Set(ns.map((n) => n.id)),
    done = new Map(),
    avail = new Map(),
    last = new Map(),
    rows = [],
    usage = {},
    nodes = new Map(ns.map((n) => [n.id, n])),
    durations = new Map(ns.map((n) => [n.id, duration(n)]));
  while (left.size) {
    let options = [];
    for (let id of left) {
      let n = nodes.get(id),
        ds = deps.get(id);
      if (ds.some((x) => !done.has(x))) continue;
      let skip =
          p === "cycle" &&
          n.frequency > 1 &&
          (cycleIndex + n.offset) % n.frequency !== 0,
        d = skip ? 0 : durations.get(id);
      if (!Number.isFinite(d))
        throw Error("Invalid motion settings: " + n.name);
      let keys =
          skip || n.summary
            ? []
            : ["lane:" + n.lane, ...n.resources.map((x) => "res:" + x)],
        depTime = 0,
        pred = null;
      for (let dep of ds) {
        let r = done.get(dep);
        if (r.end >= depTime) {
          depTime = r.end;
          pred = dep;
        }
      }
      let start = depTime;
      for (let key of keys) {
        if ((avail.get(key) || 0) > start) {
          start = avail.get(key);
          pred = last.get(key);
        }
      }
      options.push({
        id,
        n,
        start,
        end: start + d,
        d,
        depTime,
        pred,
        keys,
        skip,
      });
    }
    if (!options.length)
      throw Error(
        "Circular dependency in " +
          phases.find((x) => x[0] === p)[1] +
          ". Use phases for repetition, not backward connections.",
      );
    options.sort(
      (a, b) => a.start - b.start || a.n.y - b.n.y || a.id.localeCompare(b.id),
    );
    let r = options[0];
    left.delete(r.id);
    done.set(r.id, r);
    rows.push(r);
    for (let key of r.keys) {
      avail.set(key, r.end);
      last.set(key, r.id);
      usage[key] = (usage[key] || 0) + r.d;
    }
  }
  let end = rows.reduce((a, b) => (b.end >= a.end ? b : a), {
      end: 0,
      id: null,
    }),
    critical = new Set();
  let cur = end;
  while (cur?.id && !critical.has(cur.id)) {
    critical.add(cur.id);
    cur = done.get(cur.pred);
  }
  return { phase: p, time: end.end, rows, usage, critical };
}
function simulate() {
  let s = model.settings;
  let startup = schedule("startup", 1),
    setup = schedule("setup", 1),
    shutdown = schedule("shutdown", 1),
    change = schedule("changeover", 1),
    runs = [],
    totalCycle = 0,
    usage = {},
    stepTotals = {},
    changes = 0;
  for (let i = 1; i <= s.cycles; i++) {
    let r = schedule("cycle", i);
    runs.push(r);
    totalCycle += r.time;
    for (let [k, v] of Object.entries(r.usage)) usage[k] = (usage[k] || 0) + v;
    for (let row of r.rows) {
      if (row.skip) continue;
      let x = (stepTotals[row.id] ??= {
        name: row.n.name,
        d: 0,
        wait: 0,
        count: 0,
        critical: 0,
      });
      x.d += row.d;
      x.wait += row.start - row.depTime;
      x.count++;
      if (r.critical.has(row.id)) x.critical++;
    }
    if (s.changeEvery > 0 && i < s.cycles && i % s.changeEvery === 0) changes++;
  }
  let elapsed =
      totalCycle +
      startup.time +
      setup.time +
      shutdown.time +
      changes * change.time,
    avg = totalCycle / s.cycles,
    eff = elapsed / s.cycles,
    rate = avg > 0 ? (3600 * s.parts) / avg : 0,
    runRate = eff > 0 && avg > 0 ? (3600 * s.parts) / eff : 0,
    annual =
      runRate * s.hours * s.days * (s.availability / 100) * (s.yield / 100);
  return {
    startup,
    setup,
    shutdown,
    change,
    runs,
    first: runs[0],
    totalCycle,
    elapsed,
    avg,
    eff,
    rate,
    runRate,
    annual,
    usage,
    stepTotals,
    changes,
    parts: s.cycles * s.parts,
  };
}
function run() {
  try {
    result = simulate();
    dirty = false;
    save();
    renderAll();
    toast("Simulation complete");
  } catch (e) {
    result = null;
    dirty = true;
    renderMetrics();
    toast(e.message);
    if (view === "analysis" || view === "timeline") renderView();
  }
}
function renderLibrary() {
  let l = $("library");
  l.innerHTML = `<div class="section">Operation library</div><input id="search" placeholder="Find an operation…" value="${esc(filter)}"><p class="hint">Drag onto a lane, or click to add to the selected lane.</p><div id="items"></div>`;
  $("search").oninput = (e) => {
    filter = e.target.value;
    renderItems();
  };
  renderItems();
}
function renderItems() {
  $("items").innerHTML = groups
    .map(([title, kind, names]) => {
      let items = names.filter((n) =>
        (n + " " + title).toLowerCase().includes(filter.toLowerCase()),
      );
      return items.length
        ? `<details class="librarygroup" ${filter || title === groups[0][0] ? "open" : ""}><summary>${title}</summary>${items.map((n) => `<div class="lib" draggable="true" data-kind="${kind}" data-name="${esc(n)}" style="--c:${TYPES[kind]}"><i class="dot"></i>${esc(n)}<span>+</span></div>`).join("")}</details>`
        : "";
    })
    .join("");
  document.querySelectorAll(".lib").forEach((el) => {
    el.ondragstart = (e) => {
      e.dataTransfer.setData(
        "application/x-offtail",
        JSON.stringify({ name: el.dataset.name, kind: el.dataset.kind }),
      );
      e.dataTransfer.effectAllowed = "copy";
    };
    el.onclick = () => {
      let lane =
        model.nodes.find((n) => n.id === selected)?.lane || model.lanes[0].id;
      addNode(el.dataset.name, el.dataset.kind, lane);
    };
  });
}
function addNode(name, kind, lane, y) {
  let ns = nodesIn().filter((n) => n.lane === lane);
  if (y === undefined)
    y = ns.length ? Math.max(...ns.map((n) => n.y)) + 105 : 85;
  let n = makeNode(
    uid(),
    name,
    kind,
    lane,
    stageCategory(),
    Math.max(65, y),
    kind === "logic" ? 0 : 1,
  );
  n.stage = phase;
  model.nodes.push(n);
  selected = n.id;
  changed();
  renderAll();
  return n;
}
function renderBar() {
  let t = stageBy(phase);
  $("canvasbar").innerHTML =
    view === "design"
      ? t
        ? `<button id="backFlow" class="back">← Machine flow</button><span class="crumb">/</span><b>${esc(t.name)}</b><span class="grow"></span><button id="laneBtn">+ Lane</button><button id="resourceBtn">Resources</button>`
        : `<b>Machine flow</b><span class="grow"></span><button id="resourceBtn">Resources</button><button id="settingsToggle">${showSettings ? "Hide settings" : "Settings"}</button>`
      : view === "timeline"
        ? `<b>Execution timeline</b><span class="grow"></span><select id="scope" style="width:160px"><option value="cycle">Selected cycle</option><option value="startup">Startup</option><option value="setup">Preparation</option><option value="changeover">Changeover</option><option value="shutdown">Shutdown</option><option value="run">Full run</option></select>`
        : `<b>${view === "analysis" ? "Performance analysis" : "Guide"}</b>`;
  if ($("backFlow")) $("backFlow").onclick = () => openStage(null);
  if ($("laneBtn")) $("laneBtn").onclick = () => laneDialog();
  if ($("resourceBtn")) $("resourceBtn").onclick = resourceDialog;
  if ($("settingsToggle"))
    $("settingsToggle").onclick = () => {
      showSettings = !showSettings;
      renderAll();
    };
  if ($("scope")) {
    $("scope").value = timelineScope;
    $("scope").onchange = (e) => {
      timelineScope = e.target.value;
      timelineZoom = 0;
      renderView();
    };
  }
}
function renderDesign() {
  let ws = $("workspace"),
    sx = ws.scrollLeft,
    sy = ws.scrollTop,
    ns = nodesIn(),
    height = Math.max(
      ws.clientHeight || 500,
      Math.max(0, ...ns.map((n) => n.y)) + 150,
    ),
    width = Math.max(ws.clientWidth || 400, model.lanes.length * W);
  ws.innerHTML = `<div id="world" class="world" style="width:${width}px;height:${height}px">${model.lanes.map((l, i) => `<div class="lane" style="left:${i * W}px;width:${W}px"><div class="lanehead"><i class="dot" style="--c:${laneColor(l.type)}"></i><div style="overflow:hidden"><b>${esc(l.name)}</b><span class="lanetype">${esc(l.type)}</span></div><button data-laneedit="${esc(l.id)}" title="Edit lane">⋯</button></div></div>`).join("")}<svg class="edges" width="${width}" height="${height}" id="edges"></svg><div class="nodes" id="nodes">${ns.map((n) => nodeHtml(n)).join("")}</div>${ns.length ? "" : '<div class="empty"><b>Build this step</b><p>Drag operations from the library into a lane. Connect their output and input ports to define execution dependencies.</p></div>'}</div>`;
  ws.scrollLeft = sx;
  ws.scrollTop = sy;
  let world = $("world");
  world.ondragover = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  world.ondrop = (e) => {
    e.preventDefault();
    try {
      let a = JSON.parse(e.dataTransfer.getData("application/x-offtail")),
        r = world.getBoundingClientRect(),
        lane =
          model.lanes[
            clamp(
              Math.floor((e.clientX - r.left) / W),
              0,
              model.lanes.length - 1,
            )
          ];
      addNode(
        a.name,
        a.kind,
        lane.id,
        Math.round((e.clientY - r.top - 35) / 5) * 5,
      );
    } catch {}
  };
  world.onclick = (e) => {
    if (e.target === world || e.target.classList.contains("lane")) {
      selected = null;
      pending = null;
      renderAll();
    }
  };
  document
    .querySelectorAll("[data-laneedit]")
    .forEach((b) => (b.onclick = () => laneDialog(b.dataset.laneedit)));
  document.querySelectorAll(".node").forEach((el) => {
    el.onpointerdown = (e) => {
      if (e.button !== 0 || e.target.closest(".port")) return;
      let n = model.nodes.find((n) => n.id === el.dataset.id);
      selected = n.id;
      renderInspector();
      document
        .querySelectorAll(".node")
        .forEach((x) => x.classList.toggle("selected", x === el));
      drag = {
        n,
        el,
        x: e.clientX,
        y: e.clientY,
        startY: n.y,
        oldLane: n.lane,
        moved: false,
      };
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!drag || drag.el !== el) return;
      let dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      let li = clamp(
        model.lanes.findIndex((l) => l.id === drag.oldLane) +
          Math.round(dx / W),
        0,
        model.lanes.length - 1,
      );
      drag.n.lane = model.lanes[li].id;
      drag.n.y = clamp(Math.round((drag.startY + dy) / 5) * 5, 65, 50000);
      el.style.left = li * W + (W - NW) / 2 + "px";
      el.style.top = drag.n.y + "px";
      drawEdges();
    };
    el.onpointerup = () => {
      if (!drag || drag.el !== el) return;
      let moved = drag.moved;
      drag = null;
      if (moved) {
        changed();
        renderAll();
      }
    };
    el.onpointercancel = () => {
      if (drag) {
        drag = null;
        changed();
        renderAll();
      }
    };
  });
  document.querySelectorAll(".port").forEach(
    (b) =>
      (b.onclick = (e) => {
        e.stopPropagation();
        let id = b.closest(".node").dataset.id;
        if (b.classList.contains("out")) {
          pending = pending === id ? null : id;
          renderDesign();
          renderInspector();
        } else if (pending) {
          connect(pending, id);
        } else {
          selected = id;
          renderInspector();
          toast("Select an output (+) first");
        }
      }),
  );
  drawEdges();
}
function nodeHtml(n) {
  let li = model.lanes.findIndex((l) => l.id === n.lane),
    d = duration(n),
    critical =
      result && stageCategory() === "cycle" && result.first.critical.has(n.id);
  return `<div class="node ${selected === n.id ? "selected" : ""} ${critical ? "critical" : ""}" data-id="${esc(n.id)}" style="left:${li * W + (W - NW) / 2}px;top:${n.y}px;--c:${TYPES[n.kind]}" title="${esc(n.name)}"><button class="port in" title="Connect to this operation">↓</button><div class="nt">${esc(n.name)}</div><div class="nm">${esc(n.kind)}${n.frequency > 1 && stageCategory() === "cycle" ? " · every " + n.frequency + " cycles" : ""}${n.resources.length ? " · " + n.resources.length + " resource(s)" : ""}</div><div class="duration">${fmt(d, 3)} s</div><button class="port out ${pending === n.id ? "pending" : ""}" title="Start a connection">+</button></div>`;
}
function drawEdges() {
  let el = $("edges");
  if (!el) return;
  let ns = new Map(nodesIn().map((n) => [n.id, n])),
    x = (n) => model.lanes.findIndex((l) => l.id === n.lane) * W + W / 2;
  el.innerHTML =
    '<defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="#8298ae"/></marker></defs>' +
    model.edges
      .filter((e) => ns.has(e.from) && ns.has(e.to))
      .map((e) => {
        let a = ns.get(e.from),
          b = ns.get(e.to),
          x1 = x(a),
          y1 = a.y + NH + 9,
          x2 = x(b),
          y2 = b.y - 9,
          mid = (y1 + y2) / 2;
        let d =
          y2 > y1
            ? `M${x1} ${y1} C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}`
            : `M${x1} ${y1} C${x1 + 75} ${y1 + 45} ${x2 + 75} ${y2 - 45} ${x2} ${y2}`;
        return `<path d="${d}" fill="none" stroke="#8298ae" stroke-width="1.6" marker-end="url(#arrow)" opacity=".85"/>`;
      })
      .join("");
}
function connect(a, b) {
  pending = null;
  if (a === b) return toast("An operation cannot depend on itself");
  if (model.edges.some((e) => e.from === a && e.to === b)) {
    renderDesign();
    return toast("Connection already exists");
  }
  let seen = new Set(),
    q = [b];
  while (q.length) {
    let k = q.pop();
    if (k === a) {
      renderDesign();
      return toast("Connection would create a circular dependency");
    }
    if (seen.has(k)) continue;
    seen.add(k);
    q.push(...model.edges.filter((e) => e.from === k).map((e) => e.to));
  }
  model.edges.push({ from: a, to: b });
  selected = b;
  changed();
  renderAll();
}
function field(label, key, value, type = "number", extra = "") {
  return `<label>${label}</label><input data-field="${key}" type="${type}" value="${esc(value)}" ${type === "number" ? 'min="0" step="any"' : ""} ${extra}>`;
}
function renderInspector() {
  let el = $("inspector"),
    n = model.nodes.find((n) => n.id === selected);
  if (view !== "design" || !phase) {
    renderSettings();
    return;
  }
  if (!n || n.stage !== phase) {
    let t = stageBy(phase);
    el.innerHTML = `<div class="section">Major step</div><h2>${esc(t.name)}</h2><p class="hint">Add operations from the library and connect their ports. Parallel lanes can run at the same time.</p><div class="hr"></div><p class="hint">${nodesIn().length ? "This step uses the detailed operation schedule." : "No detailed operations yet. The entered duration (" + fmt(t.duration, 3) + " s) is used until you add operations."}</p><button id="detailEdit" style="width:100%;margin-top:12px">Edit major step</button><button id="detailBack" style="width:100%;margin-top:8px">← Machine flow</button>`;
    $("detailEdit").onclick = () => stageDialog(t.id);
    $("detailBack").onclick = () => openStage(null);
    return;
  }
  let preds = model.edges.filter((e) => e.to === n.id),
    succ = model.edges.filter((e) => e.from === n.id),
    options = nodesIn().filter(
      (x) => x.id !== n.id && !preds.some((e) => e.from === x.id),
    );
  el.innerHTML = `<div class="section">Operation properties</div><h2>${esc(n.name)}</h2><span class="chip">${esc(n.kind)}</span>${field("Operation name", "name", n.name, "text")}<label>Execution lane</label><select data-field="lane">${model.lanes.map((l) => `<option value="${esc(l.id)}" ${l.id === n.lane ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select><label>Operation category</label><select data-field="kind">${Object.keys(
    TYPES,
  )
    .map((k) => `<option ${k === n.kind ? "selected" : ""}>${k}</option>`)
    .join(
      "",
    )}</select><div class="hr"></div><h3>Execution timing</h3>${n.kind === "motion" || n.mode === "calculated" ? `<label>Timing method</label><select data-field="mode"><option value="measured" ${n.mode === "measured" ? "selected" : ""}>Measured time</option><option value="calculated" ${n.mode === "calculated" ? "selected" : ""}>Motion profile calculation</option></select>` : ""}${n.mode === "calculated" ? `${field("Travel distance (mm)", "distance", n.distance)}${field("Velocity (mm/s)", "velocity", n.velocity)}<div class="row"><div>${field("Accel. (mm/s²)", "accel", n.accel)}</div><div>${field("Decel. (mm/s²)", "decel", n.decel)}</div></div>${field("Settling time (s)", "settle", n.settle)}<p class="hint">Estimated duration: <b>${fmt(moveTime(n), 3)} s</b>. Rest-to-rest trapezoidal/triangular profile, no jerk limits.</p>` : `${field("Duration (s)", "duration", n.duration)}`}${stageCategory() === "cycle" ? `<div class="row"><div>${field("Every N cycles", "frequency", n.frequency)}</div><div>${field("Cycle offset", "offset", n.offset)}</div></div><p class="hint">N=1 runs every cycle. N=10, offset=0 runs on cycles 10, 20, …</p>` : ""}<div class="hr"></div><h3>Exclusive resources</h3><p class="hint">The lane itself is always exclusive. Additional resources are shared across lanes.</p>${model.resources.map((r) => `<label style="color:var(--text);display:flex;align-items:center;gap:7px"><input type="checkbox" data-res="${esc(r.id)}" ${n.resources.includes(r.id) ? "checked" : ""}>${esc(r.name)}</label>`).join("") || '<p class="hint">No resources defined.</p>'}<button id="insRes" style="margin-top:8px">Manage resources</button><div class="hr"></div><h3>Dependencies</h3><label>Runs after</label>${preds.map((e) => depHtml(e, true)).join("") || '<p class="hint">No prerequisites; eligible at step start.</p>'}<select id="addPred"><option value="">+ Add prerequisite</option>${options.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}</select><label>Unlocks</label>${succ.map((e) => depHtml(e, false)).join("") || '<p class="hint">No dependent operations.</p>'}<label>Notes / validation constraints</label><textarea data-field="notes" rows="3">${esc(n.notes)}</textarea><div class="hr"></div><div class="row"><button id="dupNode">Duplicate</button><button class="danger" id="delNode">Delete</button></div>`;
  el.querySelectorAll("[data-field]").forEach(
    (x) =>
      (x.onchange = () => {
        let k = x.dataset.field,
          v = x.type === "number" ? Math.max(0, num(x.value)) : x.value;
        if (k === "frequency") v = clamp(Math.round(v), 1, 100000);
        if (k === "offset") v = clamp(Math.round(v), 0, n.frequency - 1);
        n[k] = v;
        if (k === "frequency") n.offset = Math.min(n.offset, n.frequency - 1);
        if (k === "kind" && v !== "motion") n.mode = "measured";
        changed();
        renderAll();
      }),
  );
  el.querySelectorAll("[data-res]").forEach(
    (x) =>
      (x.onchange = () => {
        n.resources = x.checked
          ? [...new Set([...n.resources, x.dataset.res])]
          : n.resources.filter((r) => r !== x.dataset.res);
        changed();
        renderAll();
      }),
  );
  el.querySelectorAll("[data-rmfrom]").forEach(
    (b) =>
      (b.onclick = () => {
        model.edges = model.edges.filter(
          (e) => !(e.from === b.dataset.rmfrom && e.to === b.dataset.rmto),
        );
        changed();
        renderAll();
      }),
  );
  $("addPred").onchange = (e) => {
    if (e.target.value) connect(e.target.value, n.id);
  };
  $("insRes").onclick = resourceDialog;
  $("dupNode").onclick = () => {
    let copy = {
      ...n,
      id: uid(),
      name: n.name + " copy",
      resources: [...n.resources],
      y: n.y + 95,
    };
    model.nodes.push(copy);
    selected = copy.id;
    changed();
    renderAll();
  };
  $("delNode").onclick = () => {
    if (!confirm("Delete this operation and its connections?")) return;
    model.nodes = model.nodes.filter((x) => x.id !== n.id);
    model.edges = model.edges.filter((e) => e.from !== n.id && e.to !== n.id);
    selected = null;
    changed();
    renderAll();
  };
}
function depHtml(e, pre) {
  let id = pre ? e.from : e.to,
    n = model.nodes.find((x) => x.id === id);
  return `<div class="entry"><span>${esc(n?.name)}</span><button class="danger" data-rmfrom="${esc(e.from)}" data-rmto="${esc(e.to)}">×</button></div>`;
}
function renderSettings() {
  let s = model.settings;
  $("inspector").innerHTML =
    `<div class="section">Machine configuration</div>${field("Project name", "name", model.name, "text")}<p class="hint">Build any machine architecture. Lanes can represent PLC tasks, PC threads, operators, hardware, or other independent executors.</p><div class="hr"></div><h3>Simulation settings</h3>${field("Cycles per production run", "cycles", s.cycles)}${field("Good or reject units per completed cycle", "parts", s.parts)}${field("Changeover every N cycles (0 = off)", "changeEvery", s.changeEvery)}<div class="hr"></div><h3>Annual capacity assumptions</h3><div class="row"><div>${field("Hours/day", "hours", s.hours)}</div><div>${field("Days/year", "days", s.days)}</div></div><div class="row"><div>${field("Availability (%)", "availability", s.availability)}</div><div>${field("Yield (%)", "yield", s.yield)}</div></div>${field("Contribution per extra good unit ($)", "margin", s.margin)}<p class="hint">Availability represents additional unmodeled losses. Annual capacity uses full-run throughput including modeled startup, setup and changeovers.</p><div class="hr"></div><button id="settingsLanes" style="width:100%">+ Add execution lane</button><button id="settingsRes" style="width:100%;margin-top:6px">Manage resources (${model.resources.length})</button><p class="hint">All project data stays in this browser unless you export it. No account or server required.</p>`;
  $("inspector")
    .querySelectorAll("[data-field]")
    .forEach(
      (x) =>
        (x.onchange = () => {
          let k = x.dataset.field;
          if (k === "name") model.name = x.value || "Untitled machine";
          else {
            let limits = {
              cycles: [1, 2000],
              parts: [1, 100000],
              hours: [0, 24],
              days: [0, 366],
              availability: [0, 100],
              yield: [0, 100],
              margin: [0, 1e9],
              changeEvery: [0, 2000],
              seed: [0, 4294967295],
            };
            let v =
              x.type === "number"
                ? clamp(num(x.value), ...(limits[k] || [0, 1e9]))
                : x.value;
            if (["cycles", "parts", "changeEvery"].includes(k))
              v = Math.round(v);
            s[k] = v;
          }
          changed();
          renderAll();
        }),
    );
  $("settingsLanes").onclick = () => laneDialog();
  $("settingsRes").onclick = resourceDialog;
}
function laneDialog(id) {
  let l = model.lanes.find((l) => l.id === id),
    m = $("modal");
  m.innerHTML = `<h2>${l ? "Edit" : "Add"} execution lane</h2><p class="hint">Use any number of lanes. Each lane executes one operation at a time.</p><label>Lane name</label><input id="ln" value="${esc(l?.name || "New thread")}"><label>Lane type</label><select id="lt">${laneTypes.map((t) => `<option ${t === l?.type ? "selected" : ""}>${t}</option>`).join("")}</select><div class="modalfooter">${l ? '<button id="laneDelete" class="danger">Delete lane</button>' : ""}<button id="cancelModal">Cancel</button><button id="saveLane" class="primary">Save lane</button></div>`;
  m.showModal();
  $("cancelModal").onclick = () => m.close();
  $("saveLane").onclick = () => {
    let a = {
      id: l?.id || uid(),
      name: $("ln").value.trim() || "Unnamed lane",
      type: $("lt").value,
    };
    if (l) Object.assign(l, a);
    else model.lanes.push(a);
    m.close();
    changed();
    renderAll();
  };
  if (l)
    $("laneDelete").onclick = () => {
      if (model.lanes.length === 1) return toast("Keep at least one lane");
      if (!confirm("Delete this lane and all its operations in every phase?"))
        return;
      let ids = new Set(
        model.nodes.filter((n) => n.lane === l.id).map((n) => n.id),
      );
      model.nodes = model.nodes.filter((n) => !ids.has(n.id));
      model.edges = model.edges.filter(
        (e) => !ids.has(e.from) && !ids.has(e.to),
      );
      model.lanes = model.lanes.filter((x) => x.id !== l.id);
      selected = null;
      m.close();
      changed();
      renderAll();
    };
}
function resourceDialog() {
  let m = $("modal");
  m.innerHTML = `<h2>Shared hardware & operator resources</h2><p class="hint">Define fixtures, axes, lasers, operators, robots, I/O channels or any other exclusive resource. Assign them to operations in the inspector.</p><div id="resList">${model.resources.map((r) => `<div class="entry"><input data-rname="${esc(r.id)}" value="${esc(r.name)}"><button class="danger" data-rdel="${esc(r.id)}">×</button></div>`).join("")}</div><div class="row" style="margin-top:12px"><input id="resNew" placeholder="Resource name"><button id="addRes" style="flex:0">+ Add</button></div><div class="modalfooter"><button id="closeRes" class="primary">Done</button></div>`;
  if (!m.open) m.showModal();
  m.querySelectorAll("[data-rname]").forEach(
    (x) =>
      (x.onchange = () => {
        model.resources.find((r) => r.id === x.dataset.rname).name =
          x.value || "Resource";
        changed();
      }),
  );
  m.querySelectorAll("[data-rdel]").forEach(
    (x) =>
      (x.onclick = () => {
        if (!confirm("Remove this resource from all operations?")) return;
        model.resources = model.resources.filter(
          (r) => r.id !== x.dataset.rdel,
        );
        model.nodes.forEach(
          (n) =>
            (n.resources = n.resources.filter((r) => r !== x.dataset.rdel)),
        );
        changed();
        resourceDialog();
      }),
  );
  $("addRes").onclick = () => {
    let name = $("resNew").value.trim();
    if (!name) return;
    model.resources.push({ id: uid(), name });
    changed();
    resourceDialog();
  };
  $("resNew").onkeydown = (e) => {
    if (e.key === "Enter") $("addRes").click();
  };
  $("closeRes").onclick = () => {
    m.close();
    renderAll();
  };
}
function renderMetrics() {
  let r = result;
  $("metrics").innerHTML =
    [
      ["Avg. cycle", r ? fmt(r.avg, 3) + " s" : "—"],
      ["Ideal run rate", r ? fmt(r.rate, 1) + " /h" : "—"],
      ["Full-run rate", r ? fmt(r.runRate, 1) + " /h" : "—"],
      ["Annual good units", r ? fmt(r.annual, 0) : "—"],
      ["Run duration", r ? fmt(r.elapsed / 60, 1) + " min" : "—"],
      ["Model", `${model.stages.length} steps`],
    ]
      .map(
        ([t, v], i) =>
          `<div class="metric"><small>${t}</small><strong class="${i === 1 ? "good" : ""}">${v}</strong></div>`,
      )
      .join("") +
    `<span class="status">${dirty ? "Simulation needed" : "Simulation current"}</span>`;
}
function getTimeline() {
  if (timelineScope === "run") {
    let rows = [],
      t = 0,
      add = (r, tag) => {
        for (let x of r.rows)
          if (!x.skip)
            rows.push({
              ...x,
              start: x.start + t,
              end: x.end + t,
              depTime: x.depTime + t,
              label: tag + " · " + x.n.name,
            });
        t += r.time;
      };
    add(result.startup, "Startup");
    add(result.setup, "Prep");
    for (let i = 0; i < result.runs.length; i++) {
      add(result.runs[i], "Cycle " + (i + 1));
      if (
        model.settings.changeEvery > 0 &&
        i + 1 < result.runs.length &&
        (i + 1) % model.settings.changeEvery === 0
      )
        add(result.change, "Changeover");
    }
    add(result.shutdown, "Shutdown");
    return { time: t, rows, critical: new Set() };
  }
  return timelineScope === "cycle"
    ? result.runs[clamp(timelineCycle - 1, 0, result.runs.length - 1)]
    : result[timelineScope === "changeover" ? "change" : timelineScope];
}
let timelineCycle = 1,
  timelineZoom = 0;
function renderTimeline() {
  if (!result) return noResult("Execution timeline");
  let t = getTimeline(),
    scale = Math.max(t.time, 0.001),
    shown = t.rows.filter((r) => !r.skip),
    tooMany = shown.length > 5000;
  if (tooMany) shown = shown.slice(0, 5000);
  let lanes = [
    ...model.lanes,
    { id: "summary-lane", name: "High-level steps", type: "Direct timing" },
  ].filter((l) => l.id !== "summary-lane" || shown.some((r) => r.n.summary));
  let labelFor = (r) => r.label || r.n.name,
    detailFor = (r) =>
      `${labelFor(r)} · ${fmt(r.start, 3)}–${fmt(r.end, 3)} s · Duration ${fmt(r.d, 3)} s · Resource wait ${fmt(r.start - r.depTime, 3)} s`;
  let rows = lanes
    .map(
      (l) =>
        `<div class="tlrow"><div class="tllabel"><b>${esc(l.name)}</b><small>${esc(l.type)}</small></div><div class="tltrack">${shown
          .map((r, i) => ({ r, i }))
          .filter(({ r }) =>
            r.n.summary ? l.id === "summary-lane" : r.n.lane === l.id,
          )
          .map(
            ({ r, i }) =>
              `<button class="tlbar ${t.critical.has(r.id) ? "crit" : ""} ${r.d === 0 ? "zero" : ""}" style="--c:${TYPES[r.n.kind]}" title="${esc(detailFor(r))}" aria-label="${esc(detailFor(r))}" data-index="${i}"><span class="bartext">${esc(labelFor(r))}</span></button>`,
          )
          .join("")}</div></div>`,
    )
    .join("");
  $("workspace").innerHTML =
    `<div class="page timelinepage"><h2>Execution timeline</h2><p class="sub">View the complete schedule or zoom in to inspect short operations. Lane names remain visible as you scroll.</p>${timelineScope === "cycle" ? `<label>Cycle to inspect</label><input id="cycleNo" style="width:140px" type="number" min="1" max="${result.runs.length}" value="${timelineCycle}">` : ""}<div class="cards"><div class="stat"><small>Elapsed duration</small><b>${fmt(t.time, 3)} s</b></div><div class="stat"><small>Executed operations</small><b>${fmt(t.rows.filter((r) => !r.skip).length, 0)}</b></div></div>${tooMany ? '<div class="notice">Showing the first 5,000 operations in the full-run timeline. All operations are included in the summary.</div>' : ""}<div class="panel"><div class="timelinecontrols"><button id="fitTimeline">Fit to view</button><button id="zoomOut" title="Zoom out" aria-label="Zoom out">−</button><input type="range" min="0" max="12" step="0.25" id="zoomSlider" aria-label="Timeline zoom"><button id="zoomIn" title="Zoom in" aria-label="Zoom in">+</button><span class="zoomvalue" id="zoomValue"></span><small>Scroll horizontally to navigate.</small></div><div class="timelineviewport" id="timelineViewport" tabindex="0" aria-label="Scrollable execution timeline"><div class="timeline" id="timelineInner"><div class="tlrow"><div class="tllabel"><small>Execution lane</small></div><div class="tlaxis" id="timelineAxis"></div></div>${rows}</div></div><div class="timelinecaption"><small>Amber outline: one modeled critical chain. Hover or focus a bar for exact times; click to inspect the operation.</small><small id="tickHint"></small></div><p class="tldetail" id="timelineDetail" aria-live="polite"></p></div>${timelineScope !== "run" ? `<div class="panel"><h3>Operation schedule</h3><div class="table-scroll"><table><thead><tr><th>Action</th><th>Start (s)</th><th>End (s)</th><th>Duration (s)</th><th>Resource wait (s)</th></tr></thead><tbody>${shown.map((r) => `<tr><td>${esc(r.n.name)}</td><td>${fmt(r.start, 3)}</td><td>${fmt(r.end, 3)}</td><td>${fmt(r.d, 3)}</td><td>${fmt(r.start - r.depTime, 3)}</td></tr>`).join("")}</tbody></table></div></div>` : ""}</div>`;
  let vp = $("timelineViewport"),
    inner = $("timelineInner"),
    axis = $("timelineAxis"),
    bars = [...inner.querySelectorAll("[data-index]")],
    slider = $("zoomSlider"),
    labelWidth = 190,
    width = 0,
    tickStep = 1;
  let baseWidth = () => Math.max(260, vp.clientWidth - labelWidth - 2),
    maxZoom = () => Math.max(0, Math.min(20, Math.log2(4000000 / baseWidth())));
  function drawTicks() {
    let px = (tickStep * width) / scale,
      start = Math.max(0, Math.floor(vp.scrollLeft / px) - 1),
      end = Math.min(
        Math.floor(t.time / tickStep + 1e-8),
        Math.ceil((vp.scrollLeft + vp.clientWidth) / px) + 1,
      ),
      dec = Math.min(9, Math.max(0, -Math.floor(Math.log10(tickStep))));
    let ticks = [];
    for (let i = start; i <= end; i++)
      ticks.push(
        `<span class="tick" style="left:${i * px}px">${fmt(i * tickStep, dec)}s</span>`,
      );
    axis.innerHTML = ticks.join("");
  }
  function zoom(z, anchor = true) {
    let prev = width,
      old = vp.scrollLeft,
      visible = Math.max(1, vp.clientWidth - labelWidth);
    timelineZoom = clamp(z, 0, maxZoom());
    slider.max = String(maxZoom());
    slider.value = String(timelineZoom);
    width = Math.round(baseWidth() * 2 ** timelineZoom);
    inner.style.setProperty("--trackwidth", width + "px");
    let target = (scale * 95) / width,
      pow = 10 ** Math.floor(Math.log10(target)),
      m = target / pow;
    tickStep = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * pow;
    inner.style.setProperty("--tickstep", (tickStep * width) / scale + "px");
    for (let bar of bars) {
      let r = shown[Number(bar.dataset.index)],
        w = (r.d * width) / scale;
      bar.style.left = (r.start * width) / scale + "px";
      bar.style.width = Math.max(r.d === 0 ? 3 : 2, w) + "px";
      bar.classList.toggle("compact", w < 58);
    }
    $("zoomValue").textContent = fmt(2 ** timelineZoom, 1) + "×";
    $("tickHint").textContent =
      "Grid: " +
      fmt(
        tickStep,
        Math.min(9, Math.max(0, -Math.floor(Math.log10(tickStep)))),
      ) +
      " s";
    $("zoomOut").disabled = timelineZoom <= 0;
    $("zoomIn").disabled = timelineZoom >= maxZoom() - 0.001;
    if (anchor && prev)
      vp.scrollLeft = Math.max(
        0,
        ((old + visible / 2) * width) / prev - visible / 2,
      );
    else vp.scrollLeft = 0;
    drawTicks();
  }
  $("fitTimeline").onclick = () => zoom(0, false);
  $("zoomOut").onclick = () => zoom(timelineZoom - 1);
  $("zoomIn").onclick = () => zoom(timelineZoom + 1);
  slider.oninput = () => zoom(Number(slider.value));
  vp.onscroll = drawTicks;
  if ($("cycleNo"))
    $("cycleNo").onchange = (e) => {
      timelineCycle = clamp(
        Math.round(num(e.target.value, 1)),
        1,
        result.runs.length,
      );
      renderTimeline();
    };
  for (let el of bars) {
    let r = shown[Number(el.dataset.index)];
    let detail = () => ($("timelineDetail").textContent = detailFor(r));
    el.onmouseenter = detail;
    el.onfocus = detail;
    el.onclick = () => {
      let n = model.nodes.find((n) => n.id === r.id);
      if (n) {
        phase = n.stage;
        selected = n.id;
        view = "design";
        renderAll();
      } else if (r.id.startsWith("summary:")) openStage(r.id.slice(8));
    };
  }
  zoom(timelineZoom, false);
  if (typeof ResizeObserver !== "undefined") {
    let lastWidth = vp.clientWidth;
    let ro = new ResizeObserver(() => {
      if (!vp.isConnected) {
        ro.disconnect();
        return;
      }
      if (vp.clientWidth !== lastWidth) {
        lastWidth = vp.clientWidth;
        zoom(timelineZoom);
      }
    });
    ro.observe(vp);
  }
}
function renderAnalysis() {
  if (!result) return noResult("Constraint analysis");
  let r = result,
    s = model.settings,
    rank = Object.values(r.stepTotals).sort(
      (a, b) => b.critical - b.critical || b.d - a.d,
    ),
    util = [
      ...model.lanes.map((l) => ({
        name: l.name,
        type: l.type,
        key: "lane:" + l.id,
      })),
      ...model.resources.map((x) => ({
        name: x.name,
        type: "Shared resource",
        key: "res:" + x.id,
      })),
    ],
    delta = baseline ? r.annual - baseline.annual : null;
  let cycleNodes = topology("cycle").ns,
    connected = new Set(model.edges.flatMap((e) => [e.from, e.to])),
    isolated = cycleNodes.filter(
      (n) => !n.summary && nodesIn(n.stage).length > 1 && !connected.has(n.id),
    );
  $("workspace").innerHTML =
    `<div class="page"><h2>Production capacity & constraints</h2><p class="sub">Results from ${s.cycles} sequential cycles, using your modeled dependencies and resource constraints.</p><div class="cards"><div class="stat"><small>Average cycle time</small><b>${fmt(r.avg, 3)} s</b></div><div class="stat"><small>Cycle range (periodic work)</small><b>${fmt(Math.min(...r.runs.map((x) => x.time)), 2)}–${fmt(Math.max(...r.runs.map((x) => x.time)), 2)} s</b></div><div class="stat"><small>Full-run throughput</small><b>${fmt(r.runRate, 1)} /h</b></div><div class="stat"><small>Annual good units</small><b style="color:var(--accent)">${fmt(r.annual, 0)}</b></div></div>${!cycleNodes.length ? '<div class="notice">No production operations. Add a production cycle before using capacity results.</div>' : ""}${isolated.length && cycleNodes.length > 1 ? `<div class="notice">${isolated.length} isolated cycle operation(s): ${esc(isolated.map((n) => n.name).join(", "))}. They are eligible immediately. Add dependencies if that is not intended.</div>` : ""}<div class="panel"><h3>Run breakdown</h3><table><tbody>${[
      ["Startup", r.startup.time],
      ["Preparation", r.setup.time],
      ["Production cycles", r.totalCycle],
      ["Changeovers (" + r.changes + ")", r.change.time * r.changes],
      ["Shutdown", r.shutdown.time],
      ["Total elapsed", r.elapsed],
    ]
      .map(
        ([k, v]) => `<tr><td>${k}</td><td class="num">${fmt(v, 3)} s</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table></div><div class="panel"><h3>Critical-chain exposure</h3><p class="hint">Operations on the selected critical chain are candidates for investigation, not guaranteed savings. Resource wait is time after prerequisites are satisfied.</p><table><thead><tr><th>Operation</th><th>Critical cycles</th><th>Mean work (s/cycle)</th><th>Mean wait (s/cycle)</th></tr></thead><tbody>${rank.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.critical}/${s.cycles}</td><td>${fmt(x.d / s.cycles, 3)}</td><td>${fmt(x.wait / s.cycles, 3)}</td></tr>`).join("")}</tbody></table></div><div class="panel"><h3>Cycle utilization</h3><p class="hint">Busy time is the accumulated execution time over all production cycles.</p><div class="table-scroll"><table class="utiltable"><thead><tr><th>Executor / resource</th><th>Utilization</th><th>Busy time</th></tr></thead><tbody>${util
      .map((x) => {
        let busy = r.usage[x.key] || 0,
          p = r.totalCycle ? (100 * busy) / r.totalCycle : 0;
        return `<tr><td>${esc(x.name)}<div class="muted" style="font-size:10px">${esc(x.type)}</div></td><td><div class="utilmeter"><div class="track"><i style="width:${clamp(p, 0, 100)}%"></i></div><span class="utilvalue">${fmt(p, 1)}%</span></div></td><td class="utilbusy">${fmt(busy, 1)} s</td></tr>`;
      })
      .join(
        "",
      )}</tbody></table></div></div><div class="panel"><h3>Baseline comparison</h3>${baseline ? `<div class="cards"><div class="stat"><small>Baseline cycle</small><b>${fmt(baseline.avg, 3)} s</b></div><div class="stat"><small>Current cycle</small><b>${fmt(r.avg, 3)} s</b></div><div class="stat"><small>Annual unit difference</small><b style="color:${delta >= 0 ? "var(--accent)" : "var(--danger)"}">${delta >= 0 ? "+" : ""}${fmt(delta, 0)}</b></div><div class="stat"><small>Contribution difference</small><b>$${fmt(delta * s.margin, 0)}</b></div></div><p class="hint">Baseline uses assumptions saved at capture. Keep operating hours, availability, yield and parts/cycle consistent when comparing.</p><button id="clearBaseline">Clear baseline</button>` : "<p>Save the current simulated model as a baseline, change operation times or dependencies, then simulate again.</p>"}</div><div class="panel"><h3>Interpretation</h3><p class="hint">Capacity is theoretical, assumes repeatable runs with no overlapping cycles, fixed exclusive resources, sufficient demand, and your stated availability and yield. Changes to validated equipment require appropriate engineering and quality review.</p></div><button id="printBtn">Print / save report as PDF</button></div>`;
  if ($("clearBaseline"))
    $("clearBaseline").onclick = () => {
      baseline = null;
      save();
      renderAnalysis();
    };
  $("printBtn").onclick = () => window.print();
}
function renderHelp() {
  $("workspace").innerHTML =
    `<div class="page help"><h2>Build your machine model</h2><p class="sub">No fixed machine architecture, controller vendor, or required vision system.</p><div class="panel"><h3>1 · Define your execution lanes</h3><p>Create one lane for each independently executing entity: operator, PLC task, PC thread, motion controller, or hardware process. Rename or delete unused lanes using the lane header menu. A lane is a single executor, so its operations cannot overlap.</p><h3>2 · Model each production phase</h3><p>Start with a high-level machine flow. Add any major steps and assign their execution phase. Enter a measured duration or open details to replace that duration with connected operations. Major steps are sequential; concurrent work belongs within one step. Drag or click any library operation to add it. Customize timing, names, category, frequency and resource requirements in the inspector.</p><h3>3 · Connect dependencies</h3><p>Click an operation's bottom + port, then the destination's top arrow port. An operation with multiple incoming connections waits for all prerequisites. Operations with no prerequisites can start immediately, subject to lane/resource availability. The vertical layout resolves scheduling priority when otherwise tied; it is not a dependency. Connect sequential operations explicitly. Move cards between lanes by dragging.</p><h3>4 · Define resources</h3><p>Use Resources to create shared axes, fixtures, cameras, operators, or other exclusive devices. Assign them to operations that occupy them. For asynchronous motion, represent the motion itself on its hardware lane and use an explicit completion dependency only where the controller must wait.</p><h3>5 · Simulate and optimize</h3><p>Run the simulation. The timeline displays the execution schedule, and Analysis shows critical-chain exposure, utilization, and production capacity. Save a baseline before changing durations or dependencies. Export a JSON project to keep a portable backup.</p></div><div class="panel"><h3>Prototype limitations</h3><p>This deterministic resource-constrained simulator models acyclic phase graphs and sequential cycles. It supports fork/join, fixed durations, periodic actions and exclusive resources held for an operation's full duration. It does not yet simulate mutually exclusive conditional branches, stochastic faults, preemption, continuous background loops, buffers, overlapping cycles, shared multi-machine dispatch, or full shift calendars. Motion estimates use ideal rest-to-rest linear profiles. Results are estimates, not safety or validation recommendations.</p></div></div>`;
}

function openStage(id) {
  phase = id;
  selected = null;
  pending = null;
  view = "design";
  renderAll();
  $("workspace").scrollTop = 0;
  $("workspace").scrollLeft = 0;
}
function stageSeconds(t) {
  if (!nodesIn(t.id).length) return t.duration;
  if (!result) return null;
  let runs =
    t.category === "cycle"
      ? result.runs
      : [result[t.category === "changeover" ? "change" : t.category]];
  return (
    runs.reduce((sum, r) => {
      let rs = r.rows.filter((x) => x.n.stage === t.id);
      return (
        sum +
        (rs.length
          ? Math.max(...rs.map((x) => x.end)) -
            Math.min(...rs.map((x) => x.start))
          : 0)
      );
    }, 0) / runs.length
  );
}
const freqText = {
  startup: "Once per run",
  setup: "Once per run",
  cycle: "Every cycle",
  changeover: "Periodic changeover",
  shutdown: "Once per run",
};
function renderOverview() {
  let ws = $("workspace"),
    ordered = orderedStages(),
    cycle = ordered.filter((t) => t.category === "cycle"),
    row = (t, i) => {
      let ns = nodesIn(t.id),
        seconds = stageSeconds(t),
        cat = phases.find(([p]) => p === t.category)[1],
        siblings = model.stages.filter((x) => x.category === t.category),
        pos = siblings.indexOf(t);
      return `<div class="major" draggable="true" data-major="${esc(t.id)}"><div class="majoricon ${t.category === "cycle" ? "repeating" : ""}">${String(i + 1).padStart(2, "0")}</div><div class="majorbody"><div class="majortitle">${esc(t.name)}</div><div class="majormeta">${esc(cat)} · ${ns.length ? ns.length + " operation" + (ns.length === 1 ? "" : "s") : "Direct timing"}</div></div><div class="majortime">${seconds === null ? "—" : fmt(seconds, 3) + " s"}<small>${ns.length ? "Modeled" : "Entered"}</small></div><button class="quiet" data-editstage="${esc(t.id)}" aria-label="Edit ${esc(t.name)}" title="Edit step">⋯</button><button class="detailbtn" data-openstage="${esc(t.id)}">${ns.length ? "Open details" : "Add details"} <span>›</span></button></div>`;
    };
  let html = "",
    index = 0;
  for (let [category, name] of phases) {
    let ts = ordered.filter((t) => t.category === category);
    if (!ts.length) continue;
    if (html) html += '<div class="flowarrow">↓</div>';
    if (category === "cycle")
      html +=
        '<section class="cycleframe"><div class="cyclelabel"><span>↻ &nbsp; PRODUCTION LOOP</span><small>' +
        model.settings.cycles +
        " cycles / run</small></div>";
    if (category === "changeover")
      html +=
        '<div class="periodlabel">' +
        (model.settings.changeEvery
          ? "Every " + model.settings.changeEvery + " cycles (between cycles)"
          : "Optional · currently disabled") +
        "</div>";
    html += ts
      .map(
        (t, i) => (i ? '<div class="flowarrow">↓</div>' : "") + row(t, index++),
      )
      .join("");
    if (category === "cycle") html += "</section>";
  }
  ws.innerHTML = `<div class="overview"><div class="overintro"><div><div class="eyebrow">PROCESS DESIGNER</div><h1>Map your machine.</h1><p>Start with the major steps. Enter a time directly, or open a step to model the operations, threads and resources inside it.</p></div><button class="primary" id="addStageTop">+ Add step</button></div><div class="flowlegend"><span>Machine sequence</span><span>Drag to reorder within a phase</span></div>${html || '<div class="blankflow"><h2>Start with one step</h2><p>Add a machine operation such as power on, load material or process part. Nothing is required.</p></div>'}<button class="addmajor" id="addStageBottom">+ Add major step</button><p class="overviewhint">Major steps run sequentially. Model concurrent work within the same step. The production loop repeats; optional changeover steps interrupt it at the configured interval.</p></div>`;
  $("addStageTop").onclick = $("addStageBottom").onclick = () => stageDialog();
  ws.querySelectorAll("[data-openstage]").forEach(
    (b) => (b.onclick = () => openStage(b.dataset.openstage)),
  );
  ws.querySelectorAll("[data-editstage]").forEach(
    (b) => (b.onclick = () => stageDialog(b.dataset.editstage)),
  );
  ws.querySelectorAll("[data-major]").forEach((el) => {
    el.ondragstart = (e) => {
      e.dataTransfer.setData("application/x-offtail-stage", el.dataset.major);
      e.dataTransfer.effectAllowed = "move";
    };
    el.ondragover = (e) => {
      if (e.dataTransfer.types.includes("application/x-offtail-stage")) {
        e.preventDefault();
        el.classList.add("dragover");
      }
    };
    el.ondragleave = () => el.classList.remove("dragover");
    el.ondrop = (e) => {
      e.preventDefault();
      el.classList.remove("dragover");
      let from = stageBy(e.dataTransfer.getData("application/x-offtail-stage")),
        to = stageBy(el.dataset.major);
      if (!from || !to || from === to) return;
      if (from.category !== to.category)
        return toast("Change the execution phase using Edit step");
      let i = model.stages.indexOf(to);
      model.stages.splice(model.stages.indexOf(from), 1);
      model.stages.splice(i, 0, from);
      changed();
      renderAll();
    };
  });
}
function stageDialog(id) {
  let t = stageBy(id),
    m = $("modal"),
    ns = t ? nodesIn(id) : [];
  m.innerHTML = `<h2>${t ? "Edit major step" : "Add major step"}</h2><p class="hint">A step can be a single measured duration or a detailed set of connected operations.</p><label>Step name</label><input id="stageName" value="${esc(t?.name || "")}" placeholder="e.g. Load material"><label>When does it run?</label><select id="stageCat">${phases.map(([p, n]) => `<option value="${p}" ${p === (t?.category || "cycle") ? "selected" : ""}>${n} — ${freqText[p]}</option>`).join("")}</select><label>Duration (seconds)${ns.length ? " · overridden by detailed operations" : ""}</label><input type="number" min="0" step="any" id="stageTime" value="${t?.duration || 0}"><label>Notes (optional)</label><textarea id="stageNotes" rows="2">${esc(t?.notes || "")}</textarea><div class="modalfooter">${t ? '<button class="danger" id="deleteStage">Delete</button><button id="stageUp">↑</button><button id="stageDown">↓</button>' : ""}<button id="stageCancel">Cancel</button><button id="stageSave" class="primary">Save step</button></div>`;
  m.showModal();
  $("stageName").focus();
  $("stageCancel").onclick = () => m.close();
  $("stageSave").onclick = () => {
    let name = $("stageName").value.trim();
    if (!name) return toast("Enter a step name");
    let category = $("stageCat").value,
      a = {
        id: t?.id || uid(),
        name,
        category,
        duration: Math.max(0, num($("stageTime").value)),
        notes: $("stageNotes").value,
      };
    if (t) {
      Object.assign(t, a);
      ns.forEach((n) => (n.phase = category));
    } else model.stages.push(a);
    m.close();
    changed();
    renderAll();
  };
  if (t) {
    let reorder = (d) => {
      let peers = model.stages.filter((s) => s.category === t.category),
        other = peers[peers.indexOf(t) + d];
      if (!other) return;
      let a = model.stages.indexOf(t),
        b = model.stages.indexOf(other);
      [model.stages[a], model.stages[b]] = [model.stages[b], model.stages[a]];
      m.close();
      changed();
      renderAll();
    };
    $("stageUp").onclick = () => reorder(-1);
    $("stageDown").onclick = () => reorder(1);
    $("deleteStage").onclick = () => {
      if (!confirm("Delete this step and all detailed operations?")) return;
      let ids = new Set(ns.map((n) => n.id));
      model.nodes = model.nodes.filter((n) => !ids.has(n.id));
      model.edges = model.edges.filter(
        (e) => !ids.has(e.from) && !ids.has(e.to),
      );
      model.stages = model.stages.filter((x) => x !== t);
      m.close();
      changed();
      openStage(null);
    };
  }
}

function renderView() {
  if (view === "design") {
    if (phase) renderDesign();
    else renderOverview();
  } else if (view === "timeline") renderTimeline();
  else if (view === "analysis") renderAnalysis();
  else renderHelp();
}
function renderAll() {
  if (phase && !stageBy(phase)) phase = null;
  let app = document.querySelector(".app"),
    detail = view === "design" && !!phase,
    overview = view === "design" && !phase;
  app.classList.toggle("detailmode", detail);
  app.classList.toggle("overviewmode", overview);
  app.classList.toggle("showsettings", overview && showSettings);
  app.classList.toggle("reportmode", !detail && !overview);
  $("modelName").textContent = model.name;
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  renderBar();
  renderView();
  if (detail || (overview && showSettings)) renderInspector();
  renderMetrics();
}
function replaceModel(m) {
  model = m;
  baseline = m.baseline;
  phase = null;
  showSettings = false;
  view = "design";
  selected = null;
  pending = null;
  timelineCycle = 1;
  timelineZoom = 0;
  changed();
  renderAll();
  $("workspace").scrollTop = 0;
  $("workspace").scrollLeft = 0;
  run();
}
document.querySelectorAll("[data-view]").forEach(
  (b) =>
    (b.onclick = () => {
      view = b.dataset.view;
      pending = null;
      renderAll();
    }),
);
$("runBtn").onclick = run;
$("newBtn").onclick = () => {
  if (
    confirm(
      "Create a blank machine? Export your current model first if needed.",
    )
  )
    replaceModel(blank());
};
$("demoBtn").onclick = () => {
  if (confirm("Replace the current workspace with the example machine?"))
    replaceModel(example());
};
$("baselineBtn").onclick = () => {
  if (!result) {
    toast("Simulate the current model before saving a baseline");
    return;
  }
  baseline = {
    avg: result.avg,
    annual: result.annual,
    runRate: result.runRate,
  };
  save();
  toast("Baseline saved");
  if (view === "analysis") renderAnalysis();
};
$("exportBtn").onclick = () => {
  model.baseline = baseline;
  let blob = new Blob([JSON.stringify(model, null, 2)], {
      type: "application/json",
    }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    (model.name.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-|-$/g, "") ||
      "machine") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
};
$("importBtn").onclick = () => $("fileInput").click();
$("fileInput").onchange = async (e) => {
  let file = e.target.files[0];
  if (file)
    try {
      let m = normalize(JSON.parse(await file.text()));
      if (confirm("Replace the current model with imported project?"))
        replaceModel(m);
    } catch (err) {
      toast("Import failed: " + err.message);
    }
  e.target.value = "";
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pending) {
    pending = null;
    renderAll();
  }
});
renderLibrary();
renderAll();
run();
