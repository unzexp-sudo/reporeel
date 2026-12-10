/** Seeded taxonomy (spec section 8). Editable in admin afterwards. */

export type SeedCategory = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  sort: number;
};

export type SeedGoal = {
  slug: string;
  name: string;
  emoji: string;
  description: string;
  sort: number;
};

export const SEED_CATEGORIES: SeedCategory[] = [
  { slug: "ai-chat-assistants", name: "AI Chat & Assistants", description: "Talk to a model that can help you think, write and plan.", icon: "message-circle", color: "#6D5EF5", sort: 10 },
  { slug: "image-generation", name: "Image Generation", description: "Turn a sentence into a picture.", icon: "image", color: "#EC4899", sort: 20 },
  { slug: "video-creation", name: "Video Creation", description: "Make and edit video with AI help.", icon: "video", color: "#F97316", sort: 30 },
  { slug: "voice-audio", name: "Voice & Audio", description: "Speech, music, transcription and voice cloning.", icon: "mic", color: "#14B8A6", sort: 40 },
  { slug: "coding-helpers", name: "Coding Helpers", description: "Write, explain and fix code faster.", icon: "code", color: "#3B82F6", sort: 50 },
  { slug: "agents-automation", name: "Agents & Automation", description: "Give an AI a job and let it run.", icon: "workflow", color: "#8B5CF6", sort: 60 },
  { slug: "chat-with-your-docs", name: "Chat With Your Docs", description: "Ask questions about your own files.", icon: "file-text", color: "#0EA5E9", sort: 70 },
  { slug: "local-private-ai", name: "Local & Private AI", description: "Run models on your own machine.", icon: "hard-drive", color: "#22C55E", sort: 80 },
  { slug: "writing-research", name: "Writing & Research", description: "Draft, summarise and explore ideas.", icon: "pen-line", color: "#EAB308", sort: 90 },
  { slug: "productivity", name: "Productivity", description: "Automate the boring parts of your day.", icon: "zap", color: "#F59E0B", sort: 100 },
  { slug: "design-creative", name: "Design & Creative", description: "Edit photos, make art and build layouts.", icon: "palette", color: "#F43F5E", sort: 110 },
  { slug: "data-analysis", name: "Data & Analysis", description: "Understand numbers without a spreadsheet degree.", icon: "bar-chart-3", color: "#06B6D4", sort: 120 },
];

export const SEED_GOALS: SeedGoal[] = [
  { slug: "chat-with-my-pdfs", name: "Chat with my PDFs", emoji: "📄", description: "Ask questions about long documents.", sort: 10 },
  { slug: "clone-a-voice", name: "Clone a voice", emoji: "🎙️", description: "Make a voice that sounds like someone you know.", sort: 20 },
  { slug: "make-videos", name: "Make videos", emoji: "🎬", description: "Turn text or ideas into watchable video.", sort: 30 },
  { slug: "remove-a-background", name: "Remove a background", emoji: "🪄", description: "Cut a person or object out of a photo.", sort: 40 },
  { slug: "run-ai-on-my-laptop", name: "Run AI on my laptop", emoji: "💻", description: "Keep everything private and offline.", sort: 50 },
  { slug: "automate-boring-tasks", name: "Automate boring tasks", emoji: "🤖", description: "Let an agent do the repetitive work.", sort: 60 },
  { slug: "write-code-faster", name: "Write code faster", emoji: "⌨️", description: "Get help writing and fixing code.", sort: 70 },
  { slug: "transcribe-audio", name: "Transcribe audio", emoji: "📝", description: "Turn speech into text.", sort: 80 },
  { slug: "generate-images", name: "Generate images", emoji: "🎨", description: "Create pictures from a prompt.", sort: 90 },
  { slug: "make-music", name: "Make music", emoji: "🎵", description: "Generate songs, beats or stems.", sort: 100 },
  { slug: "translate-anything", name: "Translate anything", emoji: "🌍", description: "Text, documents and audio in another language.", sort: 110 },
  { slug: "build-my-own-chatbot", name: "Build my own chatbot", emoji: "💬", description: "Make a chat assistant for your own data.", sort: 120 },
  { slug: "edit-photos", name: "Edit photos", emoji: "📷", description: "Touch up, upscale or restyle images.", sort: 130 },
  { slug: "summarize-anything", name: "Summarize anything", emoji: "📚", description: "Get the point of long text quickly.", sort: 140 },
  { slug: "study-smarter", name: "Study smarter", emoji: "🎓", description: "Learn a topic with an AI tutor.", sort: 150 },
  { slug: "research-faster", name: "Research faster", emoji: "🔎", description: "Gather and compare sources in minutes.", sort: 160 },
];
