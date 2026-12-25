// The building site. Add a project here and it gets its own lot, button and details on the page.
//   status: "Idea" shows a blueprint, "Building" is half built with a crane, "Shipped" is finished.
//   model:  "phone", "fan", "dial" or "tower" (used when you leave it out).
//   link:   optional web address.
export const BUILDS = [
  { name: "Item Finder", status: "Building", model: "phone", about: "Point an iPhone at a room, and a local model finds the thing you’re looking for.", next: "Test item detection on the same Wi-Fi.", tags: "Computer vision, local AI" },
  { name: "HVAC intake agent", status: "Building", model: "fan", about: "A free assistant that takes service requests and sends each one to the right person. It runs locally.", next: "Test requests it can’t handle, and other edge cases.", tags: "Python, automation" },
  { name: "Token Tracker", status: "Idea", model: "dial", about: "A browser overlay that shows how hard a local model is working, in tokens per second.", next: "Explore Ollama’s timing and token numbers.", tags: "Browser extension, Ollama" },
];
