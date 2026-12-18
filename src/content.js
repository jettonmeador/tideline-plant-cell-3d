// Learner-facing content for "Inside a plant cell".
// Every claim was checked against the sources listed in SOURCES (bottom of
// this file and in README.md). Voice: grade 7, plain words, talk to "you".

export const PARTS = [
  {
    id: "wall",
    looks: "the thick tan layer around the very outside",
    name: "Cell wall",
    animal: false,
    short: "it is the stiff outer layer that supports the cell",
    job: "A stiff layer outside the cell membrane. It protects the cell, supports it, and gives it a firm shape, often like a box.",
    like: "A wooden crate around a soft package. It keeps everything inside in shape.",
    more: "It is made mostly of cellulose, a tough material plants build from sugar. That crunch when you bite into celery is you breaking cell walls.",
    animalNote: "Animal cells don't have a cell wall.",
  },
  {
    id: "membrane",
    looks: "a thin see-through teal layer just inside the outer layer",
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
    looks: "a large round part with a darker spot inside",
    name: "Nucleus",
    animal: true,
    short: "it holds the cell's DNA",
    job: "Holds the cell's DNA, the instructions for how the cell grows and works. It runs the cell's work by sending out those instructions.",
    like: "A library that keeps the master instruction books and sends out copies.",
    more: "The darker spot inside is the nucleolus. It makes the parts used to build ribosomes.",
    animalNote: "Animal cells have a nucleus too.",
  },
  {
    id: "cytoplasm",
    looks: "the pale green filling that all the other parts sit in",
    name: "Cytoplasm",
    animal: true,
    short: "it is the jelly-like fluid that fills the cell",
    job: "Everything between the cell membrane and the nucleus: a jelly-like fluid with the other parts floating in it. Many of the cell's chemical reactions happen here.",
    like: "The water inside a snow globe. It fills the space, and the pieces sit in it and can move around.",
    more: "The cytoplasm is mostly water.",
    animalNote: "Animal cells have cytoplasm too.",
  },
  {
    id: "chloroplast",
    looks: "green ovals with stacks of dark discs inside",
    name: "Chloroplasts",
    animal: false,
    short: "they use sunlight to make sugar",
    job: "Use energy from sunlight to make sugar from carbon dioxide and water. This is called photosynthesis, and it gives off oxygen.",
    like: "Tiny solar-powered kitchens that cook up food for the plant.",
    more: "They are green because they hold chlorophyll, a green material that captures light. Inside are flat sacs piled in stacks, where light is captured.",
    animalNote: "Animal cells don't have chloroplasts. Animals get food by eating.",
  },
  {
    id: "mitochondria",
    looks: "small orange bean shapes with a folded inside",
    name: "Mitochondria",
    animal: true,
    short: "they release energy from sugar",
    job: "Break down sugar to release energy the cell can use. This is called cellular respiration.",
    like: "A power plant that turns the energy stored in fuel into a form the whole cell can use.",
    more: "Plant cells have mitochondria too. Chloroplasts make the sugar, and mitochondria release its energy. The folds inside give them more room to do that work.",
    animalNote: "Animal cells have mitochondria too.",
  },
  {
    id: "vacuole",
    looks: "a huge pale blue sac that takes up the middle",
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
    looks: "tiny dark dots, some loose and some on folded sheets",
    name: "Ribosomes",
    animal: true,
    short: "they build proteins",
    job: "Tiny parts that build proteins by following instructions from the DNA. Some float in the cytoplasm, and some sit on the rough ER.",
    like: "Workers on an assembly line who follow a plan to put proteins together.",
    more: "Ribosomes are so small that they look like tiny dots, even under an electron microscope, the most powerful kind.",
    animalNote: "Animal cells have ribosomes too.",
  },
  {
    id: "er",
    looks: "pink folded sheets and tubes wrapped around the big round part",
    name: "Endoplasmic reticulum (ER)",
    animal: true,
    short: "it makes and moves proteins and fats",
    job: "A folded network of thin sacs and tubes. Rough ER is dotted with ribosomes and helps make proteins. Smooth ER makes lipids, a group of materials that includes fats.",
    like: "The hallways and workshops of a factory, where products are made and moved along.",
    more: "The ER connects to the covering around the nucleus.",
    animalNote: "Animal cells have ER too.",
  },
  {
    id: "golgi",
    looks: "a gold stack of curved, flat sacs with small bubbles",
    name: "Golgi apparatus",
    animal: true,
    short: "it packages proteins and ships them out",
    job: "A stack of flat sacs that sorts, labels, and packages proteins and lipids, then ships them where they need to go.",
    like: "A post office that sorts packages, labels them, and sends them out.",
    more: "It is also called the Golgi body. Its packages travel in tiny bubbles called vesicles. In plant cells it also makes materials for the cell wall.",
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

// "Follow a protein" tour. Each stop matches one leg of PROTEIN_LEGS in
// layout.js. Checked against Biology 2e 4.3 (mRNA to ribosomes, nuclear
// pores) and 4.4 (rough ER, vesicles to the Golgi's cis face, secretory
// vesicles from the trans face fuse with the membrane and release their
// contents outside the cell).
export const PROTEIN_TOUR = [
  { id: "nucleus", carrier: "Instructions", title: "The instructions",
    text: "A protein starts as instructions. The DNA in the nucleus is copied into a message called mRNA." },
  { id: "nucleus", carrier: "Instructions", title: "Out through a pore",
    text: "The mRNA leaves the nucleus through a tiny opening in the covering around the nucleus, called a nuclear pore." },
  { id: "ribosomes", carrier: "Protein", title: "Built at a ribosome",
    text: "A ribosome reads the mRNA and joins building blocks called amino acids into a protein. This ribosome sits on the rough ER." },
  { id: "er", carrier: "Protein", title: "Inside the ER",
    text: "The new protein goes into the rough ER, where it is folded and changed. Then it is wrapped in a small bubble called a vesicle." },
  { id: "golgi", carrier: "Protein in a vesicle", title: "Packed at the Golgi",
    text: "The vesicle joins the side of the Golgi nearest the ER. The Golgi sorts, changes, and tags the protein, then packs it in a new vesicle." },
  { id: "membrane", carrier: "Protein in a vesicle", title: "Shipped out",
    text: "The new vesicle joins the cell membrane and lets the protein out of the cell. Some proteins stay in the membrane or go to other parts instead." },
];

// Shown in the panel while "Compare with an animal cell" is on.
export const ANIMAL_SHAPE_NOTE =
  "Animal cells have no stiff wall holding them in a box shape, so this model shows the animal cell rounder. Real animal cells come in many shapes. Animal cells also have a few small parts this plant model doesn't show, such as lysosomes and centrioles.";

// Find-it challenge.
export const QUESTIONS = [
  { answer: "chloroplast", task: "uses sunlight to make food", prompt: "Find the part that uses sunlight to make food for the plant.",
    why: "Chloroplasts capture light energy and use it to make sugar.",
    hint: "Look for the green, oval parts near the edges of the cell." },
  { answer: "nucleus", task: "holds the cell's DNA", prompt: "Find the part that holds the cell's DNA.",
    why: "The nucleus keeps the DNA, the cell's instructions.",
    hint: "Look for a large round part with a darker spot inside." },
  { answer: "mitochondria", task: "releases energy from sugar", prompt: "Find the part that releases energy from sugar so the cell can use it.",
    why: "Mitochondria break down sugar to release energy. Plant cells need them too.",
    hint: "Look for the small orange, bean-shaped parts." },
  { answer: "wall", task: "gives a plant cell its boxy shape", prompt: "Find the part that gives a plant cell its firm, boxy shape.",
    why: "The cell wall is stiff, so it holds the cell's shape.",
    hint: "Look at the thick tan layer around the very outside." },
  { answer: "vacuole", task: "stores water and keeps the plant from wilting", prompt: "Find the part that stores water and keeps the plant from wilting.",
    why: "The large central vacuole holds water and presses out to keep the cell firm.",
    hint: "Look for the biggest part in the middle of the cell." },
  { answer: "golgi", task: "packages proteins and ships them out", prompt: "Find the part that packages proteins and ships them out.",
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
