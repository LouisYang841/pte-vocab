import json, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
from pathlib import Path
words = set(w['word'].lower() for w in json.loads(Path('vocabulary.js').read_text().split(' = ')[1].strip().rstrip(';')))
words.update(json.loads(row.rstrip(','))[1].lower() for row in Path('studio/presets.js').read_text().splitlines() if row.startswith('['))
groups=json.loads(Path('tools/anchors.json').read_text())
words.update(w for group in groups.values() for w in group.split())
items=sorted(words)
tokenizer=Tokenizer.from_file('tokenizer.json'); tokenizer.enable_padding()
model=ort.InferenceSession('model.onnx',providers=['CPUExecutionProvider'])
result={}
for i in range(0,len(items),128):
    batch=items[i:i+128]; tokens=tokenizer.encode_batch(batch)
    mask=np.array([x.attention_mask for x in tokens],dtype=np.int64)
    args=dict(input_ids=np.array([x.ids for x in tokens],dtype=np.int64),attention_mask=mask,token_type_ids=np.zeros_like(mask))
    h=model.run(None,{x.name:args[x.name] for x in model.get_inputs()})[0]
    vec=(h*mask[:,:,None]).sum(axis=1)/mask.sum(axis=1)[:,None]
    vec/=np.linalg.norm(vec,axis=1,keepdims=True)
    for word,v in zip(batch,vec): result[word]=np.round(v*320).astype(int).tolist()
Path('vectors.json').write_text(json.dumps(result,separators=(',',':')))
