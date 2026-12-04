# Feedback from Chat (3 Dec 2026)

Lecturer feedback on the merged prototype (Charles), after the in-class
presentation. Each item: the feedback, what we decided, and why. Principle IDs
refer to `.claude/skills/hcai-principles/principles.md`.

Status: **do** = implement now, **done** = implemented, **keep** = no change,
**later** = parked for a team discussion, **report** = answered in the report
only, no prototype change, **cancelled** = decided against.

## Setup and the trip

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C1 | It first looks as if I am creating a trip with its details, then suddenly I am invited by someone else and add my own, possibly conflicting preferences. How does that work? | Step 2 offers two clear paths: "Start a trip" or "Join a trip". The invitation card only shows when the app is opened from an invite link (in the demo it is marked as a demo invite). After joining or creating, Charles says in one line how it fits together: the starter sets stay and dates, everyone's wishes stay private, he combines them into one ranking, and allergies always win | done | NOR-06, MM-01, AMR-01 |

## Constraints: Must and Prefer

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C2 | Let users set their constraints as MUST or PREFER | Every constraint gets a Must or Prefer label, set by the person; the app never picks it. Must removes places for the whole group and never says whose it is. Prefer only moves that member's score. Allergies are locked to Must. Diets start as Must and can be switched to Prefer ("vegetarian, but fish is fine") in Profile. Wishes, moods and budget start as Prefer, with a switch on each in the wishes field ("close to where we stay" stays Prefer, since the walking circle is the hard limit). The swipe deck only drops places someone cannot eat at. Someone still under 8 swipes is ranked without their taste, but their Musts count from the start. When Musts empty the list, Charles says so (C4). Closes round 1 item B2 (hard filter vs. soft ranking) | done | FAIR-10, HOR-02, HOR-07, MM-04, AMR-05, ERR-12 |

## Group overlap and conflicts

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C3 | Show overlapping preferences as a Venn diagram, to see what the group shares and where it clashes | Not built. It contradicts the anonymous preferences: it would show everyone's preferences fully and transparently. And it adds mostly unnecessary UI clutter for users to navigate | cancelled | DM-02, XAI-11, AMR-05, HOR-14 |
| C4 | When preferences conflict (one member is vegan, another wants meat), show it to the user | Charles names a conflict only when the group's Musts leave the list empty. Then his sentence on Restaurants says which Musts do it: two members' Musts that no place has together ("You must have \"sushi\", and someone else needs vegetarian food. No place within 10 min has both."), or one Must that rules out every place. It says "you" or "someone", never a name. Two ways out: "Show the places they removed" and "Walk further". A list that still has places gets no conflict text | done | AMR-11, FAIR-10, ERR-12, AMR-05 |

## Guidance and learnability

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C5 | First-time users: show them how the app works, for example Charles saying "here you can go swipe" | On the first visit to each tab, Charles points at its main controls once (the page dims, the control stays lit): Swipe (card, answers, Cards / List, table), Restaurants (his sentence, location and radius, who counts, the list), Our trip (wishes, people, invite), Profile (diet and allergies, taste, "Show me around again"), with Next and Skip. "Show me around again" in Profile replays it. Prototype only: on every page load an overlay, marked "Prototype setting, not part of the app", asks whether to show the first-time tour or skip it like a returning user, so Chat can try both. The setup steps with Charles always show | done | ERR-01, NOR-02, AMR-01, MM-06 |
| C6 | Make clear what each button does | Icon-only buttons get a short visible label: Undo, Skip and Like under the swipe buttons, "Details" on the card's info button, "Group ranking" under the little table on Swipe (Change location and the radius already had text). The same verb for the same action on every screen. Screen-reader labels stay | done | NOR-02, ERR-01, ERR-03, DM-11 |
| C7 | Allow switching to a more advanced interface for people who have used the app before | One "Expert mode" switch in Profile, off by default. When on, Charles skips his intro bubbles and the first-visit pointers, Swipe opens in the list view (C9), and filters and bills start open. The same features, fewer explanations. Parked: possibly never added, kept here for later | later | HOR-15, HOR-06, AMR-17, ERR-05 |

## Swipe

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C8 | Swiping has four buttons. Justify why there is no swipe-up and the middle button stays | For the report. A third gesture has no visible signifier, and a vertical swipe on a card is easy to make by accident. Buttons also work with a keyboard and a screen reader. "Don't mind" teaches the model nothing, so it should be a deliberate tap, not a gesture. Undo is the fourth button, so every answer can be taken back | report | NOR-02, ERR-02, DM-11, AMR-15 |
| C9 | On Swipe, allow switching to a regular list of the places, so people can like, skip or stay neutral without the game of swiping | A "Cards / List" switch on Swipe. The list has the same places in the same order as the deck. Each row has like, "Don't mind" and skip, with the same learning: like and skip count as swipes, "Don't mind" does not, as on the cards. The choice is saved on the phone; Expert mode (C7) will open in List | done | DM-09, DM-11, HOR-15, ERR-03 |

## Restaurants: browsing and filters

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C10 | Rename "Browse all": it is unclear that it shows all restaurants, without any filter | Renamed to "All places". Charles's sentence says exactly what it is ("All 37 places within 15 min, no ranking"), naming the walking circle because it still applies. Places someone cannot eat at wait greyed at the end, and the sentence says how many, never whose | done | NOR-06, AMR-01, DM-09 |
| C11 | Fix the filter logic and make it clearer | Not built. We cannot recall what Chat saw as broken in the filters, so there is no concrete case to fix | cancelled | DM-03, DM-02, ERR-12, ERR-04, FAIR-16 |

## After the meal

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C12 | Add a way to record the members' feedback after the meal | The flow exists ("How was X?"), but Charles only asks two hours after a booked dinner, so it stayed hidden in the demo. Keep it, and add "Been here? Tell Charles" to every place sheet (the bill and the All places sheet), not only booked places | done | AMR-13, HOR-05, FAIR-17 |

## Booking

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C13 | Booking is fine as it is | No change | keep | HCAI-03, NOR-05 |

## Stakeholders and the report

| # | Feedback | Decision | Status | Why |
|---|---|---|---|---|
| C14 | Restaurant owners: what is their incentive to give us data, and what private information could they share (for example the ingredients of each dish)? | For the report. They gain group demand with party size and diets known ahead (fewer no-shows, better preparation). They could share ingredients and allergens per dish, table availability and walk-in chances. Risks: who is liable for wrong allergen data, and crowding when many groups get the same top pick. The prototype keeps its labelled sample data | report | ERR-07, ERR-13, FAIR-13, PROC-01 |
| C15 | Name the important features and justify why they are core features of the prototype | For the report: three to five features, each tied to a task-analysis finding and to principles, collected first in the "Key design features" table of `docs/hcai-study-guide.md`. Candidates: the group ranking and the bill, Must and Prefer constraints with group privacy, Charles acting only after a yes (trip and booking), the walking circle, and feedback after a visit | report | PROC-01 |
