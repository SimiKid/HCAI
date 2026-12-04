# HCAI study guide

Which course principles Restaurant Tinder applies, where in the code, and how.
Use it to prepare for the oral exam and to write the "Design choices and
justification" section of the report.

- Definitions of every principle: `.claude/skills/hcai-principles/principles.md`
- The part below the marker is generated from `@hcai` tags in the code by
  `scripts/study-guide.sh`. Do not edit it by hand.

## Key design features for the report

Pick 3 to 5 features. For each, name the principles behind it and the task
analysis finding it answers. Edit this section by hand.

| Feature | Principles | Task analysis finding |
|---|---|---|
| | | |

## Where we applied each principle

<!-- BEGIN GENERATED: do not edit by hand, run scripts/study-guide.sh -->

38 of 117 principles applied, 53 tags in the code.

### Amershi et al. 2019, Guidelines for Human-AI Interaction (L04 p.66)

#### AMR-01 Make clear what the system can do

- `src/screens/Ranking.tsx:254` The page is Charles's answer: one sentence says what the list is right now (for whom, how many, how far, from where), and the "for whom" control sits in his bubble
- `src/screens/Intro.tsx:23` Before any data is asked for, Charles says in plain words what the AI does at each step: what it learns from, what it does with it, and that it only suggests; right after joining or starting a trip he says who sets what and how everyone's private wishes become one list
- `src/screens/Welcome.tsx:64` The first screen says what the app does (learns each taste, ranks one list for the group) and that it guides the group rather than deciding, before any data is asked for

#### AMR-02 Make clear how well the system can do what it can do

- `src/screens/Swipe.tsx:168` The header always shows how sure the app is, in words, next to the swipe count

#### AMR-04 Show contextually relevant information

- `src/model/booking.ts:9` Every place says how early to reserve in the same four short labels on the swipe card, the list and the bill, no dates to pick

#### AMR-05 Match relevant social norms

- `src/screens/Swipe.tsx:98` Others' likes show only after my own like and only as a count ("2 friends liked this"), never as faces or names, so nobody feels watched
- `src/screens/JoinTrip.tsx:504` Trip preferences, own words and budget, each a Must or a Prefer, sit apart from the shared trip under "Only you see yours", and the group only ever sees the combined ranking
- `src/model/explain.ts:119` Other members' reasons are counted without names ("two people prefer cheaper places") unless they chose to share them
- `src/model/booking.ts:59` The note to the restaurant lists the group's diets and allergies together, never whose they are

#### AMR-09 Support efficient correction

- `src/model/learn.ts:73` A taste the member removed in "What the app thinks you like" is forgotten, whatever the swipes said

#### AMR-10 Scope services when in doubt

- `src/screens/Ranking.tsx:155` Until everyone at the table has 8 swipes, or has seen every place they can eat at, there is no front-runner, only an unordered shortlist of three
- `src/components/Waiting.tsx:31` Someone with fewer than 8 swipes sits greyed at the table and is left out of the ranking until the app knows them; a tap says why and offers a nudge or "count them anyway"

#### AMR-11 Make clear why the system did what it did

- `src/components/WhySheet.tsx:103` Every place explains its rank per member: a match word for everyone, and one tap shows the two reasons that mattered most

#### AMR-13 Learn from user behavior

- `src/model/learn.ts:6` A visit the member told Charles about is the strongest signal there is: having eaten there counts three times as much as a swipe on a picture, on the same nameable features

#### AMR-15 Encourage granular feedback

- `src/store.tsx:69` "Don't mind" is a third answer next to like and skip: the card is done, but the model learns nothing from it and it does not count as a swipe
- `src/screens/Swipe.tsx:114` One optional tap after a swipe says what it was about (food, vibe, price or location), beyond like and skip

#### AMR-16 Convey the consequences of user actions

- `src/screens/Swipe.tsx:103` After each swipe one line names what got stronger in the member's taste, in the same words as the chips in Profile

### Mental models and the model of the user (L04 p.4 to 19)

#### MM-01 Three models must line up

- `src/state.ts:8` The profile holds the person (name, diet, allergies), each trip holds its shared stay and dates set once by its starter, and every member's private mood and wishes (each a Must or a Prefer) live with the trip, so nobody mistakes their own wishes for group settings

#### MM-03 Make the AI's model of the user visible

- `src/screens/Profile.tsx:273` The app's picture of the member is on screen as chips, and each chip can be removed

#### MM-04 The model of the user is always incomplete

- `src/screens/JoinTrip.tsx:214` Mood, own words and local dishes are one list: type anything or tap an idea, and everything picked sits in one row of removable chips
- `src/data/local.ts:18` Local dishes are offered as one-tap ideas for this city, and only when at least one place in the data has them, so an idea never leads nowhere

#### MM-07 Make privacy verifiable, not "trust me"

- `src/data/places.ts:30` A typed address is looked up on the phone, in the streets and neighbourhoods of the fixed data set: nothing typed is sent to a geocoding service, and the pin on the map shows exactly which point is used

### Errors and AI failure modes (L04 p.28 to 64)

#### ERR-01 Feedforward and feedback across the seven stages of action

- `src/components/Tour.tsx:11` On the first visit to each tab Charles points at its main controls once and says what each does before it is used; Next and Skip keep the pace with the person

#### ERR-04 Separate unpredictable AI suggestions from the predictable UI

- `src/screens/Ranking.tsx:410` "Book early first" is a predictable second sort the group switches on: it only groups the list by how early to reserve, keeps the group order inside each group and the front-runner marker on the overall number one

#### ERR-12 Context errors: explain no-result and offer alternatives

- `src/model/rank.ts:146` When the group's Musts leave no place, Charles says which Musts do it (one that rules out everything, or two members' that never meet), never whose, and offers a way out

### Norman's design principles (self-study week, Norman 2013)

#### NOR-05 Constraints

- `src/screens/Profile.tsx:45` Own-words diets and allergies are kept and shown, but marked as not checked against places, since places only list the fixed options
- `src/components/BookingSheet.tsx:23` Charles takes the booking as a short conversation, one question at a time, reads the whole order back, and books nothing before "Book it"

### Fairness, accountability, ethics (L06)

#### FAIR-01 Accountability

- `src/components/WhySheet.tsx:77` A pinned place carries the name of who pinned it and says that it overrides the ranking

#### FAIR-03 Corrigibility

- `src/components/WhySheet.tsx:83` Anyone in the group can undo a pin with one tap, so the group keeps the last word

#### FAIR-04 Procedural vs. distributive justice: equality or equity

- `src/model/rank.ts:123` (trade-off) One member one vote under both rules: someone with 40 swipes counts the same as someone with 5

#### FAIR-05 Pick a fairness notion deliberately

- `src/model/rank.ts:124` The group picks its fairness rule: best on average, or nobody left unhappy (the lowest score counts)

#### FAIR-10 Aggregation bias

- `src/components/BrowseList.tsx:67` Places someone cannot eat at stay visible for exploring, greyed out, and never say whose diet or allergy it is
- `src/model/rank.ts:104` Musts are a veto, not a taste: allergies, Must diets and any wish or budget a member made a Must remove the place for the whole group, without saying whose

#### FAIR-13 Harm types

- `src/screens/Profile.tsx:366` "Popular with" uses taste groups, not age or gender, and stays off until a member turns it on

#### FAIR-14 Recourse

- `src/model/musthave.ts:109` Private wishes in a member's own words ("paella") feed the ranking through a simple keyword match the member can predict; a Prefer only moves that member's guess

#### FAIR-16 User auditing

- `src/screens/Ranking.tsx:308` Anyone can switch members off and see whose taste shapes the list

#### FAIR-17 Privacy: consent, control, erasure

- `src/screens/Profile.tsx:374` Showing my reasons to the group by name is my choice, off by default, and can be switched back any time
- `src/components/VisitSheet.tsx:217` The answer is read back with what it will do, nothing is learned before "Yes, remember it", it is used for this member's taste only, and it can be forgotten later here or in Profile

### Explainability and trust (L07)

#### XAI-09 Choose the explanation format on purpose

- `src/components/WhySheet.tsx:88` The explanation is a receipt: one line per person, a dashed rule, the group result as the total

#### XAI-10 Unwarranted faith in numbers

- `src/model/explain.ts:46` Scores are shown as words and bar lengths, the raw number never reaches the screen

#### XAI-13 Accuracy vs. interpretability, use interpretable features

- `src/model/features.ts:15` The model only sees features a person can name (cuisine, vibe, price, distance, rating), no image embeddings

### Human-Centered AI framework (Shneiderman 2022, in L06 and L07)

#### HCAI-02 High control and high automation together

- `src/screens/Ranking.tsx:90` One control says whose taste orders the list: the group's, only mine, or nobody's (All places, every place in the circle, unranked)
- `src/screens/Ranking.tsx:115` The ranking is automatic, and people steer it three ways: filter members, rank by their own taste alone (Me), or pin a place
- `src/components/HerePicker.tsx:153` A pin moves where walking times start, on this phone only: swipes stay valid, the ranking just measures "near" from where you are now, and the stay is one tap away
- `src/components/BrowseList.tsx:49` All places is the way out of the model: every place in the circle in one list, in an order the member picks from plain facts (distance, price, rating, name), no score and no bar
- `src/model/here.ts:18` A pin or the stay with a walking radius narrows every list to the circle the member drew, shown on the map, so the filter is never hidden

#### HCAI-03 Pick the level of automation deliberately

- `src/screens/CreateTrip.tsx:16` Charles sets up a trip only with approval: he asks where and when one at a time, the answers stay in the thread to change, he reads them back, and no trip or code exists before "Create the trip"

### Horvitz 1999, Principles of mixed-initiative user interfaces (reading, week 4)

#### HOR-02 Represent uncertainty about the user's goals

- `src/model/rank.ts:116` A real swipe beats the guess: a place the member liked counts as a match for them and a skipped one does not, the guess only orders the rest

#### HOR-05 Use dialog to resolve key uncertainties

- `src/components/VisitSheet.tsx:41` Charles is unsure whether a liked picture was a good dinner, so he asks: by himself only once per table and only after the dinner is over, and anyone can tell him about any place from its sheet; at most four taps, and "Not now", "Don't ask me about this one" and "It was fine" all end it without teaching anything

#### HOR-07 Minimise the cost of poor guesses

- `src/components/Bits.tsx:118` How strict a constraint is, is the person's call, never the app's: a wrong Must would empty the group's list, so the app never guesses it

### Shneiderman and Maes 1997, Direct manipulation vs. interface agents (reading, week 4)

#### DM-01 Direct manipulation

- `src/screens/Ranking.tsx:309` The people filter is the table itself: every seat shows a check or a cross, a tap leaves that person out and the list re-ranks at once, a second tap brings them back

#### DM-04 Users keep responsibility

- `src/components/RankRow.tsx:58` Number one is marked as the front-runner, a row like the others and not a decision: choosing stays with the group

#### DM-11 Accessible alternatives to gestures

- `src/screens/Swipe.tsx:171` Swiping is optional: the same places can be answered in a plain list, with like, don't mind and skip as buttons on each row and the same learning

### Not applied yet

- AMR-03 Time services based on context
- AMR-06 Mitigate social biases
- AMR-07 Support efficient invocation
- AMR-08 Support efficient dismissal
- AMR-12 Remember recent interactions
- AMR-14 Update and adapt cautiously
- AMR-17 Provide global controls
- AMR-18 Notify users about changes
- MM-02 Mental models are incomplete and sticky
- MM-05 Design for overlooked user groups
- MM-06 Encourage safe experimentation, do not learn from first use
- ERR-02 Slips vs. mistakes
- ERR-03 Consistency enables habituation
- ERR-05 Correcting the AI must cost no more than not using it
- ERR-06 Gulf of envisioning
- ERR-07 Failures beyond the users
- ERR-08 Reward hacking and Goodhart's law
- ERR-09 Goal misgeneralization
- ERR-10 Training data errors: let users correct data
- ERR-11 Input errors: check inputs against expectations
- ERR-13 System hierarchy errors: show which sources drive the result
- ERR-14 Error audit
- NOR-01 Affordances
- NOR-02 Signifiers
- NOR-03 Mapping
- NOR-04 Feedback
- NOR-06 Conceptual model
- FAIR-02 Consistency
- FAIR-06 Unawareness is not enough
- FAIR-07 Historical bias
- FAIR-08 Representation bias
- FAIR-09 Measurement bias
- FAIR-11 Evaluation bias
- FAIR-12 Deployment bias
- FAIR-15 Contestability
- FAIR-18 Confidence is not accuracy, calibrate it
- FAIR-19 Model card
- FAIR-20 Envision first: should this feature exist?
- XAI-01 Calibrated trust
- XAI-02 One unforgivable error
- XAI-03 Trust factors: competence, intention, understandability, directability
- XAI-04 Negative trust is a design smell
- XAI-05 Automation creates invisible work
- XAI-06 Know the audience
- XAI-07 Causal over correlational explanations
- XAI-08 Simple but not oversimplified
- XAI-11 Local vs. global explanations
- XAI-12 Prefer ante-hoc (interpretable) models where possible
- XAI-14 Example-based explanations
- XAI-15 Counterfactual explanations
- XAI-16 Feature attribution (SHAP)
- XAI-17 Local surrogates are only locally faithful (LIME)
- XAI-18 Explainability tools can be weaponised
- HCAI-01 Augment, do not replace
- HCAI-04 HCAI is a process
- HCAI-05 Guard against the three threats
- HOR-01 Automate only where it adds real value
- HOR-03 Time services to the user's attention
- HOR-04 Weigh costs, benefits and uncertainty before acting
- HOR-06 Efficient direct invocation and termination
- HOR-08 Scope precision to match uncertainty
- HOR-09 Support collaboration to refine results
- HOR-10 Socially appropriate behaviour
- HOR-11 Working memory of recent interactions
- HOR-12 Keep learning by observing
- HOR-13 Act, ask or stay silent by probability thresholds
- HOR-14 Degrade gracefully to a scoped view
- HOR-15 Offer modes from manual to automatic
- DM-02 Overview first, zoom and filter, details on demand
- DM-03 Dynamic queries
- DM-05 Adaptive algorithms below a predictable surface
- DM-06 Avoid anthropomorphism
- DM-07 Visible, editable user model
- DM-08 Delegate details, keep goals
- DM-09 The agent must be bypassable
- DM-10 Show what the agent is focusing on
- DM-12 Measure with real users
- PROC-01 Ground features in task analysis
- PROC-02 Elicit mental models in tests

<!-- END GENERATED -->
