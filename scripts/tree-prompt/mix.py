"""Pairs of English part descriptions and labels for TreeGen designer controls."""

import json
import subprocess
from functools import lru_cache


@lru_cache
def snapshot():
    return json.loads(subprocess.check_output(["node", "scripts/tree-prompt/catalog.mjs"]))


ROLE = {
    "base": "shape|form|silhouette|body|structure|base|framework|outline|growth habit",
    "bark": "bark|bark|bark|bark texture|skin|bark pattern|trunk texture",
    "leaf": "leaves|foliage|leaves|leaf shape|leaf profile|leaf|needles|fronds|leaves|leaf type",
    "trunk": "trunk|trunk|stem|trunk shape|trunk proportions",
    "branches": "branches|branching|branch structure|limbs|branch pattern|branch shape",
    "crown": "crown|canopy|crown shape|canopy shape|canopy spread",
    "roots": "roots|root flare|root system|surface roots",
}


def designer_traits():
    labels = {
        "barkType": "bark",
        "leafForm": "leaves",
        "margin": "edges",
        "arrangement": "arrangement",
        "venation": "veins",
        "terminalLeaf": "terminal leaflet",
        "organ": "growth",
    }
    names = {"elm": "unequal base", "chestnut": "chestnut shaped", "diamond": "diamond shaped"}
    traits = {}
    for key, values in snapshot()["options"].items():
        for value in values:
            if value == "native":
                continue
            suffix = labels[key]
            name = names.get(value, value)
            phrase = name + " " + suffix
            if key == "barkType":
                phrase += "|" + value + " bark|" + value + " trunk"
            elif key == "margin":
                phrase += "|" + name + " margins|" + name + " leaves"
            elif key == "venation":
                phrase += "|" + name + " venation"
            elif key == "arrangement":
                phrase += "|" + name + " leaves|" + name + " leaf arrangement"
            traits[key + "/" + value] = phrase
    extras = {
        "barkType/plate": "plated bark|plates of bark|flaky bark|bark in plates",
        "barkType/furrowed": "rough bark|rugged bark|rough|cracked bark|deeply furrowed bark|fissured bark|rough trunk|weathered bark|ridged bark|coarse bark",
        "barkType/smooth": "smooth bark|smooth trunk|silky bark|smooth",
        "barkType/paper": "papery bark|peeling bark|paper thin bark",
        "barkType/reticulate": "interlaced ridges|netted bark",
        "barkType/lenticel": "lenticels|bark with lenticels",
        "barkType/diamond": "diamond furrows|diamond patterned bark",
        "barkType/lace": "lacebark|lace like bark",
        "barkType/stringybark": "stringy bark|bark in strings",
        "barkType/ribbon": "ribbons of bark|strips of bark",
        "barkType/shaggy": "shaggy plates",
        "barkType/scroll": "curling sheets of bark",
        "leafForm/cordate": "heart shaped leaves|heart shaped foliage",
        "leafForm/lance": "lance shaped leaves|long narrow leaves|lanceolate leaves",
        "leafForm/ellipse": "oval leaves|elliptical leaves|elliptic leaves",
        "leafForm/ovate": "egg shaped leaves",
        "leafForm/triangle": "triangular leaves",
        "leafForm/pointed": "pointy leaves|pointed tips|sharp leaves",
        "leafForm/lobed": "deeply lobed leaves|lobed foliage|deep lobes",
        "leafForm/bilobed": "split apex|split leaves",
        "margin/entire": "smooth edges|smooth margins|smooth leaf edges|untoothed leaves",
        "margin/serrate": "serrated leaves|serrated edges|toothed leaves|jagged edges|serrated leaf margins|serrated|sawtooth edges",
        "margin/double": "double serrated edges|double serrate|double serrated leaves",
        "margin/scalloped": "rounded teeth|scalloped",
        "margin/spiny": "prickly leaves|spiky margins",
        "margin/wavy": "wavy leaf edges|rippling edges",
        "terminalLeaf/absent": "no terminal leaflet|without terminal leaflets",
        "terminalLeaf/present": "with terminal leaflets|with a terminal leaflet",
        "organ/flower": "flowers|blossoms|flowering|with blooms|in bloom|lots of flowers|covered with blossoms",
        "organ/fruit": "fruit|fruits|fruiting|bearing fruit|berries|covered in fruit",
        "organ/cone": "cones|pinecones|bearing cones|with seed cones",
        "organ/none": "leaves only|no flowers|no fruit|without flowers|no cones",
        "curl/curled": "curled leaves|curly leaves|curled foliage|curling leaves|curled|rolled leaves",
        "fold/folded": "folded leaves|folded foliage|folded",
        "cup/cupped": "cupped leaves|cupped foliage|cupped",
        "twist/twisted": "twisted leaves|twisted needles|twisted foliage",
        "finish/glossy": "glossy leaves|glossy|shiny leaves|waxy leaves|glossy foliage",
        "finish/matte": "matte leaves|dull leaves|matte|matt foliage",
        "veins/strong": "prominent veins|strong veins|thick veins|visible veins|bold veins",
        "veins/faint": "faint veins|fine veins|thin veins|subtle veins",
        "light/translucent": "translucent leaves|translucent|backlit leaves|glowing leaves",
        "spacing/close": "close together leaves|closely spaced leaves|tight spacing",
        "spacing/wide": "spaced out leaves|widely spaced leaves|wide spacing",
        "damage/scars": "scarred bark|many scars|branch scars|covered in scars|scarred trunk",
        "lichen/heavy": "lichen covered|covered in lichen|lots of lichen|lichen on the bark|lichen",
        "groove/deep": "deep grooves|deep cracks|deep ridges|deep fissures|deep furrows",
        "groove/shallow": "shallow grooves|shallow cracks|shallow ridges|fine grooves",
        "peel/heavy": "loose strips|heavy peeling|lots of peeling|lifting strips|hanging strips",
        "flare/large": "flared base|wide root flare|flared trunk|buttressed trunk|buttress roots",
        "forks/many": "many forks|highly forked|forked branches|forked trunk|split trunk",
        "balance/irregular": "irregular|asymmetric|asymmetrical|uneven|lopsided|wild",
        "balance/regular": "symmetric|symmetrical|uniform|regular|balanced|evenly spaced branches",
        "soil/sand": "sandy soil|growing in sand|sandy ground",
        "soil/rocky": "rocky soil|rocky terrain|on rocky ground",
        "soil/clay": "clay soil|growing in clay",
        "soil/loam": "loamy soil|loam soil",
        "soil/peat": "peat soil|peaty soil|growing in peat",
    }
    for tag, phrases in extras.items():
        traits[tag] = (traits[tag] + "|" if tag in traits else "") + phrases
    return traits
