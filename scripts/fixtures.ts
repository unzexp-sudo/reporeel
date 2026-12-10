import type { Cost, Difficulty, Platform } from "@/lib/constants";

/**
 * Fixture catalog for local development (spec section 15). Twenty-four
 * realistic end-user AI tools spread across all 12 categories and all 16 goals,
 * with full editorial fields so every public page renders without a real
 * ingestion run.
 */

export type FixtureStep = { title: string; body: string };

export type FixtureRepo = {
  owner: string;
  name: string;
  title: string;
  tagline: string;
  summary: string;
  description: string;
  whoFor: string[];
  whatYouNeed: string[];
  difficulty: Difficulty;
  cost: Cost;
  needsGpu: boolean;
  platforms: Platform[];
  demoUrl: string | null;
  howToSteps: FixtureStep[];
  stars: number;
  forks: number;
  starsDelta7d: number;
  topics: string[];
  licenseSpdx: string;
  language: string;
  homepage: string | null;
  primaryCategory: string;
  goalSlugs: string[];
  featuredRank: number | null;
};

/** Deterministic GitHub-style id from owner/name so re-runs are idempotent. */
export function githubIdFor(owner: string, name: string): number {
  let hash = 0x811c9dc5;
  const input = (owner + "/" + name).toLowerCase();
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return 900000000 + (hash >>> 0) % 90000000;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Wrap a title into a few short lines for the poster. */
function wrapTitle(title: string): string[] {
  const words = title.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? current + " " + word : word;
    if (candidate.length > 16 && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
    if (lines.length === 2) break;
  }
  if (current) lines.push(current);
  if (lines.length > 2) lines[2] = lines[2].slice(0, 16) + "…";
  return lines.slice(0, 3);
}

/** Build the 720x1280 poster SVG for a repo title (spec 15: sharp from SVG). */
export function buildPosterSvg(title: string, subtitle: string, accent: string): Buffer {
  const lines = wrapTitle(title);
  const fontSize = lines.length > 2 ? 62 : lines.length > 1 ? 72 : 84;
  const lineHeight = fontSize * 1.12;
  const startY = 560 - ((lines.length - 1) * lineHeight) / 2;
  const textBlocks = lines
    .map((line, index) => {
      const y = Math.round(startY + index * lineHeight);
      return (
        '<text x="360" y="' + y + '" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="' +
        fontSize +
        '" font-weight="bold" fill="#FAFAF9">' +
        escapeXml(line) +
        "</text>"
      );
    })
    .join("");
  const svg =
    '<svg width="720" height="1280" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="720" height="1280" fill="#1C1917"/>' +
    '<rect x="0" y="0" width="720" height="280" fill="' + accent + '" opacity="0.16"/>' +
    '<rect x="60" y="140" width="120" height="12" rx="6" fill="' + accent + '"/>' +
    textBlocks +
    '<text x="360" y="1180" text-anchor="middle" font-family="Menlo, Monaco, monospace" font-size="34" fill="#A8A29E">' +
    escapeXml(subtitle) +
    "</text>" +
    "</svg>";
  return Buffer.from(svg);
}

export const FIXTURE_REPOS: FixtureRepo[] = [
  {
    owner: "open-webui",
    name: "open-webui",
    title: "Open WebUI",
    tagline: "A friendly chat interface for any AI model, on your own machine or in the cloud.",
    summary:
      "Open WebUI puts a clean, ChatGPT-style interface in front of local and hosted models. Chat, upload documents to ask questions, and share a private assistant with your team. Everything stays under your control.",
    description: "User-friendly AI interface (supports Ollama, OpenAI API, and more) with document chat.",
    whoFor: ["Teams", "ChatGPT switchers", "Self-hosters"],
    whatYouNeed: ["A browser", "An API key or local model"],
    difficulty: "no_code",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "docker"],
    demoUrl: "https://openwebui.com",
    howToSteps: [
      { title: "Install", body: "Run the Docker command or use the one-click installer." },
      { title: "Pick a model", body: "Point it at Ollama or your API key." },
      { title: "Chat", body: "Start a conversation and upload files to ask about them." },
    ],
    stars: 68000,
    forks: 8200,
    starsDelta7d: 640,
    topics: ["llm", "chatgpt", "ollama", "chatbot", "self-hosted"],
    licenseSpdx: "MIT",
    language: "Svelte",
    homepage: "https://github.com/open-webui/open-webui",
    primaryCategory: "ai-chat-assistants",
    goalSlugs: ["build-my-own-chatbot", "chat-with-my-pdfs"],
    featuredRank: 1,
  },
  {
    owner: "mckaywrigley",
    name: "chatbot-ui",
    title: "Chatbot UI",
    tagline: "A polished chat app you can host yourself and point at any OpenAI-compatible API.",
    summary:
      "Chatbot UI gives you the ChatGPT look without the lock-in. Bring your own key, pick your model, and store chats locally or in your own database.",
    description: "An open source AI chat interface that works with any OpenAI-compatible API.",
    whoFor: ["Developers", "Privacy-minded users"],
    whatYouNeed: ["An API key", "Node.js"],
    difficulty: "copy_paste",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["web"],
    demoUrl: "https://chatbotui.com",
    howToSteps: [
      { title: "Get a key", body: "Create an API key from your provider." },
      { title: "Run locally", body: "Clone the repo and start the app." },
      { title: "Chat", body: "Pick a model and start prompting." },
    ],
    stars: 33000,
    forks: 9200,
    starsDelta7d: 140,
    topics: ["chatgpt", "llm", "chatbot", "openai"],
    licenseSpdx: "MIT",
    language: "TypeScript",
    homepage: "https://github.com/mckaywrigley/chatbot-ui",
    primaryCategory: "ai-chat-assistants",
    goalSlugs: ["build-my-own-chatbot"],
    featuredRank: null,
  },
  {
    owner: "AUTOMATIC1111",
    name: "stable-diffusion-webui",
    title: "Stable Diffusion Web UI",
    tagline: "The classic web interface for generating images with Stable Diffusion models.",
    summary:
      "AUTOMATIC1111 is the most popular way to run Stable Diffusion in the browser. It wraps text-to-image, image-to-image, inpainting and hundreds of extensions behind one local web app.",
    description: "A browser interface based on Gradio for Stable Diffusion image generation.",
    whoFor: ["AI artists", "Prompt tinkerers"],
    whatYouNeed: ["A GPU", "A Stable Diffusion checkpoint"],
    difficulty: "developer",
    cost: "free",
    needsGpu: true,
    platforms: ["web", "windows", "linux", "mac"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Run the install script for your platform." },
      { title: "Add a model", body: "Drop a checkpoint into the models folder." },
      { title: "Generate", body: "Type a prompt and press Generate." },
    ],
    stars: 155000,
    forks: 30000,
    starsDelta7d: 420,
    topics: ["stable-diffusion", "text-to-image", "image-generation", "ai-art"],
    licenseSpdx: "AGPL-3.0",
    language: "Python",
    homepage: "https://github.com/AUTOMATIC1111/stable-diffusion-webui",
    primaryCategory: "image-generation",
    goalSlugs: ["generate-images", "edit-photos"],
    featuredRank: null,
  },
  {
    owner: "comfyanonymous",
    name: "ComfyUI",
    title: "ComfyUI",
    tagline: "A node-based editor for building image and video workflows without code.",
    summary:
      "ComfyUI turns image generation into a visual graph of nodes you connect together. It is fast, scriptable and loved by people who want full control over every step.",
    description: "A powerful and modular stable diffusion GUI with a graph/nodes interface.",
    whoFor: ["Power users", "Artists", "Researchers"],
    whatYouNeed: ["A GPU", "Some patience"],
    difficulty: "developer",
    cost: "free",
    needsGpu: true,
    platforms: ["web", "windows", "linux", "mac"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Download a desktop build or run with Python." },
      { title: "Load a workflow", body: "Drag in a template or build your own graph." },
      { title: "Queue it", body: "Run the prompt and export your result." },
    ],
    stars: 72000,
    forks: 9000,
    starsDelta7d: 810,
    topics: ["stable-diffusion", "text-to-image", "workflow", "ai-art"],
    licenseSpdx: "GPL-3.0",
    language: "Python",
    homepage: "https://github.com/comfyanonymous/ComfyUI",
    primaryCategory: "image-generation",
    goalSlugs: ["generate-images", "run-ai-on-my-laptop"],
    featuredRank: 2,
  },
  {
    owner: "Lightricks",
    name: "LTX-Video",
    title: "LTX-Video",
    tagline: "A fast open video model that turns a sentence into a short clip.",
    summary:
      "LTX-Video generates short, smooth videos from text prompts. It is small enough to run on a single GPU and ships with a simple web demo.",
    description: "Real-time and open source text-to-video generation model from Lightricks.",
    whoFor: ["Creators", "Prototypers"],
    whatYouNeed: ["A GPU", "A few GB of disk"],
    difficulty: "developer",
    cost: "free",
    needsGpu: true,
    platforms: ["web", "windows", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Clone the repo and install dependencies." },
      { title: "Download weights", body: "Fetch the model from Hugging Face." },
      { title: "Generate", body: "Run the script with your prompt." },
    ],
    stars: 12500,
    forks: 1400,
    starsDelta7d: 380,
    topics: ["text-to-video", "video-generation", "diffusion"],
    licenseSpdx: "Apache-2.0",
    language: "Python",
    homepage: "https://github.com/Lightricks/LTX-Video",
    primaryCategory: "video-creation",
    goalSlugs: ["make-videos"],
    featuredRank: null,
  },
  {
    owner: "guoyww",
    name: "AnimateDiff",
    title: "AnimateDiff",
    tagline: "Add motion to any Stable Diffusion image or model with a plug-in module.",
    summary:
      "AnimateDiff injects motion into existing text-to-image models so still images come alive. Combine it with your favourite checkpoints to make short looping animations.",
    description: "Official implementation of AnimateDiff, animating personalized text-to-image models.",
    whoFor: ["Animators", "AI artists"],
    whatYouNeed: ["A GPU", "A Stable Diffusion setup"],
    difficulty: "developer",
    cost: "free",
    needsGpu: true,
    platforms: ["web", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Add AnimateDiff to your SD setup." },
      { title: "Pick a base", body: "Choose a checkpoint and motion module." },
      { title: "Animate", body: "Generate a clip from your prompt." },
    ],
    stars: 16500,
    forks: 1700,
    starsDelta7d: 90,
    topics: ["text-to-video", "animation", "stable-diffusion"],
    licenseSpdx: "Apache-2.0",
    language: "Python",
    homepage: "https://github.com/guoyww/AnimateDiff",
    primaryCategory: "video-creation",
    goalSlugs: ["make-videos"],
    featuredRank: null,
  },
  {
    owner: "coqui-ai",
    name: "TTS",
    title: "Coqui TTS",
    tagline: "A text-to-speech toolkit for cloning voices and generating natural speech.",
    summary:
      "Coqui TTS turns text into speech with a choice of voices, and can clone a voice from a short sample. It runs locally with a simple Python API and a demo server.",
    description: "Deep learning toolkit for text-to-speech, battle-tested in research and production.",
    whoFor: ["Podcasters", "Accessibility builders"],
    whatYouNeed: ["Python", "A few audio samples"],
    difficulty: "developer",
    cost: "free",
    needsGpu: true,
    platforms: ["web", "cli"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Install the TTS package with pip." },
      { title: "Choose a model", body: "Pick a pre-trained voice or train your own." },
      { title: "Synthesize", body: "Pass text in and get an audio file back." },
    ],
    stars: 44000,
    forks: 5600,
    starsDelta7d: 200,
    topics: ["text-to-speech", "voice-cloning", "tts", "audio"],
    licenseSpdx: "MPL-2.0",
    language: "Python",
    homepage: "https://github.com/coqui-ai/TTS",
    primaryCategory: "voice-audio",
    goalSlugs: ["clone-a-voice", "make-music"],
    featuredRank: null,
  },
  {
    owner: "openai",
    name: "whisper",
    title: "Whisper",
    tagline: "Accurate, multilingual speech recognition you can run entirely offline.",
    summary:
      "Whisper transcribes and translates speech in dozens of languages. It handles noisy audio well and runs locally so your recordings never leave your machine.",
    description: "Robust speech recognition via large-scale weak supervision.",
    whoFor: ["Journalists", "Researchers", "Anyone with audio"],
    whatYouNeed: ["Python or a desktop app"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["windows", "mac", "linux", "cli"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Install whisper or a GUI wrapper." },
      { title: "Point at audio", body: "Choose a file or record something." },
      { title: "Transcribe", body: "Get a timestamped transcript." },
    ],
    stars: 88000,
    forks: 11000,
    starsDelta7d: 330,
    topics: ["speech-to-text", "whisper", "transcription", "translation"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/openai/whisper",
    primaryCategory: "voice-audio",
    goalSlugs: ["transcribe-audio", "translate-anything"],
    featuredRank: 3,
  },
    {
    owner: "continuedev",
    name: "continue",
    title: "Continue",
    tagline: "An AI coding assistant that plugs into your editor and understands your codebase.",
    summary:
      "Continue brings code completion and chat into VS Code and JetBrains. Connect it to any model and let it read your repo to answer questions and write code.",
    description: "The leading open-source AI code assistant, built into your IDE.",
    whoFor: ["Developers", "Engineers"],
    whatYouNeed: ["VS Code or JetBrains", "An API key or local model"],
    difficulty: "copy_paste",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["windows", "mac", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Add the extension to your editor." },
      { title: "Connect a model", body: "Choose an API or a local model." },
      { title: "Ask", body: "Select code and ask it to explain or edit." },
    ],
    stars: 30000,
    forks: 3300,
    starsDelta7d: 410,
    topics: ["coding-assistant", "llm", "copilot", "ide"],
    licenseSpdx: "Apache-2.0",
    language: "TypeScript",
    homepage: "https://github.com/continuedev/continue",
    primaryCategory: "coding-helpers",
    goalSlugs: ["write-code-faster"],
    featuredRank: null,
  },
  {
    owner: "gpt-engineer-org",
    name: "gpt-engineer",
    title: "GPT Engineer",
    tagline: "Describe an app in one sentence and watch an agent scaffold the code.",
    summary:
      "GPT Engineer turns a short prompt into a working codebase, file by file. You review and refine each change before it touches your project.",
    description: "AI agent that generates an entire codebase from a natural-language prompt.",
    whoFor: ["Tinkerers", "Prototypers"],
    whatYouNeed: ["An API key", "Terminal basics"],
    difficulty: "copy_paste",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["cli", "web"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Install the CLI from PyPI." },
      { title: "Describe it", body: "Write a one-sentence spec." },
      { title: "Refine", body: "Review and accept the generated files." },
    ],
    stars: 56000,
    forks: 7400,
    starsDelta7d: 230,
    topics: ["ai-agents", "code-generation", "llm", "automation"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/gpt-engineer-org/gpt-engineer",
    primaryCategory: "coding-helpers",
    goalSlugs: ["write-code-faster", "automate-boring-tasks"],
    featuredRank: null,
  },
  {
    owner: "microsoft",
    name: "autogen",
    title: "AutoGen",
    tagline: "A framework for building AI agents that talk to each other to finish tasks.",
    summary:
      "AutoGen lets you spin up a team of agents that plan, write and review together. It handles multi-step workflows so one prompt can drive a whole project.",
    description: "Framework for building multi-agent AI systems that can work together.",
    whoFor: ["Engineers", "Automation builders"],
    whatYouNeed: ["An API key", "Python"],
    difficulty: "developer",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["cli", "web", "docker"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "pip install the AutoGen package." },
      { title: "Define agents", body: "Create roles for each agent." },
      { title: "Run", body: "Start a conversation and watch them collaborate." },
    ],
    stars: 48000,
    forks: 7200,
    starsDelta7d: 320,
    topics: ["ai-agents", "llm", "automation", "mcp"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/microsoft/autogen",
    primaryCategory: "agents-automation",
    goalSlugs: ["automate-boring-tasks", "build-my-own-chatbot"],
    featuredRank: null,
  },
  {
    owner: "Significant-Gravitas",
    name: "AutoGPT",
    title: "AutoGPT",
    tagline: "Give an autonomous agent a goal and let it plan and execute the steps.",
    summary:
      "AutoGPT chains model calls together so an agent can research, write and act toward a goal on its own. A friendly UI keeps the whole run visible and steerable.",
    description: "The original autonomous AI agent platform that pursues goals end to end.",
    whoFor: ["Experimenters", "Automation fans"],
    whatYouNeed: ["An API key", "A browser"],
    difficulty: "copy_paste",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["web", "docker"],
    demoUrl: null,
    howToSteps: [
      { title: "Run", body: "Launch the app locally or in the cloud." },
      { title: "Set a goal", body: "Describe what you want done." },
      { title: "Watch", body: "Review each step the agent proposes." },
    ],
    stars: 175000,
    forks: 47000,
    starsDelta7d: 260,
    topics: ["ai-agents", "autogpt", "llm", "automation"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/Significant-Gravitas/AutoGPT",
    primaryCategory: "agents-automation",
    goalSlugs: ["automate-boring-tasks"],
    featuredRank: null,
  },
  {
    owner: "run-llama",
    name: "llama_index",
    title: "LlamaIndex",
    tagline: "Connect your documents to a language model and ask them questions.",
    summary:
      "LlamaIndex is a data framework that makes your files queryable by an LLM. Ingest PDFs, websites and databases, then chat with them through retrieval.",
    description: "Data framework for LLM applications, powering retrieval-augmented generation.",
    whoFor: ["Developers", "Data teams"],
    whatYouNeed: ["Python or TypeScript", "An API key"],
    difficulty: "developer",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["cli", "web"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Add the library to your project." },
      { title: "Index", body: "Point it at your documents." },
      { title: "Ask", body: "Query your data in plain English." },
    ],
    stars: 45000,
    forks: 6800,
    starsDelta7d: 510,
    topics: ["rag", "llm", "retrieval", "chatbot"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/run-llama/llama_index",
    primaryCategory: "chat-with-your-docs",
    goalSlugs: ["chat-with-my-pdfs", "research-faster"],
    featuredRank: null,
  },
  {
    owner: "imartinez",
    name: "privateGPT",
    title: "PrivateGPT",
    tagline: "Ask questions about your documents with everything running on your own machine.",
    summary:
      "PrivateGPT keeps your files private while still letting an LLM answer questions about them. It runs fully offline and never sends your data anywhere.",
    description: "Interact with your documents using the power of LLMs, 100% locally.",
    whoFor: ["Privacy-first teams", "Researchers"],
    whatYouNeed: ["A computer", "Some disk space"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "windows", "mac", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Clone the repo and install it." },
      { title: "Add documents", body: "Drop files into the source folder." },
      { title: "Ask", body: "Chat with your documents locally." },
    ],
    stars: 58000,
    forks: 6000,
    starsDelta7d: 180,
    topics: ["rag", "local-llm", "privacy", "chatbot"],
    licenseSpdx: "Apache-2.0",
    language: "Python",
    homepage: "https://github.com/imartinez/privateGPT",
    primaryCategory: "chat-with-your-docs",
    goalSlugs: ["chat-with-my-pdfs", "run-ai-on-my-laptop"],
    featuredRank: null,
  },
  {
    owner: "ggerganov",
    name: "llama.cpp",
    title: "llama.cpp",
    tagline: "Run large language models on almost any hardware, with no fancy setup.",
    summary:
      "llama.cpp is a lightweight engine that runs quantized LLMs on CPUs and GPUs alike. It powers a huge ecosystem of local chat apps and tools.",
    description: "LLM inference in C/C++ with minimal setup, running models on commodity hardware.",
    whoFor: ["Tinkerers", "Local AI fans"],
    whatYouNeed: ["A terminal", "A model file"],
    difficulty: "developer",
    cost: "free",
    needsGpu: false,
    platforms: ["cli", "windows", "mac", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Build", body: "Compile the binary for your machine." },
      { title: "Download", body: "Grab a GGUF model file." },
      { title: "Run", body: "Start chatting from the terminal." },
    ],
    stars: 92000,
    forks: 10400,
    starsDelta7d: 470,
    topics: ["llama", "local-llm", "ollama", "inference"],
    licenseSpdx: "MIT",
    language: "C++",
    homepage: "https://github.com/ggerganov/llama.cpp",
    primaryCategory: "local-private-ai",
    goalSlugs: ["run-ai-on-my-laptop"],
    featuredRank: null,
  },
  {
    owner: "ollama",
    name: "ollama",
    title: "Ollama",
    tagline: "Run open models locally with a single command and a friendly API.",
    summary:
      "Ollama downloads, runs and manages open models on your laptop with one command. It works offline, keeps your data private, and plugs into dozens of apps.",
    description: "Get up and running with large language models locally.",
    whoFor: ["Everyone", "Local AI fans"],
    whatYouNeed: ["A laptop", "A few GB of disk"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["mac", "windows", "linux", "cli"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Download the app for your platform." },
      { title: "Pull a model", body: "Run a one-line command to fetch one." },
      { title: "Chat", body: "Ask questions or build on the API." },
    ],
    stars: 120000,
    forks: 9800,
    starsDelta7d: 720,
    topics: ["ollama", "local-llm", "llama", "llm"],
    licenseSpdx: "MIT",
    language: "Go",
    homepage: "https://github.com/ollama/ollama",
    primaryCategory: "local-private-ai",
    goalSlugs: ["run-ai-on-my-laptop", "build-my-own-chatbot"],
    featuredRank: 5,
  },
    {
    owner: "paperlab",
    name: "scholar-ai",
    title: "Scholar AI",
    tagline: "Search, summarise and compare research papers with an AI copilot.",
    summary:
      "Scholar AI pulls papers together and answers your questions with citations. It summarises long articles and helps you compare findings across studies.",
    description: "AI research assistant for discovering and summarising academic papers.",
    whoFor: ["Students", "Researchers"],
    whatYouNeed: ["An API key", "A browser"],
    difficulty: "no_code",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["web"],
    demoUrl: "https://scholar-ai.example.com",
    howToSteps: [
      { title: "Search", body: "Type a topic or paste a paper link." },
      { title: "Summarise", body: "Get a plain-English overview." },
      { title: "Compare", body: "Ask it to weigh findings across papers." },
    ],
    stars: 9800,
    forks: 900,
    starsDelta7d: 150,
    topics: ["summarization", "rag", "research", "llm"],
    licenseSpdx: "Apache-2.0",
    language: "TypeScript",
    homepage: "https://github.com/paperlab/scholar-ai",
    primaryCategory: "writing-research",
    goalSlugs: ["research-faster", "summarize-anything"],
    featuredRank: null,
  },
  {
    owner: "quill-works",
    name: "scribe",
    title: "Scribe",
    tagline: "An AI writing assistant that drafts, rewrites and shortens your text.",
    summary:
      "Scribe helps you write faster with drafting, summarising and tone tools. Paste anything and get a cleaner version in seconds.",
    description: "Local-first AI writing assistant for drafting and editing text.",
    whoFor: ["Writers", "Students", "Professionals"],
    whatYouNeed: ["An API key", "A browser"],
    difficulty: "no_code",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["web"],
    demoUrl: "https://scribe.example.com",
    howToSteps: [
      { title: "Open", body: "Launch the web app." },
      { title: "Paste", body: "Drop in your draft." },
      { title: "Rewrite", body: "Choose a tone and apply edits." },
    ],
    stars: 12400,
    forks: 1100,
    starsDelta7d: 130,
    topics: ["writing", "summarization", "llm", "productivity"],
    licenseSpdx: "MIT",
    language: "TypeScript",
    homepage: "https://github.com/quill-works/scribe",
    primaryCategory: "writing-research",
    goalSlugs: ["summarize-anything", "translate-anything"],
    featuredRank: null,
  },
  {
    owner: "n8n-io",
    name: "n8n",
    title: "n8n",
    tagline: "Automate boring work by connecting apps with visual, no-code workflows.",
    summary:
      "n8n links your apps into automated workflows you build by dragging nodes. Add AI steps to summarise, classify or reply, all without writing code.",
    description: "Workflow automation tool with 400+ integrations and fair-code licensing.",
    whoFor: ["Ops teams", "No-code builders"],
    whatYouNeed: ["A browser", "A server or the cloud"],
    difficulty: "no_code",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "docker"],
    demoUrl: "https://n8n.io",
    howToSteps: [
      { title: "Run", body: "Self-host or sign up for cloud." },
      { title: "Build", body: "Drag nodes to connect two apps." },
      { title: "Activate", body: "Switch the workflow on and let it run." },
    ],
    stars: 72000,
    forks: 19000,
    starsDelta7d: 640,
    topics: ["automation", "no-code", "workflow", "ai-agents"],
    licenseSpdx: "Fair",
    language: "TypeScript",
    homepage: "https://github.com/n8n-io/n8n",
    primaryCategory: "productivity",
    goalSlugs: ["automate-boring-tasks"],
    featuredRank: 4,
  },
  {
    owner: "rayslab",
    name: "background-remover",
    title: "Background Remover",
    tagline: "Remove the background from any photo in one click, right in the browser.",
    summary:
      "Background Remover cuts a person or object out of a photo using a local model. Drop an image, get a transparent PNG back, no upload required.",
    description: "AI-powered background removal that runs entirely in your browser.",
    whoFor: ["Designers", "Sellers", "Everyone"],
    whatYouNeed: ["A browser"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "cli"],
    demoUrl: "https://background-remover.example.com",
    howToSteps: [
      { title: "Open", body: "Visit the demo page." },
      { title: "Drop", body: "Drag in a photo." },
      { title: "Download", body: "Save the transparent PNG." },
    ],
    stars: 7900,
    forks: 800,
    starsDelta7d: 90,
    topics: ["background-removal", "image-processing", "segmentation"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/rayslab/background-remover",
    primaryCategory: "design-creative",
    goalSlugs: ["remove-a-background", "edit-photos"],
    featuredRank: null,
  },
  {
    owner: "upscayl",
    name: "upscayl",
    title: "Upscayl",
    tagline: "Upscale low-res images into sharp, high-resolution pictures for free.",
    summary:
      "Upscayl is a desktop app that enlarges images with AI while preserving detail. It works offline and handles photos, art and screenshots.",
    description: "Free and open source AI image upscaler with a friendly desktop app.",
    whoFor: ["Designers", "Photographers"],
    whatYouNeed: ["A desktop computer"],
    difficulty: "no_code",
    cost: "free",
    needsGpu: false,
    platforms: ["mac", "windows", "linux"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Download the desktop app." },
      { title: "Pick an image", body: "Choose a file to enlarge." },
      { title: "Upscale", body: "Select a scale and export." },
    ],
    stars: 38000,
    forks: 4000,
    starsDelta7d: 210,
    topics: ["upscaling", "image-processing", "ai-art"],
    licenseSpdx: "AGPL-3.0",
    language: "TypeScript",
    homepage: "https://github.com/upscayl/upscayl",
    primaryCategory: "design-creative",
    goalSlugs: ["edit-photos"],
    featuredRank: null,
  },
  {
    owner: "streamlit",
    name: "streamlit",
    title: "Streamlit",
    tagline: "Turn a Python script into a shareable data app in minutes.",
    summary:
      "Streamlit lets you build interactive charts and dashboards with plain Python. Add a few lines and you have a web app anyone can use.",
    description: "The fastest way to build and share data apps in Python.",
    whoFor: ["Data scientists", "Analysts"],
    whatYouNeed: ["Python", "A data set"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "cli"],
    demoUrl: "https://streamlit.io",
    howToSteps: [
      { title: "Install", body: "pip install streamlit." },
      { title: "Write", body: "Add a widget to your script." },
      { title: "Run", body: "Launch the app in your browser." },
    ],
    stars: 44000,
    forks: 3900,
    starsDelta7d: 160,
    topics: ["data-science", "dashboard", "python", "visualization"],
    licenseSpdx: "Apache-2.0",
    language: "Python",
    homepage: "https://github.com/streamlit/streamlit",
    primaryCategory: "data-analysis",
    goalSlugs: ["research-faster", "study-smarter"],
    featuredRank: null,
  },
  {
    owner: "gradio-app",
    name: "gradio",
    title: "Gradio",
    tagline: "Build a web UI for any machine-learning model with a few lines of code.",
    summary:
      "Gradio wraps your model in an interactive web interface you can share instantly. It is the fastest way to demo an AI project.",
    description: "Python library for quickly creating ML demos and web apps.",
    whoFor: ["ML engineers", "Researchers"],
    whatYouNeed: ["Python", "A model"],
    difficulty: "copy_paste",
    cost: "free",
    needsGpu: false,
    platforms: ["web", "cli"],
    demoUrl: "https://gradio.app",
    howToSteps: [
      { title: "Install", body: "pip install gradio." },
      { title: "Wrap", body: "Point it at your function." },
      { title: "Share", body: "Publish the auto-generated UI." },
    ],
    stars: 42000,
    forks: 3200,
    starsDelta7d: 140,
    topics: ["no-code", "machine-learning", "demo", "ui"],
    licenseSpdx: "Apache-2.0",
    language: "Python",
    homepage: "https://github.com/gradio-app/gradio",
    primaryCategory: "data-analysis",
    goalSlugs: ["build-my-own-chatbot", "automate-boring-tasks"],
    featuredRank: null,
  },
  {
    owner: "danielmiessler",
    name: "fabric",
    title: "Fabric",
    tagline: "A collection of AI prompts that extract, summarise and organise anything.",
    summary:
      "Fabric is a toolbox of reusable prompts for everyday thinking tasks. Pipe in a YouTube video or an article and get notes, summaries or plans out.",
    description: "An open-source framework for augmenting humans using AI prompts.",
    whoFor: ["Thinkers", "Note-takers"],
    whatYouNeed: ["An API key", "A terminal"],
    difficulty: "copy_paste",
    cost: "needs_api_key",
    needsGpu: false,
    platforms: ["cli", "web"],
    demoUrl: null,
    howToSteps: [
      { title: "Install", body: "Install the Fabric CLI." },
      { title: "Pick a pattern", body: "Choose a prompt from the library." },
      { title: "Pipe", body: "Feed in content and read the output." },
    ],
    stars: 41000,
    forks: 4200,
    starsDelta7d: 360,
    topics: ["prompts", "automation", "summarization", "productivity"],
    licenseSpdx: "MIT",
    language: "Python",
    homepage: "https://github.com/danielmiessler/fabric",
    primaryCategory: "productivity",
    goalSlugs: ["automate-boring-tasks", "summarize-anything"],
    featuredRank: null,
  },
];

