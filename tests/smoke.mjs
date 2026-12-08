import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("index.html", "utf8");
const js = readFileSync("script.js", "utf8");
const css = readFileSync("style.css", "utf8") + "\n" + readFileSync("reference.css", "utf8");

// 1. JavaScript must parse before it can be deployed.
new Function(js);

// 2. Static HTML IDs must be unique.
const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
assert.deepEqual([...new Set(duplicates)], [], "Duplicate HTML id attributes found");

// 3. Every identified HTML button must have a corresponding JS reference.
const buttonIds = [...html.matchAll(/<button\\b[^>]*\\bid=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
const unreferenced = buttonIds.filter(id => !js.includes(id));
assert.deepEqual(unreferenced, [], "Buttons with IDs but no JS reference found");

// 4. Chat navigation must be hidden only by the role-controlled hidden attribute.
// An inline display:none overrides the JS that removes the hidden attribute.
const chatNav = html.match(/<a\\b[^>]*id=["']chats-nav-button["'][^>]*>/i)?.[0];
assert.ok(chatNav, "Chat navigation link is missing");
assert.doesNotMatch(chatNav, /style=["'][^"']*display\\s*:\\s*none/i, "Chat navigation has a permanent inline display:none");
assert.match(css, /#chats-nav-button\\[hidden\\]\\s*\\{\\s*display:\\s*none\\s*!important/i, "Role-hidden chat navigation CSS rule is missing");

// 5. Key loading and chat paths must retain their handlers and recovery UI.
assert.match(js, /async function showChats\\s*\\([\\s\\S]*?await loadChatRooms\\(\\)/, "Chat navigation no longer loads the room list");
assert.match(js, /async function loadChatRooms\\s*\\([\\s\\S]*?catch\\s*\\(error\\)/, "Chat room loading has no error recovery");
assert.match(js, /async function loadScheduleSlots\\s*\\([\\s\\S]*?catch\\s*\\(error\\)/, "Schedule loading has no error recovery");
assert.match(js, /async function loadInfoPages\\s*\\([\\s\\S]*?catch\\s*\\(error\\)/, "Information pages loading has no error recovery");

console.log("VISHERAL STORIES smoke checks passed");
console.log(`Checked: JS syntax, ${ids.length} unique HTML IDs, ${buttonIds.length} identified buttons, chat visibility, and core loading handlers.`);
