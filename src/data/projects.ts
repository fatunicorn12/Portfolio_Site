import type { Project } from '../components/ProjectCard';

export const projects: Project[] = [
  {
    title: "Scribble Parkour",
    description: "A first-person parkour game drawn in pen: the hands, bodies and world are scribbles that boil like a sketch, and thrown ink turns surfaces solid. Wall runs, ledge grabs, dashes, gliding and grappling across nine notebook levels. Plays in a desktop browser.",
    technologies: ["Unity", "C#", "URP", "WebGL", "Jobs"],
    liveUrl: "/scribble-parkour/",
    liveLabel: "Play",
    status: "In Progress"
  },
  {
    title: "Junk Drawer Slugfest",
    description: "A browser card game for 2–6 players, online with friends or offline against bots. A pure TypeScript rules engine is shared by client and server, and each room runs on its own Cloudflare Durable Object over WebSockets.",
    technologies: ["TypeScript", "React", "Vite", "Tailwind CSS", "Cloudflare Workers", "Durable Objects", "Playwright"],
    liveUrl: "/junk-drawer-slugfest/",
    liveLabel: "Play",
    status: "In Progress"
  },
  {
    title: "GaussianLOD",
    description: "A Unity package that adds clustered level of detail to Gaussian splat scenes so they run in VR. An octree bake splits the splat cloud into clusters, then GPU compute passes cull, pick LOD, and sort only the splats that matter each frame.",
    technologies: ["Unity", "C#", "HLSL Compute", "VR", "Gaussian Splatting"],
    githubUrl: "https://github.com/fatunicorn12/GaussianLOD",
    status: "In Progress"
  },
  {
    title: "Castle Crashers Mod Tools",
    description: "A reverse-engineering toolkit for Castle Crashers' encrypted asset files: Blowfish decryption with byte-identical re-encryption, Frida file-I/O tracing, texture import/export, and a visual collision editor for building custom levels.",
    technologies: ["Python", "Frida", "Reverse Engineering", "Blowfish", "SWF"],
    githubUrl: "https://github.com/fatunicorn12/castle-crashers-mod-tools",
    status: "In Progress"
  },
  {
    title: "DNC-Defender",
    description: "A FastAPI service that scores incoming calls for scam risk with Twilio carrier lookups and IPQualityScore, plays automatic Do Not Call responses, and logs TCPA violations. Hardened with API-key auth, rate limiting, and circuit breakers.",
    technologies: ["Python", "FastAPI", "SQLAlchemy", "Alembic", "Twilio", "Docker", "pytest"],
    githubUrl: "https://github.com/fatunicorn12/DNC-Defender",
    status: "Completed"
  },
  {
    title: "Reddit Vibecoder",
    description: "Automatically transforms Reddit posts into fully functional, AI-generated apps by chaining Gemini and Claude inside a Dockerized pipeline with GitHub deployment.",
    technologies: ["Python", "JS", "Docker", "PRAW", "Selenium", "Claude", "Gemini"],
    githubUrl: "https://github.com/fatunicorn12/Reddit-Vibecoder",
    status: "In Progress"
  },
  {
    title: "Twitter Clone",
    description: "A full-stack Twitter/X clone with JWT authentication, posts, comments, likes, follows, notifications, and Cloudinary image uploads.",
    technologies: ["React", "Node.js", "Express", "MongoDB", "Tailwind CSS", "React Query"],
    githubUrl: "https://github.com/fatunicorn12/x-twitter-clone",
    status: "Completed"
  },
  {
    title: "Dungeon Doors 3D Game",
    description: "A roguelike arena game focused on defeating enemies, purchasing items, and collecting weapons.",
    technologies: ["Unity", "C#"],
    githubUrl: "https://github.com/fatunicorn12/Dungeon-Doors-Unity",
    liveUrl: "https://www.youtube.com/watch?v=WW6Q0j6nqtY",
    liveLabel: "Watch Demo",
    status: "Completed"
  },
  {
    title: "Sumo Snowballs Game",
    description: "A fun take on a Mario Party inspired minigame.",
    technologies: ["Unity", "C#"],
    githubUrl: "https://github.com/fatunicorn12/Sumo-Snowballs",
    liveUrl: "https://www.youtube.com/watch?v=ET5Q-V5N7qg",
    liveLabel: "Watch Demo",
    status: "Completed"
  }
];
