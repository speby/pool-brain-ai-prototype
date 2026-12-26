import { TECH_TODAY } from "./clock";
import { HOMEOWNER_MESSAGE } from "./scripted";
import type { Db } from "./types";

/** All fictional: company, people, addresses and history. */
export const COMPANY = "Marlow Pool Care";
export const TECHNICIAN = "Dana Reyes";
export const MAIN_CUSTOMER = "c-nolan";

export const seed = (): Db => ({
  epoch: crypto.randomUUID(),
  customers: [
    { id: "c-nolan", name: "Priya Nolan", address: "1418 Larkspur Court", city: "Coral Bay, FL", body: "Pool", plan: "Weekly service", equipment: "Variable-speed pump, cartridge filter", access: "Side gate, left of garage", since: "2023" },
    { id: "c-okafor", name: "Sam Okafor", address: "27 Heron Point Road", city: "Coral Bay, FL", body: "Pool", plan: "Weekly service", equipment: "Two pumps (front and back), skimmer", access: "Back gate. Dog on property", since: "2024" },
    { id: "c-lindqvist", name: "Marta Lindqvist", address: "603 Tamarind Lane", city: "Coral Bay, FL", body: "Pool", plan: "Weekly service", equipment: "Salt system, heater", access: "Gate code on file", since: "2022" },
    { id: "c-harbor", name: "Harbor Row HOA", address: "90 Harbor Row", city: "Coral Bay, FL", body: "Fountain", plan: "Twice weekly", equipment: "Fountain pump", access: "Open access", since: "2021" },
    { id: "c-tran", name: "Leo Tran", address: "255 Seagrape Drive", city: "Coral Bay, FL", body: "Spa", plan: "Every two weeks", equipment: "Spa pack", access: "Call on arrival", since: "2025" },
    { id: "c-whitlock", name: "June Whitlock", address: "12 Mangrove Way", city: "Coral Bay, FL", body: "Pool", plan: "Weekly service", equipment: "Single-speed pump, sand filter", access: "Side gate", since: "2020" },
  ],
  stops: [
    { id: "s1", customerId: "c-harbor", time: "8:00 AM", type: "Route", done: true },
    { id: "s2", customerId: "c-nolan", time: "9:15 AM", type: "Route", done: false },
    { id: "s3", customerId: "c-okafor", time: "10:30 AM", type: "Route", done: false },
    { id: "s4", customerId: "c-lindqvist", time: "11:45 AM", type: "Route", done: false },
    { id: "s5", customerId: "c-tran", time: "1:30 PM", type: "Job", done: false },
    { id: "s6", customerId: "c-whitlock", time: "2:45 PM", type: "Route", done: false },
  ],
  visits: [
    { id: "V-1041", customerId: "c-nolan", date: "2026-11-23", technician: "Dana Reyes", summary: ["Skimmed and brushed", "Water clear"], transcript: "Skimmed and brushed the walls. Water's clear, everything looks good." },
    { id: "V-1058", customerId: "c-nolan", date: "2026-11-30", technician: "Dana Reyes", summary: ["Emptied baskets", "Water clear"], transcript: "Emptied both baskets and brushed the steps. Water looks clear." },
    { id: "V-1073", customerId: "c-nolan", date: "2026-12-07", technician: "Marcus Bell", summary: ["Skimmed and vacuumed", "Pump louder than usual"], transcript: "Skimmed and vacuumed. Pump sounded louder than usual, still running fine. Keep an ear on it." },
    { id: "V-1089", customerId: "c-nolan", date: "2026-12-14", technician: "Dana Reyes", summary: ["Brushed and emptied baskets", "Water clear"], transcript: "Brushed, emptied the baskets. Water's clear today." },
    { id: "V-1102", customerId: "c-nolan", date: "2026-12-21", technician: "Dana Reyes", summary: ["Skimmed heavy leaves", "Filter due for cleaning"], transcript: "Lots of leaves after the wind, skimmed it all out. Filter will need a clean next visit." },
    { id: "V-1096", customerId: "c-okafor", date: "2026-12-21", technician: "Dana Reyes", summary: ["Skimmed and brushed", "Both pumps running"], transcript: "Skimmed and brushed. Both pumps running fine." },
    { id: "V-1097", customerId: "c-lindqvist", date: "2026-12-21", technician: "Dana Reyes", summary: ["Brushed tile line"], transcript: "Brushed the tile line and emptied the skimmer." },
    { id: "V-1090", customerId: "c-tran", date: "2026-12-14", technician: "Marcus Bell", summary: ["Drained and refilled spa"], transcript: "Drained and refilled the spa. Jets all working." },
    { id: "V-1099", customerId: "c-whitlock", date: "2026-12-21", technician: "Dana Reyes", summary: ["Backwashed filter"], transcript: "Backwashed the sand filter and skimmed." },
    { id: "V-1110", customerId: "c-harbor", date: TECH_TODAY, technician: "Dana Reyes", summary: ["Cleared fountain intake"], transcript: "Cleared the fountain intake, running fine." },
  ],
  slots: [
    { id: "slot-thu-am", date: "2026-12-31", window: "9:00 to 11:00 AM", technician: "Dana Reyes" },
    { id: "slot-thu-pm", date: "2026-12-31", window: "1:00 to 3:00 PM", technician: "Marcus Bell" },
    { id: "slot-mon-am", date: "2027-01-04", window: "8:00 to 10:00 AM", technician: "Dana Reyes" },
    { id: "slot-tue-pm", date: "2027-01-05", window: "2:00 to 4:00 PM", technician: "Marcus Bell" },
  ],
  messages: [{ id: "m1", customerId: "c-nolan", receivedAt: "Tue, Dec 29, 8:05 AM", channel: "Text message", body: HOMEOWNER_MESSAGE, status: "new" }],
  notes: [],
  runs: [],
  bookings: [],
});
