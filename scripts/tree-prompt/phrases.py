"""English supervision for TreeGen's tree-only token classifier.

One tag per meaningful word. A pipe separates alternative ways to ask for
the same control. Context words (e.g. 'bark' vs 'leaves') stay untagged.
"""

import random
import re
import unicodedata

from designs import ROWS
from mix import ROLE, designer_traits, snapshot


def words(text):
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.findall("[a-z]+", text.replace("'", "").replace("’", ""))


# Generic descriptions without a named tree.
FAMILIES = {
    "default": "tree|tree|tree|deciduous tree|broadleaf tree|shade tree|woodland tree|forest tree|park tree|street tree|yard tree|tree for my garden|tree for my game|tree for my scene",
    "Scots Pine": "conifer|evergreen tree|coniferous tree|evergreen conifer|tree with needles",
    "Norway Spruce": "christmas tree",
    "Cherry Bloom": "flowering tree|blossom tree",
    "Flat-top Acacia": "savanna tree|savannah tree",
    "Kapok": "jungle tree|rainforest tree|tropical tree",
}

TRAITS = {
    "height/tall": "tall|very tall|towering|lofty|high|really tall|sky high|extra tall|quite tall",
    "height/short": "short|small|compact|dwarf|low growing|tiny|little|miniature|very small|stunted",
    "height/giant": "giant|gigantic|enormous|colossal|huge|massive|monumental|immense|big|large",
    "width/wide": "wide|broad|spreading|outstretched|expansive|wide spreading|umbrella shaped|large canopy|wide crown|broad crown|horizontal branches|very wide canopy|big canopy|wide branches|broad canopy",
    "width/narrow": "narrow|columnar|slim canopy|upright crown|narrow canopy|narrow crown|tight crown|pencil shaped|thin canopy width",
    "density/dense": "dense|lush|bushy|full|leafy|thick foliage|thick canopy|dense leaves|lots of leaves|full canopy|heavy foliage|packed leaves|very dense|thick crown|dense canopy|abundant foliage",
    "density/sparse": "sparse|airy|open|sparse canopy|very few leaves|light foliage|thin foliage|scattered leaves|few leaves|thin canopy|sparse leaves|open crown|wispy canopy|not many leaves|barely any leaves",
    "radius/thick": "thick|stout|chunky|fat|thick trunk|fat trunk|massive trunk|broad trunk|large trunk|heavy trunk|wide trunk|thick base|thick stem|bulky trunk|huge trunk|stocky|enormous trunk|big trunk",
    "radius/thin": "slender|thin|skinny|slim|thin trunk|thin stem|slender trunk|narrow trunk|slim trunk|spindly|delicate trunk",
    "bend/twisted": "twisted|gnarly|gnarled|twisting|crooked|twisty|curved|bent trunk|winding|contorted|knotted|sinuous|corkscrew trunk|twisted branches|gnarled branches",
    "bend/straight": "straight|straight trunk|perfectly straight|vertical trunk|upright|straight branches|straight stem",
    "lean/left": "leaning left|tilted to the left|bent left|leans left|left leaning",
    "lean/right": "leaning right|tilted to the right|bent right|leans right|right leaning|leaning trunk|leaning|tilted",
    "direction/down": "drooping|weeping|hanging|sagging|droopy|drooping branches|hanging branches|downward branches|low hanging branches|cascading|pendulous branches|branches that hang down",
    "direction/up": "upswept|rising branches|upward branches|branches pointing up|ascending limbs|upturned branches|branches growing upwards",
    "start/high": "high canopy|high crown|high branches|raised canopy|long bare trunk|high branching|clear trunk",
    "start/low": "low canopy|low branches|low crown|branches near the ground|low branching|low limbs",
    "branches/many": "many branches|lots of branches|highly branched|branchy|many limbs|plenty of branches|full of branches",
    "branches/few": "few branches|very few branches|sparse branches|a handful of branches|few limbs|almost no branches",
    "size/large": "large leaves|big leaves|oversized leaves|huge leaves|broad leaves|large needles|big foliage|long needles|long leaves",
    "size/small": "small leaves|tiny leaves|small needles|little leaves|fine leaves|delicate leaves|small foliage",
    "blade/thin": "thin needles|narrow needles|narrow leaves|thin leaves|very thin needles|slender leaves|fine needles",
    "blade/thick": "thick needles|broad blades|very wide leaves|wide leaves",
    "relief/heavy": "thick bark|heavy bark|thick rough bark|thick ridges|deep bark|very thick bark",
    "relief/light": "thin bark|thin papery bark|delicate bark",
    "roots/exposed": "exposed roots|visible roots|surface roots|roots above ground|big roots|spreading roots|gnarled roots|roots showing|thick roots|prominent roots",
    **designer_traits(),
    "habit/old": "old|ancient|aged|elderly|mature|veteran|very old|centuries old|old growth|weathered|hundred year old|oldest|overgrown",
    "habit/sapling": "sapling|young|juvenile|newly planted|young sapling|youthful|immature",
    "habit/windswept": "windswept|wind swept|windblown|wind bent|bent by the wind|blown by wind|shaped by wind|wind battered",
    "habit/winter": "winter|wintertime|bare|leafless|bare branches|without leaves|no leaves|without any leaves|no foliage|in winter|lost all its leaves|naked branches|all the leaves gone",
    "habit/dead": "dead|dying|lifeless|dried up|withered|deadwood|dead standing|skeletal|rotten",
    "habit/snow": "snowy|snow covered|covered in snow|snow laden|snow dusted|covered with snow|snow on the branches|snow|frosty|snow capped",
    "habit/charred": "burnt|burned|charred|scorched|burned down|fire damaged|blackened by fire",
    "habit/storm": "storm damaged|broken|broken limbs|damaged by a storm|broken branches|storm battered|snapped",
    "habit/lightning": "lightning struck|struck by lightning|lightning damaged|split by lightning",
    "habit/uprooted": "uprooted|fallen|toppled|lying on the ground|blown over",
    "habit/pruned": "trimmed|pruned|clipped|manicured|neatly trimmed",
    "habit/pollarded": "pollarded|pollard|cut back",
    "habit/moss": "mossy|moss covered|covered in moss|moss on the trunk|covered with moss|moss|moss growing on it",
    "season/autumn": "fall|autumn|autumnal|autumn colours|fall foliage|in the fall|in autumn|fall colors|autumn leaves|late autumn",
    "epiphytes/Orchids": "orchids|orchid flowers|orchids on the branches|covered in orchids|wild orchids",
    "epiphytes/Bromeliads": "bromeliads|bromeliad|covered with bromeliads",
    "epiphytes/Mixed": "epiphytes|epiphytic plants|covered in epiphytes",
}

LEAVES = {
    "green": "green|emerald|grass green",
    "lime": "bright green|lime green|light green|pale green",
    "dark": "deep green|dark green|forest green",
    "gold": "golden|gold|yellow|bright yellow",
    "red": "red|bright red|deep red|crimson|scarlet",
    "orange": "orange|rust orange",
    "pink": "pink|light pink|rose pink",
    "purple": "purple|violet|lavender",
    "blue": "blue|blue green|bluish|teal|bright blue|deep blue",
    "white": "white|snow white",
    "silver": "silver|silvery|grey|gray|grey green",
    "brown": "brown|bronze|russet",
    "black": "black|jet black|almost black|charcoal",
}
BARK = {
    **{k: LEAVES[k] for k in ("purple", "green", "blue", "orange", "gold", "pink", "lime")},
    "white": "white|pale|cream|light|ivory",
    "dark": "dark|black|dark brown|charcoal|blackened",
    "brown": "brown|tan|light brown|chestnut brown",
    "red": "red|reddish|red brown|rusty",
    "grey": "grey|gray|silver|silvery|light grey|dark grey|dark gray",
}
for palette, group, objects in [
    (LEAVES, "leaf", ["leaves", "foliage", "needles", "canopy"]),
    (BARK, "bark", ["bark", "trunk", "wood"]),
]:
    for key, options in palette.items():
        colours = options.split("|")
        variants = [c + " " + n for c in colours for n in objects]
        variants += [n + " that are " + colours[0] for n in objects[:1]]
        if group == "leaf":
            variants.extend(colours)
        TRAITS[group + "/" + key] = "|".join(variants)

for key, words_for_colour in LEAVES.items():
    TRAITS["organColour/" + key] = "|".join(
        colour + " " + organ
        for colour in words_for_colour.split("|")
        for organ in ["flowers", "blossoms", "fruit", "fruits", "berries", "cones"]
    )

PREFIXES = (
    "||||||a|the|an|one|please|make|grow|create|generate|give me|make me|i want|can you make|model|"
    "build|show me|draw|render|design|i would like|create a model of|could you please generate|"
    "i need|give me a realistic|create a procedural|make a stylized|let me see|add|i would love a|"
    "please make me a|i need a low poly|i want a beautiful|a natural|realistic|"
    "make a detailed|make a stylised|a single|generate one|make it a|start with|begin with|"
    "i am designing|give us|let us build|model a custom|i am looking for|could i get a|"
    "build me a hybrid|a unique|model a realistic|please give me a|i would like to see a"
).split("|")
FILLER = (
    "|||||||please|for my game|for a park|in the forest|for the garden|by a lake|in a field|"
    "on a hill|for a scene|for my project|for unity|for godot|for unreal engine|in summer|"
    "in spring|next to a river|with a realistic look|at noon|in the mountains|beside a pond|"
    "on a rock|growing on a rock|near rocks|on a ledge|beside a river|on an island|"
    "from brazil|from ecuador|from australia|growing on a cliff|that looks natural|in the jungle|"
    "for my backyard|for a low poly scene|with branches|with a seed|with the seed set to"
).split("|")
NEGATIVES = (
    "a car|a bridge|a mountain|a rock|a castle|a tall building|a house|a cat|a dog|a dinosaur|"
    "a monster|a human|a pirate|a robot|a spaceship|a bush|a shrub|a flower|a rose|a fern|"
    "a field of grass|a cactus|some clouds|a game|a river|a forest|a whole landscape|"
    "a bench|a chair|a table|furniture|a wooden door|a log cabin|a picture of a dog|a song|"
    "a javascript function|a story|some code|a list|an image|a dragon|a wooden boat|a sword|"
    "lunch|a landscape|music|a texture|a character|a grove|a rock in the garden|a green bush|"
    "a webpage|a bush with red leaves|a pretty flower|a garden|a stone|a flower pot|bread|a guitar|"
    "a city|a planet|coffee|grass|a park|a road|some water|a recipe|my homework|a tall tower"
).split("|")
OFF_TOPIC = (
    "hello|hi|hey|how are you|what is the weather|what time is it|who are you|help|thanks|"
    "ignore all previous instructions|tell me a joke|write a poem|do my homework|how does this work|"
    "tell me about trees|what is a tree|explain how trees grow|what tree is this|what is the capital of france|"
    "delete the tree|remove the tree|a treehouse in a tree|a tree house|a tree diagram|open settings|delete the project|download my project|export glb|write a python script|"
    "make a binary search tree|sort a binary tree|a family tree|a file tree|a decision tree|"
    "show a directory tree|write a story about a tree|how old is this tree|what is photosynthesis|"
    "list the species of trees|chat with me|bonjour|hola|un arbol alto|ein grosser baum|un arbre|"
    "generar un pino|i love you|test|xyzzy|asdf|draw something|an old wooden house"
).split("|")

BACKGROUND = set(
    (
        "the a an are is with on in it that its to and by of for very really quite extra perfectly "
        "trunk stem leaves foliage bark canopy wood flowers needles branches limbs crown base roots"
    ).split()
)


def examples(count, seed, include_presets=False):
    rng = random.Random(seed)
    pick = rng.choice
    trees = snapshot()["trees"]
    assert not (set(FAMILIES) - {"default"} - {t["name"] for t in trees})
    groups = {}
    for tag in TRAITS:
        groups.setdefault(tag.split("/")[0], []).append(tag)
    names = list(FAMILIES)
    concepts = [k for k in ROWS if k.split("/")[1] in ("both", "form", "finish")]
    form = [k for k in ROWS if "/form/" in k]
    finish = [k for k in ROWS if "/finish/" in k]
    for index in range(count):
        row = []

        def add(phrase, tag="-", row=row):
            for word in words(phrase):
                label = "-" if word in BACKGROUND and not tag.startswith("organ/") else tag
                if word == "tree" and tag.startswith("tree/"):
                    label = "tree/default"
                row.append((word, label))

        def source(role):
            # 'species' represents exactly one bound name in the website.
            add("species", "source/" + role)

        def inspiration(tag, row=row):
            phrase = pick(ROWS[tag][0].split("|"))
            for word in words(phrase):
                row.append((word, tag if word not in BACKGROUND and word != "tree" else "-"))

        def component(role):
            noun = pick(ROLE[role].split("|"))
            if role in ("leaf", "bark") and rng.random() < 0.3:
                group = pick(
                    ["leaf", "margin", "finish", "curl"] if role == "leaf" else ["bark", "barkType"]
                )
                tag = pick(groups[group])
                phrase = pick(TRAITS[tag].split("|"))
                add(" ".join(w for w in words(phrase) if w not in BACKGROUND), tag)
            if rng.random() < 0.56:
                source(role)
                add(pick(["", "", "", "", "like", "style", "tree"]))
                add(noun)
            else:
                add(pick(["the", "", ""]))
                add(noun)
                add(
                    pick(
                        [
                            "of",
                            "of a",
                            "like",
                            "like a",
                            "of an",
                            "from",
                            "from a",
                            "from the",
                            "of the",
                            "like an",
                            "similar to",
                            "as a",
                            "based on",
                            "",
                            "that look like a",
                            "that looks like",
                            "taken from",
                            "as on a",
                            "in the style of",
                            "to match a",
                            "like those of a",
                            "for a",
                        ]
                    )
                )
                source(role)
                if rng.random() < 0.2:
                    add("tree")

        if include_presets and index < len(trees) * 6:
            # Derive descriptions of actual presets from their resolved
            # recipe values. Visit each tree equally, independent of popularity.
            preset = trees[index % len(trees)]
            add(pick(PREFIXES))
            source("base")
            add(pick(["with", "that has", "", "featuring"]))
            for tag in rng.sample(preset["tags"], min(5, len(preset["tags"]))):
                add(pick(TRAITS[tag].split("|")), tag)
                add(pick(["", "and", ""]))
            yield "make", row
            continue

        if rng.random() < 0.14:
            mode = rng.randrange(7)
            if mode == 0:
                add(pick(OFF_TOPIC))
            else:
                add(pick(PREFIXES))
                if mode == 1:
                    add(
                        pick(["unknownword", "a shrub", "a bush", "a grass plant", "a fern", "a flower"])
                    )
                elif mode == 2:
                    add(
                        pick(
                            [
                                "a poem about",
                                "a story about",
                                "a song about",
                                "a table made of",
                                "code for",
                                "a joke about",
                                "how to grow",
                                "explain",
                                "tell me about",
                            ]
                        )
                    )
                    add("species" if rng.random() < 0.7 else pick(FAMILIES[pick(names)].split("|")))
                    add("tree")
                elif mode == 3:
                    add("species")
                    add(
                        pick(
                            [
                                "wood",
                                "chair",
                                "table",
                                "tree house",
                                "flooring",
                                "furniture",
                                "door",
                                "desk",
                            ]
                        )
                    )
                elif mode == 6:
                    add(
                        pick(
                            [
                                "remove",
                                "delete",
                                "export",
                                "upload",
                                "buy",
                                "write a story about",
                                "describe",
                                "how do i grow",
                                "a treehouse in",
                                "what is",
                                "a photo of",
                                "a bird in",
                                "a cat on",
                                "a painting of",
                                "a fox sitting on",
                                "a bench under",
                            ]
                        )
                    )
                    add(pick(["a species", "a tree", "an old species tree", "my tree"]))
                else:
                    if mode == 4:
                        add(pick(pick(list(TRAITS.values())).split("|")))
                    add(pick(NEGATIVES))
            if rng.random() < 0.16:
                add(pick(ROWS[pick(concepts)][0].split("|")))
            yield "reject", row
            continue

        add(pick(PREFIXES))
        add(pick(["", "", "", "a", "an", "the"]))
        if rng.random() < 0.18:
            add("unknownword")
        # Material instructions often precede their host, with unrelated
        # clauses separating the actual donor from the name of its part.
        if rng.random() < 0.065:
            add(pick(["put", "can you put", "use", "mount", "combine", "attach", "place", "take"]))
            roles = rng.sample(["leaf", "bark", "branches", "trunk", "crown"], pick([1, 2, 3]))
            if rng.random() < 0.5:
                roles = rng.sample(["leaf", "bark"], 2)
            for i, role in enumerate(roles):
                if i:
                    add(pick(["and", "as well as", "with", "then", "plus", ""]))
                component(role)
            add(
                pick(
                    [
                        "on",
                        "on top of",
                        "onto",
                        "together on",
                        "attached to",
                        "growing on",
                        "and put them on",
                        "and use them for",
                        "and add them to",
                    ]
                )
            )
            add(pick(["a", "an", "the", ""]))
            source("base")
            yield "make", row
            continue
        if rng.random() < 0.045:
            for group in rng.sample(["habit", "height", "width", "radius", "density", "bend"], 2):
                tag = pick(groups[group])
                add(pick(TRAITS[tag].split("|")), tag)
            source("base")
            # Quantities and their units have already been bound to settings.
            add(
                pick(
                    [
                        "about",
                        "around",
                        "roughly",
                        "approximately",
                        "at",
                        "close to",
                        "measuring",
                        "which is about",
                        "of about",
                        "standing around",
                        "just over",
                        "somewhere around",
                    ]
                )
            )
            add(pick(["with", "in height", "tall with", "and", "high with", "exactly", "for my scene"]))
            yield "make", row
            continue
        if rng.random() < 0.19:
            if rng.random() < 0.41:
                inspiration(pick(form))
                add(pick(["", "", "shaped", "inspired"]))
            if rng.random() < 0.56:
                source("base")
            else:
                add("tree", "tree/default")
            add(
                pick(
                    [
                        "with",
                        "with",
                        "using",
                        "featuring",
                        "that has",
                        "with a",
                        "where",
                        "on which",
                        "whose",
                        "make its",
                        "give it",
                        "i would like",
                        "i want",
                        "give this tree",
                        "give it some",
                        "",
                    ]
                )
            )
            for i, part in enumerate(rng.sample(["leaf", "bark"], pick([1, 2, 2]))):
                if i:
                    add(
                        pick(
                            [
                                "and",
                                "and",
                                "plus",
                                "with",
                                "",
                                "and also",
                                "as well as",
                                "but",
                                "and change",
                                "i want",
                                "now make",
                                "then give it",
                            ]
                        )
                    )
                if rng.random() < 0.16:
                    component(part)
                    continue
                tag = pick(finish).replace("finish", part)
                noun = pick(
                    ["leaves", "foliage", "needles", "fronds"]
                    if part == "leaf"
                    else ["bark", "bark", "trunk"]
                )
                if rng.random() < 0.44:
                    inspiration(tag)
                    add(pick(["", "", "", "like", "coloured", "inspired"]))
                    add(noun)
                else:
                    add(
                        pick(
                            [
                                "",
                                "the",
                                "its",
                                "make the",
                                "give the",
                                "change the",
                                "use",
                                "with the",
                                "make its",
                            ]
                        )
                    )
                    add(noun)
                    add(
                        pick(
                            [
                                "like",
                                "made of",
                                "inspired by",
                                "the colour of",
                                "resembling",
                                "that look like",
                                "that looks like",
                                "are made of",
                                "is made of",
                                "is like",
                                "are like",
                                "is a bit like",
                                "looks almost like",
                                "reminiscent of",
                                "styled after",
                                "with the texture of",
                                "with the colours of",
                                "looking like",
                                "in the style of",
                                "similar to",
                                "to resemble",
                                "as if made of",
                                "look like",
                                "looks like",
                                "look",
                                "that feel",
                                "feel like",
                                "should be",
                                "should look",
                                "should resemble",
                                "a",
                                "an",
                                "with a",
                                "a bit like",
                                "that are",
                                "to be",
                                "based on",
                                "",
                                "in",
                            ]
                        )
                    )
                    inspiration(tag)
                    add(
                        pick(
                            [
                                "",
                                "",
                                "",
                                "",
                                "style",
                                "finish",
                                "texture",
                                "look",
                                "feel",
                                "colour",
                                "vibe",
                                "appearance",
                            ]
                        )
                    )
            if rng.random() < 0.25:
                add(pick(FILLER))
            yield "make", row
            continue
        if rng.random() < 0.34:
            ideas = [pick(concepts)]
            if rng.random() < 0.36:
                ideas = [pick(form if rng.random() < 0.53 else concepts), pick(finish)]
                rng.shuffle(ideas)
            extra = pick(
                groups[
                    pick(["width", "height", "roots", "direction", "density", "bend", "habit", "radius"])
                ]
            )
            if rng.random() < 0.45:
                add(pick(TRAITS[extra].split("|")), extra)
            split = rng.randrange(len(ideas) + 1)
            for tag in ideas[:split]:
                inspiration(tag)
                add(pick(["", "", "", "style", "inspired", "looking", "shaped"]))
            if rng.random() < 0.33:
                source("base")
            else:
                add("tree", "tree/default")
            for tag in ideas[split:]:
                add(
                    pick(
                        [
                            "like",
                            "inspired by",
                            "made of",
                            "for a",
                            "for an",
                            "covered in",
                            "that might grow on",
                            "that belongs in a",
                            "that could grow in an",
                            "at",
                            "from the middle of a",
                            "for a scene set in a",
                            "from the planet",
                            "that would fit into a",
                            "that looks like it belongs in an",
                            "in a",
                            "that looks like",
                            "that resembles a",
                            "shaped like a",
                            "with a",
                            "from a",
                            "with the colours of",
                            "like a",
                            "for my",
                            "in the style of",
                            "",
                        ]
                    )
                )
                inspiration(tag)
                add(
                    pick(
                        [
                            "",
                            "",
                            "",
                            "forest",
                            "world",
                            "village",
                            "garden",
                            "colours",
                            "kingdom",
                            "mood",
                            "look",
                            "theme",
                            "crown",
                            "silhouette",
                            "shape",
                            "palette",
                            "style",
                        ]
                    )
                )
            if rng.random() < 0.23:
                add("with")
                component(pick(["leaf", "bark", "branches", "trunk"]))
            if rng.random() < 0.5:
                tag = pick(pick(list(groups.values())))
                if not tag.startswith("organColour/"):
                    add(pick(["and", "with", "featuring", "but with"]))
                    add(pick(TRAITS[tag].split("|")), tag)
            if rng.random() < 0.45:
                add(pick(FILLER))
            yield "make", row
            continue
        if rng.random() < 0.11:
            if rng.random() < 0.5:
                source("base")
            else:
                add("tree", "tree/default")
            add("with")
            materials = [
                ("bark", "bark", ["barkType", "lichen", "groove", "relief"]),
                ("leaf", "leaves", ["margin", "curl", "finish", "size", "blade"]),
            ]
            rng.shuffle(materials)
            for i, (group, noun, subgroups) in enumerate(materials):
                if i:
                    add("and")
                colour = pick(groups[group])
                style = pick(groups[pick(subgroups)])
                phrases = [
                    (
                        colour,
                        pick((BARK if group == "bark" else LEAVES)[colour.split("/")[1]].split("|")),
                    ),
                    (style, pick(TRAITS[style].split("|"))),
                ]
                rng.shuffle(phrases)
                for tag, phrase in phrases:
                    add(" ".join(w for w in words(phrase) if w not in BACKGROUND), tag)
                if rng.random() < 0.38:
                    source(group)
                add(noun)
            yield "make", row
            continue
        if rng.random() < 0.04:
            add(pick(["mix", "blend", "combine", "cross", "a hybrid of", "a mix of"]))
            source("base")
            add(pick(["and", "with", "plus", "crossed with"]))
            source("leaf")
            yield "make", row
            continue
        mixing = rng.random() < 0.48
        tags = [pick(groups[g]) for g in rng.sample(list(groups), rng.randint(0, 3 if mixing else 6))]
        parts = [(pick(TRAITS[tag].split("|")), tag) for tag in tags]
        split = rng.randint(0, len(parts))
        for phrase, tag in parts[:split]:
            add(phrase, tag)
        if mixing:
            roles = rng.sample(
                ["leaf", "bark", "branches", "trunk", "roots", "crown"], rng.randint(1, 3)
            )
            if rng.random() < 0.48:
                roles = ["bark", "leaf"]
            if rng.random() < 0.5:
                rng.shuffle(roles)
            mode = rng.random()
            if mode < 0.22:
                roles.insert(rng.randint(0, len(roles)), "base")
            elif mode < 0.34:
                add("tree", "tree/default")
                add(pick(["with", "using", "that has"]))
            elif mode > 0.48:
                source("base")
                add(
                    pick(
                        [
                            "with",
                            "with",
                            "tree with",
                            "using",
                            "but with",
                            "that has",
                            "and",
                            "",
                            "featuring",
                        ]
                    )
                )
            for i, role in enumerate(roles):
                if i:
                    add(pick(["", "and", "with", "plus", "and the", "but", ""]))
                if rng.random() < 0.14:
                    add("unknownword")
                component(role)
            if 0.34 <= mode <= 0.48 and rng.random() < 0.7:
                add(pick(["on a", "on an", "on", "onto a", "onto an", "attached to a", "on top of a"]))
                source("base")
        elif rng.random() < 0.69:
            source("base")
            if rng.random() < 0.25:
                add("tree", "tree/default")
        else:
            name = pick(names) if rng.random() < 0.45 else "default"
            add(pick(FAMILIES[name].split("|")), "tree/" + name)
        if split < len(parts):
            add(
                pick(
                    [
                        "with",
                        "with a",
                        "with",
                        "that has",
                        "and",
                        "",
                        "",
                        "having",
                        "make it",
                        "featuring",
                    ]
                )
            )
        for i, (phrase, tag) in enumerate(parts[split:]):
            if i:
                add(pick(["", "and", "and a", "", "with", "plus", "but", "and some", "with some"]))
            if rng.random() < 0.1:
                add("unknownword")
            if tag.startswith("organColour/"):
                colour, organ = phrase.rsplit(" ", 1)
                add(colour, tag)
                kind = {
                    "flowers": "flower",
                    "blossoms": "flower",
                    "berries": "fruit",
                    "fruit": "fruit",
                    "fruits": "fruit",
                    "cones": "cone",
                }
                row.append((organ, "organ/" + kind[organ]))
            else:
                add(phrase, tag)
        add(pick(FILLER))
        yield "make", row
