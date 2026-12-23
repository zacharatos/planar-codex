import test from "node:test";
import assert from "node:assert/strict";

// The place card on arrival, driven the way the table drives it: Planar Atlas saves its road, the active GM's Codex hears it.
const hooks = {};
const opened = [];
const cards = { "The Old Library": { card: { name: "The Old Library" } }, "The Market": { card: { name: "The Market" } } };
const settings = { prompter: {}, prompterToasts: false, prompterChime: false, prompterArrivalCard: true };
const stops = [];
let clock = Date.now() + 1000;
const modules = new Map([
  ["planar-codex", { active: true, api: { placeCard: name => cards[name] ?? null, openPlace: name => opened.push(name) } }],
  ["planar-atlas", { active: true, api: { road: () => ({ active: "j", journeys: [{ id: "j", stops }] }) } }]
]);
globalThis.Hooks = { on: (name, fn) => { (hooks[name] ??= []).push(fn); }, once() {}, callAll() {} };
class App { static DEFAULT_OPTIONS = {}; }
globalThis.foundry = {
  utils: { deepClone: v => JSON.parse(JSON.stringify(v)) },
  applications: { api: { ApplicationV2: App, DialogV2: App, HandlebarsApplicationMixin: C => C }, sheets: { journal: {} } }
};
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.game = {
  user: { id: "gm", isGM: true }, users: { activeGM: { id: "gm" } }, modules, journal: [],
  settings: { get: (_id, key) => settings[key], register() {} },
  i18n: { lang: "en", localize: key => key, format: key => key }
};

const { registerContextHooks, primeContext } = await import("../scripts/prompter/context.mjs");
stops.push({ id: "s0", label: "The Market", date: new Date(0).toISOString() });
primeContext();
registerContextHooks();

/** Add stops to the road in one save, and return the cards that opened. */
const travel = (...added) => {
  opened.length = 0;
  for ( const s of added ) stops.push({ id: `s${stops.length}`, date: new Date(clock += 1000).toISOString(), ...s });
  for ( const fn of hooks.updateSetting ) fn({ key: "planar-atlas.road" });
  return [...opened];
};

test("arrival: the card of the place the party reached opens, once", () => {
  assert.deepEqual(travel({ label: "The Old Library" }), ["The Old Library"]);
  assert.deepEqual(travel(), []);
});

test("arrival: only the newest stop of a move, and never one that is only near a place", () => {
  assert.deepEqual(travel({ label: "The Old Library" }, { label: "The Market" }), ["The Market"]);
  assert.deepEqual(travel({ label: "The Market", near: "market" }), []);
  assert.deepEqual(travel({ label: "The Old Library" }, { label: "The Market", near: "market" }), []);
});

test("arrival: nothing opens without a place note, for another GM, or with the setting off", () => {
  assert.deepEqual(travel({ label: "A crossroads" }), []);
  globalThis.game.users.activeGM = { id: "other" };
  assert.deepEqual(travel({ label: "The Market" }), []);
  globalThis.game.users.activeGM = { id: "gm" };
  travel();
  settings.prompterArrivalCard = false;
  assert.deepEqual(travel({ label: "The Market" }), []);
});
