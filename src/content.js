// Learner-facing content for "Inside a plant cell".
// Every claim was checked against the sources listed in SOURCES (bottom of
// this file and in README.md). Voice: grade 7, plain words, talk to "you".

export const PARTS = [
  {
    id: "wall",
    name: "Cell wall",
    animal: false,
    short: "it is the stiff outer layer that supports the cell",
    job: "A stiff layer outside the cell membrane. It protects the cell, supports it, and gives it a firm, boxy shape.",
    like: "A wooden crate around a soft package. It keeps everything inside in shape.",
    more: "It is made mostly of cellulose. That crunch when you bite into celery is you breaking cell walls.",
    animalNote: "Animal cells don't have a cell wall.",
  },
  {
    id: "membrane",
    name: "Cell membrane",
    animal: true,
    short: "it controls what goes in and out of the cell",
    job: "A thin, flexible layer just inside the cell wall. It controls what goes into and out of the cell.",
    like: "A security guard at a door. It lets some things in and keeps others out.",
    more: "In animal cells, the membrane is the outer edge of the cell, because there is no wall around it.",
    animalNote: "Animal cells have a cell membrane too.",
  },
  {
    id: "nucleus",
    name: "Nucleus",
    animal: true,
    short: "it holds the cell's DNA",
    job: "Holds the cell's DNA, the instructions for how the cell grows and works. It directs the cell's work by sending out those instructions.",
    like: "A library that keeps the master instruction books and sends out copies.",
    more: "The darker spot inside is the nucleolus. It makes the parts used to build ribosomes.",
    animalNote: "Animal cells have a nucleus too.",
  },
  {
    id: "cytoplasm",
    name: "Cytoplasm",
    animal: true,
    short: "it is the jelly-like fluid that fills the cell",
    job: "Everything between the cell membrane and the nucleus: a jelly-like fluid with the other parts floating in it. Many of the cell's chemical reactions happen here.",
    like: "The gel inside a snow globe. It fills the space and holds the pieces in place.",
    more: "The fluid part is called cytosol. It is mostly water.",
    animalNote: "Animal cells have cytoplasm too.",
  },
  {
    id: "chloroplast",
    name: "Chloroplasts",
    animal: false,
    short: "they use sunlight to make sugar",
    job: "Use energy from sunlight to make sugar from carbon dioxide and water. This is called photosynthesis, and it gives off oxygen.",
    like: "Tiny solar-powered kitchens that cook up food for the plant.",
    more: "They are green because they hold chlorophyll, the pigment that captures light. Inside are stacks of flat sacs called grana.",
    animalNote: "Animal cells don't have chloroplasts. Animals get food by eating.",
  },
  {
    id: "mitochondria",
    name: "Mitochondria",
    animal: true,
    short: "they release energy from sugar",
    job: "Break down sugar to release energy the cell can use. This is called cellular respiration.",
    like: "A power plant that turns fuel into energy the whole cell can use.",
    more: "Plant cells have mitochondria too. Chloroplasts make the sugar, and mitochondria release its energy. The folds inside are called cristae.",
    animalNote: "Animal cells have mitochondria too.",
  },
  {
    id: "vacuole",
    name: "Large central vacuole",
    animal: false,
    short: "it stores water and keeps the cell firm",
    job: "A big sac filled mostly with water. It stores water and other materials, and it presses out against the wall to keep the cell firm.",
    like: "A water balloon inside a box. Full, it holds the box tight. Low on water, everything sags.",
    more: "When a plant doesn't get enough water, its vacuoles shrink and the plant wilts.",
    animalNote: "Animal cells don't have a large central vacuole. Some have small vacuoles.",
  },
  {
    id: "ribosomes",
    name: "Ribosomes",
    animal: true,
    short: "they build proteins",
    job: "Tiny parts that build proteins by following instructions from the DNA. Some float in the cytoplasm, and some sit on the rough ER.",
    like: "Workers on an assembly line who follow a plan to put proteins together.",
    more: "Ribosomes are so small that they look like dots, even under a powerful microscope.",
    animalNote: "Animal cells have ribosomes too.",
  },
  {
    id: "er",
    name: "Endoplasmic reticulum (ER)",
    animal: true,
    short: "it makes and moves proteins and fats",
    job: "A folded network of thin sacs and tubes. Rough ER is dotted with ribosomes and helps make proteins. Smooth ER makes fats, called lipids.",
    like: "The hallways and workshops of a factory, where products are made and moved along.",
    more: "The ER connects to the outer layer around the nucleus.",
    animalNote: "Animal cells have ER too.",
  },
  {
    id: "golgi",
    name: "Golgi apparatus",
    animal: true,
    short: "it packages proteins and ships them out",
    job: "A stack of flat sacs that sorts, labels, and packages proteins and fats, then ships them where they need to go.",
    like: "A post office that sorts packages, labels them, and sends them out.",
    more: "It is also called the Golgi body. Its packages travel in tiny bubbles called vesicles.",
    animalNote: "Animal cells have a Golgi apparatus too.",
  },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p, i) => [p.id, { ...p, number: i + 1 }]));
PARTS.forEach((p, i) => (p.number = i + 1));

// Guided tour: outside in, then follow a protein, then energy and water.
export const TOUR = [
  { id: "wall", lead: "Start on the outside. This stiff wall is the first thing that sets a plant cell apart from an animal cell." },
  { id: "membrane", lead: "Just inside the wall is the membrane. Every cell has one, plant or animal." },
  { id: "cytoplasm", lead: "Now step inside. The space is filled with cytoplasm, and every other part sits in it." },
  { id: "nucleus", lead: "This is where the instructions are kept." },
  { id: "ribosomes", lead: "The nucleus sends instructions out to the ribosomes, which build proteins." },
  { id: "er", lead: "Many ribosomes sit on the rough ER, so new proteins go straight into it." },
  { id: "golgi", lead: "From the ER, proteins move to the Golgi to be packaged and shipped." },
  { id: "chloroplast", lead: "Now for energy. Plants make their own food, right here." },
  { id: "mitochondria", lead: "The sugar that chloroplasts make gets used here." },
  { id: "vacuole", lead: "Last stop: the biggest part of the cell." },
];

// Find-it challenge.
export const QUESTIONS = [
  { answer: "chloroplast", prompt: "Find the part that uses sunlight to make food for the plant.",
    why: "Chloroplasts capture light energy and use it to make sugar.",
    hint: "Look for the green, oval parts near the edges of the cell." },
  { answer: "nucleus", prompt: "Find the part that holds the cell's DNA.",
    why: "The nucleus keeps the DNA, the cell's instructions.",
    hint: "Look for a large round part with a darker spot inside." },
  { answer: "mitochondria", prompt: "Find the part that releases energy from sugar so the cell can use it.",
    why: "Mitochondria break down sugar to release energy. Plant cells need them too.",
    hint: "Look for the small orange, bean-shaped parts." },
  { answer: "wall", prompt: "Find the stiff outer layer that gives a plant cell its boxy shape.",
    why: "The cell wall is stiff, so it holds the cell's shape.",
    hint: "Look at the thick tan layer around the very outside." },
  { answer: "vacuole", prompt: "Find the part that stores water and keeps the plant from wilting.",
    why: "The large central vacuole holds water and presses out to keep the cell firm.",
    hint: "Look for the biggest part in the middle of the cell." },
  { answer: "golgi", prompt: "Find the part that packages proteins and ships them out.",
    why: "The Golgi apparatus sorts and packages proteins, then sends them on.",
    hint: "Look for a stack of curved, flat sacs." },
];

export const SOURCES = [
  {
    title: "Biology 2e, section 4.3: Eukaryotic Cells",
    by: "Mary Ann Clark, Matthew Douglas, and Jung Choi. OpenStax, Rice University, 2018.",
    url: "https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells",
  },
  {
    title: "Biology 2e, section 4.4: The Endomembrane System and Proteins",
    by: "Mary Ann Clark, Matthew Douglas, and Jung Choi. OpenStax, Rice University, 2018.",
    url: "https://openstax.org/books/biology-2e/pages/4-4-the-endomembrane-system-and-proteins",
  },
  {
    title: "Concepts of Biology, section 3.3: Eukaryotic Cells",
    by: "Samantha Fowler, Rebecca Roush, and James Wise. OpenStax, Rice University, 2013.",
    url: "https://openstax.org/books/concepts-biology/pages/3-3-eukaryotic-cells",
  },
];
