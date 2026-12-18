/* ============================================================
   EDIT YOUR CONTENT HERE.
   Quotes, descriptions, ratings (1-5) and points are all drafts.
   Sense names: SEE, HEAR, FEEL, THINK, POSE, TASTE, SMELL.*/

const STATIONS = [
  { id: 1, name: "HEADSHOT STUDIO", label: "GET SNAPPED", color: "#FF3D8B",
    audio: "assets/audio/stage1.m4a",   // sound only, plays while the card is open
    photo: "assets/photos/01-headshot.jpg",
    photoAlt: "Someone sitting on a stool in front of a white backdrop while a photographer lines up a shot",
    quote: "First thing I saw walking in: bright lights, a stool and a real camera for LinkedIn-worthy headshots.",
    items: [ { sense: "SEE",  text: "bright lights, white backdrop",     rating: 4, pts: 400 },
             { sense: "HEAR", text: "shutter clicks, \"chin down!\"",     rating: 3, pts: 300 },
             { sense: "POSE", text: "sitting tall, trying not to blink", rating: 5, pts: 500 } ] },

  { id: 2, name: "STUDY BOOTHS", label: "WALK THE COLOURS", color: "#2D6BFF",
    audio: "assets/audio/stage2.m4a",   // sound only, plays while the card is open
    photo: "assets/photos/02-booths.jpg",
    photoAlt: "Colour-block study booths",
    quote: "I walked down past the colour-block study booths on my way to the presentation.",
    items: [ { sense: "SEE",  text: "blue, teal, yellow + pink walls",   rating: 5, pts: 500 },
             { sense: "HEAR", text: "quiet typing, muffled chatter",     rating: 2, pts: 200 },
             { sense: "FEEL", text: "calm, but excited",                 rating: 3, pts: 300 } ] },

  { id: 3, name: "LEARN THE MOVES", label: "LEARN THE MOVES", color: "#9B6CFF",
    audio: "assets/audio/stage3.m4a",   // sound only, plays while the card is open
    photo: "assets/photos/03-workshop-resume.jpg",
    photoAlt: "A mentorship exec presenting beside the big TV",
    quote: "Two mentorship execs broke it down. Meet the recruiter → follow up → coffee chat → get the referral.",
    items: [ { sense: "SEE",   text: "slides on the big TV",             rating: 4, pts: 400 },
             { sense: "HEAR",  text: "coffee chat + referral tips",      rating: 5, pts: 500 },
             { sense: "THINK", text: "who do I message first?",          rating: 5, pts: 500 } ] },

  { id: 4, name: "PIZZA TABLE", label: "GRAB A SLICE", color: "#FF9F1C",
    audio: "assets/audio/stage4.m4a",   // sound only, plays while the card is open
    photo: "assets/photos/04-pizza.jpg",   // add this file when you have it
    photoAlt: "Pizza, chips and drinks on the back table",
    placeholder: "[ INSERT PIZZA PHOTO ]",
    quote: "Back wall: fresh pizza, chips and drinks. Grabbed a plate before heading to a table.",
    items: [ { sense: "SMELL", text: "fresh pizza from across the room", rating: 5, pts: 500 },
             { sense: "HEAR",  text: "boxes opening, chips crunching",   rating: 4, pts: 400 },
             { sense: "TASTE", text: "warm cheesy pizza, cold pop",      rating: 5, pts: 500 } ] },

  { id: 5, name: "NETWORKING", label: "MAKE A CONNECTION", color: "#00D1BE",
    audio: "assets/audio/stage5.m4a",   // sound only, plays while the card is open
    photo: "assets/photos/05-networking.jpg",
    photoAlt: "Group photo around a table",
    quote: "Plate in hand, I sat down at a table and talked co-ops, coffee chats and who is hiring.",
    items: [ { sense: "HEAR",  text: "chatter about co-ops",             rating: 5, pts: 500 },
             { sense: "THINK", text: "who should I follow up with?",     rating: 4, pts: 400 },
             { sense: "FEEL",  text: "nervous, then actually fun",       rating: 4, pts: 400 } ] },
];

/* Your selfie for the player token (square image). Shows ":)" until the file exists. */
const PLAYER_FACE = "assets/mikaela-face.png";
