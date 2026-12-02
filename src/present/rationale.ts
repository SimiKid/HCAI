import type { ScreenId } from './beacon'

/**
 * Design rationale per screen, for the presentation page.
 * Principles come from .claude/skills/hcai-principles/principles.md (catalogue ID in `id`).
 * Sources are only those the catalogue names, paraphrased in our own words.
 * Interview findings come from our task analysis, with its participant codes [I1] to [I4].
 */

export interface Source {
  /** Short citation: author year and guideline, or lecture and page as given in the catalogue. */
  cite: string
  /** What the source says, in our own words. */
  says: string
}

export interface Principle {
  /** Catalogue ID. */
  id: string
  /** Plain-words name for the slide. */
  name: string
  sources: Source[]
}

export interface Finding {
  section: '1.1' | '1.2' | '1.3'
  ids: string[]
  text: string
}

export type Role = 'organiser' | 'late' | 'quiet' | 'diet' | 'member' | 'restaurants' | 'chat'

export const ROLE_LABEL: Record<Role, string> = {
  organiser: 'The organiser',
  late: 'A friend who joins late',
  quiet: 'The quiet member',
  diet: 'Someone with a diet or allergy',
  member: 'Every member',
  restaurants: 'Restaurants',
  chat: 'The group chat',
}

export interface ScreenRationale {
  id: ScreenId
  /** Short name for the picker chip. */
  chip: string
  title: string
  principles: { id: string; how: string }[]
  interviews?: (keyof typeof FINDINGS)[]
  stakeholders: { who: Role; line: string }[]
}

const amershi = (g: number, says: string): Source => ({ cite: `Amershi et al. 2019, G${g}`, says })

export const PRINCIPLES: Record<string, Principle> = {
  'AMR-01': { id: 'AMR-01', name: 'Say what it does, up front', sources: [
    amershi(1, 'Tell people from the start what the AI does and what it does not do.'),
  ] },
  'HCAI-01': { id: 'HCAI-01', name: 'The app suggests, the group decides', sources: [
    { cite: 'Shneiderman 2022', says: 'AI should support a human decision, not take it over.' },
    { cite: 'Lecture 7, p.50', says: 'Augment people rather than replace them.' },
  ] },
  'MM-02': { id: 'MM-02', name: 'Get the first story right', sources: [
    { cite: 'Lecture 4, p.5', says: 'Mental models are partial and sticky. People revise a first impression reluctantly.' },
  ] },
  'FAIR-10': { id: 'FAIR-10', name: 'Hard limits are not tastes', sources: [
    { cite: 'Lecture 6, p.27', says: 'One model for everyone can serve a subgroup badly. Averaging can produce a result nobody wants.' },
    { cite: 'Suresh and Guttag 2021', says: 'Aggregation bias is one of the named sources of harm in the ML life cycle.' },
  ] },
  'MM-01': { id: 'MM-01', name: 'Keep the person apart from the trip', sources: [
    { cite: 'Norman 2013', says: 'The design is the only channel between the designer\'s model and the user\'s model.' },
    { cite: 'Lecture 4, p.5 and p.9', says: 'Designer, user and the system\'s model of the user have to line up.' },
  ] },
  'FAIR-17': { id: 'FAIR-17', name: 'Your data, your say', sources: [
    { cite: 'Fjeld et al. 2020', says: 'Privacy is a shared theme of AI principles. People keep a say over how their data is collected, used, corrected and deleted.' },
    { cite: 'Lecture 6, p.5 to 6', says: 'Consent, control and erasure as part of principled AI.' },
  ] },
  'PROC-01': { id: 'PROC-01', name: 'Start from what we observed', sources: [
    { cite: 'Holtzblatt et al. 2005', says: 'Interview people doing the task and build sequence models before designing the interface.' },
    { cite: 'Lecture 4, p.20 to 27', says: 'Task analysis comes before UI design.' },
  ] },
  'NOR-05': { id: 'NOR-05', name: 'Prevent errors before they happen', sources: [
    { cite: 'Norman 2013', says: 'Constraints limit the possible actions, so fewer mistakes can be made.' },
  ] },
  'NOR-04': { id: 'NOR-04', name: 'Answer every action', sources: [
    { cite: 'Norman 2013', says: 'Every action needs an immediate, informative response.' },
  ] },
  'AMR-05': { id: 'AMR-05', name: 'Private by default', sources: [
    amershi(5, 'The system should behave the way people socially expect in their context.'),
  ] },
  'MM-04': { id: 'MM-04', name: 'Let people say what swipes cannot', sources: [
    { cite: 'Lecture 4, p.14', says: 'The model of the user is always incomplete. Mood, budget and cravings are invisible to it.' },
  ] },
  'DM-02': { id: 'DM-02', name: 'Overview first, details on demand', sources: [
    { cite: 'Shneiderman and Maes 1997', says: 'Show the whole space first, let people narrow it, then open details.' },
  ] },
  'AMR-16': { id: 'AMR-16', name: 'Show what a swipe changes', sources: [
    amershi(16, 'Show people how their action will change what the AI does next.'),
  ] },
  'AMR-15': { id: 'AMR-15', name: 'More than yes or no', sources: [
    amershi(15, 'Let people give richer feedback during normal use, beyond a plain yes or no.'),
  ] },
  'HCAI-02': { id: 'HCAI-02', name: 'Automatic, and the group steers', sources: [
    { cite: 'Shneiderman 2022', says: 'Control and automation are not one slider. Aim for high automation that people can still steer.' },
    { cite: 'Lecture 7, p.46 to 49', says: 'Reliable, safe and trustworthy systems combine both.' },
  ] },
  'AMR-10': { id: 'AMR-10', name: 'Do less when unsure', sources: [
    amershi(10, 'When in doubt, scope the service down instead of guessing big.'),
    { cite: 'Horvitz 1999', says: 'Match the precision of what the system offers to how uncertain it is.' },
  ] },
  'FAIR-16': { id: 'FAIR-16', name: 'Anyone can check whose taste counts', sources: [
    { cite: 'Lecture 6, p.16', says: 'Users should be able to probe a system for unfairness themselves.' },
    { cite: 'Shneiderman and Maes 1997', says: 'Direct manipulation means visible objects, small reversible actions and immediate feedback.' },
  ] },
  'AMR-11': { id: 'AMR-11', name: 'Explain every rank', sources: [
    amershi(11, 'Make clear why the system did what it did.'),
    { cite: 'Lecture 7, p.21', says: 'Choose the format of an explanation on purpose. Visual, verbal and narrative formats work differently.' },
  ] },
  'XAI-10': { id: 'XAI-10', name: 'Words, not scores', sources: [
    { cite: 'Ehsan et al. 2024', says: 'Raw numbers look intelligent and invite trust they have not earned, especially from non-experts.' },
    { cite: 'Lecture 7, p.24', says: 'Reasons work better than numbers for lay users.' },
  ] },
  'FAIR-01': { id: 'FAIR-01', name: 'An override has a name on it', sources: [
    { cite: 'Lecture 6, p.13', says: 'It should be clear who produced a decision, and there should be a way back with a clear final say.' },
  ] },
  'XAI-11': { id: 'XAI-11', name: 'Explain the whole, not just one place', sources: [
    { cite: 'Speith 2022', says: 'Local explanations cover one prediction, global ones the overall behaviour.' },
    { cite: 'Lecture 7, p.22 to 23', says: 'Both kinds answer different questions.' },
  ] },
  'MM-03': { id: 'MM-03', name: 'Show and fix what the app thinks of you', sources: [
    { cite: 'Lecture 4, p.9', says: 'The system\'s model of the user should be visible, so the user\'s mental model can match it.' },
    { cite: 'Shneiderman and Maes 1997', says: 'The agent\'s model of the user should be visible and editable.' },
  ] },
}

/** Findings from our task analysis (sections 1.1 and 1.2), with the interview codes it uses. */
export const FINDINGS = {
  dinner: { section: '1.1', ids: ['I4'], text: 'Dinner is the recurring conflict. Diets and preferences are known in advance but hard to reconcile.' },
  localWish: { section: '1.1', ids: ['I4'], text: 'The organiser wanted local food, gave up his own wish for his friends and the group ended up at a steakhouse.' },
  diets: { section: '1.1', ids: ['I1', 'I2', 'I4'], text: 'Vegetarian and vegan friends [I1, I2]. Some friends only eat food they know [I4].' },
  maps: { section: '1.1', ids: ['I1'], text: 'Google Maps has no group awareness. There is no filter for party size, diet or budget.' },
  afar: { section: '1.1', ids: ['I3'], text: 'From afar you cannot tell which places are good or have long queues.' },
  reserve: { section: '1.1', ids: ['I4', 'I1'], text: 'Groups of five or more need reservations, which takes away flexibility.' },
  bookingWays: { section: '1.1', ids: ['I4', 'I3'], text: 'One group reserved the same day for the evening [I4]. Another left it open and searched nearby on arrival [I3].' },
  chat: { section: '1.2', ids: ['I2', 'I4'], text: 'Trips start when someone proposes one in conversation or in the group chat.' },
  stall: { section: '1.2', ids: ['I4'], text: 'The idea often dies because nobody takes the next step. It floats until something forces it.' },
  firstMover: { section: '1.2', ids: ['I1'], text: 'The work falls on one first mover. The first instinct was to let the local friend organise everything.' },
  notShared: { section: '1.2', ids: ['I3'], text: 'The driver decided the route alone and never shared it with the group.' },
} satisfies Record<string, Finding>

export const SCREENS: ScreenRationale[] = [
  {
    id: 'welcome', chip: 'Welcome', title: 'Welcome',
    principles: [
      { id: 'AMR-01', how: 'Before asking for anything, the first screen says what Forkcast does. It learns each taste from swipes and turns them into one ranked list for the group.' },
      { id: 'HCAI-01', how: '"Dinner, decided together" and "Guides your group" keep the decision with the people. The app proposes, it does not pick.' },
      { id: 'MM-02', how: 'Three steps tell the whole story at once. Everyone swipes, tastes add up, one ranked list.' },
    ],
    interviews: ['dinner', 'reserve'],
    stakeholders: [
      { who: 'organiser', line: 'Sees right away that the app takes the "where do we eat" work off them.' },
      { who: 'late', line: 'Opens the link and knows in a few seconds what they are joining.' },
      { who: 'chat', line: 'Fewer long threads about where to eat and who books.' },
    ],
  },
  {
    id: 'setup-profile', chip: '1 About you', title: 'Setup 1 · About you',
    principles: [
      { id: 'FAIR-10', how: 'Diet and allergies are fixed choices. Later they remove a place for the whole group instead of being averaged against everyone\'s taste.' },
      { id: 'MM-01', how: 'Step 1 only asks about the person (avatar, name, diet, allergies). Wishes for one trip come later, so a lasting need is not mixed up with a weekend wish.' },
      { id: 'FAIR-17', how: 'Only a first name, a food avatar, diet and allergies. No photo, age or gender, and Profile can reset or delete it all.' },
    ],
    interviews: ['diets'],
    stakeholders: [
      { who: 'diet', line: 'Their need is a hard rule. It is never outvoted and never shown as theirs.' },
      { who: 'organiser', line: 'No longer has to remember who eats what.' },
      { who: 'restaurants', line: 'A place that cannot serve one member is hidden for that group, however good its rating.' },
    ],
  },
  {
    id: 'setup-trip', chip: '2 Your trip', title: 'Setup 2 · Your trip',
    principles: [
      { id: 'PROC-01', how: 'Trips in our interviews start in a chat. So there are three ways in that fit it. Accept the invitation, type a code, or start a trip and share it.' },
      { id: 'NOR-05', how: 'Join stays off until a code is typed, an invite link fills the code in, and a wrong code says to check it with whoever invited you.' },
    ],
    interviews: ['chat', 'stall'],
    stakeholders: [
      { who: 'late', line: 'One tap on the invitation, the code is already filled in.' },
      { who: 'organiser', line: 'Starting a trip takes one tap and gives a code to share.' },
      { who: 'chat', line: 'The invite link goes back to where the trip was proposed.' },
    ],
  },
  {
    id: 'invite', chip: '2 Invite', title: 'Setup 2 · Invite your group',
    principles: [
      { id: 'PROC-01', how: 'The trip code and invite link are made to be pasted into the group chat, and everyone who joins swipes on their own phone.' },
      { id: 'NOR-04', how: 'Copying confirms "Invite link copied." and the list counts up as friends join ("2 of 4 friends joined").' },
    ],
    interviews: ['firstMover'],
    stakeholders: [
      { who: 'organiser', line: 'Shares one link instead of collecting everyone\'s wishes by message.' },
      { who: 'late', line: 'Can still be invited later, from Our trip.' },
      { who: 'quiet', line: 'Swipes on their own phone, so their say does not depend on speaking up in the chat.' },
    ],
  },
  {
    id: 'details', chip: '3 Details', title: 'Setup 3 · The trip and you',
    principles: [
      { id: 'MM-01', how: 'The stay and dates are set once by whoever started the trip and show filled in for everyone else. Personal wishes sit in their own block below.' },
      { id: 'AMR-05', how: '"Everyone sets their own. Only you see yours." Mood, own words, must-haves and budget stay private. The group only sees the combined ranking.' },
      { id: 'MM-04', how: 'Swipes cannot see a budget or a craving. Anything the member adds in their own words ("paella"), local ideas for the city and a top price fill that gap, for this member only.' },
    ],
    interviews: ['localWish'],
    stakeholders: [
      { who: 'organiser', line: 'Sets the stay and dates once. Nobody has to ask again.' },
      { who: 'late', line: 'Finds the trip filled in and only adds their own wishes.' },
      { who: 'quiet', line: 'Can ask for cheap or no pizza without saying it in front of everyone.' },
    ],
  },
  {
    id: 'ready', chip: '4 Ready', title: 'Setup 4 · You\'re all set',
    principles: [
      { id: 'AMR-01', how: '"Every swipe teaches the app your taste" repeats what swiping does, right before the first swipe.' },
      { id: 'DM-02', how: 'Two ways on. "Start swiping", or "Group overview" to see the trip, the map and the people first.' },
    ],
    stakeholders: [
      { who: 'member', line: 'Chooses to look around first or to swipe straight away.' },
      { who: 'organiser', line: 'Sees the whole group seated at one table before anyone swipes.' },
    ],
  },
  {
    id: 'swipe', chip: 'Swipe', title: 'Swipe',
    principles: [
      { id: 'AMR-16', how: 'After each swipe one line says what got stronger in your taste, in the same words as the taste chips in Profile.' },
      { id: 'AMR-15', how: 'An optional tap answers "What won you over?" with food, vibe, price or location. Only that part of the card is learned, and more strongly.' },
      { id: 'AMR-05', how: 'Others\' likes show only after your own like, and only as a count ("2 friends liked this too"), never with names or faces.' },
    ],
    interviews: ['afar', 'maps'],
    stakeholders: [
      { who: 'quiet', line: 'Nobody sees who skipped what, so a swipe is not a public vote.' },
      { who: 'diet', line: 'The deck only holds places everyone in the group can eat at.' },
      { who: 'restaurants', line: 'Each place is shown once, with the same facts as every other card.' },
    ],
  },
  {
    id: 'ranking', chip: 'Ranking', title: 'Ranking',
    principles: [
      { id: 'HCAI-02', how: 'The list ranks itself, and people steer it in three ways. Leave someone out at the table, switch to Mine to re-rank for yourself, or pin a place.' },
      { id: 'AMR-10', how: 'Until everyone has 8 swipes there is no front-runner, only a shortlist of three in no order, with group progress on top and a nudge.' },
      { id: 'FAIR-16', how: 'Every seat shows a check or a cross. A tap leaves that person out and the list re-ranks at once, so anyone can see whose taste shapes it.' },
    ],
    interviews: ['localWish', 'reserve'],
    stakeholders: [
      { who: 'organiser', line: 'The list belongs to the group, so they no longer decide alone.' },
      { who: 'quiet', line: 'Counts the same however little they swiped. "Nobody left unhappy" counts the least happy person.' },
      { who: 'late', line: 'Until they have swiped enough, the app waits with a shortlist instead of crowning a winner without them.' },
    ],
  },
  {
    id: 'bill', chip: 'The bill', title: 'The bill',
    principles: [
      { id: 'AMR-11', how: 'A receipt explains the rank, with one line per person and the group result as the total. A tap opens your own reasons, and others\' only if they share them.' },
      { id: 'XAI-10', how: 'Fit is said in words ("Good match"), never as a score. It ends with "A guess, not a verdict. Your group has the last word."' },
      { id: 'FAIR-01', how: 'Pinning puts the pinner\'s name on the place and says it overrides the ranking. Anyone can unpin it with one tap.' },
    ],
    interviews: ['bookingWays'],
    stakeholders: [
      { who: 'quiet', line: 'Their reasons are only counted ("two people prefer cheaper places") unless they chose to share them.' },
      { who: 'organiser', line: 'Can pin a place in dictator mode, but their name shows on it.' },
      { who: 'restaurants', line: 'The bill says how early to book and lists table times by party size (sample data).' },
    ],
  },
  {
    id: 'our-trip', chip: 'Our trip', title: 'Our trip',
    principles: [
      { id: 'DM-02', how: 'One overview with the stay and dates, a map of the places around where the group stays and the people. The long texts open on a tap.' },
      { id: 'AMR-05', how: '"Just for you" keeps each person\'s wishes private, and the member list only says whether someone shares their reasons.' },
      { id: 'XAI-11', how: '"How the ranking works" explains the whole system in seven short points. The bill explains one place, this explains all of them.' },
    ],
    interviews: ['notShared'],
    stakeholders: [
      { who: 'late', line: 'The invite card is here, so more people can join at any time.' },
      { who: 'organiser', line: 'The stay and dates they set are visible to all, and anyone can correct them.' },
      { who: 'chat', line: 'Stay, dates and people in one place instead of scrolling back.' },
    ],
  },
  {
    id: 'profile', chip: 'Profile', title: 'Profile',
    principles: [
      { id: 'MM-03', how: '"What the app thinks you like" shows the app\'s picture of you as chips, with how sure it is. Tap a chip and the app forgets it.' },
      { id: 'FAIR-17', how: 'Showing your reasons by name is off by default. "Reset what the app learned" and "Delete my profile" are always here.' },
      { id: 'MM-01', how: '"Your trips" lists the current and past trips. A new trip keeps the person and starts swipes and wishes fresh.' },
    ],
    stakeholders: [
      { who: 'member', line: 'Can see and correct the app\'s picture of them at any time.' },
      { who: 'quiet', line: 'Decides whether the group ever sees their reasons by name.' },
      { who: 'restaurants', line: '"Popular with" uses taste groups, not age or gender, and stays off until a member turns it on.' },
    ],
  },
]

/** P1, P2 ... in order of first appearance across the screens, the same number wherever a principle comes back. */
export const PRINCIPLE_NUMBER: Record<string, number> = (() => {
  const out: Record<string, number> = {}
  for (const s of SCREENS) for (const p of s.principles) if (!(p.id in out)) out[p.id] = Object.keys(out).length + 1
  return out
})()

export const rationaleFor = (id: ScreenId): ScreenRationale => SCREENS.find((s) => s.id === id) ?? SCREENS[0]
