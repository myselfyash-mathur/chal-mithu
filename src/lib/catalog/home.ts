import type { Company, Mood } from "@/lib/contracts/watch";

/** Things to do at home. Hand-written, like the outing catalogue. */
export type HomeIdea = { id: string; title: string; blurb: string; company: readonly Company[]; moods: readonly Mood[]; minAge: number };
const all = ["solo", "friends", "family"] as const;
export const HOME_IDEAS: readonly HomeIdea[] = [
  { id: "blanket-fort", title: "Blanket fort cinema", blurb: "Every cushion in the house, fairy lights, screen at the far end.", company: all, moods: ["comfort", "adventure"], minAge: 0 },
  { id: "snack-draft", title: "Snack draft", blurb: "Everyone picks one snack for the table. Worst pick does the dishes.", company: ["friends", "family"], moods: ["laugh", "comfort"], minAge: 0 },
  { id: "dumb-charades", title: "Dumb charades", blurb: "Film titles only. Two teams, one minute each.", company: ["friends", "family"], moods: ["laugh"], minAge: 7 },
  { id: "antakshari", title: "Antakshari", blurb: "Start with the last letter. No humming your way out of it.", company: ["friends", "family"], moods: ["laugh", "romance", "comfort"], minAge: 0 },
  { id: "carrom", title: "Cards or carrom", blurb: "Best of five while the food is on its way.", company: ["friends", "family"], moods: ["thrill", "laugh"], minAge: 7 },
  { id: "cook-off", title: "One-pan cook-off", blurb: "Same three ingredients, two teams, one judge. An adult runs the stove.", company: ["friends", "family"], moods: ["adventure", "learn"], minAge: 7 },
  { id: "pause-and-predict", title: "Pause and predict", blurb: "Stop halfway and write down the ending. Closest guess picks the next film.", company: ["friends", "family"], moods: ["thrill", "learn"], minAge: 7 },
  { id: "photo-night", title: "Old photo night", blurb: "Put the family albums on the big screen and get the stories behind them.", company: ["family"], moods: ["comfort", "learn", "romance"], minAge: 0 },
  { id: "paper-crafts", title: "Paper craft table", blurb: "Origami, collage or a comic strip about today.", company: ["solo", "family"], moods: ["comfort", "learn", "adventure"], minAge: 0 },
  { id: "phone-off-hour", title: "Phone-off hour", blurb: "Tea, one playlist and the book you keep not starting.", company: ["solo"], moods: ["comfort", "learn", "romance"], minAge: 0 },
  { id: "solo-cook", title: "Cook the fancy thing", blurb: "The recipe you saved months ago. Plate it like someone's watching.", company: ["solo"], moods: ["adventure", "learn"], minAge: 16 },
  { id: "playlist", title: "Make the playlist", blurb: "Ten songs for the year you just had, in order.", company: ["solo", "friends"], moods: ["romance", "laugh", "comfort"], minAge: 7 },
  { id: "solo-puzzle", title: "Puzzle against the clock", blurb: "Crossword, sudoku or a jigsaw. Beat your own time.", company: ["solo"], moods: ["thrill", "laugh"], minAge: 7 },
];
/** Each item is also the search opened on Blinkit or Instamart. */
export const SNACKS: Record<Mood, { title: string; blurb: string; items: readonly string[] }> = {
  comfort: { title: "Maggi and chai", blurb: "Or have something warm sent over.", items: ["Maggi noodles", "Tea bags", "Butter cookies", "Hot chocolate"] },
  laugh: { title: "Popcorn, two flavours", blurb: "One salted, one that starts an argument.", items: ["Popcorn", "Nachos", "Salsa dip", "Cola"] },
  thrill: { title: "Momos and chilli dip", blurb: "Something to hold on to in the tense bits.", items: ["Frozen momos", "Chilli sauce", "Potato chips", "Lemon soda"] },
  adventure: { title: "Build-your-own rolls", blurb: "Wraps, three fillings, everyone makes their own.", items: ["Tortilla wraps", "Paneer", "Mint chutney", "Trail mix"] },
  romance: { title: "Pasta and something sweet", blurb: "Order one dessert, two spoons.", items: ["Pasta", "Pasta sauce", "Dark chocolate", "Ice cream"] },
  learn: { title: "Try a new cuisine", blurb: "Match it to wherever the documentary is set.", items: ["Ramen", "Hummus", "Makhana", "Green tea"] },
};

/**
 * Used when no ratings source is connected. No ratings are shown for these. Ages follow
 * the published US or Indian certificate, rounded up when in doubt.
 */
export type StarterTitle = { name: string; year: number; type: "movie" | "series"; language: string; moods: readonly Mood[]; minAge: 0 | 7 | 13 | 16 | 18; note: string };
export const STARTER_TITLES: readonly StarterTitle[] = [
  { name: "Toy Story 5", year: 2026, type: "movie", language: "en", moods: ["comfort", "laugh", "adventure"], minAge: 7, note: "The toys go up against a tablet for a child's attention." },
  { name: "Hoppers", year: 2026, type: "movie", language: "en", moods: ["laugh", "adventure", "comfort"], minAge: 7, note: "New technology lets a girl see the animal world from the inside." },
  { name: "Shaun the Sheep: The Beast of Mossy Bottom", year: 2026, type: "movie", language: "en", moods: ["laugh", "comfort"], minAge: 7, note: "Stop-motion farmyard chaos with some gentle scares." },
  { name: "Project Hail Mary", year: 2026, type: "movie", language: "en", moods: ["adventure", "thrill", "learn"], minAge: 13, note: "A lone astronaut has to work out why he was sent." },
  { name: "Drishyam: The Conclusion", year: 2026, type: "movie", language: "hi", moods: ["thrill"], minAge: 16, note: "The last chapter of the family with a secret." },
  { name: "KPop Demon Hunters", year: 2025, type: "movie", language: "en", moods: ["laugh", "adventure", "thrill"], minAge: 7, note: "Pop stars by day, demon hunters by night." },
  { name: "Zootopia 2", year: 2025, type: "movie", language: "en", moods: ["laugh", "adventure"], minAge: 7, note: "A rabbit and a fox take a case with a snake in it." },
  { name: "Sitaare Zameen Par", year: 2025, type: "movie", language: "hi", moods: ["comfort", "laugh"], minAge: 13, note: "A grumpy basketball coach meets the team that fixes him." },
  { name: "F1", year: 2025, type: "movie", language: "en", moods: ["thrill"], minAge: 13, note: "A veteran driver gets one more season." },
  { name: "Sinners", year: 2025, type: "movie", language: "en", moods: ["thrill"], minAge: 18, note: "Twin brothers open a juke joint. Something wants in." },
  { name: "When Life Gives You Tangerines", year: 2025, type: "series", language: "ko", moods: ["romance", "comfort"], minAge: 16, note: "Two people, one island, a whole lifetime." },
  { name: "Adolescence", year: 2025, type: "series", language: "en", moods: ["thrill", "learn"], minAge: 18, note: "A boy is arrested. Each episode is a single shot." },
  { name: "The Wild Robot", year: 2024, type: "movie", language: "en", moods: ["comfort", "adventure"], minAge: 7, note: "A shipwrecked robot raises a gosling." },
  { name: "Inside Out 2", year: 2024, type: "movie", language: "en", moods: ["comfort", "laugh", "learn"], minAge: 7, note: "Anxiety moves in and takes the controls." },
  { name: "Laapataa Ladies", year: 2024, type: "movie", language: "hi", moods: ["laugh", "comfort", "romance"], minAge: 13, note: "Two brides, one train, one very wrong swap." },
  { name: "Manjummel Boys", year: 2024, type: "movie", language: "ml", moods: ["thrill", "adventure"], minAge: 13, note: "A friends' trip goes wrong at the edge of a cave." },
  { name: "Lucky Baskhar", year: 2024, type: "movie", language: "te", moods: ["thrill"], minAge: 13, note: "A bank cashier finds a way to be rich, then has to stop." },
  { name: "Meiyazhagan", year: 2024, type: "movie", language: "ta", moods: ["comfort", "romance"], minAge: 13, note: "One night, two relatives and a lot of memories." },
  { name: "Finding Nemo", year: 2003, type: "movie", language: "en", moods: ["comfort", "adventure"], minAge: 0, note: "A nervous clownfish crosses an ocean to find his son." },
  { name: "Ratatouille", year: 2007, type: "movie", language: "en", moods: ["comfort", "laugh"], minAge: 0, note: "A rat with taste takes over a Paris kitchen." },
  { name: "WALL-E", year: 2008, type: "movie", language: "en", moods: ["romance", "adventure"], minAge: 0, note: "The last robot on Earth falls in love." },
  { name: "Toy Story", year: 1995, type: "movie", language: "en", moods: ["laugh", "adventure"], minAge: 0, note: "Two toys, one bedroom, a lot of jealousy." },
  { name: "My Neighbor Totoro", year: 1988, type: "movie", language: "ja", moods: ["comfort"], minAge: 0, note: "Two sisters meet the spirits in the woods next door." },
  { name: "Coco", year: 2017, type: "movie", language: "en", moods: ["comfort", "romance"], minAge: 7, note: "A young musician lands in the Land of the Dead. Bring tissues." },
  { name: "Paddington 2", year: 2017, type: "movie", language: "en", moods: ["comfort", "laugh"], minAge: 7, note: "A polite bear goes to prison and improves it." },
  { name: "Spider-Man: Into the Spider-Verse", year: 2018, type: "movie", language: "en", moods: ["thrill", "adventure"], minAge: 7, note: "One mask, many Spider-People." },
  { name: "Taare Zameen Par", year: 2007, type: "movie", language: "hi", moods: ["comfort", "learn"], minAge: 7, note: "An art teacher sees what everyone else missed in a boy." },
  { name: "3 Idiots", year: 2009, type: "movie", language: "hi", moods: ["laugh", "comfort"], minAge: 13, note: "Engineering college, friendship and one missing friend." },
  { name: "Chak De! India", year: 2007, type: "movie", language: "hi", moods: ["thrill", "comfort"], minAge: 13, note: "A disgraced captain coaches the women's hockey team." },
  { name: "Zindagi Na Milegi Dobara", year: 2011, type: "movie", language: "hi", moods: ["adventure", "romance"], minAge: 13, note: "Three friends, one road trip, one fear each." },
  { name: "Soorarai Pottru", year: 2020, type: "movie", language: "ta", moods: ["thrill", "comfort", "learn"], minAge: 13, note: "A man sets out to make flying affordable." },
  { name: "Eega", year: 2012, type: "movie", language: "te", moods: ["laugh", "adventure", "thrill"], minAge: 13, note: "A man is reborn as a fly and wants revenge." },
  { name: "Bangalore Days", year: 2014, type: "movie", language: "ml", moods: ["comfort", "laugh", "romance"], minAge: 13, note: "Three cousins move to the city they always wanted." },
  { name: "Inception", year: 2010, type: "movie", language: "en", moods: ["thrill"], minAge: 13, note: "A heist inside a dream inside a dream." },
  { name: "Knives Out", year: 2019, type: "movie", language: "en", moods: ["laugh", "thrill"], minAge: 13, note: "A rich family, a dead novelist, a very odd detective." },
  { name: "Andhadhun", year: 2018, type: "movie", language: "hi", moods: ["thrill"], minAge: 16, note: "A pianist who can't see witnesses something he shouldn't." },
  { name: "Parasite", year: 2019, type: "movie", language: "ko", moods: ["thrill"], minAge: 18, note: "A family talks its way into a rich household." },
  { name: "The Grand Budapest Hotel", year: 2014, type: "movie", language: "en", moods: ["laugh", "adventure"], minAge: 18, note: "A concierge, a stolen painting, impeccable manners." },
  { name: "Bluey", year: 2018, type: "series", language: "en", moods: ["comfort", "laugh"], minAge: 0, note: "Seven-minute episodes that get the adults too." },
  { name: "Avatar: The Last Airbender", year: 2005, type: "series", language: "en", moods: ["adventure", "thrill"], minAge: 7, note: "A boy who can bend all four elements has a war to stop." },
  { name: "Malgudi Days", year: 1986, type: "series", language: "hi", moods: ["comfort", "learn"], minAge: 7, note: "Small-town stories from R. K. Narayan." },
  { name: "Our Planet", year: 2019, type: "series", language: "en", moods: ["learn", "adventure"], minAge: 7, note: "Wildlife on a scale that deserves the big screen." },
  { name: "Panchayat", year: 2020, type: "series", language: "hi", moods: ["laugh", "comfort"], minAge: 16, note: "An engineering graduate becomes a village secretary." },
  { name: "Brooklyn Nine-Nine", year: 2013, type: "series", language: "en", moods: ["laugh"], minAge: 16, note: "A very silly police precinct." },
  { name: "Sherlock", year: 2010, type: "series", language: "en", moods: ["thrill"], minAge: 16, note: "Baker Street with smartphones." },
  { name: "Crash Landing on You", year: 2019, type: "series", language: "ko", moods: ["romance", "laugh"], minAge: 16, note: "A paraglider lands on the wrong side of a border." },
];
