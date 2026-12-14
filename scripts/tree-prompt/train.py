"""Fine-tune Google's English BERT-Tiny for the TreeGen editor. Run at repo root."""

import hashlib
import json
import math
import struct
import urllib.request
from pathlib import Path

import numpy as np
import torch
from designs import specification
from phrases import FAMILIES, ROLE, TRAITS, examples
from safetensors.torch import load_file
from torch import nn
from torch.nn import functional as F

SOURCE = "google/bert_uncased_L-2_H-128_A-2"
REVISION = "30b0a37ccaaa32f332884b96992754e246e48c5f"
CACHE = Path(".local/tree-ai")
TARGET = Path("editor/tree-prompt/english.bin")
LENGTH = 48
DESIGN, TARGETS = specification()
LABELS = [
    "-",
    "make",
    "reject",
    *("tree/" + n for n in FAMILIES),
    *("source/" + n for n in ROLE),
    *TRAITS,
    *TARGETS,
]
DESIGN_START = len(LABELS) - len(TARGETS)
HEADS = [len(names) for names in DESIGN["choices"].values()]
CONTROLS = len(DESIGN["fields"]) + 3 * len(DESIGN["colours"])
SEED = 334
BATCH, EPOCHS = 192, 8


def original(filename, sha):
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / filename
    if not path.exists():
        url = f"https://huggingface.co/{SOURCE}/resolve/{REVISION}/{filename}"
        urllib.request.urlretrieve(url, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != sha:
        raise ValueError(f"Unexpected checksum for {path}")
    return path


def wordpieces(word, vocab):
    if word == "unknownword":
        return ["[UNK]"]
    pieces = []
    while word:
        prefix = "##" if pieces else ""
        for size in range(len(word), 0, -1):
            token = prefix + word[:size]
            if token in vocab:
                pieces.append(token)
                word = word[size:]
                break
        else:
            return ["[UNK]"]
    return pieces


def dataset():
    full = original("vocab.txt", "07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3")
    ids = {w: i for i, w in enumerate(full.read_text("utf-8").splitlines())}
    labels = {s: i for i, s in enumerate(LABELS)}
    train = list(examples(216000, SEED, include_presets=True))
    seen = {tuple(w for w, _ in row) for _, row in train}
    validation = []
    for domain, row in examples(10000, SEED + 1):
        signature = tuple(w for w, _ in row)
        if signature not in seen:
            validation.append((domain, row))
            seen.add(signature)
        if len(validation) == 2304:
            break
    assert len(validation) == 2304
    # Keep the evaluation corpus outside the shipped editor.
    (CACHE / "validation.json").write_text(json.dumps(validation), encoding="utf8")
    (CACHE / "targets.json").write_text(
        json.dumps({"metadata": DESIGN, "targets": TARGETS}), encoding="utf8"
    )
    mapping = {w: wordpieces(w, ids) for w in sorted({w for _, row in train for w, _ in row})}
    retained = sorted(
        {p for pieces in mapping.values() for p in pieces} | {"[PAD]", "[UNK]", "[CLS]", "[SEP]"},
        key=ids.get,
    )
    vocab = {w: i for i, w in enumerate(retained)}

    def encode(rows):
        xx = np.zeros((len(rows), LENGTH), dtype=np.int64)
        yy = np.full_like(xx, -100)
        for i, (domain, row) in enumerate(rows):
            xx[i, 0] = vocab["[CLS]"]
            yy[i, 0] = labels[domain]
            j = 1
            for word, tag in row:
                pieces = mapping.get(word, ["[UNK]"])
                if j + len(pieces) >= LENGTH:
                    break
                for p in pieces:
                    xx[i, j], yy[i, j] = vocab[p], labels[tag]
                    j += 1
            xx[i, j] = vocab["[SEP]"]
        return torch.from_numpy(xx), torch.from_numpy(yy)

    return retained, [ids[p] for p in retained], encode(train), encode(validation)


def norm():
    return nn.LayerNorm(128, eps=1e-12)


def copy_weights(layer, state, key):
    layer.load_state_dict({k: state[key + "." + k] for k in ["weight", "bias"]})
    return layer


class Block(nn.Module):
    def __init__(self, state, index):
        super().__init__()
        key = f"bert.encoder.layer.{index}."
        self.qkv = nn.Linear(128, 384)
        self.qkv.load_state_dict(
            {
                k: torch.cat(
                    [
                        state[key + "attention.self." + part + "." + k]
                        for part in ("query", "key", "value")
                    ]
                )
                for k in ("weight", "bias")
            }
        )
        self.attn = copy_weights(nn.Linear(128, 128), state, key + "attention.output.dense")
        self.norm1 = copy_weights(norm(), state, key + "attention.output.LayerNorm")
        self.fc1 = copy_weights(nn.Linear(128, 512), state, key + "intermediate.dense")
        self.fc2 = copy_weights(nn.Linear(512, 128), state, key + "output.dense")
        self.norm2 = copy_weights(norm(), state, key + "output.LayerNorm")
        self.drop = nn.Dropout(0.1)

    def forward(self, x, mask):
        batch, length, _ = x.shape
        q, k, v = self.qkv(x).view(batch, length, 3, 2, 64).permute(2, 0, 3, 1, 4).unbind()
        a = F.scaled_dot_product_attention(
            q, k, v, attn_mask=mask, dropout_p=0.1 if self.training else 0.0
        )
        a = a.transpose(1, 2).reshape_as(x)
        x = self.norm1(x + self.drop(self.attn(a)))
        return self.norm2(x + self.drop(self.fc2(F.gelu(self.fc1(x)))))


class Encoder(nn.Module):
    def __init__(self, indexes):
        super().__init__()
        path = original(
            "model.safetensors", "7fb69ad9f6866d8983183c930e33828f326470bf6ad8bbb2ad4ed957a92e9414"
        )
        state = load_file(path)
        base = "bert.embeddings."
        self.word = nn.Embedding.from_pretrained(
            state[base + "word_embeddings.weight"][indexes], freeze=False
        )
        self.pos = nn.Parameter(
            state[base + "position_embeddings.weight"][:LENGTH]
            + state[base + "token_type_embeddings.weight"][0]
        )
        self.norm = copy_weights(norm(), state, base + "LayerNorm")
        self.blocks = nn.ModuleList(Block(state, i) for i in range(2))
        self.drop = nn.Dropout(0.1)
        self.head = nn.Linear(128, len(LABELS))
        self.design = nn.Linear(128, sum(HEADS) + CONTROLS)

    def forward(self, tokens):
        mask = (tokens != 0)[:, None, None, :]
        x = self.drop(self.norm(self.word(tokens) + self.pos))
        for block in self.blocks:
            x = block(x, mask)
        return self.head(self.drop(x)), x


@torch.no_grad()
def export(model, vocab):
    # Float scales per row and signed int8 matrices. Keep biases and LN in FP32.
    metadata = json.dumps(
        {"length": LENGTH, "vocab": vocab, "labels": LABELS, "design": DESIGN}, separators=(",", ":")
    ).encode("utf-8")
    with TARGET.open("wb") as out:
        out.write(struct.pack("<4sI", b"TGB2", len(metadata)))
        out.write(metadata)

        def floats(tensor):
            out.write(tensor.cpu().numpy().astype("<f4").tobytes())

        def quantize(weights):
            scale = weights.abs().amax(1).clamp(min=1e-9) / 127
            floats(scale)
            out.write((weights / scale[:, None]).round().to(torch.int8).cpu().numpy().tobytes())

        def write(layer):
            (quantize if isinstance(layer, nn.Linear) else floats)(layer.weight)
            floats(layer.bias)

        quantize(model.word.weight)
        quantize(model.pos)
        write(model.norm)
        for block in model.blocks:
            for layer in (block.qkv, block.attn, block.norm1, block.fc1, block.fc2, block.norm2):
                write(layer)
        write(model.head)
        write(model.design)
    print(
        "Exported",
        TARGET,
        TARGET.stat().st_size,
        "bytes",
        hashlib.sha256(TARGET.read_bytes()).hexdigest(),
    )


def main():
    torch.manual_seed(SEED)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    torch.set_float32_matmul_precision("high")
    vocab, indexes, train, validation = dataset()
    model = Encoder(indexes).to(device)
    params = list(model.parameters())
    print(device, "vocab", len(vocab), "labels", len(LABELS), "params", sum(p.numel() for p in params))
    optimizer = torch.optim.AdamW([{"params": params[:-4]}, {"params": params[-4:]}], weight_decay=0.01)
    x, y, vx, vy = [t.to(device) for t in (*train, *validation)]
    weights = torch.ones(len(LABELS), device=device)
    weights[0], weights[1:3] = 0.25, 2.0
    targets = torch.tensor(list(TARGETS.values()), device=device)

    # Sample two positions per prompt to avoid materialising an extra dense
    # output at every token. The browser only evaluates this head on design cues.
    def design_loss(states, tags):
        valid, positions = (tags >= DESIGN_START).float().topk(2, dim=1)
        cue = torch.gather(states, 1, positions[:, :, None].expand(-1, -1, 128))
        predicted = model.design(cue.flatten(0, 1)).split([*HEADS, CONTROLS], dim=1)
        index = (tags.gather(1, positions) - DESIGN_START).clamp(min=0).flatten()
        target = targets[index]
        loss = sum(
            F.cross_entropy(head, target[:, i].long(), reduction="none")
            for i, head in enumerate(predicted[:-1])
        )
        error = (predicted[-1].sigmoid() - target[:, 3:]).square().mean(dim=1)
        return ((0.12 * loss + 24 * error) * valid.flatten()).sum() / valid.sum().clamp(min=1)

    steps = EPOCHS * math.ceil(len(y) / BATCH)
    step = 0
    for epoch in range(EPOCHS):
        model.train()
        for batch in torch.randperm(len(y), device=device).split(BATCH):
            step += 1
            factor = min(step / 75, 0.1 + 0.9 * (1 + math.cos(math.pi * step / steps)) / 2)
            for group, rate in zip(optimizer.param_groups, (4e-4, 0.0025)):
                group["lr"] = rate * factor
            optimizer.zero_grad(set_to_none=True)
            logits, states = model(x[batch])
            loss = F.cross_entropy(logits.flatten(0, 1), y[batch].flatten(), weight=weights)
            loss = loss + design_loss(states, y[batch])
            loss.backward()
            nn.utils.clip_grad_norm_(params, 1.0)
            optimizer.step()
        model.eval()
        with torch.no_grad():
            pred = torch.cat([model(b)[0].argmax(-1) for b in vx.split(BATCH)])
            correct = (pred == vy) | (vy == -100)
            print(
                epoch + 1,
                f"validation domain {correct[:, 0].float().mean():.4f} tagged pieces {correct[vy >= 3].float().mean():.4f} entire prompt {correct.all(1).float().mean():.4f}",
            )
    export(model, vocab)


if __name__ == "__main__":
    main()
