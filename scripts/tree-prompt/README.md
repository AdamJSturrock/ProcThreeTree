# TreeGen English tree model

The website reads the trained weights in [english.bin](../../editor/tree-prompt/english.bin). To try it, open **Asset library → Describe a tree**, enter one English description and check the parts and settings before generating.

- “A 12 m English Oak with Silver Birch bark and Japanese Maple leaves, seed 42”
- “A spiral tree with copper bark and crystal leaves”
- “An oak with glossy, curled leaves, serrated edges, pale bark and pink flowers”
- “A Scots Pine with 24 branches, needleBundle=4 and needleRise=0.4”

## What the model learns

The base encoder is [Google's English BERT-Tiny](https://huggingface.co/google/bert_uncased_L-2_H-128_A-2/tree/30b0a37ccaaa32f332884b96992754e246e48c5f) under the [Apache 2.0 licence](../../editor/tree-prompt/LICENSE-2.0.txt). Training keeps both transformer blocks, prunes the word embeddings, merges the token type embedding into the positions and replaces the pretraining heads. The final checkpoint has 610,296 trainable parameters and 1,241 word pieces. Weight matrices use signed 8-bit integers with a scale per row. The browser decodes them to floats on first use and runs the network in JavaScript on the CPU.

1. The website binds common and botanical names to catalogue records. Each bound name occupies one word in the prompt. Explicit seeds, dimensions, hex colours and numeric recipe fields are parsed separately.
2. The token classifier decides whether to accept the prompt. It assigns each named source a role and recognises material, geometry and growth requests. Generic family names have documented starting presets in [recipe.js](../../editor/tree-prompt/recipe.js).
3. For creative descriptions, a second learned head predicts three source choices and 27 continuous values. The values cover 14 shape and foliage settings, four material settings and nine colour channels. Different words can supply the silhouette, bark and leaves. The browser combines compatible predictions, gives named sources priority and applies explicit settings last.
4. The resulting recipe goes through TreeGen's normal validation, geometry, materials and export code. The model has no chat output, network inference or command execution path.

The prompt limit is 300 characters and 46 word pieces after name binding. Unfamiliar modifiers can be missed or misinterpreted. Creative descriptions are interpreted through existing procedural geometry, pigments, surface roughness and light transmission. Words like “crystal” and “luminous” do not introduce new shaders. A specialised root system cannot use the generic exposed-root setting. For an unnamed host the model can select a compatible candidate sharing its habitat.

## Reproduce training

Run from the repository root after installing the Node dependencies. Use an isolated Python environment with PyTorch, NumPy and safetensors. The local training run used Python 3.14.7, PyTorch 2.11.0+cu128, NumPy 2.5.3 and safetensors 0.8.0. CUDA is optional. The first run downloads the pinned model and vocabulary from Hugging Face and verifies both SHA-256 hashes. The cache and generated evaluation files are in `.local/tree-ai/`.

```sh
python scripts/tree-prompt/train.py
node scripts/tree-prompt/evaluate.mjs
node scripts/tree-prompt/benchmark.mjs --mesh
node --test test/tree-prompt.test.js
npm run build:pages
node test/tree-prompt-ui.js
```

Set `CHROME` to a Chromium executable for the final test. Training writes a new `english.bin`. The build embeds that binary in both standalone copies. Seed 334 fixes the synthetic data generator. Floating-point execution can vary by GPU and library build.

## Data and evaluation

- [catalog.mjs](catalog.mjs) resolves the website's actual presets, controls and limits. [mix.py](mix.py) uses the designer options. [phrases.py](phrases.py) generates positive, mixed-source and unrelated examples. [designs.py](designs.py) supplies training targets for 48 creative concepts, including independent bark and leaf variants. The training targets are not downloaded at runtime.
- The checkpoint was trained for eight epochs on 216,000 synthetic examples. The validation set excludes duplicate word sequences and training sequences. The shipped encoder matched the intent and every token label on 2,277 of 2,304 validation descriptions. This measures label agreement on generated English and excludes the numerical regression score.
- [benchmark.mjs](benchmark.mjs) checks three sentence patterns across seven silhouettes and ordered pairs of eight finishes. Those patterns informed training and are regression checks. It also checks the range of sources chosen for 24 creative requests and can build all 24 meshes, checking indices and finite vertex data.
- The browser test uses the standalone file offline. It checks real prompt entry, rejection, the generated recipe, desktop undo and redo, a GLB export and mobile emulation. It measures a warmed-up prompt and settings preview separately from mesh construction.

The binary format is little-endian. A TGB2 header and JSON byte count precede the vocabulary, labels, donor categories and normalisation ranges. Matrices follow the order in [train.py](train.py) and [encoder.js](../../editor/tree-prompt/encoder.js). Keep these in sync when changing the network.
