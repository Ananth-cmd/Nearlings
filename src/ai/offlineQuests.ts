/**
 * Offline quest generator. Used when no AI provider is configured, when the
 * device is offline, or when a provider call fails. Picks from hand-written
 * templates filtered by weather, time of day, age band, energy and mode.
 */
import { hash32, questXp, type Category, type Energy, type Mode, type Quest, type QuestAsk, type QuestContext } from '../../shared/quest';

interface Template {
  title: string;
  emoji: string;
  blurb: string;
  steps: string[];
  minutes: number;
  energy: Energy;
  mode: Mode;
  category: Category;
  place: string;
  icebreaker: string;
  safety: string;
  /** Needs open sky; skipped when raining. */
  outdoor?: boolean;
  /** Suitable after dark (busy, lit, indoor or sheltered). */
  night?: boolean;
  /** Singapore-specific wording. */
  sg?: boolean;
  /** Only makes sense while it is raining. */
  rainOnly?: boolean;
  tags?: string[];
}

const T: Template[] = [
  // energy 1: low-key
  { title: 'Golden Hour Snap', emoji: '📸', blurb: 'Take a 15-minute photo walk and capture three things that made you smile.', steps: ['Walk somewhere you rarely go', 'Photograph three small joys', 'Show one photo to someone and say why you like it'], minutes: 15, energy: 1, mode: 'solo', category: 'create', place: 'neighbourhood walk', icebreaker: 'Sorry, quick one: is this view always this nice?', safety: 'Keep to lit paths and stay aware.', outdoor: true, tags: ['photography', 'nature', 'art'] },
  { title: 'Compliment Drop', emoji: '💐', blurb: 'Give one honest, specific compliment to a stranger, like their shoes or their dog.', steps: ['Go somewhere with people around', 'Notice something genuinely nice', 'Say it in one sentence, then carry on'], minutes: 10, energy: 1, mode: 'solo', category: 'kindness', place: 'any busy spot', icebreaker: 'Sorry, I just had to say, that jacket is a great colour!', safety: 'Keep it short and friendly.', night: true, tags: ['fashion', 'pets'] },
  { title: 'Thank the Unsung', emoji: '🙏', blurb: 'Thank a cleaner, bus captain or shop helper by name or with a smile.', steps: ['Spot someone keeping things running', 'Say thank you and mean it', 'Notice how they react'], minutes: 5, energy: 1, mode: 'solo', category: 'kindness', place: 'bus stop or mall', icebreaker: 'Thank you for keeping this place so nice!', safety: 'A smile is enough if words feel hard.', night: true, tags: ['volunteering'] },
  { title: 'Bench Buddy', emoji: '🪑', blurb: 'Sit on a park bench for ten minutes phone-free and nod hello to passers-by.', steps: ['Find a bench in a park', 'Put your phone away', 'Smile or nod at five people'], minutes: 10, energy: 1, mode: 'solo', category: 'explore', place: 'park bench', icebreaker: 'Lovely weather today, isn\'t it?', safety: 'Choose a bench with people nearby.', outdoor: true, tags: ['nature'] },
  { title: 'Library Treasure', emoji: '📚', blurb: 'Leave a kind sticky note inside a book you loved for the next reader.', steps: ['Visit a library', 'Find a book you enjoyed', 'Write a short anonymous note', 'Ask a librarian if it is okay first'], minutes: 20, energy: 1, mode: 'solo', category: 'kindness', place: 'public library', icebreaker: 'Hi, is it alright if I leave a nice note in a book?', safety: 'No names or contact details on notes.', night: true, tags: ['books'] },
  { title: 'Pet Parade', emoji: '🐕', blurb: 'Ask a dog owner what their dog is called, then say hi to the dog.', steps: ['Head to a park', 'Ask permission before greeting a pet', 'Learn one fun fact about it'], minutes: 10, energy: 1, mode: 'solo', category: 'play', place: 'park', icebreaker: 'Your dog looks so happy! What\'s their name?', safety: 'Always ask before touching a pet.', outdoor: true, tags: ['pets', 'nature'] },
  { title: 'Kopi Order Pro', emoji: '☕', blurb: 'Order your drink in kopi lingo and ask the uncle or auntie if you got it right.', steps: ['Find a kopitiam or hawker drink stall', 'Order like a local, e.g. kopi-o kosong', 'Ask if your order was correct'], minutes: 10, energy: 1, mode: 'solo', category: 'food', place: 'kopitiam', icebreaker: 'Uncle, did I say that correctly? Kopi-C siew dai?', safety: 'Easy one. Just enjoy your drink!', night: true, sg: true, tags: ['food'] },
  { title: 'Void Deck Hello', emoji: '🏠', blurb: 'Greet three neighbours at your void deck or lift lobby today.', steps: ['Hang around the void deck for a bit', 'Say good morning or good evening', 'Hold the lift door for someone'], minutes: 10, energy: 1, mode: 'solo', category: 'kindness', place: 'void deck', icebreaker: 'Morning! Hot day today, right?', safety: 'Keep it to quick hellos.', night: true, sg: true },

  // energy 2: chatty
  { title: 'Hawker Hunt', emoji: '🍜', blurb: "Find someone else trying today's hawker challenge and compare your picks.", steps: ['Go to a nearby hawker centre', 'Order a dish you have never tried', 'Ask a table neighbour what they recommend', 'Swap one-word reviews'], minutes: 25, energy: 2, mode: 'pair', category: 'food', place: 'hawker centre', icebreaker: "Sorry to bother you, which stall here is your favourite?", safety: 'Stay in the open seating area.', night: true, sg: true, tags: ['food'] },
  { title: 'Food Court Critic', emoji: '🍱', blurb: 'Ask someone nearby which stall is the best, then try it and report back.', steps: ['Go to a food court or market', 'Ask one person for their top pick', 'Try it', 'Give them a thumbs up or down on your way out'], minutes: 25, energy: 2, mode: 'pair', category: 'food', place: 'food court', icebreaker: 'Hi! First time here. What should I absolutely try?', safety: 'Stay in busy seating areas.', night: true, tags: ['food'] },
  { title: 'Recommend Me a Song', emoji: '🎧', blurb: 'Ask someone for a song they love right now and add it to a playlist.', steps: ['Find someone who looks relaxed', 'Ask for one song they have on repeat', 'Play it on your walk home'], minutes: 10, energy: 2, mode: 'pair', category: 'play', place: 'cafe or campus', icebreaker: 'Random question: what song have you had on repeat lately?', safety: 'No need to swap socials.', night: true, tags: ['music'] },
  { title: 'Book Swap Chat', emoji: '📖', blurb: 'Ask a fellow browser at a bookshop or library what they would recommend.', steps: ['Visit a bookshop or library', 'Find someone in your favourite section', 'Ask for one recommendation', 'Read the first page together or alone'], minutes: 20, energy: 2, mode: 'pair', category: 'learn', place: 'bookshop or library', icebreaker: 'Have you read anything good in this section? I need ideas.', safety: 'Keep it in the shop or library.', night: true, tags: ['books'] },
  { title: 'Ask a Local Legend', emoji: '🧓', blurb: 'Ask an older neighbour what this area was like twenty years ago.', steps: ['Go to a community centre, park or market', 'Politely ask about the area\'s past', 'Listen and ask one follow-up'], minutes: 20, energy: 2, mode: 'pair', category: 'learn', place: 'community centre', icebreaker: 'Excuse me, have you lived here long? Was it very different before?', safety: 'Stay in a busy, open space.', tags: ['history'] },
  { title: 'Sky Report', emoji: '🌤️', blurb: 'Point out something interesting in the sky to the person next to you.', steps: ['Look up at clouds, birds or the moon', 'Share it with someone nearby', 'Guess together what shape it is'], minutes: 10, energy: 2, mode: 'pair', category: 'explore', place: 'park or bus stop', icebreaker: 'Look at that cloud, doesn\'t it look like a cat?', safety: 'Keep it light and stay in public.', outdoor: true, tags: ['nature'] },
  { title: 'Rain Shelter Chat', emoji: '☔', blurb: 'Waiting out the rain? Swap a rainy-day tip with someone sheltering too.', steps: ['Find a sheltered spot with people', 'Comment on the rain', 'Share your best rainy-day snack or activity'], minutes: 10, energy: 2, mode: 'pair', category: 'play', place: 'covered walkway', icebreaker: 'Wow, it really came down suddenly. Do you have an umbrella?', safety: 'Stay under shelter with others around.', night: true, rainOnly: true, tags: [] },
  { title: 'Gallery Guess', emoji: '🖼️', blurb: 'At a museum or gallery, ask someone what they think a piece means.', steps: ['Visit a free gallery or museum', 'Pick a confusing artwork', 'Ask someone nearby for their take', 'Share yours'], minutes: 30, energy: 2, mode: 'pair', category: 'create', place: 'museum or gallery', icebreaker: 'I can\'t figure this one out. What do you see in it?', safety: 'Museums are a great safe space.', night: true, tags: ['art', 'history'] },
  { title: 'Plant Doctor', emoji: '🌿', blurb: 'At a community garden, ask a gardener for one tip about a plant you like.', steps: ['Visit a community garden or nursery', 'Admire a plant', 'Ask the gardener a question'], minutes: 20, energy: 2, mode: 'pair', category: 'learn', place: 'community garden', icebreaker: 'This plant is gorgeous. Is it hard to grow?', safety: 'Stay in the public garden area.', outdoor: true, tags: ['nature', 'gardening'] },
  { title: 'MRT Trivia', emoji: '🚇', blurb: 'Ask a commuter for the best stop on their line that tourists never visit.', steps: ['At a busy MRT station, find someone waiting', 'Ask for their secret favourite stop', 'Save it for a future quest'], minutes: 10, energy: 2, mode: 'pair', category: 'explore', place: 'MRT station', icebreaker: 'Random question: which stop on this line is the most underrated?', safety: 'Keep to the busy platform area.', night: true, sg: true, tags: ['travel'] },

  // energy 3: bold
  { title: 'Court Crasher', emoji: '🏀', blurb: 'Ask to join a casual game of basketball, badminton or football for one round.', steps: ['Find a public court with a casual game', 'Ask if they need one more', 'Play one round', 'High five at the end'], minutes: 30, energy: 3, mode: 'group', category: 'move', place: 'public court', icebreaker: 'Hey, mind if I join for a round? I\'m not great but I try!', safety: 'Only join games in busy public courts.', outdoor: true, tags: ['sports'] },
  { title: 'Picnic Pop-up', emoji: '🧺', blurb: 'Bring a snack to share and invite two people from your class or block to join.', steps: ['Pack a small snack to share', 'Invite two people you only half know', 'Eat together in a park for 20 minutes'], minutes: 40, energy: 3, mode: 'group', category: 'food', place: 'park lawn', icebreaker: 'I brought too many snacks. Want to help me finish them?', safety: 'Pick a busy park in daylight.', outdoor: true, tags: ['food'] },
  { title: 'Sketch Duel', emoji: '✏️', blurb: 'Challenge someone to a 5-minute speed sketch of the same view, then compare.', steps: ['Bring paper and pen', 'Find someone also sitting nearby', 'Both sketch the same thing for 5 minutes', 'Reveal at the same time'], minutes: 20, energy: 3, mode: 'pair', category: 'create', place: 'park or atrium', icebreaker: 'Want to do a silly 5-minute sketch battle of that tree?', safety: 'Stay seated in a public spot.', night: true, tags: ['art'] },
  { title: 'Group Photo Mission', emoji: '🤳', blurb: 'Gather three people for a jumping group photo at a landmark.', steps: ['Go to a well-known spot', 'Ask two or three people to join a jump shot', 'Count down and jump', 'Offer to AirDrop or show the photo, no socials needed'], minutes: 20, energy: 3, mode: 'group', category: 'play', place: 'landmark', icebreaker: 'Will you do a jumping photo with me? It\'s for a little quest!', safety: 'Never hand over your phone to run off.', outdoor: true, tags: ['photography'] },
  { title: 'Litter Squad', emoji: '🧤', blurb: 'Team up with others for a 20-minute litter pick at a park or beach.', steps: ['Bring gloves and a bag', 'Invite one or two people you meet to help', 'Pick up litter for 20 minutes', 'Snap a before and after'], minutes: 30, energy: 3, mode: 'group', category: 'kindness', place: 'park or beach', icebreaker: 'I\'m doing a quick clean-up, want to help for ten minutes?', safety: 'Gloves on, avoid sharp objects.', outdoor: true, tags: ['volunteering', 'nature'] },
  { title: 'Board Game Drop-in', emoji: '🎲', blurb: 'Join a public board game table or bring cards to a community space and invite others.', steps: ['Find a board game cafe or community space', 'Ask a table if they have room for one', 'Play one quick game'], minutes: 45, energy: 3, mode: 'group', category: 'play', place: 'community space', icebreaker: 'Hi! Is this a game newcomers can jump into?', safety: 'Public venues only.', night: true, tags: ['games'] },
  { title: 'Dance Floor Dare', emoji: '🕺', blurb: 'Join a public dance or exercise group in the park for one song.', steps: ['Find an outdoor dance or exercise group', 'Ask if beginners can join', 'Do one full song with them'], minutes: 15, energy: 3, mode: 'group', category: 'move', place: 'park plaza', icebreaker: 'Can a total beginner join for one song?', safety: 'Morning and evening groups are busiest.', outdoor: true, tags: ['dance', 'sports'] },
  { title: 'Hawker Feast Squad', emoji: '🥢', blurb: 'Gather a small group, each buy one dish from a different stall and share.', steps: ['Gather 3 to 5 people at a hawker centre', 'Each buy one different dish', 'Share and vote for the champion dish'], minutes: 40, energy: 3, mode: 'group', category: 'food', place: 'hawker centre', icebreaker: 'Let\'s all pick a different stall and share. I\'ll get satay!', safety: 'Pay for your own dish.', night: true, sg: true, tags: ['food'] },
  { title: 'Teach Me in 5', emoji: '🎓', blurb: 'Ask someone to teach you one tiny skill, like a card trick or a word in their language.', steps: ['Find someone friendly at a community space', 'Ask them to teach you something small', 'Teach them something back'], minutes: 15, energy: 3, mode: 'pair', category: 'learn', place: 'community centre', icebreaker: 'Could you teach me how to say thank you in your language?', safety: 'Keep to busy public spaces.', night: true, tags: ['languages', 'learning'] },
  { title: 'Sunrise Walk Crew', emoji: '🌅', blurb: 'Invite two people to a 20-minute morning walk along a park connector.', steps: ['Pick a park connector or trail', 'Invite two people from class, work or your block', 'Walk and each share one goal for the week'], minutes: 30, energy: 3, mode: 'group', category: 'move', place: 'park connector', icebreaker: 'Anyone keen for a short morning walk tomorrow?', safety: 'Daylight, popular paths only.', outdoor: true, tags: ['nature', 'sports'] },
];

/** Mulberry32 PRNG for reproducible daily picks. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Number of templates, exported for tests. */
export const OFFLINE_TEMPLATE_COUNT = T.length;

/**
 * Returns `ask.count` quests chosen deterministically from `seed`
 * (same day and same reroll index give the same quests).
 */
export function offlineQuests(ctx: QuestContext, ask: QuestAsk, seed: string): Quest[] {
  const inSG = ctx.country === 'SG' || /singapore/i.test(ctx.place ?? '');
  const dark = ctx.dayPart === 'night' || ctx.dayPart === 'evening';
  const avoid = new Set((ask.avoid ?? []).map((s) => s.toLowerCase()));

  const scored = T.filter((t) => {
    if (t.sg && !inSG) return false;
    if (ctx.raining && t.outdoor) return false;
    if (!ctx.raining && t.rainOnly) return false;
    if (ctx.dayPart === 'night' && !t.night) return false;
    if (ask.ageBand === 'teen' && dark && !t.night) return false;
    if (ask.mode !== 'any' && t.mode !== ask.mode) return false;
    if (t.minutes > ask.minutes + 10) return false;
    return true;
  }).map((t) => {
    let score = 0;
    score -= Math.abs(t.energy - ask.energy) * 3;
    if (t.tags?.some((tag) => ask.interests.includes(tag))) score += 2;
    if (inSG && t.sg) score += 1;
    if (avoid.has(t.title.toLowerCase())) score -= 6;
    return { t, score };
  });

  const rand = rng(parseInt(hash32(seed), 36));
  scored.forEach((s) => (s.score += rand() * 2.5));
  scored.sort((a, b) => b.score - a.score);

  // Prefer a spread of categories in the final pick.
  const picked: Template[] = [];
  const cats = new Set<Category>();
  for (const s of scored) {
    if (picked.length >= ask.count) break;
    if (cats.has(s.t.category) && scored.length > ask.count * 2) continue;
    picked.push(s.t);
    cats.add(s.t.category);
  }
  for (const s of scored) {
    if (picked.length >= ask.count) break;
    if (!picked.includes(s.t)) picked.push(s.t);
  }

  return picked.map((t) => {
    const mode: Mode = ask.ageBand === 'teen' && t.mode === 'pair' ? 'group' : t.mode;
    return {
      id: hash32(`${seed}|${t.title}`),
      title: t.title,
      emoji: t.emoji,
      blurb: t.blurb,
      steps: t.steps,
      minutes: t.minutes,
      energy: t.energy,
      mode,
      category: t.category,
      place: t.place,
      icebreaker: t.icebreaker,
      safety: ask.ageBand === 'teen' ? 'Bring a friend along and stay in busy places.' : t.safety,
      xp: questXp(t.minutes, t.energy, mode),
      source: 'offline' as const,
    };
  });
}
