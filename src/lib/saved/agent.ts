import type { AgentReply } from "../agent/schema";

export const SAVED_TOOL_CALLS = [
  { name: "get_customer", input: { customer_id: "c-nolan" } },
  { name: "get_service_history", input: { customer_id: "c-nolan" } },
  { name: "get_available_visits", input: { before_date: "2027-01-02" } },
  { name: "propose_visit", input: { customer_id: "c-nolan", slot_id: "slot-thu-am", reason: "Earliest opening before Saturday, on the day Dana already wanted to recheck the water." } },
];

export const SAVED_REPLY: AgentReply = {
  findings: [
    { statement: "Dana noted slightly cloudy water on Monday and wanted to recheck it Thursday.", record_id: "V-1111", quote: "Water's a little cloudy, should check it Thursday" },
    { statement: "The filter was dirty on Monday, and Dana cleaned it.", record_id: "V-1111", quote: "Filter was dirty so I cleaned it" },
    { statement: "There were heavy leaves in the pool the week before.", record_id: "V-1102", quote: "Lots of leaves after the wind" },
  ],
  cause: "possible",
  cause_summary: "Cloudy water was noted the day before it turned green, so the two may be related. No technician recorded a cause, so it needs a look in person.",
  reply_draft:
    "Hi Priya, thanks for letting us know, especially with people coming over Saturday. When Dana was there Monday, the water looked a little cloudy and the filter was dirty, so Dana cleaned it and planned to check the water again. That may be related, but we can't be sure why it's green until someone takes a look. Could Dana come by Thursday, December 31, between 9:00 and 11:00 AM?",
};
