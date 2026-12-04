## Product

Name: Charles, after its AI butler (earlier names: Forkcast, Restaurant Tinder). A group picks a restaurant by swiping on
restaurant pictures. The app ranks restaurants for the whole group.

### User journey

Each step has a core flow and the prototype features that belong to it.
All listed features are in scope for the prototype.

0. Meet Charles (the AI, a butler)
   - Our own drawing (bald, side tufts, big moustache, bow tie, mint
     circle); he sways, blinks, lifts his eyebrows and twitches his
     moustache. On the welcome screen he is the host: he stands at the foot
     of the group's table, a little larger than the guests, says "Table's
     ready!" and never gets a heart, because he does not vote. He speaks in the first person, in plain short sentences, each
     in its own speech bubble that pops in after the other.
   - He introduces each part right before it: "Meet Charles" and "First,
     tell me about you", then the profile screen; "Then, start or join a
     trip", then the trip screens; once you are on a trip, "Ahh, we're
     going to Barcelona!" asks for wishes or a budget, then the wishes step
     (where he also floats in the corner, as on the profile step); swiping, the group ranking and "You
     decide, I help you book" (he only suggests, can be wrong, says why, can
     be overruled), then "You are all set". Back, Skip and Next.

   - One step counter for all of setup, the same bar and "Step N of 4" line
     on Charles pages and form screens: 1 you (Charles, profile), 2 trip
     (Charles, start or join, the create-trip conversation), 3 wishes (Charles, wishes and budget),
     4 how it works (Charles on swiping, ranking, booking, then "all set").

1. Create a profile
   - Questions about the user.
   - Core person information: allergies, diets.
   - "How strict?": every chosen diet has a Must / Prefer switch (Must by
     default; Prefer is "vegetarian, but fish is fine"). Allergies show
     "Must · always". Saved with the profile, so it counts for every trip.
   - The profile belongs to the person and outlives a trip. Profile lists
     "Your trips": the current one and past ones (stay and dates only). "Start
     a new trip" keeps the profile and runs the trip setup again. One active
     trip at a time.

2. Join a group or trip
   - Step 2, "Start or join a trip", shows two paths as two cards of equal
     weight. "Join a trip": the invitation ("Join Mia's trip") with "Or type
     a trip code" underneath. Without an invite link the invitation is
     labelled "Demo invite", with one line saying it stands in for a friend's
     link. "Start a trip": you set the stay and dates, then invite friends.
   - Right after joining or starting, Charles says how it fits together:
     whoever starts the trip sets stay and dates, everyone tells him their
     own wishes privately, he combines them into one list, and allergies
     always come first.
   - Starting a trip is a conversation with Charles ("Your new trip", still
     step 2 of 4): he asks where the group stays (a typed address, street,
     neighbourhood or hotel name anywhere in the city; matches from the data
     set are offered, a tap puts the pin there, a tap on the map moves it, and
     an unknown name is kept and placed by hand; nothing typed leaves the
     phone), then the dates, one thing at a
     time. Your answers stay in the thread as your own bubbles (tap one to
     change it). He reads it back and creates the trip only on "Create the
     trip"; before that no trip and no code exist. Then "One moment", then he
     hands over the trip code and the invite link and shows who has joined.
     Back leaves without creating anything. More people can be invited later
     from Our trip, where stay and dates can also be changed.
   - Opening an invite link fills in the trip code. Joining by invitation or
     code is unchanged; joiners see stay and dates filled in.
   - On the wishes step both the starter and a joiner see the trip as a short
     summary ("Set by you" or by whoever started it).
   - Personal, private preferences per trip, in one field "Add anything you
     want on this trip": mood chips ("eat traditionally", "trendy areas"),
     anything typed in their own words ("paella"), one-tap local ideas for the
     trip's city (only dishes at least one place has), and a budget. Only the
     member sees them, editable later in Our trip.
   - Every picked wish is a row with a Prefer / Must switch; it starts as
     Prefer and only the member changes it. "Close to where we stay" stays a
     Prefer (the walking circle is the hard limit). The budget gets the same
     switch once a price is picked.
   - Setup has four steps. Step 4: "You're all set! Ready to swipe?" with
     "Start swiping" (lands on Swipe) and "Group overview" (lands on Our
     trip).
   - First visit to each tab: Charles points at its main controls once (the
     page dims, the control stays lit, his bubble has "n of m", Skip tour and
     Next / Got it). Swipe: the card, the answers, Cards / List, the table.
     Restaurants: his sentence, location and radius, who counts, the list.
     Our trip: wishes, people, invite. Profile: diet and allergies, taste,
     "Show me around again" (replays every tab's tour). Seen tabs are saved.
   - Prototype only: on every page load an overlay marked "Prototype setting
     · not part of the app" asks whether to show the first-time tour ("Show
     the first-time tour" resets the tours and Charles's Restaurants hint) or
     to skip it like a returning user. The setup steps always show.
   - The Our trip tab: the trip (stay, dates, people), a map of the stay with
     the places around it, "Just for you", the members and the invite.

3. Swipe pictures
   - The user swipes on restaurant pictures. Swipe as much as you want.
   - The app needs as little data as possible to work.
   - Each swipe trains the algorithm on the user's preferences.
   - Three answers: skip, "Don't mind" (middle text button, the card sinks away)
     and like. "Don't mind" takes the card out of the deck but teaches the
     model nothing and is not counted as a swipe.
   - Every swipe control says in words what it does: "Undo", "Skip" and
     "Like" under the round buttons, "Details" on the card's info button and
     "Group ranking" under the little table. Screen-reader labels stay.
   - "Cards / List" under the header switches how the deck is shown. List is
     the same places in the same order, 20 at a time, each row with Skip,
     "Don't mind" and Like; a tap on a row opens its details. Answers from
     the list are the same swipes with the same learning, and a row leaves
     the list once answered. A bar at the bottom keeps the feedback line,
     the "what won you over" question and "Undo last answer" in view. The
     choice is saved per phone.
   - Each card shows: location, price level (dollar signs), walking time
     from where the group stays, reviews including numbers, vibe tags, one
     sample review quote, and how early to reserve. The second slide
     is a mini map with the place and the group's stay.
   - The deck only has places that every group member can eat at. It ends
     after one pass and does not repeat. Its order is the same for the whole
     group: places within about 20 minutes' walk of the stay first, then the
     wider area, then the rest of the city, shuffled inside each band. The
     simulated friends swipe within the first 60 cards, so table matches
     still happen with 400 places.
   - Table match: after your own like, a full-screen moment shows when at
     least two others liked the same place and nobody skipped it. Others'
     likes are only ever a count, never names or faces.

4. Restaurants (the ranked list, and every place to browse)
   - The page is Charles's answer: at the top he says one live sentence about
     the list ("I found 11 places for your whole group, within 15 min of
     Barri Gòtic"; "for 4 of your 5" when someone is left out; "just for
     you" in Me; "all 37 places within 15 min of Barri Gòtic, with no ranking. I stay out
     of this one" in All places, plus how many of them do not work for
     everyone), with the Group / Me / All places control inside his bubble. A hint
     about changing the location shows until it was done once. After a new
     area or radius he looks in at the map for a moment. There is no
     separate count heading.
   - Booking: every place sheet (the bill in Group and Me, the place sheet in
     All places) has "Book a table". It opens a conversation with Charles on
     top: he asks one thing at a time (how many, which day, what time with
     too-small tables crossed out, whether to mention the group's diets and
     allergies, never names), you tap an answer, and your answers stay in the
     thread as your own bubbles (tap one to change it). He reads the order
     back and books only on "Book it"; then "One moment, I'm on it", then
     "Done!" with the reference, "Share with the group" and "Cancel this
     table" (he asks once more). At an easy walk-in place he first says there
     is no need to book. Opened on an existing booking he just shows it.
     Booked places show "Booked · Fri 20 Nov, 20:00" in the list. Bookings
     are per trip, on this phone, and sample: nothing reaches a restaurant.
     No phone flow, because the data has no phone numbers.
   - "Your reservations": a slim row under the Restaurants title, closed by
     default, with the count; open it for one row per booking (soonest
     first), a tap opens that booking. Hidden when there is none.
   - After the visit: once a booked dinner is over (table time plus two
     hours), Charles asks once, in a bubble on Restaurants, "How was X?" with
     "Tell Charles" and "Not now" (he does not ask again; the reservation row
     keeps a quiet "How was it?"). The conversation is short and optional: did
     you go; how was it ("Loved it", "It was fine", "Not for me"); what it was
     about (food, vibe, price, location, or all of it); anything he got wrong
     (longer walk, pricier, different vibe, harder to get a table). He reads
     it back and learns only on "Yes, remember it", then names what got
     stronger in your taste, with Undo. To try it without waiting: every
     booking has "We've been there. Tell Charles how it was".
   - Any place can be told about, booked or not: every place sheet (the bill
     and the All places sheet) has "Been here? Tell Charles", which opens the
     same conversation ("Been there · You loved it" once answered). Charles
     still only brings up booked tables by himself.
   - "Rank for": Group (default), Me, or All places. Group is one ranked
     list for the whole group, all places in one go. Me ranks by the
     member's own taste alone. All places is every place
     inside the walking circle, unranked, sorted by Closest, Cheapest, Top rated or A to Z; places
     someone in the group cannot eat at sit greyed at the end, never saying
     whose diet it is.
   - Booking: every place shows how early to reserve ("Walk in", "Book the
     same day", "Book a day ahead", "Book before you go"). One switch, "Book
     early first", groups the list by that, earliest first, and keeps the
     group order inside each group.
   - The group table is closed by default: one row of small faces (rims in
     their swipe colour, left-out faces grey) with "4 of 5 count" and the
     fairness rule; a tap opens the full table.
   - Group progress lives on the table: every seat shows its swipe count top
     right; badge and avatar rim go from white at 0 swipes to full purple at
     20 (clear picture), in proportion. Someone under 8 sits greyed and is left out of the ranking by
     default; a line names who. Tapping a grey seat opens "Not enough swipes
     yet" with Nudge (or Swipe more for yourself) and "Count them anyway".
     When nobody has 8 yet, everyone counts and the list is a shortlist.
   - One map, always shown under the place count, with the list underneath:
     places (numbered top 15 in Group and Me, plain pins in All places), the
     stay (H), your pin (blue pin) and its circle. There is no List / Map
     switch and no separate location line.
   - Default: the stay with a 15 min walking circle. Top left on the map:
     "Change location" and a radius pill ("15 min") that opens a slider in
     place (5 to 30 min, then Any). Always there, also outside pin mode. No
     zoom buttons on maps; pinch and scroll zoom. "Change location" turns the
     map into pin mode in place, where it becomes Cancel (back to what it was)
     and Confirm. Pin mode: a pin fixed in the middle, you move the map under
     it with a finger and pinch to zoom (zoom keeps the centre). Dragged
     within 150 m of the hotel it snaps onto it (small vibration where
     supported); a zoom never snaps. "Reset to hotel" goes back to the
     default. Press and hold the map also drops a pin.
   - Only places inside the circle are listed in Group, Me and All places.
     Walking times, "near" in the ranking and All places' Closest start from the
     pin. Swipes stay valid: only distances change, the learned weights do
     not. The pin is only on this phone, never changes the group's stay, and
     is cleared on a new trip. The Swipe deck keeps measuring from the stay.
   - Shows the average demographic that likes each restaurant.
   - Dictatorship mode: one user pins a restaurant to the top of the list.
   - People filter: "Who counts in this ranking". Every seat at the table has
     a check or a cross, a tap leaves that person out, a second tap brings
     them back.

### Decisions

- Restaurant pictures and data: a fixed set of 400 real Barcelona restaurants
  stored in the repo, spread over the whole city (58 neighbourhoods, 21
  cuisines), with free-licence photos. Names, positions, streets and cuisines
  come from OpenStreetMap. Ratings, review counts, price levels, reservation
  times and demographics are sample values and labelled as such. The first 40
  places are hand-made; the other 360 are built by
  `scripts/build-dataset.py` with fixed seeds, from
  `scripts/dataset/osm-selected.json` and a pool of photos per cuisine
  (`scripts/dataset/photo-pool.json`), so a photo shows the type of food and
  is shared by several places. No scraping. All screens read through the `RestaurantSource` interface in
  `src/data/source.ts`, with field names that follow Google Places, so a
  Google Places source can replace the fixed file later.
- Prototype: mobile web app without a backend. One real user swipes, the other
  group members are simulated with seeded swipes.
- Group ranking: every member has equal weight. Under the people filter,
  each member's name shows the total number of swipes they have done.

- Privacy inside the group: each member sees their own reasons. Other
  members' reasons are only counted ("two people prefer cheaper places")
  unless they chose to share them by name. A place ruled out by a Must
  never says whose it was ("a must for someone in the group").
- Charles only mentions clashing Musts when they leave the Group or Me list
  empty. He names the two Musts that no place has together, or the one Must
  that rules out everything, with "you" or "someone", never a name, and
  offers "Show the places they removed" and "Walk further".
- No front-runner until every member at the table has 8 swipes. Before that
  the ranking shows an unordered shortlist of three. A member who has seen
  every place they can eat at is not waited for, so a short deck cannot block
  the ranking.
- After a swipe, one optional tap says what it was about (food, vibe, price,
  location). Then only that part of the card is learned, three times as
  strongly.
- A real swipe beats the guess: for a place a member liked or skipped, their
  own score comes from the swipe, and the guess only fills in unseen places.
  A heart always means a real like. A predicted fit is worded as "likely".
- The line after a swipe names what got stronger in the member's taste. It
  reads the same weights and threshold as the taste chips in Profile, so the
  two cannot disagree.
- The group chooses its fairness rule: "best on average" or "nobody left
  unhappy" (the lowest member score counts). Members are equal under both.
- Table times are sample values, shown in the bill with the largest party
  per time. There is no busy-night rule any more.
- A nudge makes a simulated friend swipe 12 more places. A table match only
  counts real swipes, never a predicted score.
- The full note on sample data is in Group, "About this data". Cards and
  sheets stay short and keep the photo credits.
- Booking data per place is a sample: walk-in chance and lead time. Easy
  walk-in reads "Walk in", otherwise the lead time. The lists never ask
  for a date; only the booking sheet picks a day. "Book early first" is a second sort on top of the group
  ranking, never a change to it: rows keep their group rank number, the
  front-runner marker stays on the overall number one and a pinned place
  stays on top. Off by default, saved per phone.
- Starting a new trip keeps name, avatar, diet, allergies, settings and
  forgotten tastes. Swipes, private wishes, the pin and the fairness rule
  belong to the trip and start fresh, since the deck is per trip.
- Musts and Prefers: every constraint is one or the other, set by the
  person, never by the app. A Must removes places for the whole group in
  Group and Me: allergies always, diets unless switched to Prefer, and any
  wish, mood or budget the member made a Must. A Prefer only moves that
  member's guess (a matched wish closes half the gap to a perfect score, a
  missed Prefer diet or a place over a Prefer budget halves it), and a real
  swipe still wins. The swipe deck only drops places someone cannot eat at
  (allergies, Must diets), never places a wish rules out. Someone still under
  8 swipes is ranked without their taste, but their Musts count from the
  start; leaving someone out at the table drops their Musts too. All places
  greys only the places someone cannot eat at. Wishes are never shown to
  anyone else.
- A visit beats a swipe: "Loved it" or "Not for me" counts three times as
  much as a swipe for that member's taste (only the named part, if one was
  named) and replaces their swipe on that place. "It was fine", "we didn't
  go" and "Not now" teach nothing. A visit is not counted as a swipe.
- Visit answers are private to the member and per trip: the list row reads
  "Been there · You loved it" only on their phone, their own line on the bill
  says the score rests on a visit, and Profile lists "Places you told Charles
  about" with Forget. Resetting what the app learned forgets them too. "What
  he got wrong" is kept as the member's own note and changes nothing for
  others, since place data is a sample.
- A table booked after its own time (possible because the sample trip dates
  can lie in the past) is never treated as a visit by itself.
- Feedback round 1 and 1b and their decisions: `docs/feedback-round-1.md`.
- Chat's feedback on the merged prototype and its decisions: `docs/feedback-Chat.md`.

### Look and feel

- Palette and base type follow the crimson and lavender reference. Headlines
  use Bricolage Grotesque, the bill uses DM Mono.
- Signature: the group's table. Avatars sit around a round table seen from
  above. On Ranking, the table is the people filter, with a check or a cross
  badge on every seat.
- On Ranking, group progress comes first, then the table, then "Book early
  first" and the full list. Number one is a row of the same size as the
  others, with a gold border and a small gold "Front-runner" marker on it.
- Four tabs: Swipe, Restaurants, Our trip, Profile. Our trip holds the map of
  the stay; group progress ("clear picture") lives only on Restaurants under
  Group.
- Onboarding: the Back button is a pill with a chevron at the top left of
  each setup step.
- On a laptop the app sits in a phone frame in the middle. A "Design
  rationale" button top right opens the rationale next to it and the phone
  moves to the left; closed by default, so a tester tries the app first. A
  phone never shows the button. `present.html` stays as its own page.
- The explanation of a rank is "the bill": a receipt with one line per person
  and the group result as the total.

## HCAI design principles (required)

For key design decisions (how the AI learns, ranks, explains, who can override it, what personal data is used), use the `hcai-principles` skill in `.claude/skills/hcai-principles/`. Not for routine UI work.

- The catalogue of course principles with stable IDs is `.claude/skills/hcai-principles/principles.md`.
- Tag only those key decisions in the code, with a comment of the form `@hcai` + ID + how it is applied. Aim for about 15 to 30 tags in the whole app.
- Run `scripts/study-guide.sh` after tagging and commit the regenerated `docs/hcai-study-guide.md` with the code.

## Commits and contributions

- Never mention Claude, Claude Code, Anthropic or AI assistance in commit
  messages, pull requests, code comments, docs or any other contribution.
- No `Co-Authored-By` lines and no "Generated with" footers.
- Commits are authored only as the git user.
