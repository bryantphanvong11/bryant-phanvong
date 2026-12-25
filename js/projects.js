// Every project in one line. The track and the 60-second version both read this list.
const GH = "https://github.com/bryantphanvong11/", WEB = "https://bryantphanvong11.github.io/";
export const PROJECTS = [
  { id: "pages", name: "Website crawler", shape: "pages", size: 17, tip: 0.55, up: 3.4, about: "Found and checked 10,187 pages of the Washington State Attorney General’s website, so the team could plan its redesign.", tags: "Python, Playwright, Axe", link: GH + "web-content-audit-crawler", linkText: "See the code" },
  { id: "work", name: "Keyboard Checker", shape: "keyboard", size: 16, tip: 0.75, up: 3.2, about: "A Chrome extension that finds the parts of a website you can’t reach without a mouse.", tags: "JavaScript, WCAG 2.1" },
  { id: "jarvis", name: "Jarvis", shape: "jarvis", size: 13, up: 0.6, about: "My own version of the assistant from Iron Man. It listens, thinks and talks on a Mac, with no cloud service.", tags: "Python, Swift, Qwen3, Whisper", link: GH + "bryant-phanvong/tree/main/jarvis", linkText: "See the code" },
  { id: "tiny-llm", name: "Tiny LLM", shape: "llm", size: 13, about: "A small language model I’m building from scratch to learn how they work.", tags: "In progress" },
  { id: "path", name: "Path", shape: "path", size: 17, about: "A dashboard for becoming a software engineer, where study hours grow into a 3D city.", tags: "JavaScript, three.js, Supabase", link: GH + "path-dashboard", linkText: "See the code" },
  { id: "slow", name: "Slow", shape: "slow", size: 16, about: "A Safari start page with nothing to scroll, just the time, a search bar and drifting contour lines.", tags: "Safari extension" },
  { id: "trader", name: "Trading model", shape: "trader", size: 16, about: "A 70-billion-parameter model on my Mac Studio that reads breaking news and places trades on its own.", tags: "Local AI, Llama 3.3" },
  { id: "homes", name: "Home finder", shape: "homes", size: 17, about: "Works out what you can afford, then ranks nine Renton neighborhoods by fit.", tags: "JavaScript", link: WEB + "RealEstateSearch/", linkText: "Use it" },
  { id: "pho", name: "Pho Asia", shape: "pho", size: 15, about: "A website for a Vietnamese noodle house with locations in Renton and Everett.", tags: "Restaurant website", link: WEB + "Pho-Asia/", linkText: "Visit the site" },
  { id: "momoya", name: "Momoya", shape: "momoya", size: 15, about: "A website for a family-owned sushi and bento spot in Renton.", tags: "Restaurant website", link: WEB + "Momoya/", linkText: "Visit the site" },
  { id: "next", name: "Under construction", shape: "builds", size: 17, about: "What I’m building now: an item finder, an HVAC intake agent and a token tracker.", tags: "In progress" },
];
