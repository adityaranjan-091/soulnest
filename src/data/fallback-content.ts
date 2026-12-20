import { MoodTag, PostStatus, ReactionType } from "@prisma/client";

export const FALLBACK_STORIES = [
  {
    id: "sample-1",
    title: "The Architecture of Quiet Evenings",
    slug: "the-architecture-of-quiet-evenings",
    contentHtml: `We spend our daylight chasing certainty, but it is in the amber hush of dusk that our truest thoughts dare to step into the clearing.

For years, I treated evenings as an inconvenient boundary—a buffer zone between the productivity of the afternoon and the restorative necessity of sleep. I carried to-do lists into the kitchen, answering emails while the kettle boiled, treating stillness as an enemy of progress.

It was only after a season of quiet exhaustion that I began to understand the architecture of an evening. Stillness is not an empty container waiting to be filled with residual tasks; it is a hearth.

When we turn off the overhead lights and kindle a small lamp, the room contracts in the gentlest way. The obligations of the world retreat beyond the windowpanes. In this smaller, softer circle of light, we are finally invited to meet ourselves without an agenda.

Solitude is not the absence of people, but the presence of oneself.

Tonight, put aside the compulsion to produce. Brew something warm, let the tea steep longer than usual, and listen to the rain brushing against the glass. There is nothing left to prove today.`,
    excerpt:
      "We spend our daylight chasing certainty, but it is in the amber hush of dusk that our truest thoughts dare to step into the clearing.",
    readingTime: 5,
    status: PostStatus.PUBLISHED,
    moodTag: MoodTag.REFLECTIVE,
    featured: true,
    publishedAt: new Date("2026-10-18T18:00:00Z"),
    coverImageUrl: "https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=1200&fit=crop",
    author: {
      id: "author-1",
      displayName: "Elena Rostova",
      username: "elena",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop",
      bio: "Writer and contemplative living in the Pacific Northwest. Tending words on slow living, evening rituals, and mindful presence.",
    },
    nest: {
      id: "nest-1",
      name: "Mindful Solitude",
      slug: "mindful-solitude",
      iconUrl: "🌱",
    },
    reactions: [
      { type: ReactionType.TOUCHED_SOUL, userId: "u1" },
      { type: ReactionType.TOUCHED_SOUL, userId: "u2" },
      { type: ReactionType.MADE_ME_THINK, userId: "u3" },
      { type: ReactionType.RAINY_DAY_BOOKMARK, userId: "u4" },
    ],
    highlights: [
      {
        id: "hl-1",
        text: "Solitude is not the absence of people, but the presence of oneself.",
        note: "A reminder for hurried days.",
        userId: "u1",
        startOffset: 0,
        endOffset: 65,
      },
    ],
    comments: [
      {
        id: "c-1",
        body: "This brought a rare sense of calm to my evening. Thank you for putting into words what so many of us feel.",
        createdAt: new Date("2026-10-19T20:15:00Z"),
        author: {
          id: "c-author-1",
          displayName: "Marcus Vance",
          username: "marcus",
          avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
        },
        replies: [],
      },
    ],
  },
  {
    id: "sample-2",
    title: "Learning to Forgive My Former Ambitions",
    slug: "learning-to-forgive-former-ambitions",
    contentHtml: `In my twenties, success was a skyscraper of accomplishments. At thirty-four, I discovered that peace is a garden that refuses to be rushed.

I used to measure the worth of my days by their velocity. If I wasn't exhausted by dusk, I worried I was falling behind in an invisible race with millions of unseen competitors.

The turning point was subtle. I planted small herbs on a windowsill during a long autumn. I watched the rosemary take weeks to grow an inch. You cannot yell at a seed to grow faster; doing so only disturbs the soil.

The hardest race is the one against a version of yourself you no longer wish to be.

Forgiving former ambitions doesn't mean giving up on devotion or mastery. It means shifting your measure of success from how many rooms you can conquer to how deeply you can inhabit the room you are already in.`,
    excerpt:
      "In my twenties, success was a skyscraper of accomplishments. At thirty-four, I discovered that peace is a garden that refuses to be rushed.",
    readingTime: 7,
    status: PostStatus.PUBLISHED,
    moodTag: MoodTag.VULNERABLE,
    featured: true,
    publishedAt: new Date("2026-10-20T14:30:00Z"),
    coverImageUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&fit=crop",
    author: {
      id: "author-2",
      displayName: "Marcus Vance",
      username: "marcus",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
      bio: "Essayist exploring ambition, slow craft, and the quiet beauty of ordinary afternoons.",
    },
    nest: {
      id: "nest-2",
      name: "Quiet Ambition",
      slug: "quiet-ambition",
      iconUrl: "🕯️",
    },
    reactions: [
      { type: ReactionType.TOUCHED_SOUL, userId: "u1" },
      { type: ReactionType.MADE_ME_THINK, userId: "u2" },
      { type: ReactionType.RAINY_DAY_BOOKMARK, userId: "u3" },
    ],
    highlights: [
      {
        id: "hl-2",
        text: "The hardest race is the one against a version of yourself you no longer wish to be.",
        note: "Patience with growth.",
        userId: "u2",
        startOffset: 0,
        endOffset: 77,
      },
    ],
    comments: [],
  },
  {
    id: "sample-3",
    title: "Notes on Cultivating a Digital Garden",
    slug: "notes-on-digital-gardening",
    contentHtml: `Why write ephemeral streams when we can cultivate slow, evergreen ideas that cross-pollinate across years of mindful curiosity?

On social streams, words are treated as currency meant to be spent in minutes and forgotten by morning. But a digital garden is different: it is an ecosystem of connected thoughts.

In a garden:
1. Notes are never finished; they are tended over time.
2. The topology is associative and quiet, not algorithmic.
3. Planting an unpolished thought is an act of trust, inviting others to walk alongside you.

A garden is never finished; it is simply tended with patience.

When we create spaces designed for slow reading and deep reflection, we reclaim our attention from the algorithms of anxiety. We build an intellectual sanctuary that endures.`,
    excerpt:
      "Why write ephemeral streams when we can cultivate slow, evergreen ideas that cross-pollinate across years of mindful curiosity?",
    readingTime: 9,
    status: PostStatus.PUBLISHED,
    moodTag: MoodTag.DEEP_DIVE,
    featured: true,
    publishedAt: new Date("2026-10-22T09:15:00Z"),
    coverImageUrl: "https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&fit=crop",
    author: {
      id: "author-3",
      displayName: "Aria Chen",
      username: "aria",
      avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=100&h=100&fit=crop",
      bio: "Digital ecologist studying human-computer harmony, note-taking topologies, and digital sanctuaries.",
    },
    nest: {
      id: "nest-3",
      name: "Digital Gardens",
      slug: "digital-gardens",
      iconUrl: "🌿",
    },
    reactions: [
      { type: ReactionType.MADE_ME_THINK, userId: "u1" },
      { type: ReactionType.MADE_ME_THINK, userId: "u2" },
      { type: ReactionType.TOUCHED_SOUL, userId: "u3" },
    ],
    highlights: [
      {
        id: "hl-3",
        text: "A garden is never finished; it is simply tended with patience.",
        note: "Tending without haste.",
        userId: "u3",
        startOffset: 0,
        endOffset: 62,
      },
    ],
    comments: [],
  },
];
