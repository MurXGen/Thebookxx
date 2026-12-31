// Why India Post is holding a parcel ("On hold by India Post"). One list for
// Manage Orders (where the reason is picked) and the customer's order page.
// The picked note is saved in the sheet's "Hold Reason" column, in the words the
// customer reads; the reason is read back from those words.
//  label  short name in Manage Orders
//  note   what the customer reads (can be edited before saving)
//  big    the large words on the order page
//  help   what the customer can do
//  scene  picture in public/order
//  re     matches the note, and India Post's own remarks in the tracking file
export const HOLD_REASON_COL = "Hold Reason";
export const holdNoteOf = (order) => String(order?.[HOLD_REASON_COL] || "").replace(/\s+/g, " ").trim();

export const HOLD_REASONS = [
  { id: "door", label: "Door locked", big: "Door locked", scene: "locked", note: "The postman came, but the door was locked", help: "Tell us a good time and we'll ask them to come again", re: /door\W*(was\s*)?(lock|clos)|house\s*(is\s*)?lock|premises\s*clos/i },
  { id: "address", label: "Address incomplete", big: "Address needed", scene: "address", note: "The postman couldn't find your address because some details are missing", help: "Send us your flat or house number and a landmark", re: /insufficient|incomplete|address.*(missing|incorrect|wrong)|details are missing|no\s*such\s*(address|number|street)/i },
  { id: "pincode", label: "Wrong pincode", big: "Check pincode", scene: "address", note: "The pincode doesn't match your address", help: "Send us the right pincode and we'll fix it", re: /pin\s*code|wrong\s*pin|missent|mis-?rout/i },
  { id: "unknown", label: "Not known at address", big: "Not found", scene: "address", note: "The postman couldn't find anyone by your name at this address", help: "Send us the name on the door, or a new address", re: /no\s*such\s*person|not\s*known|by your name|cannot\s*be\s*located|untrace|not\s*found/i },
  { id: "moved", label: "Customer has moved", big: "New address?", scene: "address", note: "The postman was told that you have moved from this address", help: "Send us your new address and pincode", re: /\bmoved\b|left\s*(without|the\s*(place|address))|shifted/i },
  { id: "phone", label: "Phone not reachable", big: "Missed call", scene: "phone", note: "The postman called, but couldn't reach you on the phone", help: "Send us a number that is switched on", re: /phone|mobile|not\s*reach|unreach|switched\s*off|not\s*respond|not\s*contactable|couldn't reach/i },
  { id: "away", label: "Nobody at home", big: "Not at home", scene: "locked", note: "The postman came, but nobody was home to take the parcel", help: "Tell us a good time, or who can take it for you", re: /nobody|no\s*one|not\s*at\s*home|(addressee|recipient|consignee|customer)\s*(is\s*|was\s*)?(absent|not\s*available|unavailable)|\babsent\b/i },
  { id: "cash", label: "Cash not ready", big: "Cash needed", scene: "pay", note: "The cash on delivery amount wasn't ready when the postman came", help: "Keep the amount ready, or pay online with us now", re: /\bcash\b|\bcod\b|amount.*(not|wasn't)\s*(ready|paid)|payment/i },
  { id: "later", label: "Asked to come later", big: "Coming later", scene: "wait", note: "The postman was asked to deliver it on another day", help: "Tell us the day that suits you", re: /another\s*day|later\s*deliver|(deliver|come)\w*\s*later|future\s*deliver|on\s*request|instruction/i },
  { id: "entry", label: "Gate or entry not allowed", big: "No entry", scene: "locked", note: "The postman wasn't allowed inside your building or gate", help: "Please tell your security, or meet them at the gate", re: /entry|\bgate\b|security|restricted|not\s*allowed/i },
  { id: "refused", label: "Refused at the door", big: "Not accepted", scene: "office", note: "Someone at your address didn't accept the parcel", help: "Was it a mistake? Tell us and we'll send it again", re: /refus|reject|didn't accept|not\s*accept/i },
  { id: "pickup", label: "Collect from post office", big: "Collect it", scene: "office", note: "Your parcel is kept at your local post office for you to collect", help: "Take a photo ID and your tracking ID with you", re: /collect|pick\s*up|window\s*deliver|deposit|kept at your/i },
  { id: "delay", label: "Rain, holiday or strike", big: "Short delay", scene: "wait", note: "Your post office couldn't deliver because of rain, a holiday or a strike", help: "You don't need to do anything. It will come on a working day", re: /\brain|holiday|strike|flood|weather|bandh|curfew|natural/i },
];

export const isPostHold = (status) => /hold/i.test(String(status || "")) && /post/i.test(String(status || ""));

// A saved note or an India Post remark → its reason, or null.
export function holdReasonOf(text) {
  const t = String(text || "").trim();
  if (!t) return null;
  const low = t.toLowerCase();
  return HOLD_REASONS.find((r) => low.startsWith(r.note.toLowerCase())) || HOLD_REASONS.find((r) => r.re.test(t)) || null;
}
