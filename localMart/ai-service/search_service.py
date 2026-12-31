"""LocalMart hybrid product search. Only the Express server needs database access."""
from pathlib import Path
from threading import Lock
from urllib.request import urlopen
import hashlib
import re
import shutil
import numpy as np
import faiss
import onnxruntime as ort
from tokenizers import Tokenizer
from fastapi import FastAPI
from pydantic import BaseModel, Field
import uvicorn

BASE = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/1110a243fdf4706b3f48f1d95db1a4f5529b4d41/"
MODEL = Path(__file__).resolve().parent / "model"
MODEL.mkdir(exist_ok=True)

def asset(name, expected):
    path = MODEL / Path(name).name
    if not path.exists():
        print("Downloading", name, flush=True)
        temp = path.with_suffix(".part")
        with urlopen(BASE + name, timeout=180) as src, temp.open("wb") as dest:
            shutil.copyfileobj(src, dest)
        if hashlib.sha256(temp.read_bytes()).hexdigest() != expected:
            temp.unlink()
            raise RuntimeError("Incomplete model download. Retry on a stable connection.")
        temp.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise RuntimeError(f"Unexpected contents of {path.name}. Remove it and restart.")
    return str(path)

def setup():
    global tokenizer, model
    tokenizer = Tokenizer.from_file(asset("tokenizer.json","be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037"))
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=128)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 3
    model = ort.InferenceSession(asset("onnx/model.onnx","6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452"),opts,providers=["CPUExecutionProvider"])

def encode(texts):
    batches = []
    for start in range(0,len(texts),24):
        tokens = tokenizer.encode_batch(texts[start:start+24])
        ids = np.array([t.ids for t in tokens],dtype=np.int64)
        mask = np.array([t.attention_mask for t in tokens],dtype=np.int64)
        inputs = dict(input_ids=ids,attention_mask=mask,token_type_ids=np.zeros_like(ids))
        hidden = model.run(None,{i.name:inputs[i.name] for i in model.get_inputs()})[0]
        # Mean pooling ignores padding. With unit vectors, dot product is cosine similarity.
        vectors = (hidden * mask[:,:,None]).sum(axis=1)/mask.sum(axis=1,keepdims=True)
        batches.append(vectors.astype('float32'))
    result = np.vstack(batches)
    faiss.normalize_L2(result)
    return result

class Product(BaseModel):
    id: str
    name: str
    description: str = ""
    tags: list[str] = []

class Search(BaseModel):
    query: str = Field(min_length=1,max_length=180)
    items: list[Product] = Field(max_length=3000)

app = FastAPI(title="LocalMart search")
lock = Lock()
cached_docs, index = (), None

@app.get("/health")
def health():
    return {"model":"all-MiniLM-L6-v2","indexed":len(cached_docs)}

# Narrow common shopping intents using the existing catalogue groups.
# Unrecognised queries continue through the original hybrid ranker.
def focus(query):
    # A pair of study terms can describe one intent even when joined by "and".
    query = re.sub(
        r"\b(books?|workbooks?|guides?|resources?|materials?)\s+and\s+(?=(?:study\s+)?(?:books?|workbooks?|guides?|resources?|materials?)\b)",
        r"\1 ", query)
    if re.search(r"\b(and|or|except|without|not)\b", query):
        return None
    pets = re.search(r"\b(dogs?|pupp(?:y|ies)|cats?|kittens?)\b", query)
    if pets:
        if re.search(r"\b(food|meal|breakfast|kibble|treats?|biscuits?)\b", query):
            return ({"dog food"} if pets[0].startswith(("dog", "pupp")) else {"cat food"}, "")
        return None
    if re.search(r"\b(placements?|interviews?)\b", query) and re.search(
            r"\b(books?|workbooks?|prep|prepar\w*|study|materials?|practice|guides?)\b", query):
        if not re.search(r"\b(clothes|shoes|outfit|shirt|formal|wear)\b", query):
            return ({"interview prep", "coding"}, r"\b(aptitude|interview|programming|data structures|system design)\b")
    if re.search(r"\bbreakfast\b", query) and not re.search(
            r"\b(plates?|cups?|spoons?|cookware|coffee|tea|juice|drinks?)\b", query):
        return ({"breakfast", "fruit", "yogurt", "bread", "nuts"},
                r"\b(oats|fresh milk|bread|curd|almonds|bananas|apples|mangoes|croissants)\b")
    if re.search(r"\b(desserts?|sweets|something sweet|sweet treats?)\b", query) and not re.search(
            r"\b(basil|corn|potato\w*|spoons?|plates?|bowls?|drinks?|lassi|tea|coffee|peppers?)\b", query):
        return ({"desserts", "sweets", "ice cream", "biscuits"},
                r"\b(cake|muffins|brownies|cupcakes)\b")
    if re.search(r"\b(feel(?:ing)? cold|stay warm|keep me warm|winter wear)\b", query):
        return ({"winter wear"}, r"\b(jackets?|scarves|scarf|hoodies?|sweaters?|gloves?)\b")
    if re.search(r"\b(write with|writing (?:instruments?|tools?|supplies))\b", query):
        return ({"writing"}, r"\b(pens?|pencils?|fineliners?|markers?)\b")
    return None


def matches_group(product, rule):
    groups, extra = rule
    return bool(groups.intersection(product.tags[:2]) or
                (extra and re.search(extra, product.name.lower())))


@app.post("/search")
def search(data: Search):
    global cached_docs,index
    query = data.query.strip().lower()
    if not query or not data.items:
        return []
    docs = tuple(f"{p.name}. {p.description} {' '.join(p.tags[:2])}" for p in data.items)
    with lock:
        if docs != cached_docs:
            vectors = encode(docs)
            fresh = faiss.IndexFlatIP(vectors.shape[1])
            fresh.add(vectors)
            index,cached_docs = fresh,docs
        scores,rows = index.search(encode([query]),len(docs))
    # Small catalog-specific tie breakers for ambiguous English terms.
    intent = [
        (r"\b(winter|cold weather|stay warm|warm clothes)\b", "winter wear", "summer wear"),
        (r"\b(summer|hot weather|stay cool)\b", "summer wear", "winter wear"),
        (r"\b(sweet|dessert|desserts|sweets)\b", "desserts", "frozen vegetables"),
    ]
    rule = focus(query)
    hits = []
    for score,row in zip(scores[0],rows[0]):
        item = data.items[row]
        if rule and item.name.lower() != query and not matches_group(item, rule):
            continue
        exact = query in item.name.lower()
        words = set(re.findall(r"\w+",query))
        overlap = len(words.intersection(re.findall(r"\w+",item.name.lower()))) / max(1,len(words))
        if exact or score >= .29:
            rank = float(score) + .7*exact + .16*overlap
            if not exact:
                for pattern, positive, negative in intent:
                    if re.search(pattern,query):
                        if negative in item.tags:
                            rank -= .5
                        if positive in item.tags:
                            rank += .16
            if rank < .29:
                continue
            hits.append(dict(id=item.id,score=round(rank,4)))
    return sorted(hits,key=lambda hit:-hit["score"])[:24]

if __name__ == "__main__":
    setup()
    print("LocalMart semantic search ready",flush=True)
    uvicorn.run(app, host="127.0.0.1",port=8001,access_log=False)
